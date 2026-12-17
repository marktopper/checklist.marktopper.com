use std::{
    env,
    net::{IpAddr, SocketAddr},
    time::{Duration, Instant},
};

use axum::{
    Json, Router,
    extract::State,
    http::{HeaderMap, StatusCode, header},
    response::IntoResponse,
    routing::{get, post},
};
use ipnet::IpNet;
use reqwest::{Client, redirect::Policy};
use serde::{Deserialize, Serialize};
use tokio::net::lookup_host;
use url::Url;

const MAX_BODY_BYTES: usize = 512 * 1024;
const MAX_REDIRECTS: usize = 5;
const REQUEST_TIMEOUT: Duration = Duration::from_secs(10);
const OVERALL_SCAN_TIMEOUT: Duration = Duration::from_secs(24);
const MAX_URL_LENGTH: usize = 2048;

#[derive(Clone)]
struct AppState {
    internal_token: String,
}

#[derive(Deserialize)]
struct ScanRequest {
    url: String,
}

#[derive(Serialize)]
struct ScanReport {
    requested_url: String,
    final_url: String,
    requested_url_redacted: bool,
    final_url_redacted: bool,
    checked_at_unix: u64,
    duration_ms: u128,
    checks: Vec<CheckResult>,
}

#[derive(Serialize)]
struct CheckResult {
    key: &'static str,
    label: &'static str,
    status: &'static str,
    details: String,
    evidence: Option<String>,
    guide_url: Option<&'static str>,
}

#[tokio::main]
async fn main() {
    let token = env::var("WEBSITE_AUDITOR_TOKEN").expect("WEBSITE_AUDITOR_TOKEN must be set");
    let bind = env::var("WEBSITE_AUDITOR_BIND").unwrap_or_else(|_| "127.0.0.1:8081".into());
    let address: SocketAddr = bind
        .parse()
        .expect("WEBSITE_AUDITOR_BIND must be a socket address");
    let state = AppState {
        internal_token: token,
    };
    let app = Router::new()
        .route("/health", get(|| async { StatusCode::NO_CONTENT }))
        .route("/v1/scan", post(scan))
        .with_state(state);
    let listener = tokio::net::TcpListener::bind(address)
        .await
        .expect("bind auditor listener");
    eprintln!("website auditor listening on {address}");
    axum::serve(listener, app)
        .await
        .expect("serve website auditor");
}

async fn scan(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(request): Json<ScanRequest>,
) -> impl IntoResponse {
    let expected = format!("Bearer {}", state.internal_token);
    let authorized = headers
        .get(header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .is_some_and(|value| constant_time_eq(value.as_bytes(), expected.as_bytes()));
    if !authorized {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({"error":"unauthorized"})),
        )
            .into_response();
    }
    if request.url.len() > MAX_URL_LENGTH {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({"error":"URL is too long"})),
        )
            .into_response();
    }

    let (tx, rx) = tokio::sync::mpsc::channel::<String>(12);
    tokio::spawn(async move {
        let event =
            match tokio::time::timeout(OVERALL_SCAN_TIMEOUT, inspect(request.url, &tx)).await {
                Ok(Ok(report)) => serde_json::json!({"report":report}),
                Ok(Err(ScanError::InvalidUrl)) => serde_json::json!({"failure":400}),
                _ => serde_json::json!({"failure":422}),
            };
        let _ = tx.send(format!("{event}\n")).await;
    });
    let stream = futures_util::stream::unfold(rx, |mut rx| async move {
        rx.recv()
            .await
            .map(|line| (Ok::<_, std::convert::Infallible>(line), rx))
    });
    (
        [(header::CONTENT_TYPE, "application/x-ndjson")],
        axum::body::Body::from_stream(stream),
    )
        .into_response()
}

#[derive(Debug)]
enum ScanError {
    InvalidUrl,
    Unavailable,
}

async fn inspect(
    raw_url: String,
    progress: &tokio::sync::mpsc::Sender<String>,
) -> Result<ScanReport, ScanError> {
    let started = Instant::now();
    let requested = parse_public_url(&raw_url)?;
    let requested_url_redacted = requested.query().is_some() || requested.fragment().is_some();
    let requested_url = display_url(&requested);
    let mut current = requested.clone();
    let mut redirects = Vec::new();
    let mut final_response = None;

    for hop in 0..=MAX_REDIRECTS {
        let client = safe_client_for(&current).await?;
        let response = tokio::time::timeout(REQUEST_TIMEOUT, client.get(current.clone()).send())
            .await
            .map_err(|_| ScanError::Unavailable)?
            .map_err(|_| ScanError::Unavailable)?;
        if matches!(response.status().as_u16(), 301 | 302 | 303 | 307 | 308) {
            if hop == MAX_REDIRECTS {
                return Err(ScanError::Unavailable);
            }
            let location = response
                .headers()
                .get(header::LOCATION)
                .and_then(|value| value.to_str().ok())
                .ok_or(ScanError::Unavailable)?;
            redirects.push(display_url(&current));
            let event = serde_json::json!({"stage":"redirect","hops":redirects.len()});
            let _ = progress.send(format!("{event}\n")).await;
            current = current.join(location).map_err(|_| ScanError::Unavailable)?;
            if current.as_str().len() > MAX_URL_LENGTH {
                return Err(ScanError::Unavailable);
            }
            current = parse_public_url(current.as_str())?;
            continue;
        }
        final_response = Some(response);
        break;
    }

    let mut response = final_response.ok_or(ScanError::Unavailable)?;
    let response_time = started.elapsed().as_millis();
    let status_code = response.status().as_u16();
    let headers = response.headers().clone();
    let is_html = headers
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.split(';').next())
        .is_some_and(|media_type| {
            media_type.trim().eq_ignore_ascii_case("text/html")
                || media_type
                    .trim()
                    .eq_ignore_ascii_case("application/xhtml+xml")
        });
    let is_https = current.scheme() == "https";
    let mut checks = vec![check(
        "http_status",
        "Page response",
        if (200..300).contains(&status_code) {
            "pass"
        } else {
            "fail"
        },
        format!("The final page returned HTTP {status_code}."),
        Some(status_code.to_string()),
        None,
    )];
    checks.push(check(
        "https",
        "HTTPS connection",
        if is_https { "pass" } else { "fail" },
        if is_https {
            "The final page uses HTTPS.".into()
        } else {
            "The final page uses plain HTTP; production sites should redirect to HTTPS.".into()
        },
        Some(display_url(&current)),
        Some("https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview"),
    ));
    checks.push(check(
        "redirects",
        "Redirect chain",
        if redirects.len() > 2 {
            "warning"
        } else {
            "pass"
        },
        format!(
            "Followed {} redirect(s); redirects were checked one hop at a time.",
            redirects.len()
        ),
        Some(redirects.join(" → ")),
        None,
    ));
    checks.push(header_check(
        &headers,
        "strict-transport-security",
        "HTTP Strict Transport Security",
        is_https,
        "Configure HSTS after confirming all relevant subdomains support HTTPS.",
        "https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Strict-Transport-Security",
    ));
    checks.push(header_check(
        &headers,
        "content-security-policy",
        "Content Security Policy",
        true,
        "Review a CSP for the scripts, styles, and embedded content the site needs.",
        "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP",
    ));
    checks.push(header_check(
        &headers,
        "x-content-type-options",
        "MIME sniffing protection",
        true,
        "Set X-Content-Type-Options: nosniff where appropriate.",
        "https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/X-Content-Type-Options",
    ));
    checks.push(header_check(
        &headers,
        "referrer-policy",
        "Referrer policy",
        true,
        "Choose a Referrer-Policy that limits unintended URL disclosure.",
        "https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Referrer-Policy",
    ));
    checks.push(header_check(
        &headers,
        "cache-control",
        "Cache policy",
        true,
        "Review how browsers and shared caches should store this page.",
        "https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Cache-Control",
    ));
    let event = serde_json::json!({"stage":"html","checks":checks,"requested_url":requested_url});
    let _ = progress.send(format!("{event}\n")).await;
    let mut body = Vec::with_capacity(32 * 1024);
    while let Some(chunk) = response.chunk().await.map_err(|_| ScanError::Unavailable)? {
        let remaining = MAX_BODY_BYTES.saturating_sub(body.len());
        if remaining == 0 {
            break;
        }
        body.extend_from_slice(&chunk[..chunk.len().min(remaining)]);
        if body.len() >= MAX_BODY_BYTES {
            break;
        }
    }
    let html = String::from_utf8_lossy(&body);
    let metadata_html = if is_html {
        extract_head_fragment(&html)
    } else {
        ""
    };
    if is_html {
        let lower = html.to_ascii_lowercase();
        let language = find_open_tag(&html, &lower, "html", 0)
            .and_then(|(start, end)| attribute_value(&html[start + 5..end], "lang"))
            .is_some_and(|lang| !lang.trim().is_empty());
        let description = has_named_meta(metadata_html, "description");
        for (key, label, present, guide) in [
            (
                "language",
                "Document language",
                language,
                "https://www.w3.org/WAI/WCAG22/Understanding/language-of-page.html",
            ),
            (
                "description",
                "Meta description",
                description,
                "https://developers.google.com/search/docs/appearance/snippet",
            ),
        ] {
            checks.push(check(
                key,
                label,
                if present { "pass" } else { "warning" },
                if present {
                    "Present in the initial HTML. Review the value for accuracy."
                } else {
                    "Missing or empty in the first 512 KiB. Check the published HTML."
                }
                .into(),
                None,
                Some(guide),
            ));
        }
        let (mut cursor, mut images, mut missing) = (0, 0, 0);
        while let Some((start, end)) = find_open_tag(&html, &lower, "img", cursor) {
            images += 1;
            if attribute_value(&html[start + 4..end], "alt").is_none() {
                missing += 1;
            }
            cursor = end + 1;
        }
        checks.push(check("alt","Image alternatives",if missing>0 {"warning"} else {"manual"},
            format!("{missing} of {images} image tags in the initial 512 KiB lack alt attributes. Review the text and use empty alt for decorative images."),None,Some("https://www.w3.org/WAI/tutorials/images/")));
    }
    let title = extract_tag_content(metadata_html, "title");
    checks.push(check(
        "html_title",
        "Page title",
        if !is_html {
            "manual"
        } else if title.as_ref().is_some_and(|value| !value.trim().is_empty()) {
            "pass"
        } else {
            "warning"
        },
        if !is_html {
            "The response content type was not identified as HTML; the page title was not checked."
                .into()
        } else if title.is_some() {
            "A page title was found in the initial HTML.".into()
        } else {
            "No page title was found in the document head within the first 512 KiB of HTML.".into()
        },
        None,
        Some("https://developer.mozilla.org/en-US/docs/Web/HTML/Element/title"),
    ));
    let has_viewport = has_named_meta(metadata_html, "viewport");
    checks.push(check(
        "viewport",
        "Responsive viewport metadata",
        if !is_html {
            "manual"
        } else if has_viewport {
            "manual"
        } else {
            "warning"
        },
        if !is_html {
            "The response content type was not identified as HTML; viewport metadata was not checked."
                .into()
        } else if has_viewport {
            "Viewport metadata was found. Confirm the width and scale work on your supported devices and allow zoom.".into()
        } else {
            "No viewport meta tag was found in the initial HTML.".into()
        },
        None,
        Some("https://developer.mozilla.org/en-US/docs/Web/HTML/Viewport_meta_tag"),
    ));
    checks.push(check("response_time", "End-to-end response time", if response_time <= 1500 { "pass" } else { "warning" },
        format!("Response headers arrived in {response_time} ms including DNS, redirects, and the final request. This is not a Core Web Vitals measurement."), Some(format!("{response_time} ms")), Some("https://web.dev/articles/vitals")));
    checks.push(check("manual_accessibility", "Accessibility review", "manual", "Automated HTTP checks cannot confirm keyboard, screen-reader, or task accessibility. Complete the manual accessibility checks.".into(), None, Some("https://www.w3.org/WAI/WCAG22/quickref/")));

    Ok(ScanReport {
        requested_url,
        final_url: display_url(&current),
        requested_url_redacted,
        final_url_redacted: current.query().is_some() || current.fragment().is_some(),
        checked_at_unix: std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs(),
        duration_ms: started.elapsed().as_millis(),
        checks,
    })
}

fn check(
    key: &'static str,
    label: &'static str,
    status: &'static str,
    details: String,
    evidence: Option<String>,
    guide_url: Option<&'static str>,
) -> CheckResult {
    CheckResult {
        key,
        label,
        status,
        details,
        evidence,
        guide_url,
    }
}

fn display_url(url: &Url) -> String {
    let mut safe_url = url.clone();
    safe_url.set_query(None);
    safe_url.set_fragment(None);
    safe_url.to_string()
}

fn header_check(
    headers: &HeaderMap,
    name: &'static str,
    label: &'static str,
    required: bool,
    advice: &'static str,
    guide: &'static str,
) -> CheckResult {
    let value = headers
        .get(name)
        .and_then(|value| value.to_str().ok())
        .map(|header| header.chars().take(4000).collect::<String>());
    let has_value = value
        .as_deref()
        .is_some_and(|header| !header.trim().is_empty());
    let status = if has_value || !required {
        "manual"
    } else {
        "warning"
    };
    let details = if has_value {
        "A policy header is present. Review its directives and effect; presence alone does not confirm it is effective.".into()
    } else {
        format!(
            "{advice} The scan cannot determine your complete security policy from one response."
        )
    };
    check(name, label, status, details, None, Some(guide))
}

fn extract_tag_content(html: &str, tag_name: &str) -> Option<String> {
    let lower = html.to_ascii_lowercase();
    let (_, tag_end) = find_open_tag(html, &lower, tag_name, 0)?;
    let content_start = tag_end + 1;
    let closing = format!("</{tag_name}");
    let end = lower[content_start..].find(&closing)? + content_start;
    let text = html[content_start..end].trim();
    (!text.is_empty()).then(|| text.chars().take(180).collect())
}

fn extract_head_fragment(html: &str) -> &str {
    let lower = html.to_ascii_lowercase();
    if let Some((_, tag_end)) = find_open_tag(html, &lower, "head", 0) {
        let content_start = tag_end + 1;
        let head_end = find_head_end(html, &lower, content_start);
        let body_start = find_open_tag(html, &lower, "body", content_start).map(|(start, _)| start);
        let implicit_head_end = find_implicit_head_end(html, &lower, content_start);
        let content_end = [head_end, body_start, Some(implicit_head_end)]
            .into_iter()
            .flatten()
            .min()
            .unwrap_or(html.len());

        return &html[content_start..content_end];
    }

    let content_end = find_implicit_head_end(html, &lower, 0);
    &html[..content_end]
}

fn find_implicit_head_end(html: &str, lower: &str, mut cursor: usize) -> usize {
    while let Some(relative) = lower[cursor..].find('<') {
        let start = cursor + relative;
        if lower[start..].starts_with("<!--") {
            let Some(end) = lower[start + 4..].find("-->") else {
                return html.len();
            };
            cursor = start + 7 + end;
            continue;
        }
        if lower[start..].starts_with("<!") || lower[start..].starts_with("<?") {
            let Some(end) = find_tag_end(html, start) else {
                return html.len();
            };
            cursor = end + 1;
            continue;
        }
        let name_start = start + 1;
        if lower
            .as_bytes()
            .get(name_start)
            .is_none_or(|byte| matches!(byte, b'/' | b'!' | b'?'))
        {
            cursor = name_start;
            continue;
        }
        let Some(name_length) = lower[name_start..].find(|character: char| {
            character.is_ascii_whitespace() || matches!(character, '/' | '>')
        }) else {
            return html.len();
        };
        let name_end = name_start + name_length;
        let name = &lower[name_start..name_end];
        if !matches!(
            name,
            "html"
                | "head"
                | "base"
                | "link"
                | "meta"
                | "title"
                | "style"
                | "script"
                | "noscript"
                | "template"
        ) {
            return start;
        }
        let Some(end) = find_tag_end(html, name_end) else {
            return html.len();
        };
        cursor = end + 1;
        if matches!(name, "style" | "script" | "title" | "noscript" | "template") {
            let closing = format!("</{name}");
            let Some(close_start) = lower[cursor..].find(&closing).map(|offset| cursor + offset)
            else {
                return html.len();
            };
            cursor = find_tag_end(html, close_start + 2 + name.len())
                .map(|close_end| close_end + 1)
                .unwrap_or(html.len());
        }
    }
    html.len()
}

fn find_head_end(html: &str, lower: &str, mut cursor: usize) -> Option<usize> {
    while let Some(relative) = lower[cursor..].find('<') {
        let start = cursor + relative;
        if lower[start..].starts_with("<!--") {
            cursor = lower[start + 4..].find("-->")? + start + 7;
            continue;
        }
        if lower[start..].starts_with("</head")
            && lower
                .as_bytes()
                .get(start + 6)
                .is_some_and(|byte| matches!(byte, b'>' | b'/' | b' ' | b'\t' | b'\r' | b'\n'))
        {
            return Some(start);
        }
        let name_start = start + 1;
        if lower
            .as_bytes()
            .get(name_start)
            .is_none_or(|byte| matches!(byte, b'/' | b'!' | b'?'))
        {
            cursor = name_start;
            continue;
        }
        let name_end = lower[name_start..].find(|character: char| {
            character.is_ascii_whitespace() || matches!(character, '/' | '>')
        })? + name_start;
        let name = &lower[name_start..name_end];
        let tag_end = find_tag_end(html, name_end)?;
        if matches!(name, "script" | "style" | "noscript" | "template") {
            let closing = format!("</{name}");
            let close_start = lower[tag_end + 1..].find(&closing)? + tag_end + 1;
            cursor = find_tag_end(html, close_start + 2 + name.len())? + 1;
        } else {
            cursor = tag_end + 1;
        }
    }
    None
}

fn has_named_meta(html: &str, wanted: &str) -> bool {
    let lower = html.to_ascii_lowercase();
    let mut cursor = 0;
    while let Some((start, end)) = find_open_tag(html, &lower, "meta", cursor) {
        let attributes = &html[start + 5..end];
        if attribute_value(attributes, "name")
            .is_some_and(|value| value.eq_ignore_ascii_case(wanted))
            && attribute_value(attributes, "content").is_some_and(|value| !value.trim().is_empty())
        {
            return true;
        }
        cursor = end + 1;
    }
    false
}

fn find_open_tag(
    html: &str,
    lower: &str,
    wanted: &str,
    mut cursor: usize,
) -> Option<(usize, usize)> {
    while let Some(relative) = lower[cursor..].find('<') {
        let start = cursor + relative;
        if lower[start..].starts_with("<!--") {
            cursor = lower[start + 4..].find("-->")? + start + 7;
            continue;
        }
        let name_start = start + 1;
        if !lower
            .as_bytes()
            .get(name_start)
            .is_some_and(u8::is_ascii_alphabetic)
        {
            cursor = name_start;
            continue;
        }
        let name_end = lower[name_start..].find(|character: char| {
            character.is_ascii_whitespace() || matches!(character, '/' | '>')
        })? + name_start;
        let name = &lower[name_start..name_end];
        let end = find_tag_end(html, name_end)?;
        if name == wanted {
            return Some((start, end));
        }
        if matches!(
            name,
            "script"
                | "style"
                | "template"
                | "noscript"
                | "title"
                | "textarea"
                | "iframe"
                | "xmp"
                | "noembed"
        ) {
            let closing = format!("</{name}");
            cursor = lower[end + 1..]
                .find(&closing)
                .map(|offset| end + 1 + offset)?;
        } else {
            cursor = end + 1;
        }
    }
    None
}

fn find_tag_end(html: &str, mut cursor: usize) -> Option<usize> {
    let bytes = html.as_bytes();
    let mut quote = None;
    while let Some(byte) = bytes.get(cursor) {
        match (quote, byte) {
            (Some(current), value) if *value == current => quote = None,
            (None, b'\'' | b'"') => quote = Some(*byte),
            (None, b'>') => return Some(cursor),
            _ => {}
        }
        cursor += 1;
    }
    None
}

fn attribute_value(attributes: &str, wanted: &str) -> Option<String> {
    let bytes = attributes.as_bytes();
    let mut cursor = 0;
    while cursor < bytes.len() {
        while bytes.get(cursor).is_some_and(u8::is_ascii_whitespace)
            || bytes.get(cursor) == Some(&b'/')
        {
            cursor += 1;
        }
        let start = cursor;
        while bytes
            .get(cursor)
            .is_some_and(|byte| !byte.is_ascii_whitespace() && !matches!(byte, b'=' | b'/'))
        {
            cursor += 1;
        }
        if cursor == start {
            cursor += 1;
            continue;
        }
        let name = &attributes[start..cursor];
        while bytes.get(cursor).is_some_and(u8::is_ascii_whitespace) {
            cursor += 1;
        }
        let mut value = None;
        if bytes.get(cursor) == Some(&b'=') {
            cursor += 1;
            while bytes.get(cursor).is_some_and(u8::is_ascii_whitespace) {
                cursor += 1;
            }
            if matches!(bytes.get(cursor), Some(b'\'' | b'"')) {
                let quote = bytes[cursor];
                cursor += 1;
                let value_start = cursor;
                while bytes.get(cursor).is_some_and(|byte| *byte != quote) {
                    cursor += 1;
                }
                value = Some(attributes[value_start..cursor].to_owned());
                cursor += usize::from(bytes.get(cursor).is_some());
            } else {
                let value_start = cursor;
                while bytes
                    .get(cursor)
                    .is_some_and(|byte| !byte.is_ascii_whitespace() && *byte != b'>')
                {
                    cursor += 1;
                }
                value = Some(attributes[value_start..cursor].to_owned());
            }
        }
        if name.eq_ignore_ascii_case(wanted) {
            return Some(value.unwrap_or_default());
        }
    }
    None
}

fn parse_public_url(raw: &str) -> Result<Url, ScanError> {
    let url = Url::parse(raw).map_err(|_| ScanError::InvalidUrl)?;
    if !["http", "https"].contains(&url.scheme())
        || url.username() != ""
        || url.password().is_some()
        || url.host_str().is_none()
    {
        return Err(ScanError::InvalidUrl);
    }
    if let Some(port) = url.port() {
        let expected_port = if url.scheme() == "https" { 443 } else { 80 };
        if port != expected_port {
            return Err(ScanError::InvalidUrl);
        }
    }
    Ok(url)
}

async fn safe_client_for(url: &Url) -> Result<Client, ScanError> {
    let host = url.host_str().ok_or(ScanError::InvalidUrl)?;
    let port = url.port_or_known_default().ok_or(ScanError::InvalidUrl)?;
    let addresses: Vec<SocketAddr> = if let Ok(ip) = host.parse::<IpAddr>() {
        if !is_public_ip(ip) {
            return Err(ScanError::InvalidUrl);
        }
        vec![SocketAddr::new(ip, 0)]
    } else {
        let resolved = tokio::time::timeout(Duration::from_secs(3), lookup_host((host, port)))
            .await
            .map_err(|_| ScanError::Unavailable)?
            .map_err(|_| ScanError::Unavailable)?;
        let addresses: Vec<_> = resolved.collect();
        if addresses.is_empty() || addresses.iter().any(|address| !is_public_ip(address.ip())) {
            return Err(ScanError::InvalidUrl);
        }
        addresses
            .into_iter()
            .map(|address| SocketAddr::new(address.ip(), 0))
            .collect()
    };

    let mut builder = Client::builder()
        .redirect(Policy::none())
        .no_proxy()
        .timeout(REQUEST_TIMEOUT)
        .connect_timeout(Duration::from_secs(4))
        .user_agent("ReleaseChecklistSiteCheck/1.0 (+https://github.com/marktopper/checklist.marktopper.com)");
    if host.parse::<IpAddr>().is_err() {
        builder = builder.resolve_to_addrs(host, &addresses);
    }
    builder.build().map_err(|_| ScanError::Unavailable)
}

fn is_public_ip(ip: IpAddr) -> bool {
    const DENY: &[&str] = &[
        "0.0.0.0/8",
        "10.0.0.0/8",
        "100.64.0.0/10",
        "127.0.0.0/8",
        "169.254.0.0/16",
        "172.16.0.0/12",
        "192.0.0.0/24",
        "192.0.2.0/24",
        "192.88.99.0/24",
        "192.168.0.0/16",
        "198.18.0.0/15",
        "198.51.100.0/24",
        "203.0.113.0/24",
        "224.0.0.0/4",
        "240.0.0.0/4",
        "::/128",
        "::1/128",
        "::ffff:0:0/96",
        "64:ff9b::/96",
        "64:ff9b:1::/48",
        "100::/64",
        "2001::/23",
        "2001:db8::/32",
        "2002::/16",
        "fc00::/7",
        "fe80::/10",
        "ff00::/8",
    ];
    DENY.iter()
        .filter_map(|range| range.parse::<IpNet>().ok())
        .all(|range| !range.contains(&ip))
}

fn constant_time_eq(left: &[u8], right: &[u8]) -> bool {
    if left.len() != right.len() {
        return false;
    }
    left.iter()
        .zip(right)
        .fold(0u8, |difference, (a, b)| difference | (a ^ b))
        == 0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_only_http_schemes_and_standard_ports() {
        assert!(parse_public_url("https://example.com/").is_ok());
        assert!(parse_public_url("http://example.com:8080/").is_err());
        assert!(parse_public_url("https://example.com:80/").is_err());
        assert!(parse_public_url("file:///etc/passwd").is_err());
        assert!(parse_public_url("http://user:pass@example.com/").is_err());
    }

    #[test]
    fn rejects_special_purpose_ip_ranges() {
        for address in [
            "127.0.0.1",
            "10.20.30.40",
            "169.254.169.254",
            "192.168.1.1",
            "::1",
            "fe80::1",
            "fd00::1",
        ] {
            let ip = address.parse().expect("valid IP literal");
            assert!(!is_public_ip(ip), "{address} must be blocked");
        }
        assert!(is_public_ip(
            "8.8.8.8".parse().expect("valid public IP literal")
        ));
    }

    #[tokio::test]
    async fn refuses_private_ip_literals_before_connecting() {
        let url = parse_public_url("http://127.0.0.1/").expect("URL syntax is valid");
        assert!(matches!(
            safe_client_for(&url).await,
            Err(ScanError::InvalidUrl)
        ));
    }
}

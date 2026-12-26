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
mod policy;
mod stream;
use policy::{check_response, evaluate, media_type, parse_public_url};
use stream::Progress;
const REQUEST_TIMEOUT: Duration = Duration::from_secs(10);
const OVERALL_SCAN_TIMEOUT: Duration = Duration::from_secs(13);
const MAX_URL_LENGTH: usize = 2048;

#[derive(Clone)]
struct AppState {
    internal_token: String,
}

#[derive(Deserialize)]
struct ScanRequest {
    url: String,
    stage: Stage,
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum Stage {
    Robots,
    Page,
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
        .route("/v2/scan", post(scan))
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
        let op = tokio::time::timeout(OVERALL_SCAN_TIMEOUT, inspect(request, &tx));
        tokio::pin!(op);
        let mut tick = tokio::time::interval(Duration::from_secs(1));
        tick.tick().await;
        loop {
            tokio::select! {
                biased;
                _ = tx.closed() => return,
                outcome = &mut op => {
                    let failure = match outcome {
                        Ok(Ok(())) => return,
                        Ok(Err(ScanError::InvalidUrl)) => 400,
                        Ok(Err(ScanError::Redirect)) => 301,
                        Ok(Err(ScanError::Refused)) => 403,
                        _ => 422,
                    };
                    let event = serde_json::json!({"version":2, "failure":failure});
                    let _ = tx.send(format!("{event}\n")).await;
                    return;
                }
                _ = tick.tick() => {
                    let _ = tx.try_send("{\"version\":2,\"stage\":\"heartbeat\"}\n".into());
                }
            }
        }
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
    Redirect,
    Refused,
}

async fn read_bounded(mut response: reqwest::Response) -> Result<(Vec<u8>, bool), ScanError> {
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| ScanError::Unavailable)? {
        let left = MAX_BODY_BYTES - body.len();
        body.extend_from_slice(&chunk[..left.min(chunk.len())]);
        if chunk.len() > left {
            return Ok((body, true));
        }
    }
    Ok((body, false))
}

async fn read_public(
    url: &Url,
    progress: &mut Progress<'_>,
    stage: &str,
) -> Result<reqwest::Response, ScanError> {
    let response = safe_client_for(url)
        .await?
        .get(url.clone())
        .header(header::ACCEPT_ENCODING, "identity")
        .send()
        .await
        .map_err(|_| ScanError::Unavailable)?;
    progress.request(stage).await?;
    check_response(response.status(), response.headers())?;
    Ok(response)
}

async fn inspect(
    request: ScanRequest,
    output: &tokio::sync::mpsc::Sender<String>,
) -> Result<(), ScanError> {
    let mut progress = Progress::new(output);
    let started = Instant::now();
    let page = parse_public_url(&request.url)?;
    if matches!(request.stage, Stage::Robots) {
        inspect_policy(&page, &mut progress).await?;
    } else {
        inspect_page(&page, &mut progress).await?;
    }
    progress.finish(started).await
}

async fn inspect_policy(page: &Url, progress: &mut Progress<'_>) -> Result<(), ScanError> {
    let mut robots = page.clone();
    robots.set_path("/robots.txt");
    let policy = read_public(&robots, progress, "robots").await?;
    let decision = match policy.status().as_u16() {
        404 | 410 => Ok(None),
        200 if media_type(policy.headers()).eq_ignore_ascii_case("text/plain") => {
            let (body, cut) = read_bounded(policy).await?;
            match std::str::from_utf8(&body) {
                Ok(text) if !cut => evaluate(text, page).map(Some),
                _ => Err(ScanError::Refused),
            }
        }
        _ => Err(ScanError::Refused),
    };
    let (status, details) = match &decision {
        Ok(Some((true, _))) => (
            "pass",
            "No applicable rule blocks this path. This does not grant authorization.",
        ),
        Ok(Some((false, _))) => (
            "warning",
            "An applicable crawler rule excludes this path. Stopped before reading the page.",
        ),
        Ok(None) => (
            "not_detected",
            "No crawler file found (404 or 410). Confirm permission separately.",
        ),
        Err(_) => (
            "unavailable",
            "Could not safely interpret the crawler policy. Use local evidence.",
        ),
    };
    progress
        .batch(
            "policy",
            &[check(
                "c015",
                "Crawler policy",
                status,
                details.into(),
                decision
                    .as_ref()
                    .ok()
                    .and_then(|d| d.as_ref())
                    .map(|pair| pair.1.clone()),
                Some("https://www.rfc-editor.org/rfc/rfc9309.html"),
            )],
        )
        .await?;
    if matches!(decision?, Some((false, _))) {
        return Err(ScanError::Refused);
    }
    Ok(())
}

async fn inspect_page(page: &Url, progress: &mut Progress<'_>) -> Result<(), ScanError> {
    let start_page = Instant::now();
    let response = read_public(page, progress, "page").await?;
    let response_time = start_page.elapsed().as_millis();
    let status_code = response.status().as_u16();
    let headers = response.headers().clone();
    let is_html = status_code == 200 && media_type(&headers).eq_ignore_ascii_case("text/html");
    let mut checks = vec![
        check(
            "http_status",
            "Page response",
            if status_code == 200 {
                "pass"
            } else {
                "warning"
            },
            format!(
                "The submitted page returned HTTP {status_code}. Check the intended production route."
            ),
            Some(status_code.to_string()),
            None,
        ),
        check(
            "https",
            "HTTPS connection",
            "pass",
            "The submitted page responded over HTTPS.".into(),
            None,
            Some("https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview"),
        ),
        check(
            "redirects",
            "Redirect chain",
            "pass",
            "The page returned a direct response.".into(),
            None,
            None,
        ),
    ];
    checks.push(header_check(
        &headers,
        "strict-transport-security",
        "HTTP Strict Transport Security",
        true,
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
    checks.push(check("response_time", "Page response time", if response_time <= 1500 { "pass" } else { "warning" },
        format!("Page headers arrived in {response_time} ms including DNS. Compare to the 1500 ms project default and verify with a performance trace. This timing is separate from Core Web Vitals."), Some(format!("{response_time} ms")), Some("https://web.dev/articles/vitals")));
    if let Some(id) = daily_badge(&headers).filter(|_| is_html) {
        checks.push(check(
            "daily_rescan",
            "Daily badge authorization",
            "manual",
            "The page permits daily updates for one badge. Separate publisher consent is required."
                .into(),
            Some(id.to_owned()),
            None,
        ));
    }
    progress.batch("headers", &checks).await?;
    let metadata = if is_html {
        let (body, cut) = read_bounded(response).await?;
        match std::str::from_utf8(&body) {
            Ok(text) if !cut => html::inspect(text, page, &headers),
            _ => vec![check(
                "source",
                "Original HTML",
                "unavailable",
                "Truncated at 512 KiB or invalid UTF-8. Review the complete original file offline."
                    .into(),
                None,
                None,
            )],
        }
    } else {
        vec![check(
            "source",
            "Original HTML",
            "unavailable",
            "Only an HTTP 200 HTML response can be parsed. Check the URL and response type.".into(),
            None,
            None,
        )]
    };
    progress.batch("html", &metadata).await
}

mod html;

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

fn daily_badge(headers: &HeaderMap) -> Option<&str> {
    let mut values = headers.get_all("x-checklist-rescan").iter();
    let id = values.next()?.to_str().ok()?.strip_prefix("daily=")?;
    (values.next().is_none()
        && id.len() == 64
        && id
            .bytes()
            .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c)))
    .then_some(id)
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
        .retry(reqwest::retry::never())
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
    fn exact_single_daily_authorization() {
        let mut headers = HeaderMap::new();
        assert_eq!(daily_badge(&headers), None);
        let id = "a".repeat(64);
        for bad in [
            "daily=abc",
            &format!("weekly={id}"),
            &format!("daily={id}x"),
        ] {
            headers.insert("x-checklist-rescan", bad.parse().unwrap());
            assert_eq!(daily_badge(&headers), None);
        }
        let value = format!("daily={id}");
        headers.insert("x-checklist-rescan", value.parse().unwrap());
        assert_eq!(daily_badge(&headers), Some(id.as_str()));
        headers.append("x-checklist-rescan", value.parse().unwrap());
        assert_eq!(daily_badge(&headers), None);
    }

    #[test]
    fn accepts_only_canonical_https() {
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
        let url = parse_public_url("https://127.0.0.1/").expect("URL syntax is valid");
        assert!(matches!(
            safe_client_for(&url).await,
            Err(ScanError::InvalidUrl)
        ));
    }
}

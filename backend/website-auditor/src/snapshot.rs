// Build an in-memory static snapshot only after an exact page owner opts in.
// Chromium has no network access and cannot request additional assets from us.
use super::*;
use base64::{Engine, engine::general_purpose::STANDARD};
use scraper::{Html, Selector};
use std::collections::BTreeSet;

#[derive(Deserialize)]
pub struct Request {
    url: String,
    proof: String,
}
#[derive(Serialize)]
struct Resource {
    url: String,
    mime: String,
    body: String,
}

pub async fn handle(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<Request>,
) -> impl IntoResponse {
    let expected = format!("Bearer {}", state.internal_token);
    if !headers
        .get(header::AUTHORIZATION)
        .is_some_and(|s| constant_time_eq(s.as_bytes(), expected.as_bytes()))
    {
        return StatusCode::UNAUTHORIZED.into_response();
    }
    match tokio::time::timeout(Duration::from_secs(22), collect(req)).await {
        Ok(Ok(files)) => Json(files).into_response(),
        Ok(Err(ScanError::Refused)) => StatusCode::FORBIDDEN.into_response(),
        _ => StatusCode::UNPROCESSABLE_ENTITY.into_response(),
    }
}

fn approved(headers: &HeaderMap, proof: &str) -> bool {
    let mut values = headers.get_all("x-checklist-browser").iter();
    proof.len() == 64
        && proof.bytes().all(|c| c.is_ascii_hexdigit())
        && values
            .next()
            .is_some_and(|v| v.as_bytes() == proof.as_bytes())
        && values.next().is_none()
}

fn assets(page: &Url, text: &str) -> Result<BTreeSet<Url>, ScanError> {
    let doc = Html::parse_document(text);
    if doc
        .select(&Selector::parse("base[href],input[type=password i],#challenge-form").unwrap())
        .next()
        .is_some()
    {
        return Err(ScanError::Refused);
    }
    let mut urls = BTreeSet::new();
    for el in doc.select(&Selector::parse("script[src],link[rel~=stylesheet i][href],link[rel~=preload i][href],img[src],track[src]").unwrap()){
        let attr=if el.value().name()=="link" {"href"}else{"src"};
        let raw=el.value().attr(attr).unwrap_or("");
        if raw.starts_with("data:"){continue}
        let url=page.join(raw).map_err(|_|ScanError::InvalidUrl)?;
        let ext=url.path().rsplit_once('.').map(|(_,x)|x).unwrap_or("");
        if url.origin()!=page.origin() || url.as_str().len()>2048 || url.fragment().is_some() ||
            url.query().is_some_and(|q|q.len()>80 || !q.starts_with("v=") || !q[2..].bytes().all(|b|b.is_ascii_alphanumeric() || b"._-".contains(&b))) ||
            !matches!(ext,"js"|"mjs"|"css"|"woff"|"woff2"|"png"|"jpg"|"jpeg"|"gif"|"webp"|"avif"|"svg"|"vtt") {
            return Err(ScanError::Refused);
        }
        let mut clean=url.clone();
        clean.set_query(None);
        parse_public_url(clean.as_str())?;
        urls.insert(url);
        if urls.len()>24 {return Err(ScanError::Refused)}
    }
    Ok(urls)
}

async fn get(client: &Client, url: &Url) -> Result<reqwest::Response, ScanError> {
    let r = client
        .get(url.clone())
        .header(header::ACCEPT_ENCODING, "identity")
        .send()
        .await
        .map_err(|_| ScanError::Unavailable)?;
    check_response(r.status(), r.headers())?;
    Ok(r)
}

async fn bytes(r: reqwest::Response) -> Result<Vec<u8>, ScanError> {
    let (body, cut) = read_bounded(r).await?;
    if cut {
        return Err(ScanError::Unavailable);
    }
    Ok(body)
}

async fn collect(req: Request) -> Result<Vec<Resource>, ScanError> {
    let page = parse_public_url(&req.url)?;
    let client = safe_client_for(&page).await?;
    let robots = get(&client, &page.join("/robots.txt").unwrap()).await?;
    let policy = match robots.status().as_u16() {
        404 | 410 => String::new(),
        200 if media_type(robots.headers()).eq_ignore_ascii_case("text/plain") => {
            String::from_utf8(bytes(robots).await?).map_err(|_| ScanError::Refused)?
        }
        _ => return Err(ScanError::Refused),
    };
    if !policy.is_empty() && !evaluate(&policy, &page)?.0 {
        return Err(ScanError::Refused);
    }
    let r = get(&client, &page).await?;
    if r.status() != StatusCode::OK
        || !media_type(r.headers()).eq_ignore_ascii_case("text/html")
        || !approved(r.headers(), &req.proof)
    {
        return Err(ScanError::Refused);
    }
    let body = bytes(r).await?;
    let text = std::str::from_utf8(&body).map_err(|_| ScanError::Unavailable)?;
    let targets = assets(&page, text)?;
    let mut total = body.len();
    let mut files = vec![Resource {
        url: req.url,
        mime: "text/html; charset=utf-8".into(),
        body: STANDARD.encode(body),
    }];
    for url in targets {
        if !policy.is_empty() && !evaluate(&policy, &url)?.0 {
            return Err(ScanError::Refused);
        }
        let r = get(&client, &url).await?;
        let mime = media_type(r.headers()).to_ascii_lowercase();
        if r.status() != StatusCode::OK
            || !matches!(
                mime.as_str(),
                "text/javascript"
                    | "application/javascript"
                    | "text/css"
                    | "font/woff"
                    | "font/woff2"
                    | "image/png"
                    | "image/jpeg"
                    | "image/gif"
                    | "image/avif"
                    | "image/svg+xml"
                    | "image/webp"
                    | "text/vtt"
            )
        {
            return Err(ScanError::Unavailable);
        }
        let body = bytes(r).await?;
        total += body.len();
        if total > 3 * 1024 * 1024 {
            return Err(ScanError::Unavailable);
        }
        files.push(Resource {
            url: url.to_string(),
            mime,
            body: STANDARD.encode(body),
        });
    }
    Ok(files)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_one_exact_proof() {
        let mut h = HeaderMap::new();
        let key = "a".repeat(64);
        assert!(!approved(&h, &key));
        h.insert("x-checklist-browser", key.parse().unwrap());
        assert!(approved(&h, &key));
        assert!(!approved(&h, &"b".repeat(64)));
        h.append("x-checklist-browser", key.parse().unwrap());
        assert!(!approved(&h, &key));
    }
    #[test]
    fn bounded_static_resources_only() {
        let u = Url::parse("https://example.org/").unwrap();
        assert_eq!(
            assets(
                &u,
                "<script src='/app.js?v=3'></script><img src='/sample.png'>"
            )
            .unwrap()
            .len(),
            2
        );
        for src in [
            "https://other.example/x.js",
            "//other.example/x.js",
            "/x.js?private=1",
            "/x.php",
            "/x%20a.js",
            "https://user@example.org/x.js",
        ] {
            assert!(assets(&u, &format!("<script src='{src}'></script>")).is_err());
        }
        assert!(
            assets(
                &u,
                &(0..25)
                    .map(|i| format!("<img src='{i}.png'>"))
                    .collect::<String>()
            )
            .is_err()
        );
    }
}

use super::*;

pub const AGENT: &str = "ReleaseChecklistSiteCheck";

pub fn parse_public_url(raw: &str) -> Result<Url, ScanError> {
    let url = Url::parse(raw).map_err(|_| ScanError::InvalidUrl)?;
    if raw.len() > MAX_URL_LENGTH
        || raw != url.as_str()
        || url.scheme() != "https"
        || url.port().is_some()
        || url.username() != ""
        || url.password().is_some()
        || url.query().is_some()
        || url.fragment().is_some()
        || !url
            .host_str()
            .is_some_and(|h| h.contains('.') && !h.ends_with('.'))
        || url.path().contains("//")
        || !url
            .path()
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"/._-".contains(&b))
        || matches!(
            url.path(),
            "/robots.txt" | "/hacker.txt" | "/.well-known/security.txt"
        )
    {
        return Err(ScanError::InvalidUrl);
    }
    Ok(url)
}

pub fn check_response(status: StatusCode, headers: &HeaderMap) -> Result<(), ScanError> {
    if headers.contains_key("cf-mitigated")
        || headers.contains_key(header::WWW_AUTHENTICATE)
        || headers.contains_key(header::RETRY_AFTER)
        || matches!(status.as_u16(), 401 | 403 | 407 | 429 | 451)
    {
        return Err(ScanError::Refused);
    }
    if status.is_redirection() {
        return Err(ScanError::Redirect);
    }
    if status.is_server_error()
        || headers.contains_key(header::CONTENT_RANGE)
        || headers.contains_key(header::CONTENT_ENCODING)
    {
        return Err(ScanError::Unavailable);
    }
    Ok(())
}

pub fn media_type(headers: &HeaderMap) -> &str {
    headers
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.split(';').next())
        .unwrap_or_default()
        .trim()
}

// Fail closed on ambiguous rules or extensions that may impose additional restrictions.
pub fn evaluate(text: &str, page: &Url) -> Result<(bool, String), ScanError> {
    use robotstxt::matcher::{LongestMatchRobotsMatchStrategy as Pattern, RobotsMatchStrategy};
    let (mut specific, mut global) = (false, false);
    let mut group_has_rules = false;
    let mut specific_seen = false;
    let mut winners = [None, None];
    let mut work = 0usize;
    let mut policy = String::new();
    let mut agent = false;
    for line in text.trim_start_matches('\u{feff}').split(['\r', '\n']) {
        let line = line.split('#').next().unwrap_or("").trim();
        if line.is_empty() {
            continue;
        }
        if !line.is_ascii() || line.len() > 2048 || line.contains('\0') {
            return Err(ScanError::Refused);
        }
        let (key, value) = line.split_once(':').ok_or(ScanError::Refused)?;
        let value = value.trim();
        match key.trim().to_ascii_lowercase().as_str() {
            "user-agent"
                if !value.is_empty()
                    && (value == "*"
                        || value
                            .bytes()
                            .all(|c| c.is_ascii_alphanumeric() || b"_-.".contains(&c))) =>
            {
                if group_has_rules {
                    specific = false;
                    global = false;
                    group_has_rules = false;
                }
                specific |= value.eq_ignore_ascii_case(AGENT);
                specific_seen |= specific;
                global |= value == "*";
                agent = true
            }
            "allow" | "disallow"
                if agent
                    && (value.is_empty() || value.starts_with('/') || value.starts_with('*')) =>
            {
                // Avoid Google-specific index aliases and ambiguous escaping.
                if value.contains('%')
                    || value.contains("/index.htm")
                    || value.contains(char::is_whitespace)
                {
                    return Err(ScanError::Refused);
                }
                group_has_rules = true;
                let target = &page[url::Position::BeforePath..url::Position::AfterQuery];
                work += value.len() * target.len();
                if work > 4_000_000 {
                    return Err(ScanError::Refused);
                }
                if !value.is_empty() && Pattern::matches(target, value) {
                    let matched = (value.len(), key.trim().eq_ignore_ascii_case("allow"));
                    for (slot, active) in winners.iter_mut().zip([global, specific]) {
                        if active {
                            *slot = (*slot).max(Some(matched));
                        }
                    }
                }
            }
            "sitemap" => continue,
            // No AI, training or indexing is performed. Fail closed on all other uses.
            "content-signal"
                if value.split(',').all(|v| {
                    matches!(
                        v.trim().to_ascii_lowercase().as_str(),
                        "search=yes" | "ai-train=no" | "ai-input=no" | "use=reference"
                    )
                }) =>
            {
                continue;
            }
            _ => return Err(ScanError::Refused),
        }
        policy.push_str(line);
        policy.push('\n');
    }
    let matched = winners[usize::from(specific_seen)];
    let group = if specific_seen { AGENT } else { "*" };
    let allowed = matched.is_none_or(|(_, allow)| allow);
    let library = robotstxt::DefaultMatcher::default().one_agent_allowed_by_robots(
        &policy,
        AGENT,
        page.as_str(),
    );
    if allowed != library {
        return Err(ScanError::Refused);
    }
    let summary = match matched {
        None => format!("Group {group} · No matching path directive"),
        Some((len, allow)) => format!(
            "Group {group} · {} · {len} pattern bytes",
            if allow { "Allow" } else { "Disallow" }
        ),
    };
    Ok((allowed, summary))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn permits(text: &str, page: &Url) -> Result<bool, ScanError> {
        evaluate(text, page).map(|d| d.0)
    }
    #[test]
    fn ambiguous_content_signals_stop_before_the_page() {
        let page = parse_public_url("https://example.org/publish").unwrap();
        for restriction in ["use=none", "search=no", "future=unknown"] {
            assert!(
                permits(
                    &format!("User-agent: *\nContent-Signal: {restriction}\nAllow: /"),
                    &page
                )
                .is_err()
            );
        }
        let verdict = evaluate(
            "User-agent: *\nContent-Signal: search=yes, ai-train=no, use=reference\nAllow: /",
            &page,
        )
        .unwrap();
        assert!(verdict.0 && verdict.1.contains("Group * · Allow"));
    }
    #[test]
    fn rejects_sensitive_and_noncanonical_addresses() {
        for s in [
            "http://example.org/",
            "https://a@b.example/",
            "https://example.org/#key",
            "https://example.org/?q",
            "https://example.org:555/test",
            "https://example.org/a/../b",
            "https://example.org/a%2Fb",
            "https://example.org//x",
            "https://example.org/robots.txt",
        ] {
            assert!(parse_public_url(s).is_err(), "{s}");
        }
    }
    #[test]
    fn versioned_assets_respect_query_specific_directives() {
        let page = Url::parse("https://example.org/app.js?v=3").unwrap();
        assert!(!permits("User-agent: *\nDisallow: /app.js?v=3$", &page).unwrap());
        assert!(permits("User-agent: *\nDisallow: /app.js?v=4$", &page).unwrap());
    }

    #[test]
    fn robots_rules_and_uncertainty() {
        let page = parse_public_url("https://example.org/publish").unwrap();
        assert!(!permits("User-agent: *\nDisallow: /pub", &page).unwrap());
        assert!(
            !permits(
                "User-agent: ReleaseChecklistSiteCheck\nDisallow: /*sh$",
                &page
            )
            .unwrap()
        );
        assert!(permits("User-agent: *\nDisallow: /\nAllow: /publish", &page).unwrap());
        assert!(
            permits(
                "User-agent: *\nDisallow: /\nAllow: /index.html",
                &Url::parse("https://example.org/").unwrap()
            )
            .is_err()
        );
        assert!(permits("User-agent: *\nDisallow: /%70ublish", &page).is_err());
        for v in [
            "<html>",
            "User-agent: *\nCrawl-delay: 50",
            "disallow: /",
            "User-agent: *\nDisallow /",
        ] {
            assert!(permits(v, &page).is_err());
        }
    }
    #[test]
    fn never_follows_redirects_or_challenges() {
        let mut h = HeaderMap::new();
        for n in [301, 302, 307, 308, 401, 403, 429, 503] {
            assert!(check_response(StatusCode::from_u16(n).unwrap(), &h).is_err());
        }
        h.insert("cf-mitigated", "challenge".parse().unwrap());
        assert!(check_response(StatusCode::OK, &h).is_err());
    }
}

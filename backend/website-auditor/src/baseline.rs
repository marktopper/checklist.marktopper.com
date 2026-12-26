// Narrow release baselines for a single public HTML response. Unsupported
// policies need review. Never copy header contents into public reports.
use super::HeaderMap;
use std::collections::HashMap;

fn cache(value: &str) -> bool {
    let mut fields = HashMap::new();
    for field in value.split(',') {
        let (key, arg) = field.trim().split_once('=').unwrap_or((field.trim(), ""));
        match key {
            "max-age" | "s-maxage" | "stale-while-revalidate" | "stale-if-error"
                if arg.bytes().all(|c| c.is_ascii_digit()) && arg.parse::<u32>().is_ok() => {}
            "public" | "private" | "no-store" | "no-cache" | "must-revalidate" | "no-transform"
            | "immutable" | "proxy-revalidate"
                if !field.contains('=') => {}
            _ => return false,
        }
        if fields.insert(key, arg).is_some() {
            return false;
        }
    }
    let has = |k: &str| fields.contains_key(k);
    let shared = has("public") || has("s-maxage");
    let explicit = has("no-store") || has("no-cache") || has("max-age");
    explicit
        && !(has("private") && shared)
        && !(has("no-store") && (shared || fields.get("max-age").is_some_and(|s| *s != "0")))
        && !(has("immutable")
            && (has("no-cache")
                || has("no-store")
                || fields
                    .get("max-age")
                    .is_none_or(|s| s.parse::<u32>().unwrap_or(0) == 0)))
}

fn csp(value: &str) -> bool {
    let mut directives = HashMap::new();
    if value.contains(',') {
        return false;
    }
    for part in value.split(';') {
        let mut tokens = part.split_ascii_whitespace();
        let Some(name) = tokens.next() else { continue };
        if directives
            .insert(name, tokens.collect::<Vec<_>>())
            .is_some()
        {
            return false;
        }
    }
    let restricted = |name: &str| {
        directives
            .get(name)
            .is_some_and(|sources| matches!(sources.as_slice(), ["'self'"] | ["'none'"]))
    };
    restricted("default-src")
        && restricted("base-uri")
        && restricted("frame-ancestors")
        && directives
            .get("object-src")
            .is_some_and(|v| v.as_slice() == ["'none'"])
        && ["script-src", "script-src-elem", "script-src-attr"]
            .iter()
            .all(|name| !directives.contains_key(name) || restricted(name))
}

pub fn evaluate(headers: &HeaderMap, name: &str) -> (bool, &'static str) {
    let mut values = headers.get_all(name).iter();
    let value = values
        .next()
        .and_then(|v| v.to_str().ok())
        .filter(|v| v.len() <= 4096 && values.next().is_none())
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    let v = value.as_str();
    match name {
        "strict-transport-security" => {
            let mut ages = v
                .split(';')
                .map(str::trim)
                .filter_map(|s| s.strip_prefix("max-age="));
            let valid = ages.next().is_some_and(|age| {
                age.bytes().all(|c| c.is_ascii_digit())
                    && age.parse::<u64>().is_ok_and(|n| n >= 31536000)
            }) && ages.next().is_none()
                && v.split(';').map(str::trim).all(|s| {
                    s.starts_with("max-age=") || matches!(s, "" | "includesubdomains" | "preload")
                })
                && ["includesubdomains", "preload"]
                    .iter()
                    .all(|x| v.split(';').filter(|s| s.trim() == *x).count() <= 1);
            (
                valid,
                "Baseline requires a single HSTS policy with max-age of at least one year.",
            )
        }
        "content-security-policy" => (
            csp(v),
            "Strict baseline requires self or none for default sources, scripts, frame ancestors and base URI, plus object-src 'none'. Review other policies separately.",
        ),
        "cache-control" => (
            cache(v),
            "Check for an explicit storage or freshness policy without conflicting directives. Confirm suitability for the actual content.",
        ),
        "x-content-type-options" => (v == "nosniff", "Expected exactly one nosniff value."),
        "referrer-policy" => (
            matches!(
                v,
                "no-referrer" | "same-origin" | "strict-origin" | "strict-origin-when-cross-origin"
            ),
            "Use a single policy that limits cross-origin disclosure and HTTPS downgrade leakage.",
        ),
        _ => (false, "Review the response policy."),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn response_baselines_reject_weak_and_ambiguous_values() {
        for (name, good, bad) in [
            (
                "strict-transport-security",
                "max-age=31536000; includeSubDomains",
                "max-age=0",
            ),
            ("x-content-type-options", "nosniff", "sniff"),
            ("referrer-policy", "no-referrer", "unsafe-url"),
            (
                "cache-control",
                "no-cache, public",
                "public, private, max-age=60",
            ),
            (
                "content-security-policy",
                "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'",
                "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; script-src-attr 'unsafe-inline'",
            ),
        ] {
            let mut headers = HeaderMap::new();
            assert!(!evaluate(&headers, name).0);
            headers.insert(name, good.parse().unwrap());
            assert!(evaluate(&headers, name).0);
            headers.append(name, bad.parse().unwrap());
            assert!(!evaluate(&headers, name).0);
            headers.insert(name, bad.parse().unwrap());
            assert!(!evaluate(&headers, name).0);
        }
    }
}

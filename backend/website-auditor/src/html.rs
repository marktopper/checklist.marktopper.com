// Only extract facts. Never return raw text, links, header values or user identifiers.
use super::*;
use scraper::{Html, Selector};

fn nonempty(value: &str) -> bool {
    !value.trim().is_empty()
}

fn summary(
    key: &'static str,
    label: &'static str,
    matches: bool,
    yes: &str,
    no: &str,
    guide: &'static str,
) -> CheckResult {
    check(
        key,
        label,
        if matches { "pass" } else { "warning" },
        if matches { yes } else { no }.into(),
        None,
        Some(guide),
    )
}

pub fn inspect(text: &str, page: &Url, headers: &HeaderMap) -> Vec<CheckResult> {
    let doc = Html::parse_document(text);
    let select = |rule: &str| {
        doc.select(&Selector::parse(rule).unwrap())
            .collect::<Vec<_>>()
    };
    let tags = select("head meta");
    let values = |name: &str| {
        tags.iter()
            .filter_map(|m| {
                let v = m.value();
                let k = v.attr("name").or_else(|| v.attr("property"))?;
                v.attr("content")
                    .map(str::trim)
                    .filter(|s| k.eq_ignore_ascii_case(name) && nonempty(s))
            })
            .collect::<Vec<_>>()
    };
    let title = select("head title");
    let interstitial = title.iter().any(|t| {
        let value = t.text().collect::<String>().to_ascii_lowercase();
        [
            "just a moment",
            "checking your browser",
            "verify you are human",
            "access denied",
            "sign in",
            "log in",
            "authentication required",
            "captcha",
            "login required",
        ]
        .iter()
        .any(|phrase| value.contains(phrase))
    }) || !select(
        "form input[type='password' i], .g-recaptcha, .cf-turnstile, #challenge-form",
    )
    .is_empty();
    if interstitial {
        return vec![check("source","Original HTML","unavailable",
            "Possible authentication or browser challenge. Stop here and review an authorized local copy.".into(),None,None)];
    }
    let lang = doc.root_element().value().attr("lang").unwrap_or("").trim();
    let images = select("img");
    let missing = images
        .iter()
        .filter(|n| n.value().attr("alt").is_none())
        .count();
    let vp = values("viewport");
    let mut results = vec![
        summary(
            "html_title",
            "Page title",
            title.len() == 1 && title[0].text().any(nonempty),
            "One nonempty title in the original head. Review its wording.",
            "Set one descriptive title in the original head so tabs identify the page.",
            "https://developer.mozilla.org/en-US/docs/Web/HTML/Element/title",
        ),
        summary(
            "description",
            "Meta description",
            values("description").len() == 1,
            "One nonempty description. Review snippet quality.",
            "Write a single concise description to help readers identify this page in search.",
            "https://developers.google.com/search/docs/appearance/snippet",
        ),
        summary(
            "language",
            "Document language attribute",
            nonempty(lang),
            "A language is declared. Confirm it matches the content.",
            "Set html lang so assistive technology can choose a pronunciation.",
            "https://www.w3.org/WAI/WCAG22/Understanding/language-of-page.html",
        ),
        check(
            "alt",
            "Image alternatives",
            if missing > 0 { "warning" } else { "manual" },
            format!(
                "{missing} of {} image elements lack alt attributes. Add meaningful alternatives or an empty alt for decorative images. Review the text manually.",
                images.len()
            ),
            None,
            Some("https://www.w3.org/WAI/tutorials/images/"),
        ),
        check(
            "viewport",
            "Responsive viewport metadata",
            if vp.len() == 1 { "manual" } else { "warning" },
            format!(
                "Found {} viewport declarations. Use one device-width viewport and test on supported screens.",
                vp.len()
            ),
            None,
            Some("https://developer.mozilla.org/en-US/docs/Web/HTML/Viewport_meta_tag"),
        ),
    ];
    let base = select("head base[href]")
        .first()
        .map(|n| page.join(n.value().attr("href").unwrap()))
        .unwrap_or_else(|| Ok(page.clone()));
    let canonical = select("head link[rel]")
        .into_iter()
        .filter(|n| {
            n.value()
                .attr("rel")
                .unwrap()
                .split_ascii_whitespace()
                .any(|r| r.eq_ignore_ascii_case("canonical"))
        })
        .collect::<Vec<_>>();
    let target = canonical
        .first()
        .and_then(|n| n.value().attr("href"))
        .filter(|v| nonempty(v))
        .and_then(|href| base.as_ref().ok()?.join(href).ok());
    results.push(summary("c001","Canonical link",canonical.len()==1 && target.as_ref()==Some(page),
        "One canonical declaration resolves to this exact public page. No link followed.",
        "Check the intended preferred address. Set a single canonical link to avoid competing search results.",
        "https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls"));
    let directives = |s: &str| {
        s.split(|c: char| c.is_ascii_whitespace() || c == ',' || c == ':')
            .any(|v| v.eq_ignore_ascii_case("noindex") || v.eq_ignore_ascii_case("none"))
    };
    let noindex = values("robots").iter().any(|v| directives(v))
        || headers
            .get_all("x-robots-tag")
            .iter()
            .any(|v| v.to_str().is_ok_and(directives));
    results.push(check("c002","Indexing intent","manual",format!("Exclusion in a robots meta tag or X-Robots-Tag header: {noindex}. It may be crawler-specific. Compare audience and scope manually."),None,Some("https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag")));
    let charset = tags
        .iter()
        .filter_map(|v| v.value().attr("charset"))
        .collect::<Vec<_>>();
    let legacy = tags.iter().any(|tag| {
        tag.value()
            .attr("http-equiv")
            .is_some_and(|v| v.trim().eq_ignore_ascii_case("content-type"))
    });
    let utf8 =
        !legacy
            && headers.get_all(header::CONTENT_TYPE).iter().count() == 1
            && headers
                .get(header::CONTENT_TYPE)
                .and_then(|v| v.to_str().ok())
                .is_some_and(|v| {
                    let mut fields = v.split(';').skip(1);
                    let one = fields.next().and_then(|s| s.split_once('=')).is_some_and(
                        |(key, value)| {
                            key.trim().eq_ignore_ascii_case("charset")
                                && matches!(
                                    value.trim().to_ascii_lowercase().as_str(),
                                    "utf-8" | "\"utf-8\""
                                )
                        },
                    );
                    one && fields.next().is_none()
                });
    results.push(summary("c003","Encoding",charset.len()==1 && charset[0].eq_ignore_ascii_case("utf-8") && utf8,
        "Both response and HTML explicitly declare UTF-8.",
        "Could not confirm matching UTF-8 declarations. Align the response charset and HTML meta to prevent garbled text.",
        "https://www.w3.org/International/questions/qa-html-encoding-declarations"));
    let mut ambiguous = vp.len() != 1
        || tags
            .iter()
            .filter(|n| {
                n.value()
                    .attr("name")
                    .is_some_and(|v| v.eq_ignore_ascii_case("viewport"))
            })
            .count()
            != 1;
    let mut zoom = false;
    for directive in vp.iter().flat_map(|s| s.split([',', ';'])) {
        let Some((key, value)) = directive.split_once('=') else {
            ambiguous = true;
            continue;
        };
        let v = value.trim().to_ascii_lowercase();
        if v.is_empty() || v.contains('=') || v.contains(char::is_whitespace) {
            ambiguous = true;
        }
        match key.trim().to_ascii_lowercase().as_str() {
            "user-scalable" => match v.as_str() {
                "no" | "0" => zoom = true,
                "yes" | "1" => (),
                _ => ambiguous = true,
            },
            "maximum-scale" => match v.parse::<f32>() {
                Ok(n) if n.is_finite() => zoom |= n < 2.0,
                _ => ambiguous = true,
            },
            _ => (),
        }
    }
    results.push(check(
        "c005",
        "Zoom",
        if ambiguous {
            "manual"
        } else if zoom {
            "warning"
        } else {
            "pass"
        },
        if ambiguous {
            "Ambiguous or missing viewport metadata. Review zoom restrictions manually."
        } else if zoom {
            "An explicit scale restriction may block magnification. Remove it and test at 200%."
        } else {
            "No common zoom restriction detected. Confirm magnification on a device."
        }
        .into(),
        None,
        Some("https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html"),
    ));
    let og = ["og:title", "og:description", "og:image", "og:url"];
    let missing: Vec<_> = og
        .into_iter()
        .filter(|key| values(key).is_empty())
        .collect();
    results.push(check(
        "c006",
        "Social preview fields",
        if missing.is_empty() {
            "manual"
        } else {
            "warning"
        },
        if missing.is_empty() {
            "Four preview fields declared. Inspect the preview locally before sharing.".into()
        } else {
            format!(
                "Incomplete previews may lose context. Add {} to the head.",
                missing.join(", ")
            )
        },
        None,
        Some("https://ogp.me/"),
    ));
    let share = values("og:url");
    results.push(summary(
        "c008",
        "Share URL",
        canonical.len() == 1
            && share.len() == 1
            && target.is_some()
            && Url::parse(share[0]).ok() == target,
        "The declared social URL matches the canonical link.",
        "Set one absolute og:url matching the intended canonical URL so shares agree.",
        "https://ogp.me/",
    ));
    let json = select("script[type='application/ld+json' i]");
    let invalid = json
        .iter()
        .filter(|v| {
            serde_json::from_str::<serde_json::Value>(&v.text().collect::<String>()).is_err()
        })
        .count();
    results.push(check("c011","Structured data",if invalid>0 {"warning"} else if json.is_empty() {"not_detected"} else {"manual"},
        format!("{invalid} invalid JSON blocks out of {}. Fix syntax and check required fields for your selected schema locally.",json.len()),None,Some("https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data")));
    let placeholders = select("body").first().is_some_and(|n| {
        n.text().any(|s| {
            let lower = s.to_ascii_lowercase();
            [
                "lorem ipsum",
                "your company name",
                "[insert ",
                "coming soon",
            ]
            .iter()
            .any(|v| lower.contains(v))
        })
    }) || select("a[href]")
        .iter()
        .any(|n| n.value().attr("href").unwrap().contains("example.com"));
    results.push(check("c012","Launch copy",if placeholders {"warning"} else {"manual"}, if placeholders {"Sample links or unfinished wording may confuse readers. Check the original source for placeholders."} else {"No common sample markers detected. Proofread the final text manually."}.into(),None,None));
    results
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_conflicting_encodings_and_ambiguous_zoom() {
        let page = Url::parse("https://example.org/").unwrap();
        for (content, extra, status) in [
            ("text/html; charset=UTF-8", "", "pass"),
            ("text/html; charset=UTF-8; charset=latin1", "", "warning"),
            (
                "text/html; charset=UTF-8",
                "<meta http-equiv=content-type content='text/html; charset=latin1'>",
                "warning",
            ),
        ] {
            let mut h = HeaderMap::new();
            h.insert(header::CONTENT_TYPE, content.parse().unwrap());
            let checks = inspect(&format!("<meta charset=utf-8>{extra}"), &page, &h);
            assert_eq!(
                checks.iter().find(|c| c.key == "c003").unwrap().status,
                status
            );
        }
        for content in [
            "<meta name=viewport content='width=device-width user-scalable=no'>",
            "<meta name=viewport><meta name=viewport content='width=device-width'>",
        ] {
            let checks = inspect(content, &page, &HeaderMap::new());
            assert_eq!(
                checks.iter().find(|c| c.key == "c005").unwrap().status,
                "manual"
            );
        }
    }
    #[test]
    fn does_not_score_interstitial_metadata() {
        for source in [
            "<title>Just a moment…</title>",
            "<form><input type=password></form>",
            "<title>Sign in</title>",
        ] {
            let findings = inspect(
                source,
                &Url::parse("https://example.org/").unwrap(),
                &HeaderMap::new(),
            );
            assert_eq!(findings.len(), 1);
            assert_eq!(findings[0].status, "unavailable");
        }
    }

    #[test]
    fn reads_original_markup_without_evaluating_embedded_text() {
        let input = r#"<html lang="en"><head><title>ok</title><!--<meta name=description content='example'>-->
        <link rel=canonical href="/news"><meta property="og:url" content="https://test.example/news">
        <script>const text="<img><meta name='description' content='secret'>"</script>
        <script type="application/ld+json">{bad}</script>
        <meta name=viewport content="maximum-scale = 1"></head><body><img alt=""><img></body>"#;
        let results = inspect(
            input,
            &Url::parse("https://test.example/news").unwrap(),
            &HeaderMap::new(),
        );
        for (key, status) in [
            ("html_title", "pass"),
            ("description", "warning"),
            ("c001", "pass"),
            ("c005", "warning"),
            ("c008", "pass"),
            ("c011", "warning"),
            ("alt", "warning"),
        ] {
            assert_eq!(
                results.iter().find(|r| r.key == key).unwrap().status,
                status,
                "{key}"
            );
        }
        let output = serde_json::to_string(&results).unwrap();
        assert!(!output.contains("secret"));
        assert!(output.contains("1 of 2 image"));
    }
}

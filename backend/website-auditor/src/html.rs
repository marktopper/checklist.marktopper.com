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
                let k = match name {
                    "robots" | "description" | "viewport" => v.attr("name")?,
                    key if key.starts_with("og:") => v.attr("property")?,
                    _ => v.attr("name").or_else(|| v.attr("property"))?,
                };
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
    let meta_count = |key: &str| {
        tags.iter()
            .filter(|m| {
                ["name", "property"].iter().any(|a| {
                    m.value()
                        .attr(a)
                        .is_some_and(|s| s.eq_ignore_ascii_case(key))
                })
            })
            .count()
    };
    let viewport_ok = meta_count("viewport") == 1
        && vp.len() == 1
        && select("head meta[name='viewport' i]").len() == 1
        && {
            let parts: Vec<_> = vp[0]
                .split(',')
                .filter_map(|s| s.split_once('='))
                .map(|(k, v)| (k.trim().to_ascii_lowercase(), v.trim().to_ascii_lowercase()))
                .collect();
            let unique = |k: &str| {
                parts
                    .iter()
                    .filter(|(key, _)| key == k)
                    .map(|(_, v)| v.as_str())
                    .collect::<Vec<_>>()
            };
            parts.len() == vp[0].split(',').count()
                && unique("width") == ["device-width"]
                && matches!(unique("initial-scale").as_slice(), [v] if v.parse::<f64>()==Ok(1.0))
        };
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
            if images.is_empty() {
                "not_applicable"
            } else if missing > 0 {
                "warning"
            } else {
                "manual"
            },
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
            if viewport_ok { "pass" } else { "warning" },
            format!(
                "Found {} viewport declarations. Use one device-width viewport with initial-scale=1 and test on supported screens.",
                vp.len()
            ),
            None,
            Some("https://developer.mozilla.org/en-US/docs/Web/HTML/Viewport_meta_tag"),
        ),
    ];
    if lang.len() <= 35
        && lang.split('-').all(|part| {
            !part.is_empty() && part.len() <= 8 && part.bytes().all(|b| b.is_ascii_alphanumeric())
        })
    {
        results
            .iter_mut()
            .find(|r| r.key == "language")
            .unwrap()
            .evidence = Some(lang.to_ascii_lowercase());
    }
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
    let mut scoped = tags.iter().any(|m| {
        m.value().attr("name").is_some_and(|s| {
            s.to_ascii_lowercase().contains("bot") && !s.eq_ignore_ascii_case("robots")
        })
    });
    let mut noindex = false;
    for raw in values("robots").into_iter().chain(
        headers
            .get_all("x-robots-tag")
            .iter()
            .map(|v| v.to_str().unwrap_or("unknown:")),
    ) {
        for field in raw.split(',') {
            let rule = field.trim().to_ascii_lowercase();
            if let Some((name, _)) = rule.split_once(':') {
                if !matches!(
                    name.trim(),
                    "max-snippet" | "max-video-preview" | "max-image-preview"
                ) {
                    scoped = true;
                }
            } else {
                noindex |= rule
                    .split_ascii_whitespace()
                    .any(|s| matches!(s, "none" | "noindex"));
            }
        }
    }
    let intent = if scoped {
        "scoped"
    } else if noindex {
        "excluded"
    } else {
        "unrestricted"
    };
    results.push(check("c002","Indexing intent","manual",format!("Generic exclusion detected: {noindex}. Review crawler-specific rules and the intended audience."),Some(intent.into()),Some("https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag")));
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
            "initial-scale" => ambiguous |= v.parse::<f64>() != Ok(1.0),
            "minimum-scale" => ambiguous |= !v.parse::<f64>().is_ok_and(|n| n > 0.0 && n <= 1.0),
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
    let secure = |s: &str| {
        !s.contains(char::is_whitespace)
            && s.starts_with("https://")
            && Url::parse(s).is_ok_and(|url| {
                url.has_host() && url.username().is_empty() && url.password().is_none()
            })
    };
    let field_ok = |name: &str| {
        let fields = values(name);
        meta_count(name) == 1
            && fields.len() == 1
            && (!(name.ends_with(":image") || name.ends_with(":url")) || secure(fields[0]))
    };
    results.push(summary("c006","Social preview fields",["og:title","og:type","og:description","og:image","og:url"].iter().all(|k|field_ok(k)),
        "Single Open Graph fields and HTTPS addresses present. Image content is unverified.",
        "Declare title, type, description, and absolute HTTPS image and page URLs once each in Open Graph metadata.", "https://ogp.me/"));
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
            !serde_json::from_str::<serde_json::Value>(&v.text().collect::<String>()).is_ok_and(
                |data| {
                    let typed = |node: &serde_json::Value| {
                        let kind = &node["@type"];
                        kind.as_str().is_some_and(nonempty)
                            || kind.as_array().is_some_and(|types| {
                                !types.is_empty()
                                    && types.iter().all(|v| v.as_str().is_some_and(nonempty))
                            })
                    };
                    let valid = |item: &serde_json::Value| match item.get("@graph") {
                        Some(graph) => graph.as_array().is_some_and(|nodes| {
                            !nodes.is_empty()
                                && nodes
                                    .iter()
                                    .all(|node| typed(node) && node.get("@graph").is_none())
                        }),
                        None => typed(item),
                    };
                    data.as_array().map_or_else(
                        || valid(&data),
                        |items| !items.is_empty() && items.iter().all(valid),
                    )
                },
            )
        })
        .count();
    results.push(check("c011","Structured data",if invalid>0 {"warning"} else if json.is_empty() {"not_detected"} else {"pass"},
        format!("{invalid} blocks missing parseable JSON with a type or graph out of {}. Fix syntax and check required fields for your selected schema locally.",json.len()),None,Some("https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data")));
    if invalid == 0
        && json.iter().any(|el| {
            serde_json::from_str::<serde_json::Value>(&el.text().collect::<String>()).is_ok_and(
                |v| {
                    (v["@type"] == "WebApplication"
                        || v["@type"]
                            .as_array()
                            .is_some_and(|types| types.iter().any(|t| t == "WebApplication")))
                        && v["name"].as_str().is_some_and(nonempty)
                        && v["operatingSystem"].as_str().is_some_and(nonempty)
                        && v["url"].as_str().is_some_and(secure)
                },
            )
        })
    {
        results.last_mut().unwrap().evidence = Some("web-application".into());
    }
    let placeholders = select("body").first().is_some_and(|n| {
        n.text().any(|s| {
            let lower = s.to_ascii_lowercase();
            [
                "lorem ipsum",
                "your company name",
                "[insert ",
                "todo:",
                "fixme:",
                "coming soon",
            ]
            .iter()
            .any(|v| lower.contains(v))
        })
    }) || select("a[href]")
        .iter()
        .any(|n| n.value().attr("href").unwrap().contains("example.com"));
    results.push(check("c012","Launch copy",if placeholders {"warning"} else {"manual"}, if placeholders {"Sample links or unfinished wording may confuse readers. Check the original source for placeholders."} else {"No common sample markers detected. Proofread the final text manually."}.into(),None,None));
    let card: Vec<_> = tags
        .iter()
        .filter(|el| {
            ["name", "property"].iter().any(|key| {
                el.value()
                    .attr(key)
                    .is_some_and(|v| v.trim().eq_ignore_ascii_case("twitter:card"))
            })
        })
        .map(|el| el.value().attr("content").unwrap_or("").trim())
        .collect();
    let complete = card.len() == 1
        && matches!(card[0], "summary" | "summary_large_image")
        && ["title", "description", "image"].iter().all(|field| {
            let tw = format!("twitter:{field}");
            if meta_count(&tw) > 0 {
                field_ok(&tw)
            } else {
                field_ok(&format!("og:{field}"))
            }
        });
    results.push(check("c009","Social card fallback",if complete {"pass"} else if matches!(card.as_slice(),["app"]|["player"]) {"manual"} else {"warning"},
        "Summary cards need one supported type, title, description and absolute HTTPS image. Check app or player cards separately.".into(),None,None));
    // Bound repeated ancestor and descendant walks on highly nested documents.
    let complex = doc
        .tree
        .nodes()
        .enumerate()
        .any(|(i, node)| i >= 25000 || node.ancestors().nth(128).is_some());
    if complex {
        for (key, label) in [
            ("c023", "Local fragment targets"),
            ("c030", "Possible missing page"),
            ("c034", "Possible untranslated copy"),
            ("c050", "Control names"),
            ("c051", "Field labels"),
            ("c053", "Heading outline"),
            ("c054", "Main landmark"),
            ("c055", "ARIA references"),
            ("c059", "Filename-like image text"),
            ("c060", "Table header markup"),
            ("c061", "Caption declarations"),
            ("c073", "Reserved image space"),
        ] {
            results.push(check(
                key,
                label,
                "unavailable",
                "Large or deeply nested page. Review extended markup checks locally.".into(),
                None,
                None,
            ));
        }
    } else {
        results.extend(markup_hints(&doc));
    }
    results
}

// Only inspect the successful original response. Markup clues do not establish
// rendered behavior, accessibility or actual delivery of linked resources.
fn markup_hints(doc: &Html) -> Vec<CheckResult> {
    use std::collections::HashSet;
    let select = |s: &str| doc.select(&Selector::parse(s).unwrap()).collect::<Vec<_>>();
    let mut hints = Vec::new();
    let mut hint = |key, label, issues: usize, action: &str| {
        hints.push(check(
            key,
            label,
            if issues > 0 { "warning" } else { "manual" },
            format!("Original HTML · {issues} potential issues. {action}"),
            None,
            None,
        ));
    };
    let ids: HashSet<_> = select("[id]")
        .iter()
        .filter_map(|n| n.value().attr("id"))
        .collect();
    let mut labels = HashSet::new();
    let mut wrapped = HashSet::new();
    let labelable = |name: &str| {
        matches!(
            name,
            "input" | "textarea" | "select" | "button" | "output" | "meter" | "progress"
        )
    };
    for label in select("label") {
        let has_text = label.descendants().any(|node| {
            node.value().as_text().is_some_and(|s| nonempty(s))
                && !node
                    .ancestors()
                    .take_while(|n| n.id() != label.id())
                    .any(|n| {
                        n.value().as_element().is_some_and(|el| {
                            labelable(el.name())
                                || matches!(el.name(), "style" | "script" | "template")
                        })
                    })
        });
        if !has_text {
            continue;
        }
        if let Some(id) = label.value().attr("for") {
            if nonempty(id) {
                labels.insert(id);
            }
        } else if let Some(control) = label.descendent_elements().find(|el| {
            let v = el.value();
            labelable(v.name())
                && !(v.name() == "input"
                    && v.attr("type")
                        .is_some_and(|kind| kind.eq_ignore_ascii_case("hidden")))
        }) {
            wrapped.insert(control.id());
        }
    }
    let named = |el: &scraper::ElementRef<'_>| {
        let e = el.value();
        ["title", "aria-label", "aria-labelledby"]
            .iter()
            .any(|a| e.attr(a).is_some_and(nonempty))
    };
    if select("head base[href]").is_empty() {
        let names: HashSet<_> = select("a[name]")
            .iter()
            .filter_map(|el| el.value().attr("name"))
            .collect();
        let anchors = select("a[href^='#'],area[href^='#']");
        let missing = anchors
            .iter()
            .filter_map(|el| el.value().attr("href"))
            .filter_map(|v| v.strip_prefix('#'))
            .filter(|id| {
                nonempty(id)
                    && !id.contains('%')
                    && !id.contains(":~:")
                    && !id.eq_ignore_ascii_case("top")
                    && !ids.contains(id)
                    && !names.contains(id)
            })
            .count();
        hint(
            "c023",
            "Local fragment targets",
            missing,
            "Check literal #links against element IDs. Encoded links and other pages need separate review.",
        );
    } else {
        hint(
            "c023",
            "Local fragment targets",
            0,
            "A base URL changes link resolution. Check rendered links separately.",
        );
    }
    let errors = select("title,h1")
        .iter()
        .filter(|n| {
            n.text().any(|text| {
                let s = text.trim().to_ascii_lowercase();
                s.starts_with("404")
                    || s.contains("page not found")
                    || s.contains("page does not exist")
            })
        })
        .count();
    hint(
        "c030",
        "Possible missing page",
        errors,
        "Verify the title, main heading and visible content match this successful response.",
    );
    let untranslated = doc
        .tree
        .nodes()
        .filter(|node| {
            let Some(text) = node.value().as_text() else {
                return false;
            };
            if node
                .ancestors()
                .filter_map(|p| p.value().as_element())
                .any(|p| matches!(p.name(), "script" | "style" | "code" | "pre" | "template"))
            {
                return false;
            }
            (text.contains("{{") && text.contains("}}"))
                || text.to_ascii_lowercase().contains("translation missing")
        })
        .count();
    hint(
        "c034",
        "Possible untranslated copy",
        untranslated,
        "Look for unresolved placeholders in the rendered page for each locale.",
    );
    let unnamed = select("button,a[href],[role=button],[role=link]")
        .iter()
        .filter(|el| {
            !named(el)
                && !el.text().any(nonempty)
                && !el.descendent_elements().any(|child| {
                    child.value().name() == "img" && child.value().attr("alt").is_some_and(nonempty)
                })
        })
        .count();
    hint(
        "c050",
        "Control names",
        unnamed,
        "Give links and buttons a meaningful name. Check computed names with assistive technology.",
    );
    const FIELDS: &str = "textarea,select,input:not([type=hidden i]):not([type=button i]):not([type=image i]):not([type=submit i]):not([type=reset i])";
    let fields = select(FIELDS)
        .iter()
        .filter(|el| {
            let value = el.value();
            !named(el)
                && !value.attr("id").is_some_and(|id| labels.contains(id))
                && !wrapped.contains(&el.id())
        })
        .count();
    hint(
        "c051",
        "Field labels",
        fields,
        "Associate each field with a visible label and review instructions in the rendered form.",
    );
    let levels: Vec<_> = select("h1,h2,h3,h4,h5,h6")
        .iter()
        .map(|n| n.value().name().as_bytes()[1])
        .collect();
    let gaps = levels
        .windows(2)
        .filter(|pair| pair[1] > pair[0] + 1)
        .count();
    hint(
        "c053",
        "Heading outline",
        gaps + usize::from(levels.iter().filter(|&&n| n == b'1').count() != 1),
        "Review the main heading and skipped heading levels.",
    );
    hint(
        "c054",
        "Main landmark",
        usize::from(select("main:not([hidden]),[role=main]:not([hidden])").len() != 1),
        "Verify one visible main region and distinguish repeated navigation landmarks.",
    );
    let attrs = [
        "aria-controls",
        "aria-describedby",
        "aria-errormessage",
        "aria-labelledby",
    ];
    let unresolved =
        select("[aria-controls],[aria-describedby],[aria-errormessage],[aria-labelledby]")
            .iter()
            .filter(|n| {
                attrs
                    .iter()
                    .filter_map(|a| n.value().attr(a))
                    .any(|s| !nonempty(s) || s.split_ascii_whitespace().any(|id| !ids.contains(id)))
            })
            .count();
    hint(
        "c055",
        "ARIA references",
        unresolved,
        "Verify referenced IDs exist when controls render. Check dynamic targets manually.",
    );
    let images = select("img");
    let alternatives = images
        .iter()
        .filter_map(|e| e.value().attr("alt"))
        .filter(|alt| {
            let name = alt.trim().to_ascii_lowercase();
            [".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif", ".svg"]
                .iter()
                .any(|ext| name.ends_with(ext))
        })
        .count();
    hint(
        "c059",
        "Filename-like image text",
        alternatives,
        "Replace filenames with useful alternative text and check decorative intent.",
    );
    let tables = select("table:not([role=presentation]):not([role=none])")
        .iter()
        .filter(|table| {
            !table
                .descendent_elements()
                .any(|el| el.value().name() == "th")
        })
        .count();
    hint(
        "c060",
        "Table header markup",
        tables,
        "Add header cells to data tables. Check every row and column association.",
    );
    let videos = select("video")
        .iter()
        .filter(|video| {
            !video.child_elements().any(|t| {
                let v = t.value();
                v.name() == "track"
                    && v.attr("kind")
                        .is_some_and(|s| s.eq_ignore_ascii_case("captions"))
                    && v.attr("src").is_some_and(nonempty)
            })
        })
        .count();
    hint(
        "c061",
        "Caption declarations",
        videos,
        "Check for spoken content and usable caption tracks during playback.",
    );
    let missing_sizes = images
        .iter()
        .filter(|n| {
            !["width", "height"].iter().all(|attr| {
                n.value()
                    .attr(attr)
                    .and_then(|s| s.parse::<u32>().ok())
                    .is_some_and(|v| v > 0)
            })
        })
        .count();
    hint(
        "c073",
        "Reserved image space",
        missing_sizes,
        "Specify intrinsic image dimensions or reserve space with CSS. Verify layout shifts separately.",
    );
    for row in &mut hints {
        let selector = match row.key {
            "c023" => "a[href^='#'],area[href^='#']",
            "c050" => "button,a[href],[role=button],[role=link]",
            "c051" => FIELDS,
            "c055" => "[aria-controls],[aria-describedby],[aria-errormessage],[aria-labelledby]",
            "c059" | "c073" => "img",
            "c060" => "table:not([role=presentation]):not([role=none])",
            "c061" => "video",
            _ => continue,
        };
        if row.status == "manual" && select(selector).is_empty() {
            row.status = "not_applicable";
            row.details =
                "No matching elements in the original HTML. Check the rendered build separately."
                    .into();
        }
    }
    hints
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn image_map_and_code_example() {
        let markup = r##"<code><span>{{ title }}</span></code><pre><b>translation missing</b></pre>
        <p id="a">Hello</p><a href="#a">A</a><map name="m"><area href="#absent"></map>"##;
        let checks = inspect(
            markup,
            &Url::parse("https://example.org/").unwrap(),
            &HeaderMap::new(),
        );
        assert!(
            checks
                .iter()
                .any(|c| c.key == "c023" && c.status == "warning")
        );
        assert!(
            checks
                .iter()
                .any(|c| c.key == "c034" && c.status == "manual")
        );
    }
    #[test]
    fn distinguishes_indexing_directives_from_parameters() {
        let rows = inspect(
            r#"<meta property="robots" content="noindex">"#,
            &Url::parse("https://example.org/").unwrap(),
            &HeaderMap::new(),
        );
        assert_eq!(
            rows.iter()
                .find(|r| r.key == "c002")
                .unwrap()
                .evidence
                .as_deref(),
            Some("unrestricted")
        );
        for (rule, wanted) in [
            ("max-image-preview:none", "unrestricted"),
            ("noindex,follow", "excluded"),
            ("none", "excluded"),
            ("googlebot: noindex", "scoped"),
            ("unavailable_after: 01 Jan 2000", "scoped"),
        ] {
            let mut headers = HeaderMap::new();
            headers.insert("x-robots-tag", rule.parse().unwrap());
            let rows = inspect(
                "<title>Page</title>",
                &Url::parse("https://example.org/").unwrap(),
                &headers,
            );
            assert_eq!(
                rows.iter()
                    .find(|r| r.key == "c002")
                    .unwrap()
                    .evidence
                    .as_deref(),
                Some(wanted)
            );
        }
    }

    #[test]
    fn supports_multiple_schema_types() {
        let page = Url::parse("https://example.org/").unwrap();
        let markup = r#"<script type="application/ld+json">{"@type":["WebApplication","SoftwareApplication"]}</script>"#;
        assert!(
            inspect(markup, &page, &HeaderMap::new())
                .iter()
                .any(|r| r.key == "c011" && r.status == "pass")
        );
    }
    #[test]
    fn duplicate_empty_card_type_is_ambiguous() {
        let valid = "<meta name='twitter:card' content='summary'>";
        let empty = "<meta name='twitter:card' content=''>";
        let fields = "<meta name='twitter:title' content='Title'><meta name='twitter:description' content='Info'><meta name='twitter:image' content='https://example.org/image'>";
        for (markup, wanted) in [
            (format!("{valid}{empty}"), "warning"),
            (format!("{empty}{valid}"), "warning"),
            (valid.to_string(), "pass"),
        ] {
            let checks = inspect(
                &format!("{markup}{fields}"),
                &Url::parse("https://example.org/").unwrap(),
                &HeaderMap::new(),
            );
            assert!(checks.iter().any(|c| c.key == "c009" && c.status == wanted));
        }
    }
    #[test]
    fn labels_must_match_and_have_text() {
        let url = Url::parse("https://example.org/").unwrap();
        for (markup, wanted) in [
            ("<label for=''>Name</label><input>", "warning"),
            ("<label for=other>Name<input></label>", "warning"),
            ("<label><input></label>", "warning"),
            (
                "<label><select><option>First</option></select></label>",
                "warning",
            ),
            ("<label>Name<input></label>", "manual"),
            ("<label for=q>Name</label><input id=q>", "manual"),
        ] {
            assert!(
                inspect(markup, &url, &HeaderMap::new())
                    .iter()
                    .any(|c| c.key == "c051" && c.status == wanted),
                "{markup}"
            );
        }
    }
    #[test]
    fn special_fragments_are_not_reported_as_missing_ids() {
        let markup = r##"<a name="legacy"></a><a href="#legacy">Old</a>
        <a href="#Top">Back</a><a href="#section:~:text=Example">Text</a>"##;
        let checks = inspect(
            markup,
            &Url::parse("https://example.org/").unwrap(),
            &HeaderMap::new(),
        );
        assert!(
            checks
                .iter()
                .any(|c| c.key == "c023" && c.status == "manual")
        );
    }
    #[test]
    fn skips_extended_review_for_deep_documents() {
        let checks = inspect(
            &"<div>".repeat(150),
            &Url::parse("https://example.org/").unwrap(),
            &HeaderMap::new(),
        );
        let simple = inspect(
            "<div>",
            &Url::parse("https://example.org/").unwrap(),
            &HeaderMap::new(),
        );
        assert_eq!(checks.len(), simple.len());
        assert_eq!(
            checks.iter().filter(|c| c.status == "unavailable").count(),
            12
        );
        assert!(
            simple
                .iter()
                .all(|row| checks.iter().any(|c| c.key == row.key))
        );
    }
    #[test]
    fn static_hints_do_not_claim_rendered_success_or_disclose_values() {
        let source = r##"<html><title>Page not found</title><body><main>
        <h1>One</h1><h3>Gap</h3><span>{{ account.title }}</span>
        <a href="#private-id">Read</a><button aria-controls="private-id"></button>
        <input id="private-id-2"><img alt="private-id.png"><video></video>
        <table><tr><td>private-id</td></tr></table></main><main></main></body></html>"##;
        let page = Url::parse("https://example.org/").unwrap();
        let checks = inspect(source, &page, &HeaderMap::new());
        for id in [
            "c009", "c023", "c030", "c034", "c050", "c051", "c053", "c054", "c055", "c059", "c060",
            "c061", "c073",
        ] {
            assert!(
                checks.iter().any(|r| r.key == id && r.status == "warning"),
                "{id}"
            );
        }
        assert!(
            !serde_json::to_string(&checks)
                .unwrap()
                .contains("private-id")
        );
        let repaired = r##"<title>My page</title><main><h1 id="note">Note</h1><a href="#note">Read</a>
        <label for="draft">Write</label><input id="draft"><img alt="" width="32" height="32">
        <button aria-controls="note">Add</button><video><track kind="captions" src="caption.vtt"></video>
        <table><tr><th>Title</th></tr></table></main>"##;
        for row in inspect(repaired, &page, &HeaderMap::new()) {
            if matches!(
                row.key,
                "c023"
                    | "c030"
                    | "c034"
                    | "c050"
                    | "c051"
                    | "c053"
                    | "c054"
                    | "c055"
                    | "c059"
                    | "c060"
                    | "c061"
                    | "c073"
            ) {
                assert_eq!(row.status, "manual", "{}", row.key);
            }
        }
    }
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
            "<meta name=viewport content='initial-scale=2, maximum-scale=2'>",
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
        <script type="application/ld+json">{"@graph":[null]}</script>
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
            ("viewport", "warning"),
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

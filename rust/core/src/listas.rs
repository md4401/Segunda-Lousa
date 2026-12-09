use serde::Serialize;
use url::Url;

#[derive(Serialize)]
pub struct Link { pub label: String, pub url: String }

/// "Texto | https://…" por linha → links válidos (só http/https).
pub fn ler_links(txt: &str) -> Vec<Link> {
    txt.split('\n').map(str::trim).filter(|l| !l.is_empty()).take(10).filter_map(|l| {
        let (a, b) = if l.contains('|') { let mut s = l.split('|').map(str::trim); (s.next().unwrap_or(""), s.next().unwrap_or("")) } else { (l, l) };
        let u = Url::parse(b).ok()?;
        if u.scheme() != "http" && u.scheme() != "https" { return None; }
        let label: String = (if a.is_empty() { b } else { a }).chars().take(80).collect();
        Some(Link { label, url: u.to_string() })
    }).collect()
}

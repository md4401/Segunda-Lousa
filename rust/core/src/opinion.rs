//! Parecer descritivo por modelo (sem IA). Não inventa fatos: só usa o que foi registrado.
use crate::js::{num_str, round};
use serde::Deserialize;

#[derive(Deserialize)]
pub struct Tag { pub id: String, pub tone: String, pub phrase: String }
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Input { pub name: String, pub period_label: String, pub tags: Vec<String>, pub notes: Vec<String>, pub attendance_pct: Option<f64>, pub average: Option<f64> }

fn n1(v: f64) -> String { num_str(round(v * 10.0) / 10.0).replace('.', ",") }
fn join(l: &[String]) -> String {
    match l.len() { 0 => String::new(), 1 => l[0].clone(), n => format!("{} e {}", l[..n - 1].join(", "), l[n - 1]) }
}

pub fn template_opinion(i: &Input, tags: &[Tag]) -> Option<String> {
    let first = i.name.split(' ').next().unwrap_or("");
    let mut uniq: Vec<&String> = vec![];
    for t in &i.tags { if !uniq.contains(&t) { uniq.push(t); } }
    let pick = |tone: &str| -> Vec<String> { uniq.iter().filter_map(|id| tags.iter().find(|t| &t.id == *id)).filter(|t| t.tone == tone).map(|t| t.phrase.clone()).collect() };
    let (pos, att) = (pick("pos"), pick("att"));
    if pos.is_empty() && att.is_empty() && !i.notes.iter().any(|n| !n.trim().is_empty()) { return None; }
    let mut parts: Vec<String> = vec![];
    if !pos.is_empty() { parts.push(format!("Em {}, {first} {}.", i.period_label, join(&pos))); }
    if !att.is_empty() {
        let pre = if !pos.is_empty() { "Por outro lado, ".to_string() } else { format!("Em {}, ", i.period_label) };
        parts.push(format!("{pre}{first} {}.", join(&att)));
    }
    let mut nums = vec![];
    if let Some(a) = i.attendance_pct { nums.push(format!("frequência de {}%", n1(a))); }
    if let Some(m) = i.average { nums.push(format!("média {}", n1(m))); }
    if !nums.is_empty() { parts.push(format!("No período, registrou {}.", join(&nums))); }
    let extra: Vec<String> = i.notes.iter().map(|n| n.trim()).filter(|n| !n.is_empty()).map(|n| n.trim_end_matches(|c: char| c == '.' || c.is_whitespace()).to_string()).collect();
    if !extra.is_empty() { parts.push(format!("Registros do professor: {}.", extra.join("; "))); }
    parts.push(if !att.is_empty() { format!("Recomenda-se acompanhamento próximo e diálogo com a família para apoiar o desenvolvimento de {first}.") } else { format!("Sugere-se manter o incentivo para que {first} continue avançando.") });
    Some(parts.join(" "))
}

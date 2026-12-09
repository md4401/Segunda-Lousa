//! Checagem de qualidade das questões extraídas de PDFs.
use crate::js::len16;
use regex::Regex;
use serde::Deserialize;
use std::sync::OnceLock;
use unicode_normalization::UnicodeNormalization;

#[derive(Deserialize)]
pub struct Alt { pub key: String, pub text: String }
#[derive(Deserialize)]
pub struct Questao { pub statement: Option<String>, #[serde(default)] pub alternatives: Vec<Alt>, pub answer: Option<String>, pub origin: Option<String> }

fn cabecalho() -> &'static Regex {
    static R: OnceLock<Regex> = OnceLock::new();
    R.get_or_init(|| Regex::new(r"(?i)#{3,}|Concurso Vestibular|\{\s*\d{1,3}\s*\}|P[áa]gina\s+\d+\s+de\s+\d+|\bPROVA\s+V\d\b").unwrap())
}

pub fn problemas_da_questao(q: &Questao) -> Vec<&'static str> {
    let mut out = vec![];
    let st = q.statement.as_deref().unwrap_or("");
    let alts = &q.alternatives;
    let extraida = q.origin.as_deref().map_or(true, |o| o.is_empty() || o == "banco");
    if alts.len() < 2 { out.push("poucas-alternativas"); }
    if cabecalho().is_match(st) || alts.iter().any(|a| cabecalho().is_match(&a.text)) { out.push("cabecalho-de-pagina"); }
    if st.contains('\u{FFFD}') || alts.iter().any(|a| a.text.contains('\u{FFFD}')) { out.push("glifo-quebrado"); }
    if extraida && len16(st.trim()) < 25 { out.push("enunciado-curto"); }
    if extraida && len16(st) > 3800 { out.push("enunciado-longo"); }
    if alts.iter().any(|a| a.text.trim().is_empty()) { out.push("alternativa-vazia"); }
    if extraida && alts.iter().any(|a| len16(&a.text) > 700) { out.push("alternativa-gigante"); }
    let textos: Vec<String> = alts.iter().map(|a| a.text.split_whitespace().collect::<Vec<_>>().join(" ").to_lowercase()).filter(|t| !t.is_empty()).collect();
    let mut uniq = textos.clone(); uniq.sort(); uniq.dedup();
    if uniq.len() < textos.len() { out.push("alternativas-duplicadas"); }
    if q.answer.as_deref().map_or(true, |a| a.is_empty() || !alts.iter().any(|x| x.key == a)) { out.push("gabarito-invalido"); }
    out
}

fn n(s: &str) -> String {
    let nfd: String = s.nfd().filter(|c| !('\u{0300}'..='\u{036F}').contains(c)).collect::<String>().to_lowercase();
    let mut out = String::new(); let mut sep = false;
    for c in nfd.chars() {
        if c.is_ascii_lowercase() || c.is_ascii_digit() { if sep && !out.is_empty() { out.push(' '); } sep = false; out.push(c); } else { sep = true; }
    }
    out
}
fn take16(s: &str, k: usize) -> String { let v: Vec<u16> = s.encode_utf16().take(k).collect(); String::from_utf16_lossy(&v) }

/// Impressão digital do enunciado + alternativas, para achar duplicatas.
pub fn impressao_digital(statement: Option<&str>, alts: &[Alt]) -> String {
    let a: Vec<String> = alts.iter().map(|a| take16(&n(&a.text), 60)).collect();
    format!("{}|{}", take16(&n(statement.unwrap_or("")), 400), a.join("|"))
}

//! Leitura do Censo Escolar (Inep) para o catálogo de escolas.
use crate::js::{len16, strip_accents_lower};
use regex::Regex;
use serde::Serialize;
use std::collections::HashMap;

const LOWER: &[&str] = &["de", "da", "do", "das", "dos", "e", "a", "o", "em", "na", "no", "para", "com"];
const ACRONYMS: &[&str] = &["emef", "emei", "emeief", "emefm", "eefm", "eeefm", "eefmti", "ee", "em", "ef", "ei", "ce", "cef", "cei", "cemei", "ceu", "ciep", "etec", "fatec", "sesi", "senai", "senac", "if", "ifsp", "ifpr", "ifmg", "ufsc", "ufmg", "usp", "ue", "ec", "ie", "cmei", "cmef", "cmeb", "emeb", "emeif", "eeb", "eeef", "eem", "eemti", "cetec", "ceja", "eja", "cp", "cpii", "ii", "iii", "iv", "vi", "vii", "viii", "ix", "xi", "xii", "xiii", "xv", "xx", "xxi", "xxiii", "cnec", "apae", "ltda", "me", "epp", "s/a"];

fn upper_first(w: &str) -> String {
    let mut c = w.chars();
    match c.next() { Some(f) => f.to_uppercase().collect::<String>() + c.as_str(), None => String::new() }
}

/// "COLEGIO SAO JOAO BATISTA" → "Colegio Sao Joao Batista".
pub fn title_case(s: &str) -> String {
    // tokens: sequências de espaço, "-" ou "/" isolados, e palavras (como o split com captura do JS)
    let mut toks: Vec<(u8, String)> = vec![];
    for c in s.to_lowercase().chars() {
        let k = if c.is_whitespace() { 1u8 } else if c == '-' || c == '/' { 3 } else { 2 };
        match toks.last_mut() { Some((lk, t)) if *lk == k && k != 3 => t.push(c), _ => toks.push((k, c.to_string())) }
    }
    toks.iter().enumerate().map(|(i, (k, t))| {
        if *k != 2 { return t.clone(); }
        if i > 0 && LOWER.contains(&t.as_str()) { t.clone() }
        else if ACRONYMS.contains(&t.as_str()) { t.to_uppercase() }
        else { upper_first(t) }
    }).collect()
}

pub fn dependencia(c: &str) -> Option<&'static str> { match c { "1" => Some("Federal"), "2" => Some("Estadual"), "3" => Some("Municipal"), "4" => Some("Privada"), _ => None } }
pub const REQUIRED: [&str; 4] = ["CO_ENTIDADE", "NO_ENTIDADE", "SG_UF", "NO_MUNICIPIO"];
pub fn missing_columns(headers: &[String]) -> Vec<&'static str> { REQUIRED.iter().copied().filter(|c| !headers.iter().any(|h| h == c)).collect() }

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SchoolRow { pub inep_code: String, pub name: String, pub name_norm: String, pub city: String, pub city_norm: String, pub uf: String, pub neighborhood: Option<String>, pub dependency: Option<&'static str> }

pub fn to_school(r: &HashMap<String, String>) -> Option<SchoolRow> {
    let g = |k: &str| r.get(k).map(String::as_str);
    let code = g("CO_ENTIDADE").unwrap_or("").trim();
    if !Regex::new(r"^\d{6,10}$").unwrap().is_match(code) { return None; }
    if let Some(s) = g("TP_SITUACAO_FUNCIONAMENTO") { if s.trim() != "1" { return None; } }
    let has_level = r.contains_key("IN_FUND_AF") || r.contains_key("IN_MED");
    if has_level && g("IN_FUND_AF").map(str::trim) != Some("1") && g("IN_MED").map(str::trim) != Some("1") { return None; }
    let name = title_case(&g("NO_ENTIDADE").unwrap_or("").trim().split_whitespace().collect::<Vec<_>>().join(" "));
    let city = title_case(g("NO_MUNICIPIO").unwrap_or("").trim());
    let uf = g("SG_UF").unwrap_or("").trim().to_uppercase();
    if len16(&name) < 3 || city.is_empty() || uf.chars().count() != 2 || !uf.chars().all(|c| c.is_ascii_uppercase()) { return None; }
    let nb = g("NO_BAIRRO").unwrap_or("").trim();
    Some(SchoolRow {
        inep_code: code.into(), name_norm: strip_accents_lower(&name), name, city_norm: strip_accents_lower(&city), city, uf,
        neighborhood: if nb.is_empty() { None } else { Some(title_case(nb)) },
        dependency: dependencia(g("TP_DEPENDENCIA").unwrap_or("").trim()),
    })
}

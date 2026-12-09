//! Busca do banco de questões: sem acento, por frase, por palavras e por assuntos relacionados.
use crate::js::strip_accents_lower;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::sync::OnceLock;

pub fn norm(s: &str) -> String {
    let t = strip_accents_lower(s);
    let mut out = String::with_capacity(t.len());
    let mut sep = true; // evita espaço inicial; o final é aparado depois
    for c in t.chars() {
        if c.is_ascii_lowercase() || c.is_ascii_digit() { out.push(c); sep = false; }
        else if !sep { out.push(' '); sep = true; }
    }
    out.trim_end().to_string()
}

#[derive(Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Entity {
    pub id: String, pub label: String, pub names: Vec<String>, pub related: Vec<String>,
    #[serde(default)] pub names_n: Vec<String>,
    #[serde(default)] pub related_n: Vec<String>,
}

const ENTIDADES: &str = include_str!("../data/entities.json");
const TOPIC_IDS: &str = include_str!("../data/topicIds.json");

fn entities() -> &'static Vec<Entity> {
    static E: OnceLock<Vec<Entity>> = OnceLock::new();
    E.get_or_init(|| {
        let mut v: Vec<Entity> = serde_json::from_str(ENTIDADES).expect("entities.json");
        for e in &mut v { e.names_n = e.names.iter().map(|n| norm(n)).collect(); e.related_n = e.related.iter().map(|n| norm(n)).collect(); }
        v
    })
}
fn ids_topicos() -> &'static HashSet<String> {
    static S: OnceLock<HashSet<String>> = OnceLock::new();
    S.get_or_init(|| serde_json::from_str::<Vec<String>>(TOPIC_IDS).expect("topicIds.json").into_iter().collect())
}
const STOP: &[&str] = &["de", "da", "do", "das", "dos", "a", "o", "as", "os", "e", "em", "no", "na", "um", "uma", "que", "sobre", "com", "para", "por"];

#[derive(Deserialize, Serialize)]
pub struct Parsed { pub raw: String, pub entities: Vec<Entity>, pub tokens: Vec<String>, pub phrase: String }

pub fn parse_query(q: &str) -> Parsed {
    let phrase = norm(q);
    let ents: Vec<Entity> = entities().iter().filter(|e| e.names_n.iter().any(|n| phrase.contains(n.as_str()))).cloned().collect();
    let covered: Vec<&str> = ents.iter().flat_map(|e| e.names_n.iter().flat_map(|n| n.split(' '))).collect();
    let tokens = phrase.split(' ').filter(|t| !t.is_empty() && !STOP.contains(t) && !covered.contains(t)).map(String::from).collect();
    Parsed { raw: q.to_string(), entities: ents, tokens, phrase }
}

#[derive(Deserialize)]
pub struct Alt { pub text: String }
#[derive(Deserialize)]
pub struct Doc {
    pub title: String, pub statement: Option<String>, #[serde(default)] pub alternatives: Option<Vec<Alt>>,
    pub institution: String, pub exam: String, pub year: f64, pub extra: Option<String>,
}
#[derive(Serialize, Clone, PartialEq)]
pub struct Reason { pub kind: &'static str, pub text: String }
#[derive(Serialize)]
pub struct Match { pub score: f64, pub reasons: Vec<Reason>, pub terms: Vec<String> }

/// Singular/plural simples do português: "funções"→"funcoes"↔"funcao", "raízes"↔"raiz".
pub fn variantes(t: &str) -> Vec<String> {
    let mut v = vec![t.to_string()];
    let mut add = |s: String| if !v.contains(&s) { v.push(s) };
    let len = t.encode_utf16().count();
    let cut = |n: usize| t[..t.len() - n].to_string();
    if t.ends_with("oes") || t.ends_with("aes") { add(format!("{}ao", cut(3))); }
    else if t.ends_with("ais") { add(format!("{}al", cut(3))); }
    else if t.ends_with("eis") { add(format!("{}el", cut(3))); }
    else if t.ends_with("ores") || t.ends_with("izes") || t.ends_with("ares") { add(cut(2)); }
    else if t.ends_with('s') && len > 3 { add(cut(1)); }
    else if t.ends_with("ao") { add(format!("{}oes", cut(2))); }
    else if len > 3 && !t.ends_with('s') { add(format!("{t}s")); }
    v
}

fn has(hay: &str, needle: &str) -> bool { needle.encode_utf16().count() > 1 && format!(" {hay} ").contains(&format!(" {needle} ")) }

fn year_str(y: f64) -> String { format!("{y}") }

pub fn search_norm_of(d: &Doc) -> String {
    let alts = d.alternatives.as_ref().map(|a| a.iter().map(|x| x.text.as_str()).collect::<Vec<_>>().join(" ")).unwrap_or_default();
    norm(&format!("{} {} {} {} {} {} {}", d.title, d.statement.as_deref().unwrap_or(""), alts, d.institution, d.exam, year_str(d.year), d.extra.as_deref().unwrap_or("")))
}

pub fn score_doc(d: &Doc, p: &Parsed) -> Match {
    let title = norm(&d.title);
    let alts = d.alternatives.as_ref().map(|a| a.iter().map(|x| x.text.as_str()).collect::<Vec<_>>().join(" ")).unwrap_or_default();
    let body = norm(&format!("{} {}", d.statement.as_deref().unwrap_or(""), alts));
    let meta = norm(&format!("{} {} {} {}", d.institution, d.exam, year_str(d.year), d.extra.as_deref().unwrap_or("")));
    let all = format!("{title} {body} {meta}");
    let mut score = 0.0;
    let mut reasons: Vec<Reason> = vec![];
    let mut terms: Vec<String> = vec![];
    for e in &p.entities {
        if let Some(direct) = e.names_n.iter().find(|n| has(&all, n)) {
            score += if title.contains(direct.as_str()) { 14.0 } else { 10.0 };
            reasons.push(Reason { kind: "cita", text: e.label.clone() });
            terms.push(direct.clone());
        }
        for (i, r) in e.related_n.iter().enumerate() {
            if has(&all, r) { score += 3.0; reasons.push(Reason { kind: "relacionada", text: e.related[i].clone() }); terms.push(r.clone()); }
        }
    }
    for t in &p.tokens {
        let vs = variantes(t);
        let tv = vs.iter().find(|x| has(&title, x));
        let bv = vs.iter().find(|x| has(&body, x) || has(&meta, x));
        if let Some(tv) = tv { score += 4.0; terms.push(tv.clone()); reasons.push(Reason { kind: "palavra", text: t.clone() }); }
        else if let Some(bv) = bv { score += 2.0; terms.push(bv.clone()); reasons.push(Reason { kind: "palavra", text: t.clone() }); }
        else if t.encode_utf16().count() > 4 && vs.iter().any(|x| all.contains(x.as_str())) { score += 1.0; terms.push(t.clone()); }
    }
    let todos_topicos = p.entities.iter().all(|e| ids_topicos().contains(&e.id));
    if todos_topicos && !p.tokens.is_empty() && !p.tokens.iter().all(|t| variantes(t).iter().any(|x| all.contains(x.as_str()))) {
        return Match { score: 0.0, reasons: vec![], terms: vec![] };
    }
    let mut ded: Vec<Reason> = vec![];
    for r in reasons { if !ded.contains(&r) { ded.push(r); } }
    ded.truncate(6);
    let mut uniq: Vec<String> = vec![];
    for t in terms { if !uniq.contains(&t) { uniq.push(t); } }
    Match { score, reasons: ded, terms: uniq }
}

#[derive(Serialize, PartialEq, Debug)]
pub struct Piece { pub t: String, pub hit: bool }

fn is_word(c: char) -> bool { c.is_ascii_alphanumeric() || ('\u{00C0}'..='\u{00FF}').contains(&c) }
fn has_word(s: &str) -> bool { s.chars().any(is_word) }

/// Divide o texto em trechos, marcando os que contêm algum termo (comparando sem acento).
pub fn highlight(text: &str, terms: &[String]) -> Vec<Piece> {
    if terms.is_empty() || text.is_empty() { return vec![Piece { t: text.to_string(), hit: false }]; }
    let mut words: Vec<String> = vec![];
    let mut cur = String::new(); let mut cur_w: Option<bool> = None;
    for c in text.chars() {
        let w = is_word(c);
        if cur_w == Some(w) { cur.push(c); } else { if cur_w.is_some() { words.push(std::mem::take(&mut cur)); } cur.push(c); cur_w = Some(w); }
    }
    if cur_w.is_some() { words.push(cur); }
    let nw: Vec<String> = words.iter().map(|w| norm(w)).collect();
    let mut multi: Vec<&String> = terms.iter().filter(|t| t.contains(' ')).collect();
    multi.sort_by_key(|m| std::cmp::Reverse(m.split(' ').count()));
    let mut out: Vec<Piece> = vec![];
    let mut i = 0;
    while i < words.len() {
        let mut matched = 0;
        for m in &multi {
            let n = m.split(' ').count();
            let end = (i + n * 2 - 1).min(words.len());
            let win = &words[i..end];
            let slice: Vec<&str> = win.iter().filter(|w| has_word(w)).map(|s| s.as_str()).collect();
            if slice.len() == n && has_word(&words[i]) && norm(&slice.join(" ")) == **m { matched = win.len(); break; }
        }
        if matched == 0 && !nw[i].is_empty() && terms.iter().any(|t| !t.contains(' ') && nw[i] == *t) { matched = 1; }
        if matched > 0 { out.push(Piece { t: words[i..i + matched].concat(), hit: true }); i += matched; }
        else {
            match out.last_mut() { Some(l) if !l.hit => l.t.push_str(&words[i]), _ => out.push(Piece { t: words[i].clone(), hit: false }) }
            i += 1;
        }
    }
    out
}

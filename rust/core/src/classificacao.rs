//! Tema e série indicada de cada questão do banco. Regras determinísticas (sem IA).
use crate::search::norm;
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;

#[derive(Deserialize)]
struct Tema { nome: String, subject: String, kw: Vec<String>, series: Vec<String> }

fn temas() -> &'static Vec<Tema> {
    static T: OnceLock<Vec<Tema>> = OnceLock::new();
    T.get_or_init(|| serde_json::from_str(include_str!("../data/temas.json")).expect("temas.json"))
}
fn has(hay: &str, kw: &str) -> bool {
    let h = format!(" {hay} ");
    if kw.encode_utf16().count() < 5 { h.contains(&format!(" {kw} ")) } else { h.contains(kw) }
}

#[derive(Deserialize)]
pub struct Alt { pub text: String }
#[derive(Deserialize)]
pub struct Questao { pub subject: String, pub title: Option<String>, pub statement: Option<String>, pub alternatives: Option<Vec<Alt>> }
#[derive(Serialize)]
pub struct Classif { pub tema: String, pub subject: String, pub series: Vec<String>, pub confianca: &'static str }

pub fn classificar(q: &Questao) -> Classif {
    let head = norm(&format!("{} {}", q.title.as_deref().unwrap_or(""), q.statement.as_deref().unwrap_or("")));
    let alts = norm(&q.alternatives.as_ref().map(|a| a.iter().map(|x| x.text.as_str()).collect::<Vec<_>>().join(" ")).unwrap_or_default());
    let livre = q.subject == "interdisciplinar" || q.subject == "ciencias";
    let mut best: Option<(&Tema, i32)> = None;
    for t in temas() {
        let par = (q.subject == "lingua-portuguesa" && t.subject == "literatura") || (q.subject == "literatura" && t.subject == "lingua-portuguesa");
        if !livre && t.subject != q.subject && !par { continue; }
        let mut s = 0;
        for k in &t.kw { if has(&head, k) { s += 2 } else if has(&alts, k) { s += 1 } }
        if s > 0 && best.map_or(true, |(_, b)| s > b) { best = Some((t, s)); }
    }
    if let Some((t, s)) = best { if s >= 2 {
        return Classif { tema: t.nome.clone(), subject: if livre { t.subject.clone() } else { q.subject.clone() }, series: t.series.clone(), confianca: if s >= 4 { "alta" } else { "baixa" } };
    } }
    Classif { tema: "Geral".into(), subject: q.subject.clone(), series: ["em1", "em2", "em3"].map(String::from).to_vec(), confianca: "baixa" }
}

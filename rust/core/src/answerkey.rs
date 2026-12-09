use crate::js::{len16, number};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Serialize, Clone, Debug)]
pub struct Criterion { pub name: String, pub points: f64 }

#[derive(Serialize, Debug)]
#[serde(untagged)]
pub enum ParsedKey { Ok { key: Vec<String>, points: Vec<f64>, rubrics: BTreeMap<usize, Vec<Criterion>> }, Err { error: String } }

/// Gabarito externo: "A,C,B,D(Conclusão=1;Justificativa=2),E". Discursivas usam critérios com pontos explícitos.
pub fn parse_answer_key(input: &str, total: f64) -> ParsedKey {
    let err = |m: String| ParsedKey::Err { error: m };
    let mut tokens: Vec<String> = vec![];
    let (mut depth, mut cur) = (0i32, String::new());
    for ch in input.chars() {
        if ch == '(' { depth += 1; }
        if ch == ')' { depth -= 1; }
        if (ch == ',' || ch == ';' || ch == '\n') && depth == 0 {
            if !cur.trim().is_empty() { tokens.push(cur.trim().to_string()); }
            cur.clear();
        } else { cur.push(ch); }
    }
    if !cur.trim().is_empty() { tokens.push(cur.trim().to_string()); }
    if tokens.is_empty() { return err("Informe o gabarito (ex.: A,C,B,E).".into()); }
    let mut key: Vec<String> = vec![];
    let mut rubrics: BTreeMap<usize, Vec<Criterion>> = BTreeMap::new();
    for (i, t) in tokens.iter().enumerate() {
        if t.chars().count() == 1 && matches!(t.chars().next().unwrap().to_ascii_uppercase(), 'A'..='E') {
            key.push(t.to_uppercase()); continue;
        }
        let inner = (t.starts_with('D') || t.starts_with('d')) && t.ends_with(')') && t.len() >= 4 && t[1..].starts_with('(');
        if inner {
            let body = &t[2..t.len() - 1];
            let mut crit = vec![];
            for part in body.split(';') {
                let mut sp = part.split('=');
                let name = sp.next().unwrap_or("");
                let pts = sp.next().unwrap_or("");
                let v = number(&pts.replace(',', "."));
                if name.trim().is_empty() || !v.is_finite() || v <= 0.0 {
                    return err(format!("Critério inválido em “{t}”. Use D(Critério=pontos;Outro=pontos)."));
                }
                crit.push(Criterion { name: name.trim().to_string(), points: v });
            }
            key.push("*".into()); rubrics.insert(i, crit); continue;
        }
        return err(format!("Item {}: “{t}” inválido. Use A–E ou D(Critério=pontos).", i + 1));
    }
    let d_sum: f64 = crate::js::sum(rubrics.values().map(|r| crate::js::sum(r.iter().map(|c| c.points))));
    let n_obj = key.iter().filter(|k| *k != "*").count() as f64;
    if d_sum > total + 1e-9 { return err("A soma dos critérios das discursivas excede o total da prova.".into()); }
    let each = if n_obj > 0.0 { (((total - d_sum) / n_obj) * 100.0).floor() / 100.0 } else { 0.0 };
    let points = key.iter().enumerate().map(|(i, k)| if k == "*" { crate::js::sum(rubrics[&i].iter().map(|c| c.points)) } else { each }).collect();
    ParsedKey::Ok { key, points, rubrics }
}

#[derive(Deserialize)]
pub struct ScoreInput { pub key: String, pub points: f64, pub value: Option<String>, pub status: String }
#[derive(Serialize, PartialEq, Debug)]
pub struct Score { pub points: Option<f64>, pub status: &'static str }

/// Pontuação de uma resposta objetiva; discursivas usam o valor numérico lançado pelo professor.
pub fn score_response(i: &ScoreInput) -> Score {
    if i.status == "pending" { return Score { points: None, status: "pending" }; }
    let v = i.value.as_deref();
    if i.key == "*" {
        let Some(v) = v.filter(|v| !v.is_empty()) else { return Score { points: None, status: "pending" } };
        let n = number(&v.replace(',', "."));
        if !n.is_finite() || n < 0.0 { return Score { points: None, status: "pending" }; }
        return Score { points: Some(n.min(i.points)), status: "answered" };
    }
    match v {
        None | Some("") | Some("-") => Score { points: Some(0.0), status: "blank" },
        Some(v) => Score { points: Some(if v.to_uppercase() == i.key { i.points } else { 0.0 }), status: "answered" },
    }
}

#[derive(Serialize)]
pub struct Normalized { pub value: String, #[serde(skip_serializing_if = "Option::is_none")] pub error: Option<String> }

pub fn normalize_response(raw: &str, key: &str) -> Normalized {
    let t = raw.trim().to_uppercase().replacen(',', ".", 1);
    let n = |value: &str, error: Option<&str>| Normalized { value: value.into(), error: error.map(String::from) };
    if key == "*" {
        if t.is_empty() { return n("", None); }
        let ok = { let mut p = t.splitn(2, '.'); let a = p.next().unwrap_or(""); let b = p.next();
            !a.is_empty() && a.bytes().all(|c| c.is_ascii_digit()) && b.map_or(true, |b| !b.is_empty() && b.bytes().all(|c| c.is_ascii_digit())) };
        if !ok { return n("", Some("Informe a pontuação numérica.")); }
        return n(&t, None);
    }
    if t.is_empty() || t == "-" || t == "X" { return n("-", None); }
    if len16(&t) != 1 || !matches!(t.as_bytes()[0], b'A'..=b'E') { return n("", Some("Use A–E ou - para em branco.")); }
    n(&t, None)
}

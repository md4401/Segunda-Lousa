//! Montagem de provas: integridade, escopo (regras 1–3 do PRD) e ranking (regra 4).
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Candidate {
    pub id: String, pub status: String, pub voided: bool, pub answer: Option<String>, pub statement: Option<String>,
    pub assessed: Vec<String>, pub prerequisites: Vec<String>, pub methods: Vec<String>,
    pub difficulty: f64, pub est_seconds: f64, pub institution: String, pub year: f64, pub stimulus_id: Option<String>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Scope { pub will_fall: Vec<String>, pub prerequisite: Vec<String>, pub not_taught: Vec<String>, pub confirm: Vec<String> }

pub enum Verdict { Ok(Vec<String>), Bad { code: &'static str, reason: &'static str, topics: Option<Vec<String>> } }
impl Verdict {
    pub fn to_json(&self) -> Value {
        match self {
            Verdict::Ok(m) => json!({ "ok": true, "matched": m }),
            Verdict::Bad { code, reason, topics } => {
                let mut v = json!({ "ok": false, "code": code, "reason": reason });
                if let Some(t) = topics { v["topics"] = json!(t); }
                v
            }
        }
    }
}
fn integ(code_reason: &'static str) -> Verdict { Verdict::Bad { code: "integrity", reason: code_reason, topics: None } }

pub fn check_integrity(q: &Candidate) -> Option<Verdict> {
    if q.status != "released" { return Some(integ("Questão não liberada para montagem.")); }
    if q.voided { return Some(integ("Questão anulada.")); }
    if q.answer.as_deref().map_or(true, str::is_empty) { return Some(integ("Sem gabarito verificado.")); }
    if q.statement.as_deref().map_or(true, str::is_empty) { return Some(integ("Enunciado indisponível.")); }
    None
}

pub fn evaluate(q: &Candidate, scope: &Scope) -> Verdict {
    if let Some(b) = check_integrity(q) { return b; }
    let taught: HashSet<&String> = scope.will_fall.iter().chain(scope.prerequisite.iter()).collect();
    let excluded: HashSet<&String> = scope.not_taught.iter().collect();
    let confirm: HashSet<&String> = scope.confirm.iter().collect();
    let needed: Vec<&String> = q.assessed.iter().chain(q.prerequisites.iter()).collect();
    let alt_in_scope = !q.methods.is_empty() && q.methods.iter().all(|m| taught.contains(m) && !excluded.contains(m));
    let owned = |v: Vec<&&String>| v.into_iter().map(|s| (**s).clone()).collect::<Vec<String>>();
    let hits_excluded = owned(needed.iter().filter(|s| excluded.contains(**s)).collect());
    if !hits_excluded.is_empty() && !alt_in_scope {
        return Verdict::Bad { code: "excluded", reason: "Exige conteúdo marcado como “Ainda não ensinei”.", topics: Some(hits_excluded) };
    }
    let hits_confirm = owned(needed.iter().filter(|s| confirm.contains(**s)).collect());
    if !hits_confirm.is_empty() {
        return Verdict::Bad { code: "needs_confirmation", reason: "Depende de conteúdo que precisa de confirmação.", topics: Some(hits_confirm) };
    }
    let outside = owned(needed.iter().filter(|s| !taught.contains(**s) && !excluded.contains(**s)).collect());
    if !outside.is_empty() {
        return Verdict::Bad { code: "out_of_scope", reason: "Exige conhecimento fora do escopo confirmado.", topics: Some(outside) };
    }
    if !q.assessed.iter().any(|s| scope.will_fall.contains(s)) && !(alt_in_scope && !hits_excluded.is_empty()) {
        return Verdict::Bad { code: "out_of_scope", reason: "Não avalia nenhum conteúdo que vai cair nesta prova.", topics: Some(q.assessed.clone()) };
    }
    Verdict::Ok(q.assessed.iter().filter(|s| scope.will_fall.contains(s)).cloned().collect())
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Filters { pub institutions: Option<Vec<String>>, pub year_from: Option<f64>, pub year_to: Option<f64>, pub difficulty: Option<Vec<f64>> }
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RankOptions {
    pub wanted: usize, pub duration_min: f64, pub filters: Option<Filters>,
    pub exclude_ids: Option<Vec<String>>, pub preferred_institutions: Option<Vec<String>>,
}
#[derive(Serialize)]
pub struct Pick { pub id: String, pub reason: String, pub matched: Vec<String> }
#[derive(Serialize)]
pub struct Rejected { pub id: String, pub code: &'static str, pub reason: &'static str }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SelectionResult { pub picks: Vec<Pick>, pub found: usize, pub wanted: usize, pub uncovered: Vec<String>, pub estimated_minutes: f64, pub rejected: Vec<Rejected>, pub shortfall: bool }

pub fn select_questions(pool: &[Candidate], scope: &Scope, opt: &RankOptions) -> SelectionResult {
    let mut rejected = vec![];
    let mut eligible: Vec<(&Candidate, Vec<String>)> = vec![];
    let exclude: HashSet<&String> = opt.exclude_ids.iter().flatten().collect();
    let default_f = Filters::default();
    let f = opt.filters.as_ref().unwrap_or(&default_f);
    for q in pool {
        match evaluate(q, scope) {
            Verdict::Bad { code, reason, .. } => { rejected.push(Rejected { id: q.id.clone(), code, reason }); continue; }
            Verdict::Ok(matched) => {
                if f.institutions.as_ref().map_or(false, |v| !v.is_empty() && !v.contains(&q.institution)) { continue; }
                if f.year_from.map_or(false, |y| y != 0.0 && q.year < y) { continue; }
                if f.year_to.map_or(false, |y| y != 0.0 && q.year > y) { continue; }
                if f.difficulty.as_ref().map_or(false, |v| !v.is_empty() && !v.contains(&q.difficulty)) { continue; }
                eligible.push((q, matched));
            }
        }
    }
    let budget = opt.duration_min * 60.0;
    let mut covered: HashMap<String, u32> = HashMap::new();
    let mut picks: Vec<Pick> = vec![];
    let mut used = 0.0;
    let mut remaining = eligible;
    let target = &scope.will_fall;
    let prefs: &[String] = opt.preferred_institutions.as_deref().unwrap_or(&[]);

    while picks.len() < opt.wanted && !remaining.is_empty() {
        let (mut best_idx, mut best_score) = (-1i64, f64::NEG_INFINITY);
        for (i, (q, matched)) in remaining.iter().enumerate() {
            let gaps = matched.iter().filter(|s| covered.get(*s).copied().unwrap_or(0) == 0).count() as f64;
            let preferred = if prefs.contains(&q.institution) { 1.0 } else { 0.0 };
            let fresh = if exclude.contains(&q.id) { -5.0 } else { 0.0 };
            let over = if used + q.est_seconds > budget { -3.0 } else { 0.0 };
            let ideal = -(q.difficulty - 3.0).abs() * 0.25;
            let score = gaps * 10.0 + preferred + fresh + over + ideal + if !target.is_empty() { matched.len() as f64 * 0.1 } else { 0.0 };
            if score > best_score { best_score = score; best_idx = i as i64; }
        }
        let idx = if best_idx < 0 { remaining.len() - 1 } else { best_idx as usize };
        let (c, cm) = remaining.remove(idx);
        picks.push(Pick { id: c.id.clone(), matched: cm.clone(), reason: String::new() });
        used += c.est_seconds;
        for s in &cm { *covered.entry(s.clone()).or_insert(0) += 1; }
        if let Some(st) = &c.stimulus_id {
            let mut i = remaining.len() as i64 - 1;
            while i >= 0 && picks.len() < opt.wanted {
                if remaining[i as usize].0.stimulus_id.as_ref() == Some(st) {
                    let (g, gm) = remaining.remove(i as usize);
                    picks.push(Pick { id: g.id.clone(), matched: gm.clone(), reason: String::new() });
                    used += g.est_seconds;
                    for s in &gm { *covered.entry(s.clone()).or_insert(0) += 1; }
                }
                i -= 1;
            }
        }
    }
    let uncovered = target.iter().filter(|s| covered.get(*s).copied().unwrap_or(0) == 0).cloned().collect();
    SelectionResult { found: picks.len(), wanted: opt.wanted, uncovered, estimated_minutes: crate::js::round(used / 60.0), shortfall: picks.len() < opt.wanted, picks, rejected }
}

#[derive(Deserialize)]
pub struct ScopeItem { pub id: String, pub q: Candidate }

pub fn scope_conflicts(items: &[ScopeItem], scope: &Scope) -> Vec<Value> {
    items.iter().filter_map(|it| match evaluate(&it.q, scope) {
        Verdict::Bad { code, reason, topics } if matches!(code, "excluded" | "out_of_scope" | "needs_confirmation") =>
            Some(json!({ "id": it.id, "reason": reason, "topics": topics.unwrap_or_default() })),
        _ => None,
    }).collect()
}

use crate::js::{round, to_fixed2};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Deserialize, Serialize, Clone, Copy, PartialEq, Debug)]
#[serde(rename_all = "snake_case")]
pub enum GradeState { Value, Zero, Absent, NotDelivered, Pending }

#[derive(Deserialize, Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct GradeCell { pub item_id: String, pub state: GradeState, pub value: Option<f64> }

#[derive(Deserialize, Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct GradeItemMeta { pub id: String, pub title: String, pub weight: f64, pub max_points: f64, pub period: String, pub recovery: bool }

#[derive(Deserialize, Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Rules {
    pub scale_max: f64, pub pass_mark: f64, pub rounding: String,
    pub absence_counts: String, pub not_delivered_counts: String, pub recovery: String,
}

pub fn default_rules() -> Rules {
    Rules { scale_max: 10.0, pass_mark: 6.0, rounding: "none".into(), absence_counts: "exclude".into(), not_delivered_counts: "zero".into(), recovery: "none".into() }
}

pub fn apply_rounding(v: f64, r: &str) -> f64 {
    match r {
        "tenth" => round(v * 10.0 + 1e-9) / 10.0,
        "half" => round(v * 2.0 + 1e-9) / 2.0,
        "up_half" => (v * 2.0 - 1e-9).ceil() / 2.0,
        _ => round(v * 1000.0) / 1000.0,
    }
}

#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Considered { pub item_id: String, pub title: String, pub value: f64, pub weight: f64 }
#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Ignored { pub item_id: String, pub title: String, pub why: String }

#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Computed {
    pub partial: bool, pub raw: Option<f64>, pub average: Option<f64>,
    pub considered: Vec<Considered>, pub ignored: Vec<Ignored>, pub formula: String,
    pub before: Option<f64>, pub recovery_applied: bool, pub total_weight: f64,
}

fn fmt(n: f64) -> String { to_fixed2(n).replace('.', ",") }

/// Média ponderada do período com origem dos valores (PRD cap. 19).
pub fn compute_average(cells: &[GradeCell], items: &[GradeItemMeta], rules: &Rules, expected_items: Option<f64>) -> Computed {
    let mut considered: Vec<Considered> = vec![];
    let mut ignored: Vec<Ignored> = vec![];
    let mut recovery_cell: Option<f64> = None;
    let cell_map: HashMap<&str, &GradeCell> = cells.iter().map(|c| (c.item_id.as_str(), c)).collect();
    for item in items {
        let state = cell_map.get(item.id.as_str()).map(|c| (c.state, c.value)).unwrap_or((GradeState::Pending, None));
        let mut ign = |why: &str| ignored.push(Ignored { item_id: item.id.clone(), title: item.title.clone(), why: why.into() });
        let v: Option<f64> = match state.0 {
            GradeState::Value => state.1.map(|x| (x / item.max_points) * rules.scale_max),
            GradeState::Zero => Some(0.0),
            GradeState::Absent => if rules.absence_counts == "zero" { Some(0.0) } else { ign("Ausência (não conta na média)"); None },
            GradeState::NotDelivered => if rules.not_delivered_counts == "zero" { Some(0.0) } else { ign("Não entregue (não conta na média)"); None },
            GradeState::Pending => { ign("Lançamento pendente"); None }
        };
        let Some(v) = v else { continue };
        if item.recovery { recovery_cell = Some(v); continue; }
        considered.push(Considered { item_id: item.id.clone(), title: item.title.clone(), value: v, weight: item.weight });
    }
    let total_weight: f64 = crate::js::sum(considered.iter().map(|c| c.weight));
    let pending = ignored.iter().filter(|i| i.why.starts_with("Lançamento")).count();
    let partial = pending > 0 || !ignored.is_empty() || expected_items.map_or(false, |e| (considered.len() as f64) < e);

    let mut raw = None;
    let mut formula = String::new();
    if total_weight > 0.0 {
        let r = crate::js::sum(considered.iter().map(|c| c.value * c.weight)) / total_weight;
        raw = Some(r);
        let parts: Vec<String> = considered.iter().map(|c| format!("{} × {}", fmt(c.value), fmt(c.weight / total_weight))).collect();
        formula = format!("{} = {}", parts.join(" + "), fmt(r));
    }
    let mut result = raw;
    let before = raw;
    let mut recovery_applied = false;
    if let (Some(rc), Some(r)) = (recovery_cell, raw) {
        if rules.recovery != "none" && rules.recovery != "independent" {
            if rules.recovery == "replace_if_higher" && rc > r { result = Some(rc); recovery_applied = true; }
            if rules.recovery == "average" { result = Some((r + rc) / 2.0); recovery_applied = true; }
            if recovery_applied {
                let nome = if rules.recovery == "average" { "média" } else { "maior nota" };
                formula += &format!(" → recuperação ({nome}) = {}", fmt(result.unwrap()));
            }
        }
    }
    let average = result.map(|r| apply_rounding(r, &rules.rounding));
    Computed { partial, raw, average, considered, ignored, formula, before, recovery_applied, total_weight }
}

#[derive(Serialize)]
pub struct WeightCheck { pub ok: bool, pub message: String }
pub fn validate_weights(weights: &[f64]) -> WeightCheck {
    let total: f64 = crate::js::sum(weights.iter().copied());
    if weights.is_empty() { return WeightCheck { ok: false, message: "Nenhuma atividade cadastrada no período.".into() }; }
    if weights.iter().any(|w| !(*w > 0.0)) { return WeightCheck { ok: false, message: "Há atividade com peso inválido.".into() }; }
    let msg = if total == 100.0 || (total - 1.0).abs() < 1e-9 { String::new() } else { format!("Soma dos pesos: {}.", crate::js::num_str(total)) };
    WeightCheck { ok: true, message: msg }
}

#[derive(Serialize, PartialEq, Debug)]
#[serde(untagged)]
pub enum GradeInput { Ok { state: GradeState, value: Option<f64> }, Err { error: String } }

/// Converte texto de nota pt-BR ("7,5") ou estados ("F", "A", "N") em célula.
pub fn parse_grade_input(raw: &str, max_points: f64) -> GradeInput {
    let ok = |s, v| GradeInput::Ok { state: s, value: v };
    let t = raw.trim();
    if t.is_empty() { return ok(GradeState::Pending, None); }
    let up = t.to_uppercase();
    if ["F", "AUS", "AUSENTE"].contains(&up.as_str()) { return ok(GradeState::Absent, None); }
    if ["N", "ND", "NE", "SEM ENTREGA"].contains(&up.as_str()) { return ok(GradeState::NotDelivered, None); }
    if ["?", "P", "PENDENTE"].contains(&up.as_str()) { return ok(GradeState::Pending, None); }
    let n = t.replace('.', "").replacen(',', ".", 1);
    let body = n.strip_prefix('-').unwrap_or(&n);
    let valid = !body.is_empty() && {
        let mut it = body.splitn(2, '.');
        let a = it.next().unwrap_or("");
        let b = it.next();
        !a.is_empty() && a.bytes().all(|c| c.is_ascii_digit()) && b.map_or(true, |b| !b.is_empty() && b.bytes().all(|c| c.is_ascii_digit()))
    };
    if !valid { return GradeInput::Err { error: format!("Valor “{raw}” inválido.") }; }
    let v: f64 = n.parse().unwrap_or(f64::NAN);
    if v < 0.0 || v > max_points {
        return GradeInput::Err { error: format!("Valor {raw} fora da faixa 0–{}.", crate::js::num_str(max_points).replace('.', ",")) };
    }
    if v == 0.0 { return ok(GradeState::Zero, Some(0.0)); }
    ok(GradeState::Value, Some(v))
}

/// Situação do aluno no período: aprovado, recuperação (até 2 pontos abaixo) ou reprovado.
pub fn situation(average: Option<f64>, pass_mark: f64) -> &'static str {
    match average {
        None => "sem_notas",
        Some(a) if a >= pass_mark => "aprovado",
        Some(a) if a >= pass_mark - 2.0 => "recuperacao",
        _ => "reprovado",
    }
}

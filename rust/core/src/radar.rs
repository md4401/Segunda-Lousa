//! Radar de alunos em risco: queda brusca de nota, faltas seguidas e frequência baixa. Apoio à decisão, nunca diagnóstico.
use crate::js::{num_str, round};
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Clone, Copy)]
#[serde(rename_all = "camelCase")]
pub struct Thresholds { pub min_attendance: f64, pub drop_points: f64, pub consecutive_absences: f64, pub pass_mark: f64 }

fn n1(v: f64) -> String { num_str(round(v * 10.0) / 10.0).replace('.', ",") }

#[derive(Serialize)]
pub struct Drop { pub last: f64, #[serde(rename = "prevAvg")] pub prev_avg: f64, pub drop: f64 }

/// Notas já normalizadas para 0–10, em ordem cronológica. Compara a última com a média das até 3 anteriores.
pub fn grade_drop(scores: &[f64], t: &Thresholds) -> Option<Drop> {
    if scores.len() < 2 { return None; }
    let last = scores[scores.len() - 1];
    let prev = &scores[scores.len().saturating_sub(4)..scores.len() - 1];
    let prev_avg = crate::js::sum(prev.iter().copied()) / prev.len() as f64;
    let drop = prev_avg - last;
    (drop >= t.drop_points).then_some(Drop { last, prev_avg, drop })
}

/// Faltas seguidas do registro mais recente para trás. Falta justificada não conta nem interrompe.
pub fn consecutive_absences(statuses: &[String]) -> u32 {
    let mut n = 0;
    for s in statuses.iter().rev() {
        match s.as_str() { "absent" => n += 1, "justified" => continue, _ => break }
    }
    n
}

#[derive(Deserialize)]
pub struct Input { pub scores: Vec<f64>, pub attendance: Vec<String> }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Flags { pub drop: bool, pub streak: bool, pub low_attendance: bool }
#[derive(Serialize)]
pub struct Result { pub level: &'static str, pub reasons: Vec<String>, pub flags: Flags }

pub fn radar_of(i: &Input, t: &Thresholds) -> Result {
    let mut reasons = vec![];
    let d = grade_drop(&i.scores, t);
    if let Some(d) = &d { reasons.push(format!("Queda de nota: de {} (média anterior) para {}.", n1(d.prev_avg), n1(d.last))); }
    let streak = consecutive_absences(&i.attendance) as f64;
    if streak >= t.consecutive_absences { reasons.push(format!("{} faltas seguidas.", num_str(streak))); }
    let counted: Vec<&String> = i.attendance.iter().filter(|s| *s != "justified").collect();
    let pct = if counted.len() >= 3 { Some(counted.iter().filter(|s| s.as_str() == "present").count() as f64 / counted.len() as f64 * 100.0) } else { None };
    let low = pct.map_or(false, |p| p < t.min_attendance);
    if low { reasons.push(format!("Frequência {}% (mínimo: {}%).", n1(pct.unwrap()), n1(t.min_attendance))); }
    let flags = Flags { drop: d.is_some(), streak: streak >= t.consecutive_absences, low_attendance: low };
    let level = if reasons.is_empty() { "ok" } else if reasons.len() == 1 && !d.as_ref().map_or(false, |d| d.last < t.pass_mark) { "atencao" } else { "alerta" };
    Result { level, reasons, flags }
}

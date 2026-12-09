//! Indicadores de atenção (puros). Apoio à decisão do professor: nunca diagnóstico nem aprovação automática.
use crate::js::{num_str, round};
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Serialize, Clone, Copy, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Thresholds { pub min_attendance: f64, pub min_average: f64, pub max_late_tasks: f64 }
pub const DEFAULT_THRESHOLDS: Thresholds = Thresholds { min_attendance: 75.0, min_average: 6.0, max_late_tasks: 2.0 };

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PartialThresholds { pub min_attendance: Option<f64>, pub min_average: Option<f64>, pub max_late_tasks: Option<f64> }

pub fn thresholds_from(r: Option<PartialThresholds>, pass_mark: Option<f64>) -> Thresholds {
    let r = r.unwrap_or_default();
    Thresholds {
        min_attendance: r.min_attendance.unwrap_or(DEFAULT_THRESHOLDS.min_attendance),
        min_average: r.min_average.or(pass_mark).unwrap_or(DEFAULT_THRESHOLDS.min_average),
        max_late_tasks: r.max_late_tasks.unwrap_or(DEFAULT_THRESHOLDS.max_late_tasks),
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Signals { pub average: Option<f64>, pub average_partial: bool, pub attendance_pct: Option<f64>, pub late_tasks: f64 }
#[derive(Serialize)]
pub struct Risk { pub level: &'static str, pub reasons: Vec<String> }

fn n1(v: f64) -> String { num_str(round(v * 10.0) / 10.0).replace('.', ",") }

/// Cada alerta cita o critério e o valor. Sem dado, não se infere nada.
pub fn risk_of(s: &Signals, t: &Thresholds) -> Risk {
    if s.average.is_none() && s.attendance_pct.is_none() && s.late_tasks == 0.0 {
        return Risk { level: "sem_dados", reasons: vec!["Sem dados suficientes para sinalizar.".into()] };
    }
    let mut reasons = vec![];
    if let Some(a) = s.attendance_pct { if a < t.min_attendance { reasons.push(format!("Frequência {}% (mínimo configurado: {}%).", n1(a), n1(t.min_attendance))); } }
    if let Some(a) = s.average { if a < t.min_average {
        reasons.push(format!("Média {}{} abaixo de {}.", n1(a), if s.average_partial { " (parcial)" } else { "" }, n1(t.min_average)));
    } }
    if s.late_tasks > t.max_late_tasks { reasons.push(format!("{} tarefas atrasadas (limite: {}).", num_str(s.late_tasks), num_str(t.max_late_tasks))); }
    let level = match reasons.len() { 0 => "ok", 1 => "atencao", _ => "alerta" };
    Risk { level, reasons }
}

#[derive(Serialize)]
pub struct Bucket { pub from: f64, pub to: f64, pub n: u32 }
/// Distribuição de notas em faixas iguais da escala.
pub fn distribution(values: &[f64], scale_max: f64, buckets: usize) -> Vec<Bucket> {
    let b = buckets as f64;
    let mut out: Vec<Bucket> = (0..buckets).map(|i| Bucket { from: (scale_max / b) * i as f64, to: (scale_max / b) * (i as f64 + 1.0), n: 0 }).collect();
    for v in values {
        let i = (((v / scale_max) * b).floor().max(0.0) as usize).min(buckets - 1);
        out[i].n += 1;
    }
    out
}
pub fn mean(v: &[f64]) -> Option<f64> { if v.is_empty() { None } else { Some(crate::js::sum(v.iter().copied()) / v.len() as f64) } }

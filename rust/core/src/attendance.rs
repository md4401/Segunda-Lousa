use serde::Serialize;
pub const DEFAULT_MIN_PCT: f64 = 75.0;

#[derive(Serialize)]
pub struct Summary { pub total: u32, pub present: u32, pub absent: u32, pub justified: u32, pub pct: Option<f64> }

/// Só conta aulas com chamada registrada: ausência de lançamento nunca vira falta.
pub fn summarize(statuses: &[String]) -> Summary {
    let c = |s: &str| statuses.iter().filter(|x| *x == s).count() as u32;
    let (present, justified, absent) = (c("present"), c("justified"), c("absent"));
    let total = present + justified + absent;
    let pct = if total == 0 { None } else { Some(crate::js::round(present as f64 / total as f64 * 1000.0) / 10.0) };
    Summary { total, present, absent, justified, pct }
}
pub fn is_low(pct: Option<f64>, min: Option<f64>) -> bool { pct.map_or(false, |p| p < min.unwrap_or(DEFAULT_MIN_PCT)) }
pub fn valid_status(s: &str) -> bool { matches!(s, "present" | "absent" | "justified") }

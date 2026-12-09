//! Agenda e horários: recorrência e conflitos. Datas no fuso de São Paulo (UTC−3, sem horário de verão).
use crate::js::{date_utc, iso_string, utc_parts};
use serde::{Deserialize, Serialize};

const SP_MS: i64 = 3 * 3_600_000;
const DIA: f64 = 864e5;

#[derive(Deserialize, Clone)]
pub struct Recurrence { pub freq: String, pub interval: Option<f64>, pub until: String }
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EventIn { pub id: String, pub starts_at: i64, pub ends_at: Option<i64>, pub recurrence: Option<Recurrence> }
#[derive(Serialize)]
pub struct Occ { pub idx: usize, pub start: i64, pub end: Option<i64>, pub key: String }

fn sp_iso(ms: i64) -> (i64, i64, i64) { let (y, m, d, _) = utc_parts(ms - SP_MS); (y, m + 1, d) }
fn from_sp(y: i64, m: i64, d: i64) -> i64 { date_utc(y, m - 1, d) + SP_MS }

fn add_months_keep_day(start: i64, months: i64) -> Option<i64> {
    let (y, m, day) = sp_iso(start);
    let total = (m - 1) + months;
    let (ny, nm) = (y + total.div_euclid(12), total.rem_euclid(12) + 1);
    let last = utc_parts(date_utc(ny, nm, 1) - 86_400_000).2; // Date.UTC(ny, nm, 0)
    if day > last { return None; }
    let t = start - from_sp(y, m, day);
    Some(from_sp(ny, nm, day) + t)
}

fn parse_until(until: &str) -> Option<i64> {
    let p: Vec<&str> = until.split('-').collect();
    if p.len() != 3 { return None; }
    let (y, m, d) = (p[0].parse().ok()?, p[1].parse().ok()?, p[2].parse().ok()?);
    Some(from_sp(y, m, d) + (23 * 60 + 59) * 60_000)
}

/// Ocorrências entre `from` e `to` (inclusive). No máximo 400 por evento.
pub fn expand(events: &[EventIn], from: i64, to: i64) -> Vec<Occ> {
    let mut out: Vec<Occ> = vec![];
    for (idx, e) in events.iter().enumerate() {
        let dur = e.ends_at.map(|x| x - e.starts_at);
        let mut push = |s: i64| if s >= from && s <= to {
            out.push(Occ { idx, start: s, end: dur.map(|d| s + d), key: format!("{}@{}", e.id, iso_string(s)) });
        };
        let Some(r) = &e.recurrence else { push(e.starts_at); continue };
        let until = parse_until(&r.until);
        let step = r.interval.unwrap_or(1.0).max(1.0);
        let (mut i, mut n) = (0i64, 0);
        while n < 400 {
            let s: Option<i64> = match r.freq.as_str() {
                "daily" => Some(e.starts_at + (i as f64 * step * DIA) as i64),
                "weekly" => Some(e.starts_at + (i as f64 * step * 7.0 * DIA) as i64),
                _ => add_months_keep_day(e.starts_at, (i as f64 * step) as i64),
            };
            match s {
                None => { if i > 2400 { break; } i += 1; continue; }
                Some(s) => {
                    if until.map_or(false, |u| s > u) || s > to { break; }
                    n += 1; push(s);
                }
            }
            i += 1;
        }
    }
    out.sort_by_key(|o| o.start);
    out
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Slot { pub id: Option<String>, pub class_id: String, pub teacher_id: Option<String>, pub room: Option<String>, pub weekday: i64, pub start_time: String, pub end_time: String }
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Span { pub start_time: String, pub end_time: String }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Conflict { pub kind: &'static str, pub with_idx: usize }

fn mins(t: &str) -> f64 {
    let mut it = t.split(':').map(|x| crate::js::number(x));
    it.next().unwrap_or(f64::NAN) * 60.0 + it.next().unwrap_or(f64::NAN)
}
pub fn valid_time(t: &str) -> bool {
    let b = t.as_bytes();
    b.len() == 5 && b[2] == b':' && ((b[0] == b'0' || b[0] == b'1') && b[1].is_ascii_digit() || b[0] == b'2' && (b'0'..=b'3').contains(&b[1]))
        && (b'0'..=b'5').contains(&b[3]) && b[4].is_ascii_digit()
}
pub fn overlaps(a: (&str, &str), b: (&str, &str)) -> bool { mins(a.0) < mins(b.1) && mins(b.0) < mins(a.1) }

pub fn slot_conflicts(s: &Slot, existing: &[Slot]) -> Vec<Conflict> {
    let mut out = vec![];
    for (i, o) in existing.iter().enumerate() {
        if o.id.is_some() && o.id == s.id { continue; }
        if o.weekday != s.weekday || !overlaps((&o.start_time, &o.end_time), (&s.start_time, &s.end_time)) { continue; }
        if o.class_id == s.class_id { out.push(Conflict { kind: "turma", with_idx: i }); }
        if s.teacher_id.is_some() && o.teacher_id == s.teacher_id { out.push(Conflict { kind: "professor", with_idx: i }); }
        if let (Some(a), Some(b)) = (&s.room, &o.room) {
            if !a.is_empty() && !b.is_empty() && b.trim().to_lowercase() == a.trim().to_lowercase() { out.push(Conflict { kind: "sala", with_idx: i }); }
        }
    }
    out
}

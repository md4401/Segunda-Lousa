use crate::js::{date_utc, utc_parts};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Debug)]
#[serde(rename_all = "lowercase")]
pub enum PlanId { Free, Teacher, School }

pub fn plans_json() -> Value {
    json!({
      "free": { "name": "Gratuito", "priceCents": 0, "assemblies": 3, "classes": 1, "cards": 40,
        "features": { "word": false, "second": false, "photoImport": false, "advancedReports": false }, "blurb": "Para preparar as primeiras provas." },
      "teacher": { "name": "Professor", "priceCents": 2990, "assemblies": 30, "classes": 12, "cards": 350,
        "features": { "word": true, "second": true, "photoImport": true, "advancedReports": true }, "blurb": "Várias turmas e avaliações frequentes." },
      "school": { "name": "Escola", "priceCents": null, "assemblies": 10000, "classes": 10000, "cards": 100000,
        "features": { "word": true, "second": true, "photoImport": true, "advancedReports": true }, "blurb": "Coordenação, professores e gestão institucional." }
    })
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
pub struct Limits { pub assemblies: f64, pub classes: f64, pub cards: f64 }

#[derive(Deserialize, Default)]
pub struct LimitsOverride { pub assemblies: Option<f64>, pub classes: Option<f64>, pub cards: Option<f64> }

fn base(plan: PlanId) -> Limits {
    match plan {
        PlanId::Free => Limits { assemblies: 3.0, classes: 1.0, cards: 40.0 },
        PlanId::Teacher => Limits { assemblies: 30.0, classes: 12.0, cards: 350.0 },
        PlanId::School => Limits { assemblies: 10_000.0, classes: 10_000.0, cards: 100_000.0 },
    }
}

pub fn effective_limits(plan: PlanId, o: Option<LimitsOverride>) -> Limits {
    let b = base(plan);
    let o = o.unwrap_or_default();
    Limits { assemblies: o.assemblies.unwrap_or(b.assemblies), classes: o.classes.unwrap_or(b.classes), cards: o.cards.unwrap_or(b.cards) }
}

/// Ciclo mensal a partir da data de início da assinatura (instantes em ms UTC).
pub fn cycle_start(period_start_ms: i64, now_ms: i64) -> i64 {
    let (_, _, sd, _) = utc_parts(period_start_ms);
    let (ny, nm, _, _) = utc_parts(now_ms);
    let start = date_utc(ny, nm, sd);
    if start > now_ms { date_utc(ny, nm - 1, sd) } else { start }
}
pub fn cycle_end(start_ms: i64) -> i64 {
    let (y, m, d, _) = utc_parts(start_ms);
    date_utc(y, m + 1, d)
}
pub fn can_consume(used: f64, limit: f64, amount: f64) -> bool { used + amount <= limit }

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Sub { pub plan: PlanId, pub status: String, pub period_end: i64, pub grace_until: Option<i64> }

/// Plano efetivo considerando status: pagamento atrasado volta ao gratuito após a carência.
pub fn effective_plan(sub: &Sub, now_ms: i64) -> PlanId {
    if sub.plan == PlanId::Free { return PlanId::Free; }
    match sub.status.as_str() {
        "active" | "canceling" => if sub.period_end > now_ms { sub.plan } else { PlanId::Free },
        "past_due" => if sub.grace_until.map_or(false, |g| g > now_ms) { sub.plan } else { PlanId::Free },
        _ => PlanId::Free,
    }
}

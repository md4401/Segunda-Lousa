use crate::js::number;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap, HashSet};

#[derive(Deserialize, Serialize, Clone)]
pub struct AItem { pub position: i64, pub key: String, pub points: f64, pub topics: Vec<String> }
#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct AResp { pub student_id: String, pub position: i64, pub value: Option<String>, pub status: String }

#[derive(Serialize)]
pub struct ItemStat { #[serde(flatten)] pub item: AItem, pub correct: u32, pub wrong: u32, pub blank: u32, pub n: u32, pub rate: f64, pub dist: BTreeMap<String, u32> }
#[derive(Serialize, Clone)]
pub struct TopicStat { pub slug: String, pub items: u32, pub n: u32, pub rate: f64 }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Analysis { pub valid: usize, pub absent: i64, pub pending: i64, pub small_sample: bool, pub items: Vec<ItemStat>, pub topics: Vec<TopicStat>, pub attention: Vec<TopicStat> }

fn by_student(resp: &[AResp]) -> (Vec<&str>, HashMap<&str, Vec<&AResp>>) {
    let mut order = vec![]; let mut map: HashMap<&str, Vec<&AResp>> = HashMap::new();
    for r in resp { let e = map.entry(r.student_id.as_str()).or_insert_with(|| { order.push(r.student_id.as_str()); vec![] }); e.push(r); }
    (order, map)
}
fn complete_ids<'a>(items: &[AItem], order: &[&'a str], map: &HashMap<&str, Vec<&AResp>>) -> Vec<&'a str> {
    order.iter().copied().filter(|id| items.iter().all(|it| map[id].iter().any(|r| r.position == it.position && r.status != "pending"))).collect()
}

pub fn analyze(items: &[AItem], resp: &[AResp], absent: i64, total_students: i64) -> Analysis {
    let (order, map) = by_student(resp);
    let complete: HashSet<&str> = complete_ids(items, &order, &map).into_iter().collect();
    let valid = complete.len();
    let pending = (total_students - absent - valid as i64).max(0);
    let item_stats: Vec<ItemStat> = items.iter().map(|it| {
        let (mut correct, mut wrong, mut blank, mut n) = (0u32, 0u32, 0u32, 0u32);
        let mut dist = BTreeMap::new();
        for r in resp {
            if r.position != it.position || !complete.contains(r.student_id.as_str()) { continue; }
            n += 1;
            let v = r.value.clone().unwrap_or_else(|| "-".into()).to_uppercase();
            if it.key == "*" {
                if number(&v.replacen(',', ".", 1)) >= it.points { correct += 1 } else if v == "-" || v.is_empty() { blank += 1 } else { wrong += 1 }
                continue;
            }
            *dist.entry(v.clone()).or_insert(0) += 1;
            if v == "-" || v.is_empty() { blank += 1 } else if v == it.key { correct += 1 } else { wrong += 1 }
        }
        ItemStat { item: it.clone(), correct, wrong, blank, n, rate: if n > 0 { correct as f64 / n as f64 } else { 0.0 }, dist }
    }).collect();
    let mut tmap: Vec<(String, (u32, u32, u32))> = vec![];
    for it in &item_stats { for t in &it.item.topics {
        let pos = tmap.iter().position(|(s, _)| s == t).unwrap_or_else(|| { tmap.push((t.clone(), (0, 0, 0))); tmap.len() - 1 });
        let c = &mut tmap[pos].1; c.0 += it.correct; c.1 += it.n; c.2 += 1;
    } }
    let mut topics: Vec<TopicStat> = tmap.into_iter().map(|(slug, (c, n, items))| TopicStat { slug, items, n, rate: if n > 0 { c as f64 / n as f64 } else { 0.0 } }).collect();
    topics.sort_by(|a, b| a.rate.partial_cmp(&b.rate).unwrap_or(std::cmp::Ordering::Equal));
    let attention = topics.iter().filter(|t| t.rate < 0.6 && t.n > 0).cloned().collect();
    Analysis { valid, absent, pending, small_sample: valid > 0 && valid < 10, items: item_stats, topics, attention }
}

#[derive(Serialize)]
pub struct Group { pub topic: String, pub students: Vec<String>, pub rate: f64, pub n: u32 }

/// Grupos de apoio sugeridos: por conteúdo com baixo acerto, os alunos que erraram a maioria dos itens dele.
pub fn support_groups(items: &[AItem], resp: &[AResp], names: &HashMap<String, String>, threshold: Option<f64>) -> Vec<Group> {
    let thr = threshold.unwrap_or(0.6);
    let (order, map) = by_student(resp);
    let complete = complete_ids(items, &order, &map);
    let mut topics: Vec<&str> = vec![];
    for t in items.iter().flat_map(|i| i.topics.iter()) { if !topics.contains(&t.as_str()) { topics.push(t); } }
    let mut groups = vec![];
    for t in topics {
        let its: Vec<&AItem> = items.iter().filter(|i| i.topics.iter().any(|x| x == t)).collect();
        let (mut correct, mut total) = (0u32, 0u32);
        let mut missers: Vec<String> = vec![];
        for sid in &complete {
            let mut c = 0u32;
            for it in &its {
                let r = map[sid].iter().find(|x| x.position == it.position);
                let ok = r.map_or(false, |r| it.key != "*" && r.value.clone().unwrap_or_default().to_uppercase() == it.key);
                if ok { c += 1; }
            }
            correct += c; total += its.len() as u32;
            if (c as f64) / (its.len() as f64) < 0.5 { missers.push(names.get(*sid).cloned().unwrap_or_else(|| sid.to_string())); }
        }
        if total > 0 && (correct as f64 / total as f64) < thr && !missers.is_empty() {
            missers.sort_by(|a, b| a.encode_utf16().cmp(b.encode_utf16()));
            groups.push(Group { topic: t.to_string(), students: missers, rate: correct as f64 / total as f64, n: total });
        }
    }
    groups.sort_by(|a, b| a.rate.partial_cmp(&b.rate).unwrap_or(std::cmp::Ordering::Equal));
    groups
}

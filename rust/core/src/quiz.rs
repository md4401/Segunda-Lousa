//! Regras puras do quiz ao vivo: pontuação, código de entrada e leitura do texto das perguntas.
use crate::js::{number, round, take16};
use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Serialize, Deserialize, Clone)]
pub struct Pergunta { pub texto: String, pub opcoes: Vec<String>, pub certa: usize, pub segundos: f64 }

/// 1000 pontos por resposta certa na hora; cai até 500 conforme o tempo se esgota.
pub fn pontos_da_resposta(certa: bool, ms: f64, segundos: f64) -> f64 {
    if !certa { return 0.0; }
    let total = segundos * 1000.0;
    if ms < 0.0 || ms > total + 1500.0 { return 0.0; }
    let frac = (ms / total).clamp(0.0, 1.0);
    round(1000.0 - 500.0 * frac)
}

pub fn normalizar_codigo(s: &str) -> String {
    s.to_uppercase().chars().filter(|c| c.is_ascii_uppercase() || c.is_ascii_digit()).take(6).collect()
}
pub fn normalizar_apelido(s: &str) -> String { take16(s.split_whitespace().collect::<Vec<_>>().join(" ").trim(), 20) }

#[derive(Serialize)]
pub struct Lidas { pub perguntas: Vec<Pergunta>, pub erros: Vec<String> }

pub fn ler_perguntas(texto: &str) -> Lidas {
    let (mut perguntas, mut erros) = (vec![], vec![]);
    let sep = Regex::new(r"\n\s*\n").unwrap();
    let opt = Regex::new(r"^([*-])\s+(.+)$").unwrap();
    let tempo = Regex::new(r"(?i)\[(\d{1,3})\s*s\]\s*$").unwrap();
    let limpo = texto.replace('\r', "");
    let blocos: Vec<&str> = sep.split(&limpo).map(str::trim).filter(|b| !b.is_empty()).collect();
    for (i, b) in blocos.iter().enumerate() {
        let linhas: Vec<&str> = b.split('\n').map(str::trim).filter(|l| !l.is_empty()).collect();
        let (mut enun, mut opcoes, mut certa): (Vec<&str>, Vec<String>, i64) = (vec![], vec![], -1);
        for l in linhas {
            if let Some(m) = opt.captures(l) {
                if &m[1] == "*" {
                    if certa >= 0 { erros.push(format!("Pergunta {}: mais de uma opção marcada como certa.", i + 1)); certa = -2; }
                    else if certa == -1 { certa = opcoes.len() as i64; }
                }
                opcoes.push(take16(&m[2], 120));
            } else if opcoes.is_empty() { enun.push(l); }
        }
        let mut seg = 20.0;
        let mut t = enun.join(" ").trim().to_string();
        if let Some(s) = tempo.captures(&t.clone()) {
            seg = number(&s[1]).max(5.0).min(120.0);
            t = t.replacen(&s[0], "", 1).trim().to_string();
        }
        if t.is_empty() { erros.push(format!("Pergunta {}: falta o enunciado.", i + 1)); continue; }
        if opcoes.len() < 2 || opcoes.len() > 4 { erros.push(format!("Pergunta {}: use de 2 a 4 opções (linhas com * ou -).", i + 1)); continue; }
        if certa < 0 { if certa == -1 { erros.push(format!("Pergunta {}: marque a opção certa com *.", i + 1)); } continue; }
        perguntas.push(Pergunta { texto: take16(&t, 300), opcoes, certa: certa as usize, segundos: seg });
    }
    perguntas.truncate(30);
    Lidas { perguntas, erros }
}

pub fn perguntas_para_texto(ps: &[Pergunta]) -> String {
    ps.iter().map(|p| {
        let tempo = if p.segundos != 20.0 { format!(" [{}s]", crate::js::num_str(p.segundos)) } else { String::new() };
        let ops: Vec<String> = p.opcoes.iter().enumerate().map(|(i, o)| format!("{} {o}", if i == p.certa { "*" } else { "-" })).collect();
        format!("{}{tempo}\n{}", p.texto, ops.join("\n"))
    }).collect::<Vec<_>>().join("\n\n")
}

fn js_string(v: Option<&Value>) -> String {
    match v {
        None | Some(Value::Null) => String::new(),
        Some(Value::String(s)) => s.clone(),
        Some(Value::Number(n)) => n.to_string(),
        Some(Value::Bool(b)) => b.to_string(),
        Some(Value::Array(a)) => a.iter().map(|x| js_string(Some(x))).collect::<Vec<_>>().join(","),
        Some(Value::Object(_)) => "[object Object]".into(),
    }
}
fn js_number(v: Option<&Value>) -> f64 {
    match v {
        None => f64::NAN,
        Some(Value::Null) => 0.0,
        Some(Value::Number(n)) => n.as_f64().unwrap_or(f64::NAN),
        Some(Value::Bool(b)) => if *b { 1.0 } else { 0.0 },
        Some(Value::String(s)) => number(s),
        _ => f64::NAN,
    }
}
fn limpa(s: &str) -> String { s.split_whitespace().collect::<Vec<_>>().join(" ") }

/// Valida perguntas vindas do construtor ou da GizIA (formato estruturado).
pub fn validar_perguntas(entrada: &Value) -> Lidas {
    let (mut perguntas, mut erros) = (vec![], vec![]);
    let vazio = vec![];
    let lista = entrada.as_array().unwrap_or(&vazio);
    for (i, raw) in lista.iter().take(30).enumerate() {
        let r = raw.as_object();
        let get = |k: &str| r.and_then(|m| m.get(k));
        let texto = take16(&limpa(&js_string(get("texto"))), 300);
        let opcoes: Vec<String> = match get("opcoes") { Some(Value::Array(a)) => a.iter().map(|o| take16(&limpa(&js_string(Some(o))), 120)).collect(), _ => vec![] };
        let certa = js_number(get("certa"));
        let seg_raw = js_number(get("segundos"));
        let seg = round(if seg_raw.is_nan() || seg_raw == 0.0 { 20.0 } else { seg_raw }).clamp(5.0, 120.0);
        let n = i + 1;
        if texto.is_empty() { erros.push(format!("Pergunta {n}: escreva o enunciado.")); continue; }
        if opcoes.len() < 2 || opcoes.len() > 4 { erros.push(format!("Pergunta {n}: use de 2 a 4 opções.")); continue; }
        if opcoes.iter().any(|o| o.is_empty()) { erros.push(format!("Pergunta {n}: há opção em branco.")); continue; }
        if !certa.is_finite() || certa.fract() != 0.0 || certa < 0.0 || certa >= opcoes.len() as f64 { erros.push(format!("Pergunta {n}: marque a opção certa.")); continue; }
        perguntas.push(Pergunta { texto, opcoes, certa: certa as usize, segundos: seg });
    }
    Lidas { perguntas, erros }
}

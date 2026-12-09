//! Partes puras dos serviços de `src/lib`: assinaturas de webhook, validação de senha, e-mail e nomes de arquivo.
//! (I/O — banco, rede, PDF/DOCX/PPTX e hash de senha com scrypt — continua no Node.)
use crate::js::{len16, number};
use hmac::{Hmac, Mac};
use regex::Regex;
use sha2::Sha256;
use std::collections::HashMap;

fn hex(b: &[u8]) -> String { b.iter().map(|x| format!("{x:02x}")).collect() }
fn hmac_hex(secret: &str, msg: &str) -> String {
    let mut m = Hmac::<Sha256>::new_from_slice(secret.as_bytes()).expect("hmac aceita qualquer chave");
    m.update(msg.as_bytes());
    hex(&m.finalize().into_bytes())
}
fn ct_eq(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}
/// `Object.fromEntries(parts.map(p => p.split("=")))`: chave = 1º pedaço, valor = 2º (o resto é ignorado; a última chave repetida vence).
fn pairs(parts: impl Iterator<Item = String>) -> HashMap<String, String> {
    parts.map(|p| { let mut s = p.split('='); (s.next().unwrap_or("").to_string(), s.next().unwrap_or("").to_string()) }).collect()
}

/// Assinatura do webhook da Stripe (`t=…,v1=…`), com tolerância de relógio.
pub fn verify_stripe_signature(payload: &str, header: &str, secret: &str, tolerance_sec: f64, now_ms: f64) -> bool {
    let parts = pairs(header.split(',').map(String::from));
    let v1: Vec<&str> = header.split(',').filter(|p| p.starts_with("v1=")).map(|p| &p[3..]).collect();
    let Some(t) = parts.get("t").filter(|t| !t.is_empty()) else { return false };
    if v1.is_empty() { return false; }
    if (now_ms / 1000.0 - number(t)).abs() > tolerance_sec { return false; }
    let expected = hmac_hex(secret, &format!("{t}.{payload}"));
    v1.iter().any(|sig| ct_eq(sig, &expected))
}

/// Assinatura do webhook do Mercado Pago (`ts=…,v1=…`) sobre o manifesto `id;request-id;ts`.
pub fn verify_mercadopago_signature(x_signature: &str, x_request_id: &str, data_id: &str, secret: &str) -> bool {
    let parts = pairs(x_signature.split(',').map(|p| p.trim().to_string()));
    let (Some(ts), Some(v1)) = (parts.get("ts").filter(|s| !s.is_empty()), parts.get("v1").filter(|s| !s.is_empty())) else { return false };
    let manifest = format!("id:{};request-id:{x_request_id};ts:{ts};", data_id.to_lowercase());
    ct_eq(v1, &hmac_hex(secret, &manifest))
}

pub fn password_problem(pw: &str) -> Option<&'static str> {
    if len16(pw) < 8 { return Some("A senha precisa ter pelo menos 8 caracteres."); }
    if !pw.chars().any(|c| c.is_ascii_alphabetic()) || !pw.chars().any(|c| c.is_ascii_digit()) { return Some("Use letras e números na senha."); }
    None
}

/// Nome de arquivo seguro a partir de um título: sem acento, só [a-z0-9] separados por "-", até 50 caracteres.
pub fn slug(s: &str) -> String {
    let mut out = String::new();
    let mut sep = false;
    for c in crate::js::strip_marks(s).chars() {
        if c.is_ascii_alphanumeric() { if sep && !out.is_empty() { out.push('-'); } sep = false; out.push(c); } else { sep = true; }
    }
    let cut = crate::js::take16(&out.to_lowercase(), 50);
    if cut.is_empty() { "prova".into() } else { cut }
}

pub fn escape_html(s: &str) -> String {
    s.chars().map(|c| match c { '&' => "&amp;".to_string(), '<' => "&lt;".into(), '>' => "&gt;".into(), '"' => "&quot;".into(), '\'' => "&#39;".into(), c => c.to_string() }).collect()
}

pub fn layout_mail(title: &str, body_html: &str, cta: Option<(&str, &str)>) -> String {
    let cta_html = cta.map_or(String::new(), |(href, label)| format!(
        "<p><a href=\"{href}\" style=\"background:#1F4FE0;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;display:inline-block\">{label}</a></p><p style=\"font-size:12px;color:#666\">Se o botão não funcionar, copie: {href}</p>"));
    format!("<div style=\"font-family:system-ui,sans-serif;max-width:520px;margin:auto;color:#0A1A3F\">\n  <h2 style=\"font-family:Georgia,serif;color:#1F4FE0\">Segunda Lousa</h2><h3>{title}</h3>{body_html}\n  {cta_html}\n  </div>")
}

/// Remetente aceito para o e-mail (com aspas/espaços extras removidos), ou None se o formato for inválido.
pub fn normalize_sender(raw: &str) -> Option<String> {
    let t = raw.trim().trim_matches(|c| c == '"' || c == '\'' || c == '`').trim().to_string();
    let a = Regex::new(r"^[^<>]+<[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+>$").unwrap();
    let b = Regex::new(r"^[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+$").unwrap();
    if a.is_match(&t) || b.is_match(&t) { Some(t) } else { None }
}

/// Distribui o tempo da aula em momentos didáticos (proporções fixas, soma exata).
pub fn split_minutes(total: f64) -> Vec<f64> {
    let parts = [0.1, 0.2, 0.4, 0.2, 0.1];
    let mut m: Vec<f64> = parts.iter().map(|p| crate::js::round(total * p).max(2.0)).collect();
    let soma = crate::js::sum(m.iter().copied());
    m[2] += total - soma;
    m
}

//! Token assinado do QR do cartão: liga aplicação + aluno. Não concede acesso sozinho.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD as B64, Engine};
use hmac::{Hmac, Mac};
use sha2::Sha256;

fn mac16(payload: &str, secret: &str) -> String {
    let mut m = Hmac::<Sha256>::new_from_slice(secret.as_bytes()).expect("hmac aceita qualquer tamanho de chave");
    m.update(payload.as_bytes());
    B64.encode(m.finalize().into_bytes())[..16].to_string()
}
pub fn sign_card(app_id: &str, student_id: &str, secret: &str) -> String {
    let payload = format!("{app_id}.{student_id}");
    format!("{}.{}", B64.encode(payload.as_bytes()), mac16(&payload, secret))
}
fn is_uuid(s: &str) -> bool { s.len() == 36 && s.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-') }

pub fn verify_card(token: &str, secret: &str) -> Option<(String, String)> {
    let mut it = token.split('.');
    let (p, mac) = (it.next().filter(|s| !s.is_empty())?, it.next().filter(|s| !s.is_empty())?);
    let payload = String::from_utf8_lossy(&B64.decode(p).ok()?).to_string();
    let mut ids = payload.split('.');
    let (a, s) = (ids.next().unwrap_or(""), ids.next().unwrap_or(""));
    if !is_uuid(a) || !is_uuid(s) { return None; }
    let exp = mac16(&payload, secret);
    let (x, y) = (mac.as_bytes(), exp.as_bytes());
    let eq = x.len() == y.len() && x.iter().zip(y).fold(0u8, |acc, (a, b)| acc | (a ^ b)) == 0;
    eq.then(|| (a.to_string(), s.to_string()))
}

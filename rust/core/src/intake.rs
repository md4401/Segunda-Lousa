use regex::Regex;
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Msg { pub role: String, pub content: String, #[serde(default)] pub is_error: bool }

/// Trava de criação: só cria prova/plano/apresentação depois de entrevistar o professor.
pub fn pode_criar(hist: &[Msg], confirmado: bool) -> Value {
    let sem = Regex::new(r"(?i)sem perguntas|n[aã]o (precisa|quero|preciso)( de)? (perguntas|perguntar)|pode criar (direto|logo|agora)|crie (direto|logo)|n[aã]o pergunte").unwrap();
    let idx = hist.iter().rposition(|m| m.role == "user");
    if let Some(i) = idx { if sem.is_match(&hist[i].content) { return json!({ "ok": true }); } }
    // lastIndexOf(undefined) = -1 → slice(0, -1): descarta só o último
    let fim = idx.unwrap_or(hist.len().saturating_sub(1));
    let perguntou = hist[..fim].iter().any(|m| m.role == "assistant" && !m.is_error && m.content.contains('?'));
    if !perguntou { return json!({ "ok": false, "motivo": "Você ainda não entrevistou o professor. NÃO crie agora: responda (acao=responder) com a lista numerada de perguntas do protocolo e espere as respostas." }); }
    if !confirmado { return json!({ "ok": false, "motivo": "Falta confirmado=true. Só use confirmado=true quando o professor já respondeu às perguntas; se ainda faltam dados essenciais, pergunte de novo." }); }
    json!({ "ok": true })
}

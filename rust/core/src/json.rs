use serde_json::{Map, Value};

/// Extrai o primeiro objeto JSON balanceado do texto (o modelo pode escrever algo antes/depois).
pub fn extrair_json(t: &str) -> Option<Map<String, Value>> {
    let i = t.find('{')?;
    let (mut depth, mut in_str, mut esc) = (0i32, false, false);
    for (off, c) in t[i..].char_indices() {
        if in_str { if esc { esc = false } else if c == '\\' { esc = true } else if c == '"' { in_str = false } continue; }
        match c {
            '"' => in_str = true,
            '{' => depth += 1,
            '}' => { depth -= 1; if depth == 0 { return match serde_json::from_str::<Value>(&t[i..i + off + 1]) { Ok(Value::Object(m)) => Some(m), _ => None }; } }
            _ => {}
        }
    }
    None
}

/// Interpreta a resposta do modelo: chamada de ferramenta, texto final ou formato inválido.
pub fn interpretar_resposta(j: &Map<String, Value>, ferramentas: &[String]) -> Value {
    let nome = ["nome", "ferramenta", "tool", "acao"].iter().filter_map(|k| j.get(*k)).filter_map(Value::as_str).find(|s| ferramentas.iter().any(|f| f == s));
    if let Some(nome) = nome {
        let args = ["args", "argumentos", "parametros"].iter().filter_map(|k| j.get(*k)).find(|v| !v.is_null()).cloned().unwrap_or(Value::Object(Map::new()));
        return serde_json::json!({ "tipo": "ferramenta", "nome": nome, "args": args });
    }
    let texto = ["texto", "resposta", "reply", "mensagem"].iter().filter_map(|k| j.get(*k)).filter_map(Value::as_str).find(|s| !s.trim().is_empty());
    match texto { Some(t) => serde_json::json!({ "tipo": "texto", "texto": t }), None => serde_json::json!({ "tipo": "invalida" }) }
}

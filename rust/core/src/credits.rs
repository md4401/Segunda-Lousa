/// Créditos de IA: 1 crédito = 1.000 tokens (entrada + saída).
pub const TOKENS_POR_CREDITO: f64 = 1000.0;
pub fn credits_of(tokens: f64) -> f64 { tokens / TOKENS_POR_CREDITO }
/// Estimativa quando o provedor não informa o uso: ~3,3 caracteres por token em português.
pub fn estimate_tokens(chars: f64) -> f64 { (chars / 3.3).ceil() }

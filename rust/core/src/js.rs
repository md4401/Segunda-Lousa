//! Helpers que reproduzem semânticas do JavaScript usadas pelas regras.

/// `Math.round`: meio vai para +∞.
pub fn round(x: f64) -> f64 {
    let r = (x + 0.5).floor();
    if r == 0.0 && x.is_sign_negative() { -0.0 } else { r }
}

/// `Number(str)` para números simples; NaN quando inválido. Vazio vira 0, como no JS.
pub fn number(s: &str) -> f64 {
    let t = s.trim();
    if t.is_empty() { return 0.0; }
    let ok = t.chars().all(|c| c.is_ascii_digit() || matches!(c, '+' | '-' | '.' | 'e' | 'E'));
    if !ok { return f64::NAN; }
    t.parse::<f64>().unwrap_or(f64::NAN)
}

/// `n.toFixed(2)` (empate vai para o maior, diferente do arredondamento par do Rust).
pub fn to_fixed2(x: f64) -> String {
    let long = format!("{:.30}", x.abs());
    let (int, frac) = long.split_once('.').unwrap_or((&long, ""));
    let tail = &frac[2..];
    let tie = tail.starts_with('5') && tail[1..].bytes().all(|b| b == b'0');
    let mut s = format!("{:.2}", x.abs());
    if tie {
        let scaled = format!("{int}{}", &frac[..2]).parse::<u128>().unwrap_or(0) + 1;
        s = format!("{}.{:02}", scaled / 100, scaled % 100);
    }
    if x < 0.0 && s != "0.00" { format!("-{s}") } else { s }
}

/// `String(n)` de um número do JS (inteiro sem ".0").
pub fn num_str(x: f64) -> String { format!("{x}") }

/// Comprimento em unidades UTF-16 (como `String.length`).
pub fn len16(s: &str) -> usize { s.encode_utf16().count() }

/// Dias desde 1970-01-01 para uma data civil (algoritmo de Howard Hinnant).
pub fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let doy = (153 * (if m > 2 { m - 3 } else { m + 9 }) + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146097 + doe - 719468
}
pub fn civil_from_days(z: i64) -> (i64, i64, i64) {
    let z = z + 719468;
    let era = z.div_euclid(146097);
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    (if m <= 2 { y + 1 } else { y }, m, d)
}
/// `Date.UTC(year, month0, day)` em ms, com transbordo de mês/dia como no JS.
pub fn date_utc(year: i64, month0: i64, day: i64) -> i64 {
    let y = year + month0.div_euclid(12);
    let m = month0.rem_euclid(12) + 1;
    (days_from_civil(y, m, 1) + day - 1) * 86_400_000
}
/// (ano, mês 0-11, dia, dia da semana 0=domingo) UTC de um instante em ms.
pub fn utc_parts(ms: i64) -> (i64, i64, i64, i64) {
    let days = ms.div_euclid(86_400_000);
    let (y, m, d) = civil_from_days(days);
    (y, m - 1, d, (days + 4).rem_euclid(7))
}

/// Primeiros `k` caracteres em unidades UTF-16 (como `String.slice(0, k)`).
pub fn take16(s: &str, k: usize) -> String {
    let v: Vec<u16> = s.encode_utf16().take(k).collect();
    String::from_utf16_lossy(&v)
}
/// `String.indexOf` em unidades UTF-16.
pub fn index_of16(hay: &str, needle: &str) -> Option<usize> {
    hay.find(needle).map(|b| hay[..b].encode_utf16().count())
}
/// `s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()`
pub fn strip_accents_lower(s: &str) -> String {
    use unicode_normalization::UnicodeNormalization;
    s.nfd().filter(|c| !('\u{0300}'..='\u{036F}').contains(c)).collect::<String>().to_lowercase()
}
/// ISO-8601 de `Date.toISOString()` para um instante em ms.
pub fn iso_string(ms: i64) -> String {
    let days = ms.div_euclid(86_400_000);
    let rem = ms.rem_euclid(86_400_000);
    let (y, m, d) = civil_from_days(days);
    format!("{y:04}-{m:02}-{d:02}T{:02}:{:02}:{:02}.{:03}Z", rem / 3_600_000, rem / 60_000 % 60, rem / 1000 % 60, rem % 1000)
}

/// Soma que começa em +0 (o `sum()` do Rust começa em -0 e vazio vira `-0`, diferente do `reduce(.., 0)` do JS).
pub fn sum(it: impl IntoIterator<Item = f64>) -> f64 { it.into_iter().fold(0.0, |a, b| a + b) }

/// `s.normalize("NFD").replace(/[̀-ͯ]/g, "")` (sem mudar a caixa).
pub fn strip_marks(s: &str) -> String {
    use unicode_normalization::UnicodeNormalization;
    s.nfd().filter(|c| !('\u{0300}'..='\u{036F}').contains(c)).collect()
}

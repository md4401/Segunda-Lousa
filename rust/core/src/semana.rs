use crate::js::{civil_from_days, days_from_civil};

/// Segunda-feira (YYYY-MM-DD) da semana da data dada.
pub fn semana_de(iso: &str) -> Result<String, String> {
    let p: Vec<&str> = iso.split('-').collect();
    let bad = || format!("data inválida: {iso}");
    if p.len() != 3 { return Err(bad()); }
    let (y, m, d): (i64, i64, i64) = (p[0].parse().map_err(|_| bad())?, p[1].parse().map_err(|_| bad())?, p[2].parse().map_err(|_| bad())?);
    if !(1..=12).contains(&m) || !(1..=31).contains(&d) { return Err(bad()); }
    let days = days_from_civil(y, m, d);
    let dow = (days + 4).rem_euclid(7); // 0 = domingo
    let (yy, mm, dd) = civil_from_days(days - (dow + 6) % 7);
    Ok(format!("{yy:04}-{mm:02}-{dd:02}"))
}

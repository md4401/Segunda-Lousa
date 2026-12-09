//! Porte para Rust das regras puras de `src/lib/core`. A API de entrada/saída é JSON em camelCase,
//! idêntica à dos módulos TypeScript, para que os testes Vitest existentes validem a paridade.
pub mod js;
pub mod credits;
pub mod plans;
pub mod permissions;
pub mod grades;
pub mod answerkey;
pub mod analysis;
pub mod attendance;
pub mod indicadores;
pub mod analytics;
pub mod qualidade;
pub mod semana;
pub mod card_token;
pub mod json;
pub mod intake;
pub mod listas;
pub mod servicos;
pub mod search;
pub mod classificacao;
pub mod selection;
pub mod calendar;
pub mod quiz;
pub mod radar;
pub mod opinion;
pub mod schools_import;

#[cfg(test)]
mod tests {
    use super::*;
    use grades::*;

    #[test]
    fn to_fixed_empate_vai_para_cima_como_no_js() {
        assert_eq!(js::to_fixed2(0.125), "0.13");
        assert_eq!(js::to_fixed2(8.1), "8.10");
        assert_eq!(js::to_fixed2(0.6), "0.60");
    }

    #[test]
    fn media_ponderada_com_formula() {
        let it = |id: &str, w| GradeItemMeta { id: id.into(), title: id.into(), weight: w, max_points: 10.0, period: "1".into(), recovery: false };
        let c = |id: &str, v| GradeCell { item_id: id.into(), state: GradeState::Value, value: Some(v) };
        let r = compute_average(&[c("p", 7.5), c("t", 9.0)], &[it("p", 60.0), it("t", 40.0)], &default_rules(), None);
        assert!((r.average.unwrap() - 8.1).abs() < 1e-9);
        assert!(r.formula.contains("7,50 × 0,60 + 9,00 × 0,40 = 8,10"));
        assert!(!r.partial);
    }

    #[test]
    fn arredondamentos() {
        assert_eq!(apply_rounding(8.14, "tenth"), 8.1);
        assert_eq!(apply_rounding(8.1, "half"), 8.0);
        assert_eq!(apply_rounding(8.1, "up_half"), 8.5);
    }

    #[test]
    fn nota_pt_br() {
        assert_eq!(parse_grade_input("7,5", 10.0), GradeInput::Ok { state: GradeState::Value, value: Some(7.5) });
        assert!(matches!(parse_grade_input("11", 10.0), GradeInput::Err { .. }));
        assert!(matches!(parse_grade_input("abc", 10.0), GradeInput::Err { .. }));
    }

    #[test]
    fn ciclo_mensal_transborda_como_date_utc() {
        // início em 31/01; em fevereiro Date.UTC(2025,1,31) = 03/03
        let ini = js::date_utc(2025, 0, 31);
        let now = js::date_utc(2025, 1, 20);
        assert_eq!(plans::cycle_start(ini, now), js::date_utc(2025, 0, 31));
        assert_eq!(js::utc_parts(js::date_utc(2025, 1, 31)).1, 2);
    }

    #[test]
    fn segunda_da_semana() {
        assert_eq!(semana::semana_de("2025-01-01").unwrap(), "2024-12-30");
        assert_eq!(semana::semana_de("2025-01-06").unwrap(), "2025-01-06");
    }

    #[test]
    fn token_do_cartao_ida_e_volta() {
        let (a, s) = ("11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222");
        let t = card_token::sign_card(a, s, "segredo");
        assert_eq!(card_token::verify_card(&t, "segredo"), Some((a.into(), s.into())));
        assert_eq!(card_token::verify_card(&t, "outro"), None);
    }
}

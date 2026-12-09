//! Ponte WASM: uma única função `call(nome, argsJson)` com argumentos em array JSON e resultado em JSON.
use segunda_core::*;
use serde::de::DeserializeOwned;
use serde_json::{json, Value};
use std::collections::HashMap;
use wasm_bindgen::prelude::*;

fn arg<T: DeserializeOwned>(a: &[Value], i: usize) -> Result<T, String> {
    serde_json::from_value(a.get(i).cloned().unwrap_or(Value::Null)).map_err(|e| format!("argumento {i}: {e}"))
}
fn opt<T: DeserializeOwned>(a: &[Value], i: usize) -> Result<Option<T>, String> { arg::<Option<T>>(a, i) }
fn out<T: serde::Serialize>(v: T) -> Result<Value, String> { serde_json::to_value(v).map_err(|e| e.to_string()) }

pub fn dispatch(name: &str, a: &[Value]) -> Result<Value, String> {
    use grades::*;
    match name {
        // credits
        "estimateTokens" => out(credits::estimate_tokens(arg(a, 0)?)),
        "creditsOf" => out(credits::credits_of(arg(a, 0)?)),
        // plans
        "plans" => Ok(plans::plans_json()),
        "effectiveLimits" => out(plans::effective_limits(arg(a, 0)?, opt(a, 1)?)),
        "cycleStart" => out(plans::cycle_start(arg(a, 0)?, arg(a, 1)?)),
        "cycleEnd" => out(plans::cycle_end(arg(a, 0)?)),
        "canConsume" => out(plans::can_consume(arg(a, 0)?, arg(a, 1)?, opt(a, 2)?.unwrap_or(1.0))),
        "effectivePlan" => out(plans::effective_plan(&arg::<plans::Sub>(a, 0)?, arg(a, 1)?)),
        // permissions
        "can" => out(permissions::can(opt(a, 0)?, &arg::<String>(a, 1)?)),
        "canAccessClass" => out(permissions::can_access_class(opt::<permissions::Member>(a, 0)?.as_ref(), &arg(a, 1)?)),
        // grades
        "defaultRules" => out(default_rules()),
        "applyRounding" => out(apply_rounding(arg(a, 0)?, &arg::<String>(a, 1)?)),
        "computeAverage" => out(compute_average(&arg::<Vec<GradeCell>>(a, 0)?, &arg::<Vec<GradeItemMeta>>(a, 1)?, &arg(a, 2)?, opt(a, 3)?)),
        "validateWeights" => out(validate_weights(&arg::<Vec<f64>>(a, 0)?)),
        "parseGradeInput" => out(parse_grade_input(&arg::<String>(a, 0)?, arg(a, 1)?)),
        "situation" => out(situation(opt(a, 0)?, arg(a, 1)?)),
        // answer key
        "parseAnswerKey" => out(answerkey::parse_answer_key(&arg::<String>(a, 0)?, arg(a, 1)?)),
        "scoreResponse" => out(answerkey::score_response(&arg(a, 0)?)),
        "normalizeResponse" => out(answerkey::normalize_response(&arg::<String>(a, 0)?, &arg::<String>(a, 1)?)),
        // analysis
        "analyze" => out(analysis::analyze(&arg::<Vec<_>>(a, 0)?, &arg::<Vec<_>>(a, 1)?, arg(a, 2)?, arg(a, 3)?)),
        "supportGroups" => out(analysis::support_groups(&arg::<Vec<_>>(a, 0)?, &arg::<Vec<_>>(a, 1)?, &arg::<HashMap<String, String>>(a, 2)?, opt(a, 3)?)),
        // attendance
        "summarize" => out(attendance::summarize(&arg::<Vec<String>>(a, 0)?)),
        "isLow" => out(attendance::is_low(opt(a, 0)?, opt(a, 1)?)),
        "validStatus" => out(attendance::valid_status(&arg::<String>(a, 0)?)),
        // risk
        "thresholdsFrom" => out(analytics::thresholds_from(opt(a, 0)?, opt(a, 1)?)),
        "riskOf" => out(analytics::risk_of(&arg(a, 0)?, &arg(a, 1)?)),
        "distribution" => out(analytics::distribution(&arg::<Vec<f64>>(a, 0)?, arg(a, 1)?, opt::<usize>(a, 2)?.unwrap_or(5))),
        "mean" => out(analytics::mean(&arg::<Vec<f64>>(a, 0)?)),
        // indicadores
        "atividadesPendentes" => out(indicadores::atividades_pendentes(&arg::<Vec<_>>(a, 0)?, &arg(a, 1)?, &arg(a, 2)?)),
        "semanasRecentes" => out(indicadores::semanas_recentes(&arg::<Vec<i64>>(a, 0)?, arg(a, 1)?, opt::<usize>(a, 2)?.unwrap_or(8))),
        "acumuladoMensal" => out(indicadores::acumulado_mensal(&arg::<Vec<i64>>(a, 0)?, arg(a, 1)?, opt::<i64>(a, 2)?.unwrap_or(6))),
        "mensagemDesempenho" => out(indicadores::mensagem_desempenho(opt(a, 0)?, opt::<f64>(a, 1)?.unwrap_or(6.0))),
        // qualidade
        "problemasDaQuestao" => out(qualidade::problemas_da_questao(&arg(a, 0)?)),
        "impressaoDigital" => {
            let q: qualidade::Questao = arg(a, 0)?;
            out(qualidade::impressao_digital(q.statement.as_deref(), &q.alternatives))
        }
        // search
        "norm" => out(search::norm(&arg::<String>(a, 0)?)),
        "parseQuery" => out(search::parse_query(&arg::<String>(a, 0)?)),
        "scoreDoc" => out(search::score_doc(&arg(a, 0)?, &arg(a, 1)?)),
        "variantes" => out(search::variantes(&arg::<String>(a, 0)?)),
        "highlight" => out(search::highlight(&arg::<String>(a, 0)?, &arg::<Vec<String>>(a, 1)?)),
        "searchNormOf" => out(search::search_norm_of(&arg(a, 0)?)),
        "classificar" => out(classificacao::classificar(&arg(a, 0)?)),
        // selection
        "checkIntegrity" => out(selection::check_integrity(&arg(a, 0)?).map(|v| v.to_json())),
        "evaluate" => out(selection::evaluate(&arg(a, 0)?, &arg(a, 1)?).to_json()),
        "selectQuestions" => out(selection::select_questions(&arg::<Vec<_>>(a, 0)?, &arg(a, 1)?, &arg(a, 2)?)),
        "scopeConflicts" => out(selection::scope_conflicts(&arg::<Vec<_>>(a, 0)?, &arg(a, 1)?)),
        // calendar
        "expand" => out(calendar::expand(&arg::<Vec<_>>(a, 0)?, arg(a, 1)?, arg(a, 2)?)),
        "slotConflicts" => out(calendar::slot_conflicts(&arg(a, 0)?, &arg::<Vec<_>>(a, 1)?)),
        "validTime" => out(calendar::valid_time(&arg::<String>(a, 0)?)),
        "overlaps" => { let (x, y): (calendar::Span, calendar::Span) = (arg(a, 0)?, arg(a, 1)?); out(calendar::overlaps((&x.start_time, &x.end_time), (&y.start_time, &y.end_time))) }
        // quiz
        "pontosDaResposta" => out(quiz::pontos_da_resposta(arg(a, 0)?, arg(a, 1)?, arg(a, 2)?)),
        "normalizarCodigo" => out(quiz::normalizar_codigo(&arg::<String>(a, 0)?)),
        "normalizarApelido" => out(quiz::normalizar_apelido(&arg::<String>(a, 0)?)),
        "lerPerguntas" => out(quiz::ler_perguntas(&arg::<String>(a, 0)?)),
        "perguntasParaTexto" => out(quiz::perguntas_para_texto(&arg::<Vec<_>>(a, 0)?)),
        "validarPerguntas" => out(quiz::validar_perguntas(a.get(0).unwrap_or(&Value::Null))),
        // radar / parecer
        "gradeDrop" => out(radar::grade_drop(&arg::<Vec<f64>>(a, 0)?, &arg(a, 1)?)),
        "consecutiveAbsences" => out(radar::consecutive_absences(&arg::<Vec<String>>(a, 0)?)),
        "radarOf" => out(radar::radar_of(&arg(a, 0)?, &arg(a, 1)?)),
        "templateOpinion" => out(opinion::template_opinion(&arg(a, 0)?, &arg::<Vec<_>>(a, 1)?)),
        // escolas
        "titleCase" => out(schools_import::title_case(&arg::<String>(a, 0)?)),
        "missingColumns" => out(schools_import::missing_columns(&arg::<Vec<String>>(a, 0)?)),
        "toSchool" => out(schools_import::to_school(&arg::<HashMap<String, String>>(a, 0)?)),
        // serviços
        "verifyStripeSignature" => out(servicos::verify_stripe_signature(&arg::<String>(a, 0)?, &arg::<String>(a, 1)?, &arg::<String>(a, 2)?, arg(a, 3)?, arg(a, 4)?)),
        "verifyMercadoPagoSignature" => out(servicos::verify_mercadopago_signature(&arg::<String>(a, 0)?, &arg::<String>(a, 1)?, &arg::<String>(a, 2)?, &arg::<String>(a, 3)?)),
        "passwordProblem" => out(servicos::password_problem(&arg::<String>(a, 0)?)),
        "slug" => out(servicos::slug(&arg::<String>(a, 0)?)),
        "escapeHtml" => out(servicos::escape_html(&arg::<String>(a, 0)?)),
        "layoutMail" => out(servicos::layout_mail(&arg::<String>(a, 0)?, &arg::<String>(a, 1)?, opt::<(String, String)>(a, 2)?.as_ref().map(|(h, l)| (h.as_str(), l.as_str())))),
        "normalizeSender" => out(servicos::normalize_sender(&arg::<String>(a, 0)?)),
        "splitMinutes" => out(servicos::split_minutes(arg(a, 0)?)),
        // misc
        "semanaDe" => out(semana::semana_de(&arg::<String>(a, 0)?)?),
        "signCard" => out(card_token::sign_card(&arg::<String>(a, 0)?, &arg::<String>(a, 1)?, &arg::<String>(a, 2)?)),
        "verifyCard" => out(card_token::verify_card(&arg::<String>(a, 0)?, &arg::<String>(a, 1)?).map(|(a, s)| json!({ "appId": a, "studentId": s }))),
        "extrairJson" => out(json::extrair_json(&arg::<String>(a, 0)?)),
        "interpretarResposta" => out(json::interpretar_resposta(&arg(a, 0)?, &arg::<Vec<String>>(a, 1)?)),
        "podeCriar" => out(intake::pode_criar(&arg::<Vec<intake::Msg>>(a, 0)?, arg(a, 1)?)),
        "lerLinks" => out(listas::ler_links(&arg::<String>(a, 0)?)),
        _ => Err(format!("função desconhecida: {name}")),
    }
}

#[wasm_bindgen]
pub fn call(name: &str, args_json: &str) -> Result<String, JsError> {
    let args: Vec<Value> = serde_json::from_str(args_json).map_err(|e| JsError::new(&e.to_string()))?;
    let v = dispatch(name, &args).map_err(|e| JsError::new(&e))?;
    serde_json::to_string(&v).map_err(|e| JsError::new(&e.to_string()))
}

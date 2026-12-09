use crate::js::utc_parts;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

const DIA: i64 = 86_400_000;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Item { pub id: String, pub class_id: String }

/// Atividade pendente: ainda falta lançar a nota de algum aluno ativo da turma.
pub fn atividades_pendentes(itens: &[Item], ativos: &HashMap<String, f64>, lancadas: &HashMap<String, f64>) -> usize {
    itens.iter().filter(|i| lancadas.get(&i.id).copied().unwrap_or(0.0) < ativos.get(&i.class_id).copied().unwrap_or(0.0)).count()
}

fn seg(ms: i64) -> i64 {
    let (_, _, _, dow) = utc_parts(ms);
    ms.div_euclid(DIA) * DIA - ((dow + 6) % 7) * DIA
}

/// Contagem por semana (segunda a domingo) nas últimas `n` semanas, da mais antiga para a mais recente.
pub fn semanas_recentes(datas: &[i64], hoje: i64, n: usize) -> Vec<u32> {
    let fim = seg(hoje);
    let mut out = vec![0u32; n];
    for d in datas {
        let k = ((fim - seg(*d)) as f64 / (7 * DIA) as f64).round() as i64;
        if k >= 0 && (k as usize) < n { out[n - 1 - k as usize] += 1; }
    }
    out
}

/// Total acumulado ao fim de cada um dos últimos `n` meses.
pub fn acumulado_mensal(datas: &[i64], hoje: i64, n: i64) -> Vec<usize> {
    let (y, m, _, _) = utc_parts(hoje);
    (0..n).rev().map(|i| {
        let limite = crate::js::date_utc(y, m - i + 1, 1);
        datas.iter().filter(|d| **d < limite).count()
    }).collect()
}

#[derive(Serialize)]
pub struct Mensagem { pub titulo: &'static str, pub apoio: &'static str, pub tom: &'static str }

pub fn mensagem_desempenho(media: Option<f64>, pass_mark: f64) -> Mensagem {
    match media {
        None => Mensagem { titulo: "Ainda sem notas lançadas.", apoio: "Lance as primeiras notas para acompanhar o desempenho.", tom: "vazio" },
        Some(m) if m >= 7f64.max(pass_mark + 1.0) => Mensagem { titulo: "Sua turma está com um bom desempenho!", apoio: "Continue assim.", tom: "ok" },
        Some(m) if m >= pass_mark => Mensagem { titulo: "Desempenho dentro do esperado.", apoio: "Vale olhar as atividades com média mais baixa.", tom: "atencao" },
        _ => Mensagem { titulo: "A média geral está abaixo do esperado.", apoio: "Veja os alunos em risco e retome os conteúdos.", tom: "risco" },
    }
}

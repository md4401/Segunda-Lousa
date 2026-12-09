use serde::Deserialize;

#[derive(Deserialize, Clone, Copy, PartialEq, Debug)]
#[serde(rename_all = "lowercase")]
pub enum Role { Admin, Coordinator, Teacher, Student, Guardian }

pub fn is_portal_role(r: Option<Role>) -> bool { matches!(r, Some(Role::Student) | Some(Role::Guardian)) }

/// Matriz papel → ações. Gestão institucional não tem acesso pedagógico por padrão (PRD cap. 29).
pub fn can(role: Option<Role>, action: &str) -> bool {
    let list: &[&str] = match role {
        Some(Role::Admin) => &["org.manage", "org.invite", "org.billing", "org.templates", "class.create", "class.view_all", "member.view"],
        Some(Role::Coordinator) => &["org.templates", "org.reports", "doc.review", "class.view_all", "member.view", "class.create"],
        Some(Role::Teacher) => &["class.create"],
        _ => &[],
    };
    list.contains(&action)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Member { pub role: Role, pub org_id: String, pub user_id: String }
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Class { pub org_id: String, pub teacher_ids: Vec<String> }

/// Professor só enxerga turmas atribuídas; coordenação enxerga as da unidade; gestão só com atribuição explícita.
pub fn can_access_class(m: Option<&Member>, cls: &Class) -> bool {
    let Some(m) = m else { return false };
    if m.org_id != cls.org_id || is_portal_role(Some(m.role)) { return false; }
    if m.role == Role::Coordinator { return true; }
    cls.teacher_ids.contains(&m.user_id)
}

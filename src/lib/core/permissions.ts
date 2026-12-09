import { rs } from "../rust";
// Matriz de permissões no núcleo Rust (rust/core/src/permissions.rs).
export type Role = "admin" | "coordinator" | "teacher" | "student" | "guardian";
export const isPortalRole = (r: Role | null | undefined) => r === "student" || r === "guardian";
export type Action =
  | "org.manage" | "org.invite" | "org.billing" | "org.templates" | "org.reports"
  | "class.create" | "class.view_all" | "doc.review" | "member.view";

export const can = (role: Role | null | undefined, action: Action) => rs<boolean>("can", role ?? null, action);

/** Professor só enxerga turmas atribuídas; coordenação enxerga as da unidade; gestão só com atribuição explícita. */
export const canAccessClass = (
  m: { role: Role; orgId: string; userId: string } | null,
  cls: { orgId: string; teacherIds: string[] },
) => rs<boolean>("canAccessClass", m ? { role: m.role, orgId: m.orgId, userId: m.userId } : null, cls);

export const ROLE_LABEL: Record<Role, string> = { admin: "Gestão institucional", coordinator: "Coordenação", teacher: "Professor", student: "Aluno", guardian: "Responsável" };

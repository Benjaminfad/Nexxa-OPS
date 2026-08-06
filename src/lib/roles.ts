export type AppRole = "admin" | "responder" | "viewer";

export function getEffectiveRole(roles: string[] | undefined, accountRole?: string): AppRole {
  const normalized = new Set([...(roles || []), accountRole || ""].map((role) => role.toLowerCase()));
  if (normalized.has("admin")) return "admin";
  if (normalized.has("responder")) return "responder";
  return "viewer";
}

export function roleCanRespond(role: AppRole) {
  return role === "admin" || role === "responder";
}

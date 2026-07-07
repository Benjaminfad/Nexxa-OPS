const STORAGE_KEY = "nexxa-incident-categories";

export function normalizeIncidentCategory(category: unknown) {
  const value = String(category || "").trim().toLowerCase();
  return value === "request" || value === "requests" ? "request" : "issue";
}

function readCategoryMap(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeCategoryMap(map: Record<string, string>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

export function rememberIncidentCategory(id: string | number | undefined, category: unknown) {
  if (id == null) return;
  const key = String(id);
  const map = readCategoryMap();
  map[key] = normalizeIncidentCategory(category);
  writeCategoryMap(map);
}

export function getRememberedIncidentCategory(id: string | number | undefined) {
  if (id == null) return "";
  return readCategoryMap()[String(id)] || "";
}

export function withRememberedIncidentCategory<T extends { id?: string | number; category?: string }>(incident: T): T {
  if (!incident) return incident;
  const remembered = getRememberedIncidentCategory(incident.id);
  const category = incident.category ? normalizeIncidentCategory(incident.category) : remembered || "issue";
  if (incident.category) rememberIncidentCategory(incident.id, category);
  return { ...incident, category };
}

const configuredApiBase = (import.meta.env.VITE_API_BASE_URL || "").trim();

// Netlify deploys use the same-origin /api proxy so deploy previews do not need
// to be allowlisted by the API's CORS policy. A direct API URL is only useful
// for local Vite development.
export const API_BASE_URL = import.meta.env.DEV ? configuredApiBase.replace(/\/+$/, "") : "";

export function apiUrl(path: string) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalizedPath}` : normalizedPath;
}

function getIdentityToken() {
  const match = document.cookie.match(/(?:^|; )nf_jwt=([^;]*)/);
  if (!match) return "";
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function apiFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (!headers.has("Authorization")) {
    const token = getIdentityToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(apiUrl(path), { ...init, headers, credentials: API_BASE_URL ? "omit" : "same-origin" });
}

export async function downloadCsv(path: string, filename: string) {
  const response = await apiFetch(path);
  if (!response.ok) throw new Error("Failed to export incidents");
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

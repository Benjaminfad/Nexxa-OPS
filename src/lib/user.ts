import type { User } from "@netlify/identity";

function metadataName(user: User | null | undefined) {
  const fullName = user?.userMetadata?.full_name;
  const name = user?.userMetadata?.name;
  return typeof fullName === "string"
    ? fullName
    : typeof name === "string"
      ? name
      : "";
}

export function displayNameFromEmail(email: string | undefined) {
  const local = String(email || "").split("@")[0];
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function getUserDisplayName(user: User | null | undefined) {
  return String(metadataName(user) || user?.name || "").trim().replace(/\s+/g, " ")
    || displayNameFromEmail(user?.email)
    || "User";
}

export function getUserInitial(user: User | null | undefined) {
  return getUserDisplayName(user).charAt(0).toUpperCase() || "U";
}

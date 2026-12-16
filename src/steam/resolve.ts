import { isSteamId64 } from "../utils/friendCode.js";
import { resolveVanityURL } from "./client.js";

export class ResolveError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 400, code = "BAD_PROFILE") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function extractVanity(input: string): string | null {
  const trimmed = input.trim();
  // URL forms
  try {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const u = new URL(trimmed);
      if (!/(^|\.)steamcommunity\.com$/i.test(u.hostname)) return null;
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts.length >= 2 && parts[0] === "profiles" && /^\d{17}$/.test(parts[1])) {
        return parts[1]; // actually an id
      }
      if (parts.length >= 2 && (parts[0] === "id" || parts[0] === "profiles")) {
        return decodeURIComponent(parts[1]);
      }
      return null;
    }
  } catch {
    return null;
  }
  // raw
  if (/^\d{17}$/.test(trimmed)) return trimmed;
  // vanity name (allow letters, numbers, _ -)
  if (/^[A-Za-z0-9_-]{2,64}$/.test(trimmed)) return trimmed;
  return null;
}

export async function resolveProfileInput(input: string): Promise<string> {
  if (!input || !input.trim()) {
    throw new ResolveError("Missing profile", 400, "MISSING_PROFILE");
  }
  const extracted = extractVanity(input.trim());
  if (!extracted) {
    throw new ResolveError("Invalid profile input", 400, "INVALID_PROFILE");
  }
  if (isSteamId64(extracted)) return extracted;
  const resolved = await resolveVanityURL(extracted);
  if (!resolved) {
    throw new ResolveError("Profile not found", 404, "PROFILE_NOT_FOUND");
  }
  return resolved;
}

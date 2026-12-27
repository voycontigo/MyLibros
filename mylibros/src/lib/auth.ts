// Server-only: password hashing (scrypt, no native deps) + session helpers.
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { useSession } from "@tanstack/react-start/server";
import { readAddonOptions } from "./db";

const SESSION_NAME = "mylibros_session";

export interface SessionData {
  userId?: number;
}

function sessionSecret(): string {
  const fromEnv = process.env["SESSION_SECRET"];
  const fromAddon = readAddonOptions().session_secret;
  const secret = (fromEnv && fromEnv !== "" ? fromEnv : fromAddon) ?? "";
  // h3 requires at least 32 chars. If none is configured we fall back to a
  // fixed dev secret and pad it; configure SESSION_SECRET in production.
  if (secret.length >= 32) return secret;
  return (secret || "mylibros-dev-insecure-session-key").padEnd(32, "0");
}

export function getAppSession() {
  return useSession<SessionData>({
    name: SESSION_NAME,
    password: sessionSecret(),
    // 30 days — keeps the session on phones/PWAs across restarts.
    maxAge: 60 * 60 * 24 * 30,
    cookie: {
      sameSite: "lax",
      httpOnly: true,
      path: "/",
      // Works over both http (LAN) and https (DuckDNS/reverse proxy).
      secure: false,
    },
  });
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[1]!, "hex");
  const expected = Buffer.from(parts[2]!, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

import crypto from "crypto";

const SESSION_COOKIE = "budget_session";
const SESSION_DAYS = 30;

export function getSessionCookieName() {
  return SESSION_COOKIE;
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  try {
    const [algo, salt, hash] = String(stored || "").split("$");
    if (algo !== "scrypt" || !salt || !hash) return false;
    const actual = Buffer.from(hash, "hex");
    const derived = crypto.scryptSync(String(password), salt, 64);
    if (actual.length !== derived.length) return false;
    return crypto.timingSafeEqual(actual, derived);
  } catch {
    return false;
  }
}

export function createSessionToken() {
  return crypto.randomBytes(32).toString("hex");
}

export function sessionExpiryDate() {
  const d = new Date();
  d.setDate(d.getDate() + SESSION_DAYS);
  return d.toISOString();
}

export function sessionCookieOptions(expiresAt) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt ? new Date(expiresAt) : undefined,
  };
}

export function normalizeUsername(username) {
  return String(username || "").trim().toLowerCase();
}

export function isValidUsername(username) {
  return /^[a-z0-9._-]{3,30}$/.test(String(username || ""));
}

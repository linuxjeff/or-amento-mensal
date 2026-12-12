import { cookies } from "next/headers";
import { getSessionCookieName, sessionCookieOptions } from "./auth";
import { getSessionUser, resolveAccessibleBudget } from "./db";

export function getAuthUser() {
  const cookieStore = cookies();
  const token = cookieStore.get(getSessionCookieName())?.value;
  if (!token) return null;
  return getSessionUser(token);
}

export function requireAuthUser() {
  const user = getAuthUser();
  if (!user) {
    const err = new Error("Não autenticado.");
    err.code = "UNAUTHORIZED";
    throw err;
  }
  return user;
}

export function requireAdminUser() {
  const user = requireAuthUser();
  if (!user.is_admin) {
    const err = new Error("Acesso restrito ao administrador.");
    err.code = "FORBIDDEN";
    throw err;
  }
  return user;
}

export function requireBudgetAccess(userId, requestedBudgetId) {
  const budget = resolveAccessibleBudget(userId, requestedBudgetId);
  if (!budget) {
    const err = new Error("Orçamento não encontrado.");
    err.code = "NOT_FOUND";
    throw err;
  }
  // If a specific budget was requested but resolve returned a different one, treat as forbidden.
  if (requestedBudgetId !== null && requestedBudgetId !== undefined && String(requestedBudgetId) !== "") {
    if (Number(budget.id) !== Number(requestedBudgetId)) {
      const err = new Error("Sem acesso a este orçamento.");
      err.code = "FORBIDDEN";
      throw err;
    }
  }
  return budget;
}

export function setSessionCookie(token, expiresAt) {
  cookies().set(getSessionCookieName(), token, sessionCookieOptions(expiresAt));
}

export function clearSessionCookie() {
  const name = getSessionCookieName();
  cookies().set(name, "", { ...sessionCookieOptions(new Date(0)), maxAge: 0 });
}

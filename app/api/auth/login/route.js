import { NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieName,
  isValidUsername,
  normalizeUsername,
  sessionCookieOptions,
  sessionExpiryDate,
  verifyPassword,
} from "@/lib/auth";
import { createSession, getUserByUsername, listAccessibleBudgets, resolveAccessibleBudget } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const username = normalizeUsername(body?.username);
    const password = String(body?.password || "");

    if (!isValidUsername(username) || !password) {
      return NextResponse.json({ error: "Usuário ou senha inválidos." }, { status: 400 });
    }

    const user = getUserByUsername(username);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json({ error: "Usuário ou senha inválidos." }, { status: 401 });
    }

    const token = createSessionToken();
    const expiresAt = sessionExpiryDate();
    createSession(user.id, token, expiresAt);

    const budgets = user.is_admin ? [] : listAccessibleBudgets(user.id);
    const currentBudget = user.is_admin ? null : resolveAccessibleBudget(user.id, budgets[0]?.id);

    const res = NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        is_admin: !!user.is_admin,
        must_change_password: !!user.must_change_password,
      },
      budgets,
      currentBudget,
    });
    res.cookies.set(getSessionCookieName(), token, sessionCookieOptions(expiresAt));
    return res;
  } catch (error) {
    console.error("POST /api/auth/login error", error);
    return NextResponse.json({ error: "Erro ao entrar." }, { status: 500 });
  }
}

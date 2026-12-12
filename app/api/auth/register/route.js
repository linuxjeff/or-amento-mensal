import { NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieName,
  hashPassword,
  isValidUsername,
  normalizeUsername,
  sessionCookieOptions,
  sessionExpiryDate,
} from "@/lib/auth";
import { createSession, createUser, getUserByUsername, listAccessibleBudgets, resolveAccessibleBudget } from "@/lib/db";
import { validatePassword } from "@/lib/password-policy";

export const runtime = "nodejs";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const username = normalizeUsername(body?.username);
    const password = String(body?.password || "");

    if (!isValidUsername(username)) {
      return NextResponse.json(
        { error: "Usuário inválido. Use 3-30 caracteres (letras, números, ponto, _ ou -)." },
        { status: 400 }
      );
    }
    if (username === "admin") {
      return NextResponse.json({ error: "Este nome de usuário é reservado." }, { status: 400 });
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.ok) {
      return NextResponse.json({ error: passwordCheck.message }, { status: 400 });
    }

    if (getUserByUsername(username)) {
      return NextResponse.json({ error: "Esse nome de usuário já está em uso." }, { status: 409 });
    }

    const user = createUser({
      username,
      passwordHash: hashPassword(password),
      isAdmin: false,
      mustChangePassword: false,
    });
    const token = createSessionToken();
    const expiresAt = sessionExpiryDate();
    createSession(user.id, token, expiresAt);

    const budgets = listAccessibleBudgets(user.id);
    const currentBudget = resolveAccessibleBudget(user.id, budgets[0]?.id);

    const res = NextResponse.json({
      user: { id: user.id, username: user.username, is_admin: !!user.is_admin, must_change_password: !!user.must_change_password },
      budgets,
      currentBudget,
    });
    res.cookies.set(getSessionCookieName(), token, sessionCookieOptions(expiresAt));
    return res;
  } catch (error) {
    if (error?.code === "DUPLICATE") {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("POST /api/auth/register error", error);
    return NextResponse.json({ error: "Erro ao criar conta." }, { status: 500 });
  }
}

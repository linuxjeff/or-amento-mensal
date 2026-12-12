import { NextResponse } from "next/server";
import { hashPassword, isValidUsername, normalizeUsername } from "@/lib/auth";
import { createUser, getUserByUsername, listUsers } from "@/lib/db";
import { getAuthUser } from "@/lib/server-auth";
import { validatePassword } from "@/lib/password-policy";

export const runtime = "nodejs";

function forbidden() {
  return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
}
function unauthorized() {
  return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
}

export async function GET() {
  try {
    const user = getAuthUser();
    if (!user) return unauthorized();
    if (!user.is_admin) return forbidden();
    return NextResponse.json({ users: listUsers() });
  } catch (error) {
    console.error("GET /api/admin/users error", error);
    return NextResponse.json({ error: "Erro ao listar usuários." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = getAuthUser();
    if (!user) return unauthorized();
    if (!user.is_admin) return forbidden();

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

    const passwordCheck = validatePassword(password, { username });
    if (!passwordCheck.ok) {
      return NextResponse.json({ error: passwordCheck.message }, { status: 400 });
    }

    if (getUserByUsername(username)) {
      return NextResponse.json({ error: "Esse nome de usuário já está em uso." }, { status: 409 });
    }

    const created = createUser({
      username,
      passwordHash: hashPassword(password),
      isAdmin: false,
      mustChangePassword: true, // force password change on first access
    });
    return NextResponse.json({ user: created, users: listUsers() }, { status: 201 });
  } catch (error) {
    if (error?.code === "DUPLICATE") return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("POST /api/admin/users error", error);
    return NextResponse.json({ error: "Erro ao criar usuário." }, { status: 500 });
  }
}

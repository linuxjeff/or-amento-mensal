import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import { deleteUserById, getUserById, listUsers, updateUserPassword } from "@/lib/db";
import { getAuthUser } from "@/lib/server-auth";
import { validatePassword } from "@/lib/password-policy";

export const runtime = "nodejs";

function forbidden(msg = "Acesso restrito ao administrador.") {
  return NextResponse.json({ error: msg }, { status: 403 });
}
function unauthorized() {
  return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
}

export async function PATCH(request, { params }) {
  try {
    const admin = getAuthUser();
    if (!admin) return unauthorized();
    if (!admin.is_admin) return forbidden();

    const id = Number(params?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    const target = getUserById(id);
    if (!target) return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });

    const body = await request.json().catch(() => ({}));
    const password = String(body?.password || "");
    const passwordCheck = validatePassword(password, { username: target.username });
    if (!passwordCheck.ok) {
      return NextResponse.json({ error: passwordCheck.message }, { status: 400 });
    }

    // When admin resets a password, require change on next login.
    updateUserPassword(id, hashPassword(password), { mustChangePassword: true });
    return NextResponse.json({ ok: true, users: listUsers() });
  } catch (error) {
    console.error("PATCH /api/admin/users/[id] error", error);
    return NextResponse.json({ error: "Erro ao atualizar usuário." }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  try {
    const admin = getAuthUser();
    if (!admin) return unauthorized();
    if (!admin.is_admin) return forbidden();

    const id = Number(params?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }
    if (id === admin.id) {
      return NextResponse.json({ error: "O administrador não pode excluir a própria conta." }, { status: 400 });
    }

    const target = getUserById(id);
    if (!target) return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    if (target.is_admin) {
      return NextResponse.json({ error: "Não é possível excluir outro administrador." }, { status: 400 });
    }

    deleteUserById(id);
    return NextResponse.json({ ok: true, users: listUsers() });
  } catch (error) {
    console.error("DELETE /api/admin/users/[id] error", error);
    return NextResponse.json({ error: "Erro ao excluir usuário." }, { status: 500 });
  }
}

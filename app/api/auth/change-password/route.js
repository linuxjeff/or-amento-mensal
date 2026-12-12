import { NextResponse } from "next/server";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { getUserByUsername, updateUserPassword } from "@/lib/db";
import { getAuthUser } from "@/lib/server-auth";
import { validatePassword } from "@/lib/password-policy";

export const runtime = "nodejs";

export async function POST(request) {
  try {
    const authUser = getAuthUser();
    if (!authUser) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const currentPassword = String(body?.currentPassword || "");
    const newPassword = String(body?.newPassword || "");
    const confirmPassword = String(body?.confirmPassword || "");

    if (!currentPassword || !newPassword || !confirmPassword) {
      return NextResponse.json({ error: "Preencha todos os campos." }, { status: 400 });
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json({ error: "A confirmação da nova senha não confere." }, { status: 400 });
    }

    if (currentPassword === newPassword) {
      return NextResponse.json({ error: "A nova senha deve ser diferente da senha atual." }, { status: 400 });
    }

    const fullUser = getUserByUsername(authUser.username);
    if (!fullUser || !verifyPassword(currentPassword, fullUser.password_hash)) {
      return NextResponse.json({ error: "Senha atual incorreta." }, { status: 400 });
    }

    const check = validatePassword(newPassword, { username: authUser.username });
    if (!check.ok) {
      return NextResponse.json({ error: check.message }, { status: 400 });
    }

    updateUserPassword(authUser.id, hashPassword(newPassword), { mustChangePassword: false });

    return NextResponse.json({
      ok: true,
      user: {
        id: authUser.id,
        username: authUser.username,
        is_admin: !!authUser.is_admin,
        must_change_password: false,
      },
    });
  } catch (error) {
    console.error("POST /api/auth/change-password error", error);
    return NextResponse.json({ error: "Erro ao alterar senha." }, { status: 500 });
  }
}

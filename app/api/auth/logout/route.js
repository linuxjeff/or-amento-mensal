import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSessionCookieName, sessionCookieOptions } from "@/lib/auth";
import { deleteSession } from "@/lib/db";

export const runtime = "nodejs";

export async function POST() {
  try {
    const cookieStore = cookies();
    const name = getSessionCookieName();
    const token = cookieStore.get(name)?.value;
    if (token) deleteSession(token);

    const res = NextResponse.json({ ok: true });
    res.cookies.set(name, "", { ...sessionCookieOptions(new Date(0)), maxAge: 0 });
    return res;
  } catch (error) {
    console.error("POST /api/auth/logout error", error);
    return NextResponse.json({ error: "Erro ao sair." }, { status: 500 });
  }
}

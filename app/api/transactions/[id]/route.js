import { NextResponse } from "next/server";
import { deleteTransaction } from "@/lib/db";
import { getAuthUser, requireBudgetAccess } from "@/lib/server-auth";

export const runtime = "nodejs";

function unauthorized() {
  return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
}

export async function DELETE(request, { params }) {
  try {
    const user = getAuthUser();
    if (!user) return unauthorized();

    const id = Number(params?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const budget = requireBudgetAccess(user.id, searchParams.get("budgetId"));

    const removed = deleteTransaction(id, budget.id);
    if (!removed) {
      return NextResponse.json({ error: "Transação não encontrada." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error?.code === "FORBIDDEN") return NextResponse.json({ error: error.message }, { status: 403 });
    console.error("DELETE /api/transactions/[id] error", error);
    return NextResponse.json({ error: "Erro ao excluir transação." }, { status: 500 });
  }
}

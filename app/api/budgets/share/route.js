import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/server-auth";
import { listBudgetShares, shareBudgetWithUsername } from "@/lib/db";

export const runtime = "nodejs";

function unauthorized() {
  return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
}

export async function GET(request) {
  try {
    const user = getAuthUser();
    if (!user) return unauthorized();

    const { searchParams } = new URL(request.url);
    const budgetId = Number(searchParams.get("budgetId"));
    if (!Number.isInteger(budgetId) || budgetId <= 0) {
      return NextResponse.json({ error: "budgetId inválido." }, { status: 400 });
    }

    const shares = listBudgetShares(budgetId, user.id);
    return NextResponse.json({ budgetId, shares });
  } catch (error) {
    if (error?.code === "FORBIDDEN") return NextResponse.json({ error: error.message }, { status: 403 });
    console.error("GET /api/budgets/share error", error);
    return NextResponse.json({ error: "Erro ao carregar compartilhamentos." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = getAuthUser();
    if (!user) return unauthorized();

    const body = await request.json().catch(() => ({}));
    const budgetId = Number(body?.budgetId);
    const username = String(body?.username || "").trim().toLowerCase();

    if (!Number.isInteger(budgetId) || budgetId <= 0) {
      return NextResponse.json({ error: "budgetId inválido." }, { status: 400 });
    }
    if (!username) {
      return NextResponse.json({ error: "Informe o nome de usuário para compartilhar." }, { status: 400 });
    }

    const result = shareBudgetWithUsername({ ownerUserId: user.id, budgetId, username });
    const shares = listBudgetShares(budgetId, user.id);
    return NextResponse.json({ ...result, shares }, { status: 201 });
  } catch (error) {
    if (error?.code === "FORBIDDEN") return NextResponse.json({ error: error.message }, { status: 403 });
    if (error?.code === "NOT_FOUND") return NextResponse.json({ error: error.message }, { status: 404 });
    if (error?.code === "VALIDATION") return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("POST /api/budgets/share error", error);
    return NextResponse.json({ error: "Erro ao compartilhar orçamento." }, { status: 500 });
  }
}

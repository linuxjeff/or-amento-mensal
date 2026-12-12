import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/server-auth";
import { listAccessibleBudgets, resolveAccessibleBudget } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request) {
  try {
    const user = getAuthUser();
    if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const requestedBudgetId = searchParams.get("budgetId");
    const budgets = listAccessibleBudgets(user.id);
    const currentBudget = resolveAccessibleBudget(user.id, requestedBudgetId || budgets[0]?.id);
    return NextResponse.json({ budgets, currentBudget });
  } catch (error) {
    console.error("GET /api/budgets error", error);
    return NextResponse.json({ error: "Erro ao carregar orçamentos." }, { status: 500 });
  }
}

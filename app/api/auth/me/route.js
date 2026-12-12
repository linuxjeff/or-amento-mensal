import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/server-auth";
import { listAccessibleBudgets, resolveAccessibleBudget } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request) {
  try {
    const user = getAuthUser();
    if (!user) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const requestedBudgetId = searchParams.get("budgetId");
    const budgets = user.is_admin ? [] : listAccessibleBudgets(user.id);
    const currentBudget = user.is_admin ? null : resolveAccessibleBudget(user.id, requestedBudgetId || budgets[0]?.id);

    return NextResponse.json({
      authenticated: true,
      user: {
        id: user.id,
        username: user.username,
        is_admin: !!user.is_admin,
        must_change_password: !!user.must_change_password,
      },
      budgets,
      currentBudget,
    });
  } catch (error) {
    console.error("GET /api/auth/me error", error);
    return NextResponse.json({ error: "Erro ao carregar sessão." }, { status: 500 });
  }
}

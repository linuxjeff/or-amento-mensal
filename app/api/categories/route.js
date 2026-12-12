import { NextResponse } from "next/server";
import { createCategory, listCategories } from "@/lib/db";
import { getAuthUser, requireBudgetAccess } from "@/lib/server-auth";

export const runtime = "nodejs";

function unauthorized() {
  return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
}

export async function GET(request) {
  try {
    const user = getAuthUser();
    if (!user) return unauthorized();

    const { searchParams } = new URL(request.url);
    const budget = requireBudgetAccess(user.id, searchParams.get("budgetId"));
    return NextResponse.json({ budget, categories: listCategories(budget.id) });
  } catch (error) {
    if (error?.code === "FORBIDDEN") return NextResponse.json({ error: error.message }, { status: 403 });
    console.error("GET /api/categories error", error);
    return NextResponse.json({ error: "Erro ao carregar categorias." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = getAuthUser();
    if (!user) return unauthorized();

    const body = await request.json().catch(() => ({}));
    const budget = requireBudgetAccess(user.id, body?.budgetId);
    const name = String(body?.name || "").trim();
    const category = createCategory(name, budget.id);
    return NextResponse.json({ budget, category, categories: listCategories(budget.id) }, { status: 201 });
  } catch (error) {
    if (error?.code === "FORBIDDEN") return NextResponse.json({ error: error.message }, { status: 403 });
    if (error?.code === "VALIDATION") {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error?.code === "DUPLICATE") {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("POST /api/categories error", error);
    return NextResponse.json({ error: "Erro ao criar categoria." }, { status: 500 });
  }
}

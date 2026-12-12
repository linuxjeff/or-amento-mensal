import { NextResponse } from "next/server";
import {
  createTransaction,
  getMonthSummary,
  listMonths,
  listTransactions,
} from "@/lib/db";
import { getAuthUser, requireBudgetAccess } from "@/lib/server-auth";

export const runtime = "nodejs";

function parseAmountToCents(input) {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") {
    if (!Number.isFinite(input) || input <= 0) return null;
    return Math.round(input * 100);
  }

  let raw = String(input).trim();
  if (!raw) return null;

  const hasComma = raw.includes(",");
  const hasDot = raw.includes(".");
  if (hasComma && hasDot) {
    if (raw.lastIndexOf(",") > raw.lastIndexOf(".")) {
      raw = raw.replace(/\./g, "").replace(",", "."); // pt-BR
    } else {
      raw = raw.replace(/,/g, ""); // en-US
    }
  } else if (hasComma) {
    raw = raw.replace(/\./g, "").replace(",", ".");
  } else if (hasDot) {
    const parts = raw.split(".");
    const looksLikeThousands = parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3);
    if (looksLikeThousands) raw = raw.replace(/\./g, "");
  }

  raw = raw.replace(/[^0-9.-]/g, "");
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num * 100);
}

function isValidDate(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(date || ""));
}

function normalizeMonth(month) {
  if (!month) return null;
  const m = String(month).trim();
  return /^\d{4}-\d{2}$/.test(m) ? m : null;
}

function unauthorized() {
  return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
}

export async function GET(request) {
  try {
    const user = getAuthUser();
    if (!user) return unauthorized();

    const { searchParams } = new URL(request.url);
    const month = normalizeMonth(searchParams.get("month"));
    const summaryOnly = searchParams.get("summary") === "1";
    const requestedBudgetId = searchParams.get("budgetId");

    const budget = requireBudgetAccess(user.id, requestedBudgetId);
    const months = listMonths(budget.id);
    const resolvedMonth = month || months[0] || new Date().toISOString().slice(0, 7);

    if (summaryOnly) {
      return NextResponse.json({
        budget,
        month: resolvedMonth,
        summary: getMonthSummary(resolvedMonth, budget.id),
        months,
      });
    }

    const transactions = listTransactions({ month: resolvedMonth, budgetId: budget.id });
    const summary = getMonthSummary(resolvedMonth, budget.id);
    return NextResponse.json({ budget, month: resolvedMonth, months, summary, transactions });
  } catch (error) {
    if (error?.code === "UNAUTHORIZED") return unauthorized();
    if (error?.code === "FORBIDDEN") return NextResponse.json({ error: error.message }, { status: 403 });
    console.error("GET /api/transactions error", error);
    return NextResponse.json({ error: "Erro ao carregar transações." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = getAuthUser();
    if (!user) return unauthorized();

    const body = await request.json().catch(() => ({}));
    const budget = requireBudgetAccess(user.id, body?.budgetId);

    const date = String(body?.date || "").trim();
    const description = String(body?.description || "").trim();
    const category = String(body?.category || "").trim();
    const type = String(body?.type || "").trim();
    const amount_cents = parseAmountToCents(body?.amount);

    if (!isValidDate(date)) {
      return NextResponse.json({ error: "Data inválida." }, { status: 400 });
    }
    if (!description) {
      return NextResponse.json({ error: "Descrição é obrigatória." }, { status: 400 });
    }
    if (!category) {
      return NextResponse.json({ error: "Categoria é obrigatória." }, { status: 400 });
    }
    if (type !== "income" && type !== "expense") {
      return NextResponse.json({ error: "Tipo inválido." }, { status: 400 });
    }
    if (!amount_cents) {
      return NextResponse.json({ error: "Valor inválido." }, { status: 400 });
    }

    const transaction = createTransaction({
      budgetId: budget.id,
      userId: user.id,
      date,
      description,
      category,
      type,
      amount_cents,
    });
    const month = date.slice(0, 7);
    return NextResponse.json({
      budget,
      transaction,
      summary: getMonthSummary(month, budget.id),
      months: listMonths(budget.id),
    }, { status: 201 });
  } catch (error) {
    if (error?.code === "UNAUTHORIZED") return unauthorized();
    if (error?.code === "FORBIDDEN") return NextResponse.json({ error: error.message }, { status: 403 });
    console.error("POST /api/transactions error", error);
    return NextResponse.json({ error: "Erro ao salvar transação." }, { status: 500 });
  }
}

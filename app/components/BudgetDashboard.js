"use client";

import { useEffect, useMemo, useState } from "react";
import BudgetSummary from "./BudgetSummary";
import TransactionForm from "./TransactionForm";
import TransactionsTable from "./TransactionsTable";
import CategorySummary from "./CategorySummary";
import ReportsPanel from "./ReportsPanel";
import ShareBudgetPanel from "./ShareBudgetPanel";
import { currentMonth, formatCurrencyBRL, monthLabel } from "@/lib/format";

function ensureMonthInList(months, month) {
  if (!month) return months;
  if (months.includes(month)) return months;
  return [month, ...months].sort().reverse();
}

export default function BudgetDashboard({
  activeTab = "orcamento",
  onNavigate,
  user,
  budgets = [],
  currentBudget,
  onBudgetChange,
  onBudgetsRefresh,
  onAuthExpired,
}) {
  const initialMonth = useMemo(() => currentMonth(), []);
  const [month, setMonth] = useState(initialMonth);
  const [months, setMonths] = useState([initialMonth]);
  const [summary, setSummary] = useState({ income_cents: 0, expense_cents: 0, balance_cents: 0, count: 0 });
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [categoryMessage, setCategoryMessage] = useState("");

  const budgetId = currentBudget?.id ? String(currentBudget.id) : "";

  async function handleAuthResponse(res) {
    if (res.status === 401) {
      onAuthExpired?.();
      return true;
    }
    return false;
  }

  async function loadData(targetMonth = month, targetBudgetId = budgetId) {
    if (!targetBudgetId) {
      setTransactions([]);
      setSummary({ income_cents: 0, expense_cents: 0, balance_cents: 0, count: 0 });
      setMonths([targetMonth]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ month: targetMonth, budgetId: targetBudgetId });
      const res = await fetch(`/api/transactions?${params.toString()}`, { cache: "no-store" });
      if (await handleAuthResponse(res)) return;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Erro ao carregar dados.");
      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
      setSummary(data.summary || { income_cents: 0, expense_cents: 0, balance_cents: 0, count: 0 });
      const nextMonths = ensureMonthInList(data.months || [], targetMonth);
      setMonths(nextMonths.length ? nextMonths : [targetMonth]);
      if (data.budget && onBudgetsRefresh) {
        // keep current budget metadata in sync (name/role/owner)
        onBudgetsRefresh(undefined, data.budget);
      }
    } catch (err) {
      setError(err.message || "Erro ao carregar dados.");
      setTransactions([]);
      setSummary({ income_cents: 0, expense_cents: 0, balance_cents: 0, count: 0 });
    } finally {
      setLoading(false);
    }
  }

  async function loadCategories(targetBudgetId = budgetId) {
    if (!targetBudgetId) {
      setCategories([]);
      return;
    }
    try {
      const params = new URLSearchParams({ budgetId: targetBudgetId });
      const res = await fetch(`/api/categories?${params.toString()}`, { cache: "no-store" });
      if (await handleAuthResponse(res)) return;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Erro ao carregar categorias.");
      setCategories(Array.isArray(data.categories) ? data.categories : []);
    } catch (err) {
      console.error(err);
    }
  }

  useEffect(() => {
    loadData(month, budgetId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, budgetId]);

  useEffect(() => {
    loadCategories(budgetId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [budgetId]);

  async function handleCreated(payload) {
    const createdMonth = payload?.transaction?.date?.slice(0, 7);
    if (createdMonth && createdMonth !== month) {
      setMonths((prev) => ensureMonthInList(prev, createdMonth));
      setMonth(createdMonth); // triggers reload
      return;
    }
    await loadData(month, budgetId);
  }

  async function handleCreateCategory(e) {
    e?.preventDefault?.();
    const name = categoryName.trim();
    if (!name) {
      setCategoryMessage("Digite um nome para a categoria.");
      return;
    }
    if (!budgetId) {
      setCategoryMessage("Selecione um orçamento.");
      return;
    }

    setCreatingCategory(true);
    setCategoryMessage("");
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, budgetId: Number(budgetId) }),
      });
      if (await handleAuthResponse(res)) return;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Erro ao criar categoria.");
      setCategories(Array.isArray(data.categories) ? data.categories : []);
      setCategoryName("");
      setCategoryMessage(`Categoria "${data.category?.name || name}" criada.`);
    } catch (err) {
      setCategoryMessage(err.message || "Erro ao criar categoria.");
    } finally {
      setCreatingCategory(false);
    }
  }

  function handleCategoryCreated(_category, nextCategories) {
    if (Array.isArray(nextCategories)) setCategories(nextCategories);
    else loadCategories(budgetId);
  }

  async function handleDelete(transaction) {
    const ok = window.confirm(`Excluir "${transaction.description}"?`);
    if (!ok) return;
    setError("");
    try {
      const params = new URLSearchParams({ budgetId });
      const res = await fetch(`/api/transactions/${transaction.id}?${params.toString()}`, { method: "DELETE" });
      if (await handleAuthResponse(res)) return;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Erro ao excluir.");
      await loadData(month, budgetId);
    } catch (err) {
      setError(err.message || "Erro ao excluir.");
    }
  }

  function handleMonthChange(e) {
    setMonth(e.target.value);
  }

  const isTransactionsTab = activeTab === "transacoes";
  const isBudgetTab = activeTab === "orcamento";
  const isCategoriesTab = activeTab === "categorias";
  const isReportsTab = activeTab === "relatorios";
  const isOtherTab = !isTransactionsTab && !isBudgetTab && !isCategoriesTab && !isReportsTab;

  const pageTitle = isTransactionsTab
    ? "Transações"
    : isBudgetTab
      ? "Orçamento mensal"
      : isCategoriesTab
        ? "Categorias"
        : "Relatórios";

  const pageSubtitle = isTransactionsTab
    ? "Visualize e gerencie os lançamentos do mês selecionado."
    : isBudgetTab
      ? "Acompanhe receitas, despesas e saldo do mês."
      : isCategoriesTab
        ? "Veja quanto entrou e saiu por categoria no mês selecionado."
        : "Analise o desempenho financeiro do mês com indicadores e destaques.";

  return (
    <>
      <header className="topbar">
        <div className="page-title">
          <h2>{pageTitle}</h2>
          <p>{pageSubtitle}</p>
          {currentBudget ? (
            <p className="budget-context">
              Orçamento: <strong>{currentBudget.name}</strong>{" "}
              <span className="muted-inline">
                ({currentBudget.role === "owner" ? "seu" : `compartilhado por ${currentBudget.owner_username}`})
              </span>
            </p>
          ) : null}
        </div>
        <div className="topbar-actions">
          {budgets.length > 0 ? (
            <label className="month-picker">
              <span>Orçamento</span>
              <select value={budgetId} onChange={(e) => onBudgetChange?.(e.target.value)}>
                {budgets.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} {b.role === "owner" ? "" : `(de ${b.owner_username})`}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="month-picker">
            <span>Mês</span>
            <input type="month" value={month} onChange={handleMonthChange} />
          </label>
          <span className="pill">{monthLabel(month)}</span>
        </div>
      </header>

      {error ? <div className="banner-error">{error}</div> : null}

      {!isTransactionsTab && !isCategoriesTab && !isReportsTab ? <BudgetSummary summary={summary} /> : null}

      {isOtherTab ? (
        <section className="card panel">
          <div className="panel-header">
            <div>
              <h3>Em breve</h3>
              <p>Esta aba ainda não tem funcionalidade completa.</p>
            </div>
          </div>
          <p className="form-hint" style={{ marginTop: 0 }}>
            Você já pode usar as abas <strong>Orçamento</strong>, <strong>Transações</strong>, <strong>Categorias</strong> e <strong>Relatórios</strong>.
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
            <button type="button" className="button-primary" onClick={() => onNavigate?.("orcamento")}>
              Ir para Orçamento
            </button>
            <button type="button" className="btn-ghost-danger" onClick={() => onNavigate?.("transacoes")}>
              Ir para Transações
            </button>
          </div>
        </section>
      ) : null}

      {isBudgetTab ? (
        <>
          <div className="content-grid budget-grid">
            <TransactionForm
              month={month}
              onCreated={handleCreated}
              categories={categories}
              onCategoryCreated={handleCategoryCreated}
              budgetId={budgetId}
              onAuthExpired={onAuthExpired}
            />
            <section className="card panel">
              <div className="panel-header">
                <div>
                  <h3>Dicas rápidas</h3>
                  <p>Como usar este controle</p>
                </div>
              </div>
              <ul className="tips-list">
                <li>Selecione o mês no topo para ver os lançamentos do período.</li>
                <li>Registre receitas (entradas) e despesas (saídas) no formulário.</li>
                <li>O saldo é calculado automaticamente (receitas - despesas).</li>
                <li>Crie categorias personalizadas na aba <strong>Categorias</strong>.</li>
                <li>Compartilhe seu orçamento com outro usuário pelo nome de usuário.</li>
              </ul>
              <div className="month-list">
                <p className="month-list-title">Meses com lançamentos</p>
                <div className="month-chips">
                  {months.map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`chip ${m === month ? "chip-active" : ""}`}
                      onClick={() => setMonth(m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <ShareBudgetPanel budget={currentBudget} currentUser={user} />
        </>
      ) : null}

      {isTransactionsTab ? (
        <div className="content-grid budget-grid">
          <section className="card panel">
            <div className="panel-header">
              <div>
                <h3>Filtro do período</h3>
                <p>Escolha o mês para consultar os lançamentos</p>
              </div>
            </div>
            <div className="transactions-filter">
              <label className="field">
                <span>Mês</span>
                <input type="month" value={month} onChange={handleMonthChange} />
              </label>
              <p className="form-hint">
                Mostrando lançamentos de <strong>{monthLabel(month)}</strong>.
              </p>
              <button type="button" className="button-primary" onClick={() => onNavigate?.("orcamento")}>
                Ir para orçamento
              </button>
            </div>
          </section>

          <section className="card panel">
            <div className="panel-header">
              <div>
                <h3>Resumo rápido</h3>
                <p>Totais do mês selecionado</p>
              </div>
            </div>
            <div className="mini-stats">
              <div className="mini-stat">
                <span>Receitas</span>
                <strong className="amount-income">{formatCurrencyBRL(summary.income_cents || 0)}</strong>
              </div>
              <div className="mini-stat">
                <span>Despesas</span>
                <strong className="amount-expense">{formatCurrencyBRL(summary.expense_cents || 0)}</strong>
              </div>
              <div className="mini-stat">
                <span>Saldo</span>
                <strong>{formatCurrencyBRL(summary.balance_cents || 0)}</strong>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {isCategoriesTab ? (
        <div className="content-grid budget-grid">
          <section className="card panel">
            <div className="panel-header">
              <div>
                <h3>Nova categoria personalizada</h3>
                <p>Crie categorias para usar nos lançamentos</p>
              </div>
            </div>
            <form className="transactions-filter" onSubmit={handleCreateCategory}>
              <label className="field" style={{ width: "100%" }}>
                <span>Nome da categoria</span>
                <input
                  type="text"
                  placeholder="Ex.: Assinaturas, Pets, Viagem"
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                />
              </label>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <button type="submit" className="button-primary" disabled={creatingCategory}>
                  {creatingCategory ? "Criando..." : "Criar categoria"}
                </button>
                <span className="form-hint">As categorias ficam salvas no SQLite.</span>
              </div>
              {categoryMessage ? <p className="form-hint" style={{ margin: 0 }}>{categoryMessage}</p> : null}
            </form>

            <div className="month-list" style={{ marginTop: 18 }}>
              <p className="month-list-title">Categorias cadastradas</p>
              <div className="month-chips">
                {categories.length === 0 ? (
                  <span className="form-hint">Nenhuma categoria cadastrada.</span>
                ) : (
                  categories.map((cat) => (
                    <span key={cat.id} className="chip" style={{ cursor: "default" }}>
                      {cat.name}
                    </span>
                  ))
                )}
              </div>
            </div>
          </section>

          <section className="card panel">
            <div className="panel-header">
              <div>
                <h3>Resumo do mês</h3>
                <p>Totais de {monthLabel(month)}</p>
              </div>
            </div>
            <div className="mini-stats">
              <div className="mini-stat">
                <span>Receitas</span>
                <strong className="amount-income">{formatCurrencyBRL(summary.income_cents || 0)}</strong>
              </div>
              <div className="mini-stat">
                <span>Despesas</span>
                <strong className="amount-expense">{formatCurrencyBRL(summary.expense_cents || 0)}</strong>
              </div>
              <div className="mini-stat">
                <span>Saldo</span>
                <strong>{formatCurrencyBRL(summary.balance_cents || 0)}</strong>
              </div>
            </div>
            <div className="transactions-filter" style={{ marginTop: 16 }}>
              <label className="field">
                <span>Mês</span>
                <input type="month" value={month} onChange={handleMonthChange} />
              </label>
            </div>
          </section>
        </div>
      ) : null}

      {isCategoriesTab ? <CategorySummary transactions={transactions} loading={loading} /> : null}

      {isReportsTab ? (
        <ReportsPanel
          transactions={transactions}
          summary={summary}
          month={month}
          loading={loading}
        />
      ) : null}

      {!isOtherTab && !isCategoriesTab && !isReportsTab ? (
        <TransactionsTable transactions={transactions} loading={loading} onDelete={handleDelete} />
      ) : null}
    </>
  );
}

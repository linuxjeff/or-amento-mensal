"use client";

import { formatCurrencyBRL, formatDateBR, monthLabel } from "@/lib/format";

function percent(part, total) {
  if (!total || total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export default function ReportsPanel({ transactions = [], summary, month, loading }) {
  const income = summary?.income_cents || 0;
  const expense = summary?.expense_cents || 0;
  const balance = summary?.balance_cents || 0;
  const txCount = summary?.count || transactions.length || 0;

  const expenseTx = transactions.filter((t) => t.type === "expense");
  const incomeTx = transactions.filter((t) => t.type === "income");

  const categoryMap = new Map();
  for (const t of expenseTx) {
    const name = (t.category || "Sem categoria").trim() || "Sem categoria";
    const key = name.toLocaleLowerCase("pt-BR");
    const current = categoryMap.get(key) || { name, amount_cents: 0, count: 0 };
    current.amount_cents += t.amount_cents || 0;
    current.count += 1;
    categoryMap.set(key, current);
  }
  const topExpenseCategories = Array.from(categoryMap.values())
    .sort((a, b) => b.amount_cents - a.amount_cents)
    .slice(0, 5);

  const largestExpense = [...expenseTx].sort((a, b) => (b.amount_cents || 0) - (a.amount_cents || 0))[0] || null;
  const largestIncome = [...incomeTx].sort((a, b) => (b.amount_cents || 0) - (a.amount_cents || 0))[0] || null;

  const savingsRate = income > 0 ? Math.round((balance / income) * 100) : null;
  const expenseRate = income > 0 ? Math.round((expense / income) * 100) : null;
  const avgExpense = expenseTx.length ? Math.round(expense / expenseTx.length) : 0;
  const avgIncome = incomeTx.length ? Math.round(income / incomeTx.length) : 0;
  const balanceClass = balance >= 0 ? "amount-income" : "amount-expense";

  return (
    <>
      <section className="stats-grid" aria-label="Indicadores do relatório">
        <article className="card stat-card">
          <div className="stat-header">
            <span className="stat-label">Receitas</span>
            <span className="stat-badge up">Entradas</span>
          </div>
          <div className="stat-value">{formatCurrencyBRL(income)}</div>
          <div className="stat-note">{incomeTx.length} lançamento(s) de receita</div>
        </article>

        <article className="card stat-card">
          <div className="stat-header">
            <span className="stat-label">Despesas</span>
            <span className="stat-badge down">Saídas</span>
          </div>
          <div className="stat-value">{formatCurrencyBRL(expense)}</div>
          <div className="stat-note">{expenseTx.length} lançamento(s) de despesa</div>
        </article>

        <article className="card stat-card">
          <div className="stat-header">
            <span className="stat-label">Saldo do mês</span>
            <span className={`stat-badge ${balance >= 0 ? "up" : "down"}`}>{balance >= 0 ? "Positivo" : "Negativo"}</span>
          </div>
          <div className="stat-value">{formatCurrencyBRL(balance)}</div>
          <div className="stat-note">Receitas - despesas</div>
        </article>

        <article className="card stat-card">
          <div className="stat-header">
            <span className="stat-label">Taxa de economia</span>
            <span className={`stat-badge ${savingsRate !== null && savingsRate >= 0 ? "up" : "down"}`}>
              {savingsRate === null ? "—" : `${savingsRate}%`}
            </span>
          </div>
          <div className="stat-value">{savingsRate === null ? "—" : `${savingsRate}%`}</div>
          <div className="stat-note">
            {savingsRate === null ? "Sem receitas no período" : "Do que entrou, sobrou como saldo"}
          </div>
        </article>
      </section>

      <div className="content-grid budget-grid">
        <section className="card panel">
          <div className="panel-header">
            <div>
              <h3>Distribuição do mês</h3>
              <p>Comparação entre receitas e despesas em {monthLabel(month)}</p>
            </div>
            <span className="panel-tag">{txCount} lançamentos</span>
          </div>

          {loading ? (
            <p className="form-hint">Carregando...</p>
          ) : (
            <div className="report-bars">
              <div className="report-bar-row">
                <div className="report-bar-label">
                  <span>Receitas</span>
                  <strong className="amount-income">{formatCurrencyBRL(income)}</strong>
                </div>
                <div className="progress-track report-track" aria-hidden="true">
                  <div
                    className="progress-fill"
                    style={{ width: `${percent(income, Math.max(income, expense, 1))}%` }}
                  />
                </div>
              </div>

              <div className="report-bar-row">
                <div className="report-bar-label">
                  <span>Despesas</span>
                  <strong className="amount-expense">{formatCurrencyBRL(expense)}</strong>
                </div>
                <div className="progress-track report-track" aria-hidden="true">
                  <div
                    className="progress-fill progress-fill-expense"
                    style={{ width: `${percent(expense, Math.max(income, expense, 1))}%` }}
                  />
                </div>
              </div>

              <div className="report-metrics">
                <div className="report-metric">
                  <span>Comprometimento da receita</span>
                  <strong>{expenseRate === null ? "—" : `${expenseRate}%`}</strong>
                </div>
                <div className="report-metric">
                  <span>Ticket médio (despesa)</span>
                  <strong>{formatCurrencyBRL(avgExpense)}</strong>
                </div>
                <div className="report-metric">
                  <span>Ticket médio (receita)</span>
                  <strong>{formatCurrencyBRL(avgIncome)}</strong>
                </div>
                <div className="report-metric">
                  <span>Saldo</span>
                  <strong className={balanceClass}>{formatCurrencyBRL(balance)}</strong>
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="card panel">
          <div className="panel-header">
            <div>
              <h3>Destaques</h3>
              <p>Pontos principais do período</p>
            </div>
          </div>

          {loading ? (
            <p className="form-hint">Carregando...</p>
          ) : (
            <div className="highlights-list">
              <div className="highlight-item">
                <span className="highlight-label">Maior despesa</span>
                {largestExpense ? (
                  <>
                    <strong>{largestExpense.description}</strong>
                    <p>{formatCurrencyBRL(largestExpense.amount_cents)} • {formatDateBR(largestExpense.date)}</p>
                  </>
                ) : (
                  <p className="form-hint" style={{ margin: 0 }}>Nenhuma despesa no mês.</p>
                )}
              </div>

              <div className="highlight-item">
                <span className="highlight-label">Maior receita</span>
                {largestIncome ? (
                  <>
                    <strong>{largestIncome.description}</strong>
                    <p>{formatCurrencyBRL(largestIncome.amount_cents)} • {formatDateBR(largestIncome.date)}</p>
                  </>
                ) : (
                  <p className="form-hint" style={{ margin: 0 }}>Nenhuma receita no mês.</p>
                )}
              </div>

              <div className="highlight-item">
                <span className="highlight-label">Resultado</span>
                <strong className={balanceClass}>{balance >= 0 ? "Mês no azul" : "Mês no vermelho"}</strong>
                <p>
                  {balance >= 0
                    ? "Suas receitas cobriram as despesas do período."
                    : "As despesas superaram as receitas neste período."}
                </p>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="card panel">
        <div className="panel-header">
          <div>
            <h3>Top categorias de despesa</h3>
            <p>Onde o dinheiro mais saiu no mês selecionado</p>
          </div>
          <span className="panel-tag">Top 5</span>
        </div>

        {loading ? (
          <p className="form-hint">Carregando...</p>
        ) : topExpenseCategories.length === 0 ? (
          <p className="form-hint">Nenhuma despesa registrada neste mês.</p>
        ) : (
          <div className="report-bars">
            {topExpenseCategories.map((cat) => {
              const share = percent(cat.amount_cents, expense);
              return (
                <div className="report-bar-row" key={cat.name.toLocaleLowerCase("pt-BR")}>
                  <div className="report-bar-label">
                    <span>{cat.name} <small className="muted-inline">({cat.count})</small></span>
                    <strong>{formatCurrencyBRL(cat.amount_cents)}</strong>
                  </div>
                  <div className="category-share">
                    <div className="progress-track" aria-hidden="true">
                      <div className="progress-fill progress-fill-expense" style={{ width: `${share}%` }} />
                    </div>
                    <span className="category-share-label">{share}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

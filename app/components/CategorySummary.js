"use client";

import { formatCurrencyBRL } from "@/lib/format";

function percent(part, total) {
  if (!total || total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export default function CategorySummary({ transactions, loading }) {
  const rowsMap = new Map();

  for (const t of transactions || []) {
    const rawName = (t.category || "Sem categoria").trim() || "Sem categoria";
    const key = rawName.toLocaleLowerCase("pt-BR");
    const current = rowsMap.get(key) || {
      name: rawName,
      income_cents: 0,
      expense_cents: 0,
      count: 0,
    };

    if (t.type === "income") current.income_cents += t.amount_cents || 0;
    if (t.type === "expense") current.expense_cents += t.amount_cents || 0;
    current.count += 1;
    rowsMap.set(key, current);
  }

  const rows = Array.from(rowsMap.values())
    .map((r) => ({ ...r, net_cents: r.income_cents - r.expense_cents }))
    .sort((a, b) => {
      if (b.expense_cents !== a.expense_cents) return b.expense_cents - a.expense_cents;
      if (b.income_cents !== a.income_cents) return b.income_cents - a.income_cents;
      return a.name.localeCompare(b.name, "pt-BR");
    });

  const totalExpenses = rows.reduce((sum, r) => sum + r.expense_cents, 0);
  const totalIncome = rows.reduce((sum, r) => sum + r.income_cents, 0);

  return (
    <section className="card panel">
      <div className="panel-header">
        <div>
          <h3>Resumo por categoria</h3>
          <p>Distribuição de receitas e despesas no mês selecionado</p>
        </div>
        <span className="panel-tag">{rows.length} categorias</span>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Categoria</th>
              <th>Receitas</th>
              <th>Despesas</th>
              <th>Saldo</th>
              <th>Lançamentos</th>
              <th>% das despesas</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="empty-cell">Carregando...</td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="empty-cell">Nenhuma categoria neste mês.</td>
              </tr>
            ) : (
              rows.map((row) => {
                const share = percent(row.expense_cents, totalExpenses);
                return (
                  <tr key={row.name.toLocaleLowerCase("pt-BR")}>
                    <td>
                      <span className="project-name">{row.name}</span>
                    </td>
                    <td className="amount-income">{row.income_cents > 0 ? formatCurrencyBRL(row.income_cents) : "—"}</td>
                    <td className="amount-expense">{row.expense_cents > 0 ? formatCurrencyBRL(row.expense_cents) : "—"}</td>
                    <td className={row.net_cents >= 0 ? "amount-income" : "amount-expense"}>
                      {formatCurrencyBRL(row.net_cents)}
                    </td>
                    <td>{row.count}</td>
                    <td>
                      <div className="category-share">
                        <div className="progress-track" aria-hidden="true">
                          <div className="progress-fill" style={{ width: `${share}%` }} />
                        </div>
                        <span className="category-share-label">{share}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {!loading && rows.length > 0 ? (
        <div className="category-totals">
          <div className="category-total-item">
            <span>Total de receitas</span>
            <strong className="amount-income">{formatCurrencyBRL(totalIncome)}</strong>
          </div>
          <div className="category-total-item">
            <span>Total de despesas</span>
            <strong className="amount-expense">{formatCurrencyBRL(totalExpenses)}</strong>
          </div>
          <div className="category-total-item">
            <span>Saldo</span>
            <strong className={totalIncome - totalExpenses >= 0 ? "amount-income" : "amount-expense"}>
              {formatCurrencyBRL(totalIncome - totalExpenses)}
            </strong>
          </div>
        </div>
      ) : null}
    </section>
  );
}

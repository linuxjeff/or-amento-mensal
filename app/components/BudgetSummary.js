import { formatCurrencyBRL } from "@/lib/format";

export default function BudgetSummary({ summary }) {
  const income = summary?.income_cents || 0;
  const expense = summary?.expense_cents || 0;
  const balance = summary?.balance_cents || 0;
  const count = summary?.count || 0;

  const cards = [
    {
      label: "Receitas do mês",
      value: formatCurrencyBRL(income),
      note: "Entradas registradas",
      badge: "Receita",
      trend: "up",
    },
    {
      label: "Despesas do mês",
      value: formatCurrencyBRL(expense),
      note: "Saídas registradas",
      badge: "Despesa",
      trend: "down",
    },
    {
      label: "Saldo",
      value: formatCurrencyBRL(balance),
      note: balance >= 0 ? "Saldo positivo" : "Saldo negativo",
      badge: balance >= 0 ? "No azul" : "Atenção",
      trend: balance >= 0 ? "up" : "down",
    },
    {
      label: "Lançamentos",
      value: String(count),
      note: "Transações no mês selecionado",
      badge: "Total",
      trend: "up",
    },
  ];

  return (
    <section className="stats-grid" aria-label="Resumo do orçamento">
      {cards.map((card) => (
        <article className="card stat-card" key={card.label}>
          <div className="stat-header">
            <span className="stat-label">{card.label}</span>
            <span className={`stat-badge ${card.trend}`}>{card.badge}</span>
          </div>
          <div className="stat-value">{card.value}</div>
          <div className="stat-note">{card.note}</div>
        </article>
      ))}
    </section>
  );
}

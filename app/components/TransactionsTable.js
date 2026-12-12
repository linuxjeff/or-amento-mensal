"use client";

import { formatCurrencyBRL, formatDateBR } from "@/lib/format";

export default function TransactionsTable({ transactions, loading, onDelete }) {
  return (
    <section className="card panel">
      <div className="panel-header">
        <div>
          <h3>Lançamentos do mês</h3>
          <p>Receitas e despesas registradas no período selecionado</p>
        </div>
        <span className="panel-tag">{transactions.length} itens</span>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>Descrição</th>
              <th>Categoria</th>
              <th>Tipo</th>
              <th>Valor</th>
              <th>Ação</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="empty-cell">Carregando...</td>
              </tr>
            ) : transactions.length === 0 ? (
              <tr>
                <td colSpan={6} className="empty-cell">Nenhum lançamento neste mês.</td>
              </tr>
            ) : (
              transactions.map((t) => (
                <tr key={t.id}>
                  <td>{formatDateBR(t.date)}</td>
                  <td>
                    <span className="project-name">{t.description}</span>
                  </td>
                  <td>{t.category}</td>
                  <td>
                    <span className={`status ${t.type === "income" ? "active" : "pending"}`}>
                      {t.type === "income" ? "Receita" : "Despesa"}
                    </span>
                  </td>
                  <td className={t.type === "income" ? "amount-income" : "amount-expense"}>
                    {t.type === "expense" ? "- " : "+ "}
                    {formatCurrencyBRL(t.amount_cents)}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn-ghost-danger"
                      onClick={() => onDelete?.(t)}
                      title="Excluir lançamento"
                    >
                      Excluir
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

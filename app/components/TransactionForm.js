"use client";

import { useEffect, useState } from "react";

const defaultForm = (month) => ({
  date: `${month}-01`,
  description: "",
  category: "",
  type: "expense",
  amount: "",
});

export default function TransactionForm({
  month,
  onCreated,
  categories = [],
  onCategoryCreated,
  budgetId,
  onAuthExpired,
}) {
  const [form, setForm] = useState(() => defaultForm(month));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [categoryMode, setCategoryMode] = useState(categories.length > 0 ? "select" : "new");
  const [newCategory, setNewCategory] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);

  // Keep date month aligned when month changes, but preserve day if possible.
  const [lastMonth, setLastMonth] = useState(month);
  if (month !== lastMonth) {
    setLastMonth(month);
    setForm((prev) => {
      const day = prev.date?.slice(8, 10) || "01";
      return { ...prev, date: `${month}-${day}` };
    });
  }

  useEffect(() => {
    if (!categories.length) {
      setCategoryMode("new");
      return;
    }
    setCategoryMode((prev) => (prev === "new" && !newCategory ? "select" : prev));
  }, [categories.length, newCategory]);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleCreateCategory() {
    const name = newCategory.trim();
    if (!name) {
      setError("Digite o nome da nova categoria.");
      return null;
    }
    if (!budgetId) {
      setError("Selecione um orçamento antes de criar categorias.");
      return null;
    }
    setSavingCategory(true);
    setError("");
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, budgetId: Number(budgetId) }),
      });
      if (res.status === 401) {
        onAuthExpired?.();
        return null;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Erro ao criar categoria.");
      const created = data.category;
      onCategoryCreated?.(created, data.categories || []);
      setNewCategory("");
      setCategoryMode("select");
      setForm((prev) => ({ ...prev, category: created?.name || name }));
      return created?.name || name;
    } catch (err) {
      setError(err.message || "Erro ao criar categoria.");
      return null;
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!budgetId) {
      setError("Selecione um orçamento.");
      return;
    }
    setSubmitting(true);
    try {
      let categoryValue = form.category.trim();
      if (categoryMode === "new") {
        const createdName = await handleCreateCategory();
        if (!createdName) return;
        categoryValue = createdName;
      }

      if (!categoryValue) {
        throw new Error("Selecione ou crie uma categoria.");
      }

      const payload = { ...form, category: categoryValue, budgetId: Number(budgetId) };
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        onAuthExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Falha ao salvar.");
      }
      setForm(defaultForm(month));
      if (categoryMode === "select") {
        setForm({ ...defaultForm(month), category: categoryValue });
      } else {
        setForm(defaultForm(month));
      }
      onCreated?.(data);
    } catch (err) {
      setError(err.message || "Erro ao salvar.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card panel">
      <div className="panel-header">
        <div>
          <h3>Novo lançamento</h3>
          <p>Adicione uma receita ou despesa no orçamento</p>
        </div>
      </div>

      <form className="form-grid" onSubmit={handleSubmit}>
        <label className="field">
          <span>Data</span>
          <input
            type="date"
            value={form.date}
            onChange={(e) => update("date", e.target.value)}
            required
          />
        </label>

        <label className="field">
          <span>Tipo</span>
          <select value={form.type} onChange={(e) => update("type", e.target.value)}>
            <option value="income">Receita</option>
            <option value="expense">Despesa</option>
          </select>
        </label>

        <label className="field field-wide">
          <span>Descrição</span>
          <input
            type="text"
            placeholder="Ex.: Salário, Aluguel, Mercado"
            value={form.description}
            onChange={(e) => update("description", e.target.value)}
            required
          />
        </label>

        <label className="field">
          <span>Categoria</span>
          {categoryMode === "new" ? (
            <div className="category-input-row">
              <input
                type="text"
                placeholder="Nova categoria (ex.: Assinaturas)"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
              />
              {categories.length > 0 ? (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setCategoryMode("select");
                    setError("");
                  }}
                >
                  Selecionar
                </button>
              ) : null}
            </div>
          ) : (
            <div className="category-input-row">
              <select
                value={form.category}
                onChange={(e) => update("category", e.target.value)}
                required
              >
                <option value="">Selecione uma categoria</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setCategoryMode("new");
                  setError("");
                }}
              >
                Nova
              </button>
            </div>
          )}
        </label>

        <label className="field">
          <span>Valor (R$)</span>
          <input
            type="text"
            inputMode="decimal"
            placeholder="0,00"
            value={form.amount}
            onChange={(e) => update("amount", e.target.value)}
            required
          />
        </label>

        <div className="form-actions">
          <button className="button-primary" type="submit" disabled={submitting || savingCategory}>
            {submitting ? "Salvando..." : "Adicionar lançamento"}
          </button>
          {categoryMode === "new" ? (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleCreateCategory}
              disabled={savingCategory || submitting}
            >
              {savingCategory ? "Criando..." : "Criar categoria"}
            </button>
          ) : null}
          {error ? <p className="form-error">{error}</p> : <p className="form-hint">Dica: use vírgula para centavos.</p>}
        </div>
      </form>
    </section>
  );
}

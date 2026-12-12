"use client";

import { useEffect, useState } from "react";

export default function ShareBudgetPanel({ budget, currentUser }) {
  const [username, setUsername] = useState("");
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const isOwner = budget?.role === "owner";

  async function loadShares() {
    if (!budget?.id || !isOwner) {
      setShares([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/budgets/share?budgetId=${encodeURIComponent(budget.id)}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Erro ao carregar compartilhamentos.");
      setShares(Array.isArray(data.shares) ? data.shares : []);
    } catch (err) {
      setError(err.message || "Erro ao carregar compartilhamentos.");
      setShares([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadShares();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [budget?.id, budget?.role]);

  async function handleShare(e) {
    e.preventDefault();
    if (!budget?.id) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/budgets/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ budgetId: budget.id, username }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Erro ao compartilhar.");
      setShares(Array.isArray(data.shares) ? data.shares : []);
      setUsername("");
      setMessage(`Orçamento compartilhado com "${data.user?.username || username}".`);
    } catch (err) {
      setError(err.message || "Erro ao compartilhar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card panel">
      <div className="panel-header">
        <div>
          <h3>Compartilhar orçamento</h3>
          <p>
            {isOwner
              ? "Dê acesso a outro usuário pelo nome de usuário."
              : "Apenas o dono do orçamento pode compartilhar."}
          </p>
        </div>
        <span className="panel-tag">{isOwner ? "Dono" : "Compartilhado"}</span>
      </div>

      <div className="share-meta">
        <p className="form-hint" style={{ margin: 0 }}>
          Orçamento: <strong>{budget?.name || "—"}</strong>
        </p>
        <p className="form-hint" style={{ margin: 0 }}>
          Dono: <strong>{budget?.owner_username || currentUser?.username || "—"}</strong>
        </p>
      </div>

      {isOwner ? (
        <form className="share-form" onSubmit={handleShare}>
          <label className="field" style={{ marginBottom: 0 }}>
            <span>Usuário para compartilhar</span>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="nome de usuário"
            />
          </label>
          <button type="submit" className="button-primary" disabled={saving}>
            {saving ? "Compartilhando..." : "Compartilhar"}
          </button>
        </form>
      ) : (
        <p className="form-hint">Você tem acesso a este orçamento, mas não pode gerenciar compartilhamentos.</p>
      )}

      {message ? <p className="form-hint" style={{ color: "#047857" }}>{message}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}

      <div className="month-list" style={{ marginTop: 14 }}>
        <p className="month-list-title">Usuários com acesso</p>
        <div className="month-chips">
          <span className="chip chip-active" style={{ cursor: "default" }}>
            {budget?.owner_username || currentUser?.username} (dono)
          </span>
          {loading ? (
            <span className="form-hint">Carregando...</span>
          ) : shares.length === 0 ? (
            <span className="form-hint">Nenhum usuário compartilhado.</span>
          ) : (
            shares.map((s) => (
              <span key={s.id} className="chip" style={{ cursor: "default" }}>
                {s.username}
              </span>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

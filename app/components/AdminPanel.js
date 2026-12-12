"use client";

import { useEffect, useState } from "react";
import { PASSWORD_POLICY_HINT, validatePassword } from "@/lib/password-policy";

export default function AdminPanel({ user, onLogout }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [creating, setCreating] = useState(false);

  const [passwordEdits, setPasswordEdits] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  async function loadUsers() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Erro ao carregar usuários.");
      setUsers(Array.isArray(data.users) ? data.users : []);
    } catch (err) {
      setError(err.message || "Erro ao carregar usuários.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    const check = validatePassword(newPassword, { username: newUsername });
    if (!check.ok) {
      setError(check.message);
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: newUsername, password: newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Erro ao criar usuário.");
      setUsers(Array.isArray(data.users) ? data.users : []);
      setNewUsername("");
      setNewPassword("");
      setMessage("Usuário criado com sucesso.");
    } catch (err) {
      setError(err.message || "Erro ao criar usuário.");
    } finally {
      setCreating(false);
    }
  }

  async function handlePasswordSave(targetUser) {
    const password = String(passwordEdits[targetUser.id] || "");
    const check = validatePassword(password, { username: targetUser.username });
    if (!check.ok) {
      setError(check.message);
      return;
    }
    setSavingId(targetUser.id);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/admin/users/${targetUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Erro ao atualizar senha.");
      setUsers(Array.isArray(data.users) ? data.users : users);
      setPasswordEdits((prev) => ({ ...prev, [targetUser.id]: "" }));
      setMessage(`Senha de "${targetUser.username}" atualizada. O usuário deverá trocar no próximo login.`);
    } catch (err) {
      setError(err.message || "Erro ao atualizar senha.");
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(targetUser) {
    const ok = window.confirm(`Excluir o usuário "${targetUser.username}"? Essa ação remove o orçamento dele.`);
    if (!ok) return;
    setDeletingId(targetUser.id);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/admin/users/${targetUser.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Erro ao excluir usuário.");
      setUsers(Array.isArray(data.users) ? data.users : []);
      setMessage(`Usuário "${targetUser.username}" excluído.`);
    } catch (err) {
      setError(err.message || "Erro ao excluir usuário.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="admin-shell">
      <main className="admin-main">
        <header className="topbar admin-topbar">
          <div className="page-title">
            <h2>Administração de usuários</h2>
            <p>Conta administrador para gerenciar contas (sem acesso ao orçamento).</p>
          </div>
          <div className="topbar-actions">
            <span className="pill">Admin: {user?.username}</span>
            <button type="button" className="btn-secondary" onClick={onLogout}>Sair</button>
          </div>
        </header>

        {error ? <div className="banner-error">{error}</div> : null}
        {message ? <div className="banner-success">{message}</div> : null}

        <div className="content-grid budget-grid">
          <section className="card panel">
            <div className="panel-header">
              <div>
                <h3>Criar novo usuário</h3>
                <p>Crie contas para outras pessoas acessarem o orçamento delas.</p>
              </div>
            </div>
            <form className="form-grid" onSubmit={handleCreate}>
              <label className="field">
                <span>Usuário</span>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="ex.: maria"
                  required
                />
              </label>
              <label className="field">
                <span>Senha inicial</span>
                <input
                  type="text"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Senha forte (mín. 8)"
                  required
                />
              </label>
              <div className="form-actions">
                <button className="button-primary" type="submit" disabled={creating}>
                  {creating ? "Criando..." : "Criar usuário"}
                </button>
                <p className="form-hint">A conta será criada com troca de senha obrigatória no primeiro acesso. {PASSWORD_POLICY_HINT}</p>
              </div>
            </form>
          </section>

          <section className="card panel">
            <div className="panel-header">
              <div>
                <h3>Regras do administrador</h3>
                <p>O que esta conta faz</p>
              </div>
            </div>
            <ul className="tips-list">
              <li>Cria contas de usuários comuns.</li>
              <li>Redefine senhas de usuários.</li>
              <li>Exclui usuários comuns (remove o orçamento do usuário).</li>
              <li>Não acessa lançamentos, categorias ou relatórios dos orçamentos.</li>
              <li>Ao criar/redefinir senha, o usuário deve trocar a senha no primeiro acesso.</li>
            </ul>
          </section>
        </div>

        <section className="card panel">
          <div className="panel-header">
            <div>
              <h3>Usuários cadastrados</h3>
              <p>Gerencie contas existentes</p>
            </div>
            <span className="panel-tag">{users.length} usuário(s)</span>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Usuário</th>
                  <th>Tipo</th>
                  <th>Nova senha</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={4} className="empty-cell">Carregando...</td></tr>
                ) : users.length === 0 ? (
                  <tr><td colSpan={4} className="empty-cell">Nenhum usuário encontrado.</td></tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <span className="project-name">{u.username}</span>
                      </td>
                      <td>
                        <span className={`status ${u.is_admin ? "review" : "active"}`}>
                          {u.is_admin ? "Administrador" : "Comum"}
                        </span>
                      </td>
                      <td style={{ minWidth: 220 }}>
                        <input
                          type="text"
                          className="inline-input"
                          placeholder="Nova senha"
                          value={passwordEdits[u.id] || ""}
                          onChange={(e) => setPasswordEdits((prev) => ({ ...prev, [u.id]: e.target.value }))}
                        />
                      </td>
                      <td>
                        <div className="admin-actions">
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => handlePasswordSave(u)}
                            disabled={savingId === u.id}
                          >
                            {savingId === u.id ? "Salvando..." : "Salvar senha"}
                          </button>
                          {!u.is_admin ? (
                            <button
                              type="button"
                              className="btn-ghost-danger"
                              onClick={() => handleDelete(u)}
                              disabled={deletingId === u.id}
                            >
                              {deletingId === u.id ? "Excluindo..." : "Excluir"}
                            </button>
                          ) : (
                            <span className="form-hint">Protegido</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

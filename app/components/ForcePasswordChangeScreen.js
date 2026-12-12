"use client";

import { useState } from "react";
import { PASSWORD_POLICY_HINT, validatePassword } from "@/lib/password-policy";

export default function ForcePasswordChangeScreen({ user, onCompleted, onLogout }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (newPassword !== confirmPassword) {
      setError("A confirmação da nova senha não confere.");
      return;
    }
    if (currentPassword === newPassword) {
      setError("A nova senha deve ser diferente da senha atual.");
      return;
    }
    const check = validatePassword(newPassword, { username: user?.username || "" });
    if (!check.ok) {
      setError(check.message);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Erro ao alterar senha.");
      onCompleted?.(data.user);
    } catch (err) {
      setError(err.message || "Erro ao alterar senha.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card card panel">
        <div className="auth-brand">
          <div className="brand-mark">R$</div>
          <div>
            <h1>Troca de senha obrigatória</h1>
            <p>Primeiro acesso da conta <strong>{user?.username}</strong></p>
          </div>
        </div>

        <div className="banner-warning" style={{ marginBottom: 14 }}>
          Por segurança, você precisa definir uma nova senha antes de continuar.
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="field">
            <span>Senha atual</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>

          <label className="field">
            <span>Nova senha</span>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </label>

          <label className="field">
            <span>Confirmar nova senha</span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </label>

          {error ? <p className="form-error">{error}</p> : <p className="form-hint">{PASSWORD_POLICY_HINT}</p>}

          <button type="submit" className="button-primary auth-submit" disabled={loading}>
            {loading ? "Salvando..." : "Alterar senha e continuar"}
          </button>
        </form>

        <div className="auth-note">
          <button type="button" className="btn-secondary" onClick={onLogout} style={{ width: "100%" }}>
            Sair
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { PASSWORD_POLICY_HINT, validatePassword } from "@/lib/password-policy";

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState("login"); // login | register
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (mode === "register") {
      const check = validatePassword(password, { username });
      if (!check.ok) {
        setError(check.message);
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Falha na autenticação.");
      onAuthenticated?.(data);
    } catch (err) {
      setError(err.message || "Erro ao autenticar.");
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
            <h1>Orçamento Mensal</h1>
            <p>Entre para acessar seu orçamento</p>
          </div>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${mode === "login" ? "active" : ""}`}
            onClick={() => { setMode("login"); setError(""); }}
          >
            Entrar
          </button>
          <button
            type="button"
            className={`auth-tab ${mode === "register" ? "active" : ""}`}
            onClick={() => { setMode("register"); setError(""); }}
          >
            Criar conta
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="field">
            <span>Usuário</span>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="ex.: jefferson"
              autoComplete="username"
              required
            />
          </label>

          <label className="field">
            <span>Senha</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Sua senha"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
            />
          </label>

          {error ? <p className="form-error">{error}</p> : (
            <p className="form-hint">
              {mode === "register"
                ? `Crie sua conta. ${PASSWORD_POLICY_HINT}`
                : "Use seu usuário e senha para acessar seu orçamento."}
            </p>
          )}

          <button type="submit" className="button-primary auth-submit" disabled={loading}>
            {loading ? "Aguarde..." : mode === "login" ? "Entrar" : "Criar conta"}
          </button>
        </form>

        <div className="auth-note">
          <p className="form-hint" style={{ margin: 0 }}>
            Dica: você pode compartilhar seu orçamento com outro usuário na aba <strong>Orçamento</strong> (após entrar).
          </p>
        </div>
      </div>
    </div>
  );
}

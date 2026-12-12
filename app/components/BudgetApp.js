"use client";

import { useEffect, useState } from "react";
import Sidebar from "./Sidebar";
import BudgetDashboard from "./BudgetDashboard";
import AuthScreen from "./AuthScreen";
import AdminPanel from "./AdminPanel";
import ForcePasswordChangeScreen from "./ForcePasswordChangeScreen";

const STORAGE_KEY = "budget.currentBudgetId";

export default function BudgetApp() {
  const [activeTab, setActiveTab] = useState("orcamento");
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [currentBudget, setCurrentBudget] = useState(null);
  const [authError, setAuthError] = useState("");

  async function loadSession() {
    setAuthLoading(true);
    setAuthError("");
    try {
      const savedBudgetId = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : "";
      const qs = savedBudgetId ? `?budgetId=${encodeURIComponent(savedBudgetId)}` : "";
      const res = await fetch(`/api/auth/me${qs}`, { cache: "no-store" });
      if (res.status === 401) {
        setUser(null);
        setBudgets([]);
        setCurrentBudget(null);
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Erro ao carregar sessão.");
      setUser(data.user || null);
      setBudgets(Array.isArray(data.budgets) ? data.budgets : []);
      setCurrentBudget(data.currentBudget || null);
      if (data.currentBudget?.id && typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY, String(data.currentBudget.id));
      }
    } catch (err) {
      console.error(err);
      setAuthError(err.message || "Erro ao carregar sessão.");
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }

  useEffect(() => {
    loadSession();
  }, []);

  function handleAuthenticated(data) {
    setUser(data.user || null);
    setBudgets(Array.isArray(data.budgets) ? data.budgets : []);
    setCurrentBudget(data.currentBudget || null);
    if (data.currentBudget?.id && typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, String(data.currentBudget.id));
    }
    setActiveTab("orcamento");
  }

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
    setUser(null);
    setBudgets([]);
    setCurrentBudget(null);
    setActiveTab("orcamento");
  }

  function handleBudgetChange(budgetId) {
    const id = Number(budgetId);
    const found = budgets.find((b) => Number(b.id) === id) || null;
    if (found) {
      setCurrentBudget(found);
      if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, String(found.id));
    }
  }

  function handleBudgetsRefresh(nextBudgets, nextCurrentBudget) {
    if (Array.isArray(nextBudgets)) setBudgets(nextBudgets);
    if (nextCurrentBudget) {
      setCurrentBudget(nextCurrentBudget);
      if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, String(nextCurrentBudget.id));
    }
  }

  if (authLoading) {
    return (
      <div className="auth-shell">
        <div className="card panel auth-loading-card">
          <p className="form-hint" style={{ margin: 0 }}>Carregando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  if (user.must_change_password) {
    return (
      <ForcePasswordChangeScreen
        user={user}
        onLogout={handleLogout}
        onCompleted={(updatedUser) => setUser((prev) => ({ ...(prev || {}), ...(updatedUser || {}), must_change_password: false }))}
      />
    );
  }

  if (user.is_admin) {
    return <AdminPanel user={user} onLogout={handleLogout} />;
  }

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onChange={setActiveTab}
        user={user}
        currentBudget={currentBudget}
        onLogout={handleLogout}
      />
      <main className="main">
        {authError ? <div className="banner-error">{authError}</div> : null}
        <BudgetDashboard
          activeTab={activeTab}
          onNavigate={setActiveTab}
          user={user}
          budgets={budgets}
          currentBudget={currentBudget}
          onBudgetChange={handleBudgetChange}
          onBudgetsRefresh={handleBudgetsRefresh}
          onAuthExpired={handleLogout}
        />
      </main>
    </div>
  );
}

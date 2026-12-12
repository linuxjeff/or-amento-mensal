"use client";

const navItems = [
  { id: "orcamento", label: "Orçamento" },
  { id: "transacoes", label: "Transações" },
  { id: "categorias", label: "Categorias" },
  { id: "relatorios", label: "Relatórios" },
];

export default function Sidebar({ activeTab = "orcamento", onChange, user, currentBudget, onLogout }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">R$</div>
        <div>
          <h1>Orçamento Mensal</h1>
          <p>Controle financeiro</p>
        </div>
      </div>

      <nav className="nav" aria-label="Navegação principal">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item nav-button ${activeTab === item.id ? "active" : ""}`}
            onClick={() => onChange?.(item.id)}
            aria-current={activeTab === item.id ? "page" : undefined}
          >
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <strong>{user?.username ? `Olá, ${user.username}` : "Usuário"}</strong>
        <span>
          {currentBudget?.name
            ? `Orçamento atual: ${currentBudget.name}${currentBudget.role === "shared" ? " (compartilhado)" : ""}`
            : "Acesse e compartilhe orçamentos."}
        </span>
        <button type="button" className="sidebar-logout" onClick={onLogout}>
          Sair
        </button>
      </div>
    </aside>
  );
}

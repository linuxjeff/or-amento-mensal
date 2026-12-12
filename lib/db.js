import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { hashPassword } from "./auth";

const dataDir = path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "budget.db");

let db;

function normalizeName(name) {
  return String(name || "").trim().replace(/\s+/g, " ");
}

function nowIso() {
  return new Date().toISOString();
}

function tableHasColumn(database, table, column) {
  const rows = database.prepare(`PRAGMA table_info(${table})`).all();
  return rows.some((r) => r.name === column);
}

function ensureColumn(database, table, column, ddl) {
  if (!tableHasColumn(database, table, column)) {
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  }
}

function getDb() {
  if (db) return db;

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_budgets_owner ON budgets(owner_user_id);

    CREATE TABLE IF NOT EXISTS budget_shares (
      budget_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (budget_id, user_id),
      FOREIGN KEY (budget_id) REFERENCES budgets(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_budget_shares_user ON budget_shares(user_id);

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL COLLATE NOCASE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Migrations for existing databases
  ensureColumn(db, "users", "is_admin", "is_admin INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "users", "must_change_password", "must_change_password INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "transactions", "budget_id", "budget_id INTEGER");
  ensureColumn(db, "transactions", "created_by_user_id", "created_by_user_id INTEGER");
  ensureColumn(db, "categories", "budget_id", "budget_id INTEGER");

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
    CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
    CREATE INDEX IF NOT EXISTS idx_transactions_budget ON transactions(budget_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_budget_date ON transactions(budget_id, date);
    CREATE INDEX IF NOT EXISTS idx_categories_budget ON categories(budget_id);
  `);

  // Replace old global unique name index with per-budget unique index.
  db.exec(`DROP INDEX IF EXISTS idx_categories_name_unique;`);
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_budget_name_unique ON categories(budget_id, name COLLATE NOCASE);`);

  ensureDefaultAdmin(db);

  return db;
}

function ensureDefaultAdmin(database) {
  const admin = database.prepare("SELECT id FROM users WHERE is_admin = 1 LIMIT 1").get();
  if (admin) return;
  const existing = database.prepare("SELECT id FROM users WHERE username = ? COLLATE NOCASE").get("admin");
  if (existing) {
    database.prepare("UPDATE users SET is_admin = 1 WHERE id = ?").run(existing.id);
    return;
  }
  database
    .prepare("INSERT INTO users (username, password_hash, is_admin, created_at) VALUES (?, ?, 1, ?)")
    .run("admin", hashPassword("admin123"), nowIso());
}

function ensureBudgetForUser(database, userId) {
  const existing = database
    .prepare("SELECT id, owner_user_id, name FROM budgets WHERE owner_user_id = ? ORDER BY id ASC LIMIT 1")
    .get(userId);
  if (existing) {
    assignOrphanDataToBudget(database, existing.id);
    ensureDefaultCategories(database, existing.id);
    return existing;
  }

  const user = database.prepare("SELECT username FROM users WHERE id = ?").get(userId);
  const name = user?.username ? `Orçamento de ${user.username}` : "Meu orçamento";
  const info = database
    .prepare("INSERT INTO budgets (owner_user_id, name, created_at) VALUES (?, ?, ?)")
    .run(userId, name, nowIso());
  const budget = database.prepare("SELECT id, owner_user_id, name FROM budgets WHERE id = ?").get(info.lastInsertRowid);
  assignOrphanDataToBudget(database, budget.id);
  ensureDefaultCategories(database, budget.id);
  return budget;
}

function assignOrphanDataToBudget(database, budgetId) {
  // If there is pre-auth legacy data (no budget_id), attach it to the first budget.
  database.prepare("UPDATE transactions SET budget_id = ? WHERE budget_id IS NULL").run(budgetId);
  database.prepare("UPDATE categories SET budget_id = ? WHERE budget_id IS NULL").run(budgetId);
}

function ensureDefaultCategories(database, budgetId) {
  const defaults = [
    "Moradia",
    "Alimentação",
    "Transporte",
    "Contas",
    "Saúde",
    "Lazer",
    "Educação",
    "Renda",
    "Renda extra",
    "Outros",
  ];
  const insert = database.prepare("INSERT OR IGNORE INTO categories (budget_id, name, created_at) VALUES (?, ?, ?)");
  const tx = database.transaction((names) => {
    for (const name of names) insert.run(budgetId, name, nowIso());
  });
  tx(defaults);

  // Ensure categories referenced by transactions exist in this budget.
  const used = database
    .prepare("SELECT DISTINCT category FROM transactions WHERE budget_id = ? AND TRIM(category) <> ''")
    .all(budgetId);
  const txUsed = database.transaction((rows) => {
    for (const row of rows) insert.run(budgetId, normalizeName(row.category), nowIso());
  });
  txUsed(used);
}

// ---------- Users / sessions ----------

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    is_admin: !!row.is_admin,
    must_change_password: !!row.must_change_password,
    created_at: row.created_at,
  };
}

export function getUserById(userId) {
  const database = getDb();
  return mapUser(
    database
      .prepare("SELECT id, username, is_admin, must_change_password, created_at FROM users WHERE id = ?")
      .get(userId)
  );
}

export function getUserByUsername(username) {
  const database = getDb();
  const row =
    database
      .prepare("SELECT id, username, password_hash, is_admin, must_change_password, created_at FROM users WHERE username = ? COLLATE NOCASE")
      .get(String(username || "").trim().toLowerCase()) || null;
  if (!row) return null;
  return { ...row, is_admin: !!row.is_admin, must_change_password: !!row.must_change_password };
}

export function createUser({ username, passwordHash, isAdmin = false, mustChangePassword = false }) {
  const database = getDb();
  const normalized = String(username || "").trim().toLowerCase();
  try {
    const info = database
      .prepare("INSERT INTO users (username, password_hash, is_admin, must_change_password, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(normalized, passwordHash, isAdmin ? 1 : 0, mustChangePassword ? 1 : 0, nowIso());
    const user = getUserById(info.lastInsertRowid);

    // Admin users don't need a personal budget.
    if (!isAdmin) {
      const budget = ensureBudgetForUser(database, user.id);
      seedSampleDataForBudget(database, budget.id);
    }

    return user;
  } catch (error) {
    if (String(error?.code) === "SQLITE_CONSTRAINT_UNIQUE") {
      const err = new Error("Esse nome de usuário já está em uso.");
      err.code = "DUPLICATE";
      throw err;
    }
    throw error;
  }
}

function seedSampleDataForBudget(database, budgetId) {
  const row = database.prepare("SELECT COUNT(*) as count FROM transactions WHERE budget_id = ?").get(budgetId);
  if ((row?.count || 0) > 0) return;

  // Only seed if there are no other transactions at all (fresh DB) to avoid surprising existing users.
  const global = database.prepare("SELECT COUNT(*) as count FROM transactions").get();
  // global includes this budget (0). If it's 0, it's a fresh DB.
  if ((global?.count || 0) > 0) return;

  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const sample = [
    { date: `${ym}-01`, description: "Salário", category: "Renda", type: "income", amount_cents: 450000 },
    { date: `${ym}-02`, description: "Aluguel", category: "Moradia", type: "expense", amount_cents: 160000 },
    { date: `${ym}-03`, description: "Supermercado", category: "Alimentação", type: "expense", amount_cents: 85000 },
    { date: `${ym}-05`, description: "Internet", category: "Contas", type: "expense", amount_cents: 12000 },
    { date: `${ym}-06`, description: "Freelance", category: "Renda extra", type: "income", amount_cents: 60000 },
    { date: `${ym}-08`, description: "Transporte", category: "Transporte", type: "expense", amount_cents: 22000 },
  ];

  const insert = database.prepare(`
    INSERT INTO transactions (budget_id, date, description, category, type, amount_cents, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const tx = database.transaction((items) => {
    for (const item of items) insert.run(budgetId, item.date, item.description, item.category, item.type, item.amount_cents, nowIso());
  });
  tx(sample);
}

export function listUsers() {
  const database = getDb();
  return database
    .prepare(
      `SELECT id, username, is_admin, must_change_password, created_at
       FROM users
       ORDER BY is_admin DESC, username COLLATE NOCASE ASC`
    )
    .all()
    .map(mapUser);
}

export function updateUserPassword(userId, passwordHash, { mustChangePassword = false } = {}) {
  const database = getDb();
  const info = database
    .prepare("UPDATE users SET password_hash = ?, must_change_password = ? WHERE id = ?")
    .run(passwordHash, mustChangePassword ? 1 : 0, userId);
  return info.changes > 0;
}

export function deleteUserById(userId) {
  const database = getDb();
  const budgetIds = database
    .prepare("SELECT id FROM budgets WHERE owner_user_id = ?")
    .all(userId)
    .map((r) => r.id);

  const tx = database.transaction((uid, ids) => {
    for (const bid of ids) {
      database.prepare("DELETE FROM transactions WHERE budget_id = ?").run(bid);
      database.prepare("DELETE FROM categories WHERE budget_id = ?").run(bid);
      database.prepare("DELETE FROM budget_shares WHERE budget_id = ?").run(bid);
      database.prepare("DELETE FROM budgets WHERE id = ?").run(bid);
    }
    // Remove shares/access rows for this user on other budgets.
    database.prepare("DELETE FROM budget_shares WHERE user_id = ?").run(uid);
    database.prepare("DELETE FROM sessions WHERE user_id = ?").run(uid);
    return database.prepare("DELETE FROM users WHERE id = ?").run(uid);
  });

  const info = tx(userId, budgetIds);
  return info.changes > 0;
}

export function createSession(userId, token, expiresAt) {
  const database = getDb();
  database
    .prepare("INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .run(token, userId, expiresAt, nowIso());
}

export function deleteSession(token) {
  const database = getDb();
  if (!token) return;
  database.prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

export function deleteExpiredSessions() {
  const database = getDb();
  database.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(nowIso());
}

export function getSessionUser(token) {
  const database = getDb();
  if (!token) return null;
  deleteExpiredSessions();
  const row =
    database
      .prepare(
        `SELECT u.id, u.username, u.is_admin, u.must_change_password, u.created_at, s.expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ? AND s.expires_at > ?`
      )
      .get(token, nowIso()) || null;
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    is_admin: !!row.is_admin,
    must_change_password: !!row.must_change_password,
    created_at: row.created_at,
    expires_at: row.expires_at,
  };
}

// ---------- Budgets / sharing ----------

export function listAccessibleBudgets(userId) {
  const database = getDb();
  const user = getUserById(userId);
  if (!user || user.is_admin) return [];
  ensureBudgetForUser(database, userId);
  return database
    .prepare(
      `SELECT b.id, b.name, b.owner_user_id, u.username AS owner_username,
              CASE WHEN b.owner_user_id = ? THEN 'owner' ELSE 'shared' END AS role
       FROM budgets b
       JOIN users u ON u.id = b.owner_user_id
       WHERE b.owner_user_id = ?
          OR EXISTS (
            SELECT 1 FROM budget_shares bs
            WHERE bs.budget_id = b.id AND bs.user_id = ?
          )
       ORDER BY CASE WHEN b.owner_user_id = ? THEN 0 ELSE 1 END, b.name COLLATE NOCASE ASC, b.id ASC`
    )
    .all(userId, userId, userId, userId);
}

export function getBudgetAccess(userId, budgetId) {
  const database = getDb();
  const id = Number(budgetId);
  if (!Number.isInteger(id) || id <= 0) return null;
  return (
    database
      .prepare(
        `SELECT b.id, b.name, b.owner_user_id, u.username AS owner_username,
                CASE WHEN b.owner_user_id = ? THEN 'owner' ELSE 'shared' END AS role
         FROM budgets b
         JOIN users u ON u.id = b.owner_user_id
         WHERE b.id = ?
           AND (
             b.owner_user_id = ?
             OR EXISTS (
               SELECT 1 FROM budget_shares bs WHERE bs.budget_id = b.id AND bs.user_id = ?
             )
           )`
      )
      .get(userId, id, userId, userId) || null
  );
}

export function getDefaultBudgetForUser(userId) {
  const database = getDb();
  const user = getUserById(userId);
  if (!user || user.is_admin) return null;
  const budget = ensureBudgetForUser(database, userId);
  return getBudgetAccess(userId, budget.id);
}

export function resolveAccessibleBudget(userId, requestedBudgetId) {
  if (requestedBudgetId !== null && requestedBudgetId !== undefined && String(requestedBudgetId) !== "") {
    const budget = getBudgetAccess(userId, requestedBudgetId);
    if (budget) return budget;
  }
  const budgets = listAccessibleBudgets(userId);
  return budgets[0] || getDefaultBudgetForUser(userId);
}

export function listBudgetShares(budgetId, ownerUserId) {
  const database = getDb();
  const budget = database.prepare("SELECT id, owner_user_id FROM budgets WHERE id = ?").get(budgetId);
  if (!budget || budget.owner_user_id !== ownerUserId) {
    const err = new Error("Sem permissão para ver compartilhamentos.");
    err.code = "FORBIDDEN";
    throw err;
  }
  return database
    .prepare(
      `SELECT u.id, u.username, bs.created_at
       FROM budget_shares bs
       JOIN users u ON u.id = bs.user_id
       WHERE bs.budget_id = ?
       ORDER BY u.username COLLATE NOCASE ASC`
    )
    .all(budgetId);
}

export function shareBudgetWithUsername({ ownerUserId, budgetId, username }) {
  const database = getDb();
  const budget = database.prepare("SELECT id, owner_user_id FROM budgets WHERE id = ?").get(budgetId);
  if (!budget || budget.owner_user_id !== ownerUserId) {
    const err = new Error("Sem permissão para compartilhar este orçamento.");
    err.code = "FORBIDDEN";
    throw err;
  }

  const target = getUserByUsername(String(username || "").trim().toLowerCase());
  if (!target) {
    const err = new Error("Usuário não encontrado.");
    err.code = "NOT_FOUND";
    throw err;
  }
  if (target.is_admin) {
    const err = new Error("O usuário administrador não pode receber compartilhamento.");
    err.code = "VALIDATION";
    throw err;
  }
  if (target.id === ownerUserId) {
    const err = new Error("Você já é o dono deste orçamento.");
    err.code = "VALIDATION";
    throw err;
  }

  database
    .prepare("INSERT OR IGNORE INTO budget_shares (budget_id, user_id, created_at) VALUES (?, ?, ?)")
    .run(budgetId, target.id, nowIso());

  return { budget_id: budgetId, user: { id: target.id, username: target.username } };
}

// ---------- Transactions / categories (budget-scoped) ----------

export function listTransactions({ month, budgetId } = {}) {
  const database = getDb();
  if (month) {
    return database
      .prepare(
        `SELECT id, date, description, category, type, amount_cents, created_at
         FROM transactions
         WHERE budget_id = ? AND substr(date, 1, 7) = ?
         ORDER BY date DESC, id DESC`
      )
      .all(budgetId, month);
  }
  return database
    .prepare(
      `SELECT id, date, description, category, type, amount_cents, created_at
       FROM transactions
       WHERE budget_id = ?
       ORDER BY date DESC, id DESC`
    )
    .all(budgetId);
}

export function createTransaction({ budgetId, userId = null, date, description, category, type, amount_cents }) {
  const database = getDb();
  const stmt = database.prepare(`
    INSERT INTO transactions (budget_id, created_by_user_id, date, description, category, type, amount_cents, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const info = stmt.run(budgetId, userId, date, description, category, type, amount_cents, nowIso());
  return database
    .prepare(
      `SELECT id, date, description, category, type, amount_cents, created_at
       FROM transactions WHERE id = ? AND budget_id = ?`
    )
    .get(info.lastInsertRowid, budgetId);
}

export function deleteTransaction(id, budgetId) {
  const database = getDb();
  const info = database.prepare("DELETE FROM transactions WHERE id = ? AND budget_id = ?").run(id, budgetId);
  return info.changes > 0;
}

export function getMonthSummary(month, budgetId) {
  const database = getDb();
  const row = database
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount_cents ELSE 0 END), 0) AS income_cents,
         COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_cents ELSE 0 END), 0) AS expense_cents,
         COUNT(*) AS count
       FROM transactions
       WHERE budget_id = ? AND substr(date, 1, 7) = ?`
    )
    .get(budgetId, month);

  const income = row?.income_cents || 0;
  const expense = row?.expense_cents || 0;
  return {
    month,
    income_cents: income,
    expense_cents: expense,
    balance_cents: income - expense,
    count: row?.count || 0,
  };
}

export function listMonths(budgetId) {
  const database = getDb();
  const rows = database
    .prepare(
      `SELECT DISTINCT substr(date, 1, 7) AS month
       FROM transactions
       WHERE budget_id = ?
       ORDER BY month DESC`
    )
    .all(budgetId);
  return rows.map((r) => r.month);
}

export function listCategories(budgetId) {
  const database = getDb();
  return database
    .prepare(
      `SELECT id, name, created_at
       FROM categories
       WHERE budget_id = ?
       ORDER BY name COLLATE NOCASE ASC`
    )
    .all(budgetId);
}

export function createCategory(name, budgetId) {
  const database = getDb();
  const normalized = normalizeName(name);
  if (!normalized) {
    const err = new Error("Nome da categoria é obrigatório.");
    err.code = "VALIDATION";
    throw err;
  }

  try {
    const info = database
      .prepare("INSERT INTO categories (budget_id, name, created_at) VALUES (?, ?, ?)")
      .run(budgetId, normalized, nowIso());
    return database
      .prepare("SELECT id, name, created_at FROM categories WHERE id = ? AND budget_id = ?")
      .get(info.lastInsertRowid, budgetId);
  } catch (error) {
    if (String(error?.code) === "SQLITE_CONSTRAINT_UNIQUE") {
      const err = new Error("Essa categoria já existe.");
      err.code = "DUPLICATE";
      throw err;
    }
    throw error;
  }
}

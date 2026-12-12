# Orçamento Mensal (Next.js + SQLite)

Aplicativo web para controle de orçamento mensal, feito com Node.js/Next.js e persistência em **SQLite** (`better-sqlite3`).

## Funcionalidades

- Login e cadastro de usuário (usuário + senha)
- Sessão por cookie (`httpOnly`)
- Cada usuário possui seu orçamento
- Compartilhamento de orçamento com outros usuários (por nome de usuário)
- Usuário **administrador** para gerenciar contas de usuários (criar, redefinir senha, excluir)
- Resumo do mês: receitas, despesas, saldo e total de lançamentos
- Cadastro e exclusão de lançamentos (receita/despesa)
- Categorias personalizadas por orçamento
- Abas: Orçamento, Transações, Categorias e Relatórios
- Persistência local em banco SQLite (`data/budget.db`)

## Pré-requisitos

- Node.js 18+ (recomendado 20+)
- npm

> Observação: `better-sqlite3` usa módulo nativo. Em alguns sistemas pode ser necessário toolchain de build (Python + compilador C/C++).

## Como rodar

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000) no navegador.

## Como usar (auth/compartilhamento)

1. Crie uma conta na tela inicial (usuário e senha).
2. Cadastre lançamentos e categorias no seu orçamento.
3. Crie outra conta (outro usuário) para testar compartilhamento.
4. No orçamento do dono, use o bloco **Compartilhar orçamento** e informe o nome de usuário.
5. O usuário compartilhado verá o orçamento no seletor de orçamentos após login.

## Usuário administrador

- Um usuário admin padrão é criado automaticamente na primeira inicialização do banco:
  - **Usuário:** `admin`
  - **Senha:** `admin123`
- O admin acessa apenas a tela de **administração de usuários** (não acessa orçamentos/lançamentos).
- Funções do admin:
  - listar usuários
  - criar usuário
  - redefinir senha de usuário
  - excluir usuário comum

> Recomenda-se alterar a senha padrão do `admin` após o primeiro login.

## Segurança de senha (primeiro acesso)

- Contas criadas pelo administrador são marcadas para **troca obrigatória de senha no primeiro login**.
- No primeiro acesso, o usuário é redirecionado para uma tela de troca de senha antes de usar o sistema.
- A nova senha deve seguir a política de segurança:
  - mínimo de 8 caracteres
  - pelo menos 1 letra maiúscula
  - pelo menos 1 letra minúscula
  - pelo menos 1 número
  - pelo menos 1 caractere especial
  - sem espaços
  - não pode conter o nome de usuário

## Scripts

- `npm run dev` — ambiente de desenvolvimento
- `npm run build` — build de produção
- `npm run start` — inicia o build de produção
- `npm run lint` — lint

## Estrutura (principal)

- `app/` — UI (App Router) e rotas de API
- `app/api/auth/*` — cadastro, login, logout e sessão atual
- `app/api/budgets/*` — listagem e compartilhamento de orçamentos
- `app/api/transactions/*` — CRUD de transações (por orçamento)
- `app/api/categories/*` — categorias (por orçamento)
- `app/components/` — componentes da interface
- `lib/db.js` — SQLite, schema/migrações e consultas
- `lib/auth.js` — hash de senha (scrypt) e sessão
- `lib/server-auth.js` — autenticação no servidor (cookies/sessão)
- `lib/format.js` — formatação de moeda/data
- `data/budget.db` — banco SQLite (criado automaticamente em runtime)

## Banco de dados (visão geral)

Tabelas principais:
- `users` (usuários)
- `sessions` (sessões)
- `budgets` (orçamentos por dono)
- `budget_shares` (compartilhamento de orçamento com usuários)
- `transactions` (lançamentos do orçamento)
- `categories` (categorias do orçamento)

## Observações

- Este projeto foi implementado como base local/demo.
- Senhas são armazenadas com hash (`scrypt`), não em texto puro.
- Se já existia um banco antigo sem autenticação, o código tenta migrar/atribuir dados órfãos ao primeiro orçamento criado.

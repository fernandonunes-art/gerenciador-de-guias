# G-Guia.IA — Sistema de Gerenciamento de Guias (SEE-MG)
## Plataforma Unificada, Modular e Multitenant Corporativa

Plataforma corporativa full-stack desenvolvida para a **Secretaria de Estado de Educação de Minas Gerais (SEE-MG)**, destinada à automação, extração inteligente de dados funcionais, conferência, taxação, assinatura eletrônica qualificada e auditoria de **Guias de QI (Quadro Informativo)** e **Guias de Ocorrências / Faltas**.

---

## 🎯 Objetivo e Visão Geral

O **G-Guia.IA** foi concebido para transformar e padronizar o ciclo de vida de tramitação documental e liquidação de dados funcionais entre as **Escolas Estaduais** e as **Superintendências Regionais de Ensino (SREs)**:

- **Automação de Extração e Validação**: Parsing automatizado de PDFs oficiais (QI do SISAP/SYSAP e relatórios de ocorrências), identificando símbolos de cargos (PEB, ASB, ATB, EEB, AEB), naturezas de atribuição, períodos de vigência, afastamentos e marcações gráficas do Campo 05.
- **Cálculo de Proporcionalidade e Taxação Oficial**: Motor matemático de cálculo de carga horária para magistério e administrativo, aplicando a fórmula oficial de proporcionalidade `(Aulas Mensais ÷ 30) × Dias` e arredondamento oficial de frações ($\ge 0,5$ arredonda para cima, $< 0,5$ trunca).
- **Assinatura Eletrônica e Não-Repúdio**: Assinatura digital com carimbo temporal, identificação de emissor/diretor e geração de hashes criptográficos SHA-256 com QR Code para conferência de autenticidade.
- **Integração Google Workspace**: Envio automatizado de notificações e relatórios via Gmail, geração de links e integração com Google Drive/Sheets.
- **Rastreabilidade e Auditoria Imutável**: Logs detalhados de todas as ações de sistema (`audit_logs`) com IP, usuário, timestamp e integridade de dados.

---

## 🧩 Principais Módulos do Sistema

| Módulo | Descrição Funcional |
| :--- | :--- |
| 📄 **Guia de QI (Quadro Informativo)** | Processamento em lote de QIs, conferência de contratações/designações e dispensas, cálculo de RB/AEC (Adicional de Exigência Curricular) e unificação de relatórios. |
| 📅 **Guia de Faltas e Ocorrências** | Lançamento e extração de ocorrências de frequência, atestados médicos, faltas justificadas/injustificadas e deduções de folha. |
| 📊 **Cockpit de Taxação SRE** | Painel analítico para os taxadores da Regional auditarem os cálculos de magistério, homologarem ou devolverem guias com apontamentos. |
| 🌐 **Central de Matrizes Curriculares** | Gestão centralizada de matrizes curriculares globais da SEE-MG, grupos de componentes e naturezas funcionais. |
| ✍️ **Delegação e Assinatura Digital** | Cadastro de diretores e servidores emissores, com validação de CPF, MASP e geração de chaves de assinatura eletrônica. |
| ⏰ **Controle Temporal de Envio** | Configuração de janelas de abertura e fechamento de envio de guias por mês de referência para a folha de pagamento. |
| 🎫 **Help Center & Suporte Estadual** | Central de tickets e suporte técnico aos usuários de escolas e regionais com rastreamento de status e histórico de atendimento. |
| 📑 **Relatórios Regionais & Auditoria** | Exportação de dados consolidados em PDF, planilhas estruturadas e visualização de métricas de conformidade. |

---

## 🛠️ Arquitetura Técnica

```
┌────────────────────────────────────────────────────────┐
│                   CLIENT (React 19 + TS)               │
│   Tailwind CSS • Lucide Icons • Motion • Recharts      │
└───────────────────────────┬────────────────────────────┘
                            │ HTTP / REST / JWT
┌───────────────────────────▼────────────────────────────┐
│                  SERVER (Node.js + Express)            │
│   Auth Middleware • Parser Engine • Rate Limiting      │
└───────────────────────────┬────────────────────────────┘
                            │
            ┌───────────────┴───────────────┐
            ▼                               ▼
┌────────────────────────┐      ┌────────────────────────┐
│ PostgreSQL (Nuvem)     │      │ SQLite WAL (Local)     │
│ Cloud SQL / Supabase   │ <OR> │ better-sqlite3         │
│ Pool SSL & Migrations  │      │ Índices & Auto-Seed    │
└────────────────────────┘      └────────────────────────┘
```

### Tecnologias Empregadas:
- **Frontend**: React 19 (`19.0.1`), TypeScript, Tailwind CSS v4, Lucide React, Motion (animações), React Router e Recharts.
- **Backend**: Node.js, Express.js, TypeScript via `tsx` (dev) e `esbuild` (produção).
- **Processamento de Documentos**: Engine própria combinando `pdf-parse`, inspeção gráfica de checkboxes via `pdfjs-dist` e expressões regulares de alta precisão para documentos do SISAP/SEE-MG.
- **Inteligência Artificial**: Integração opcional com Google Gemini via `@google/genai` (configurada por `GEMINI_API_KEY`).
- **Banco de Dados Dual-Engine**:
  - **PostgreSQL**: Ativado automaticamente via variável de ambiente `DATABASE_URL` (Cloud SQL / Supabase).
  - **SQLite3 Local (`better-sqlite3`)**: Fallback local de alta performance configurado em modo WAL (`journal_mode=WAL`), com `busy_timeout=5000`, caminho configurável via `DATABASE_PATH` (padrão `./database.sqlite`) e índices otimizados.

---

## 👥 Matriz de Controle de Acesso (RBAC)

| Perfil / Papel | Role Técnico | Escopo de Acesso | Atribuições Principais |
| :--- | :--- | :--- | :--- |
| **Administrador SRE / Central** | `ADMIN_SRE` | Global (`GLOBAL`) ou Regional | Gestão de regionais, escolas, credenciamento, parâmetros, controle temporal, matrizes, ambiente de treinamento e logs de auditoria. |
| **Taxador SRE** | `TAXADOR` | Regional | Cockpit de conferência, validação de regras de magistério, homologação/devolução de guias e relatórios regionais. |
| **Diretor de Escola** | `DIRETOR` | Unidade Escolar | Validação final, assinatura digital qualificada (SHA-256) e homologação interna da unidade. |
| **Secretário / Servidor Emissor** | `SECRETARIO` | Unidade Escolar | Upload de PDFs em lote, digitação manual, revisão de lançamentos e tramitação para a Diretoria/SRE. |

---

## 🚀 Guia de Instalação e Execução

### Pré-requisitos
- Node.js 18+ (recomendado Node 20 LTS)
- NPM ou PNPM

### 1. Clonar e Instalar Dependências
```bash
npm install
```

### 2. Configurar Variáveis de Ambiente
Crie o arquivo `.env` com base no `.env.example` (em containers Docker/Compose, `JWT_SECRET` e `GEMINI_API_KEY` também podem ser fornecidos via Docker Secrets em `/run/secrets/`):
```env
# Servidor e Segurança
PORT=3000
NODE_ENV=development
APP_URL="http://localhost:3000"
JWT_SECRET="sua_chave_secreta_jwt_longa_e_segura"

# Google Gemini API Key (opcional - recursos de reconhecimento inteligente)
GEMINI_API_KEY=""

# Banco de Dados (deixe DATABASE_URL vazio para usar SQLite local)
DATABASE_URL=""
DATABASE_PATH="./database.sqlite"

# Integração Opcional Google Workspace OAuth 2.0 (Drive / Gmail)
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""

# E-mails Autorizados para Acesso Administrador SRE / Central (separados por vírgula)
AUTHORIZED_EMAILS="fernando.nunes@educacao.mg.gov.br,ariane.pedrosa@educacao.mg.gov.br,elienay.domingues@educacao.mg.gov.br,vanessa.oliveira@educacao.mg.gov.br"

# Credenciais do Usuário de Teste / Homologação
TEST_USER="teste.homologacao@educacao.mg.gov.br"
TEST_PASSWORD=""

# Senha Padrão do Ambiente de Treinamento (opcional)
TRAINING_DEFAULT_PASSWORD=""
```

### 3. Executar em Desenvolvimento
```bash
npm run dev
```
Acesse a aplicação em `http://localhost:3000`.

### 4. Executar Validação de Tipos, Testes e Build
```bash
npm run lint
npm test
npm run build
npm start
```

Scripts auxiliares disponíveis no `package.json`:
- `npm run db:migrate`: Executa migrações no PostgreSQL (`server/migrate.ts`).
- `npm run db:seed`: Popula dados iniciais no PostgreSQL (`server/seed.ts`).

---

## 🔑 Contas de Demonstração, Homologação e Treinamento

### Contas Principais (Seed Local / SQLite e PostgreSQL)

| Perfil | Role Técnico | E-mail de Acesso | Senha Padrão |
| :--- | :--- | :--- | :--- |
| **Administrador SRE (Global)** | `ADMIN_SRE` | `fernando.nunes@educacao.mg.gov.br` | `superadmin123` |
| **Administrador SRE (Padrão)** | `ADMIN_SRE` | `admin@educacao.mg.gov.br` | `admin123` |
| **Ambiente de Teste/QA** | `ADMIN_SRE` | `teste.homologacao@educacao.mg.gov.br` | `QA_sucesso_2026!` *(ou `TEST_PASSWORD`)* |
| **Administrador Regional SRE** | `ADMIN_SRE` | `sre.carangola@educacao.mg.gov.br` | `sre123` |
| **Taxador SRE** | `TAXADOR` | `taxador.carangola@educacao.mg.gov.br` | `sre123` |
| **Diretor Escolar (5097012)** | `DIRETOR` | `diretor.5097012@educacao.mg.gov.br` | `escola123` |
| **Secretário / Emissor (5097012)** | `SECRETARIO` | `servidor.5097012@educacao.mg.gov.br` | `escola123` |

### Contas do Ambiente de Treinamento (Escola Modelo `9999999`)

Senha padrão: `Treinamento_2026!` *(configurável via `TRAINING_DEFAULT_PASSWORD`)*.

| Perfil | Role Técnico | E-mail de Acesso |
| :--- | :--- | :--- |
| **Administrador SRE Treinamento** | `ADMIN_SRE` | `admin.treinamento@educacao.mg.gov.br` |
| **Taxador SRE Treinamento** | `TAXADOR` | `taxador.treinamento@educacao.mg.gov.br` |
| **Diretor Modelo Treinamento** | `DIRETOR` | `diretor.treinamento@educacao.mg.gov.br` |
| **Secretário Modelo Treinamento** | `SECRETARIO` | `secretario.treinamento@educacao.mg.gov.br` |

---

## 📚 Documentação Complementar

A pasta [`/docs`](./docs/README.md) contém os manuais detalhados do sistema:
- 📘 **[Manual do Sistema](./docs/manual-do-sistema.md)**: Passo a passo de todos os fluxos e telas.
- 🧭 **[Manual Passo a Passo Operacional](./docs/manual-passo-a-passo-operacional.md)**: Roteiro prático de operação.
- 🛡️ **[Manual do Administrador Central/SRE](./docs/manual-admin-central-sre.md)**: Gestão regional, matrizes e governança.
- 📊 **[Manual do Taxador Regional SRE](./docs/manual-taxador-regional-sre.md)**: Conferência, cálculo e homologação de guias.
- 🏫 **[Manual do Emissor e Diretor Local](./docs/manual-emissor-diretor-local.md)**: Upload, conferência, assinatura e tramitação escolar.
- 🏗️ **[Arquitetura do Sistema](./docs/arquitetura.md)**: Detalhes de infraestrutura, autenticação e parser.
- 🔐 **[Perfis e Permissões](./docs/perfis-e-permissoes.md)**: Detalhamento da matriz RBAC e segurança.
- 📋 **[Catálogo de Regras de Negócio](./docs/regras-de-negocio/regras.md)**: Regras oficiais de taxação e arredondamento da SEE-MG.
- 🗄️ **[Esquema de Banco de Dados](./docs/banco-de-dados/esquema.md)**: Dicionário de dados, tabelas e chaves estrangeiras.
- 📝 **[Histórico de Alterações](./docs/historico-de-alteracoes.md)**: Changelog vivo do projeto.

---

**Secretaria de Estado de Educação de Minas Gerais — SEE-MG**  
*G-Guia.IA — Inovação, Conformidade e Produtividade na Gestão de Pessoas.*

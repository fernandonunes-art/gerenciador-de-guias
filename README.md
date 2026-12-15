# G-Guia.IA — Sistema de Gerenciamento de Guias (SEE-MG)
## Plataforma Unificada, Modular e Multitenant Corporativa

Plataforma corporativa full-stack desenvolvida para a **Secretaria de Estado de Educação de Minas Gerais (SEE-MG)**, destinada à automação, extração inteligente de dados funcionais, conferência, taxação, assinatura eletrônica qualificada e auditoria de **Guias de QI (Quadro Informativo)** e **Guias de Ocorrências / Faltas**.

---

## 🎯 Objetivo e Visão Geral

O **G-Guia.IA** foi concebido para transformar e padronizar o ciclo de vida de tramitação documental e liquidação de dados funcionais entre as **Escolas Estaduais** e as **Superintendências Regionais de Ensino (SREs)**:

- **Automação de Extração e Validação**: Parsing automatizado de PDFs oficiais (QI do SISAP/SYSAP e relatórios de ocorrências), identificando símbolos de cargos (PEB, ASB, ATB, EEB, AEB), naturezas de atribuição, períodos de vigência e afastamentos.
- **Cálculo de Proporcionalidade e Taxação Oficial**: Motor matemático de cálculo de carga horária para magistério e administrativo, aplicando a fórmula oficial de proporcionalidade `(Aulas Mensais ÷ 30) × Dias` e arredondamento oficial de frações ($\ge 0,5$ arredonda para cima, $< 0,5$ trunca).
- **Assinatura Eletrônica e Não-Repúdio**: Assinatura digital com carimbo temporal, identificação de emissor/diretor e geração de hashes criptográficos SHA-256 com QR Code para conferência de autenticidade.
- **Integração Google Workspace**: Envio automatizado de notificações e relatórios via Gmail, geração de links e integração com Google Drive/Sheets.
- **Rastreabilidade e Auditoria Imutável**: Logs detalhados de todas as ações de sistema (`audit_logs`) com IP, usuário, timestamp e integridade de dados.

---

## 🧩 Principais Módulos do Sistema

| Módulo | Descrição Funcional |
| :--- | :--- |
| 📄 **Guia de QI (Quadro Informativo)** | Processamento em lote de QIs, conferência de contratações/designações, cálculo de AEC (Adicional de Exigência Curricular) e unificação de relatórios. |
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
│                   CLIENT (React 18 + TS)               │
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
- **Frontend**: React 18, TypeScript, Tailwind CSS, Lucide React, Motion (animações) e Recharts.
- **Backend**: Node.js, Express.js, TypeScript via `tsx` (dev) e `esbuild` (produção).
- **Processamento de Documentos**: Engine própria de parsing com regex de alta precisão para documentos do SISAP/SEE-MG.
- **Banco de Dados Dual-Engine**:
  - **PostgreSQL**: Ativado automaticamente via variável de ambiente `DATABASE_URL` para ambientes em nuvem.
  - **SQLite3 Local (better-sqlite3)**: Fallback local de alta performance configurado em modo WAL (`journal_mode=WAL`), com `busy_timeout=5000` e índices otimizados para busca e relatórios.

---

## 👥 Matriz de Controle de Acesso (RBAC)

| Perfil / Papel | Role Técnico | Escopo de Acesso | Atribuições Principais |
| :--- | :--- | :--- | :--- |
| **Super Administrador Global** | `ADMIN` | Global (SEE-MG) | Gestão total de regionais, parâmetros, controle temporal, matrizes e logs de auditoria. |
| **Administrador Regional (SRE)** | `SRE_ADMIN` | Regional | Gestão de escolas da regional, credenciamento de diretores e taxadores. |
| **Taxador SRE** | `SRE` | Regional | Cockpit de conferência, validação de regras de magistério, homologação e relatórios. |
| **Diretor de Escola** | `SCHOOL` (`DIRETOR`) | Unidade Escolar | Validação final, assinatura digital qualificada (SHA-256) e homologação interna. |
| **Servidor Emissor** | `SCHOOL` (`SERVIDOR`) | Unidade Escolar | Upload de PDFs em lote, digitação manual, revisão de lançamentos e envio à SRE. |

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
Crie ou configure o arquivo `.env` com base no `.env.example`:
```env
# Servidor
PORT=3000
NODE_ENV=development
JWT_SECRET=sua_chave_secreta_jwt_longa_e_segura

# Banco de Dados (Opcional - deixe vazio para usar SQLite local)
DATABASE_URL=postgresql://usuario:senha@host:5432/nome_do_banco
```

### 3. Executar em Desenvolvimento
```bash
npm run dev
```
Acesse a aplicação em `http://localhost:3000`.

### 4. Executar Validação de Tipos e Linter
```bash
npm run lint
```

### 5. Compilar e Executar em Produção
```bash
npm run build
npm start
```

---

## 🔑 Contas de Demonstração e Homologação

Para testes nos diferentes níveis hierárquicos:

| Perfil | E-mail de Acesso | Senha Provisória |
| :--- | :--- | :--- |
| **Super Administrador** | `fernando.nunes@educacao.mg.gov.br` | `superadmin123` |
| **Ambiente de Teste/QA** | `teste.homologacao@educacao.mg.gov.br` | `QA_sucesso_2026!` |
| **Administrador SRE** | `sre.carangola@educacao.mg.gov.br` | `sre123` |
| **Taxador SRE** | `taxador.carangola@educacao.mg.gov.br` | `taxador123` |
| **Diretor Escolar** | `diretor.5097012@educacao.mg.gov.br` | `escola123` |
| **Servidor Emissor** | `servidor.5097012@educacao.mg.gov.br` | `escola123` |

---

## 📚 Documentação Complementar

A pasta [`/docs`](./docs/README.md) contém os manuais detalhados do sistema:
- 📘 **[Manual do Sistema](./docs/manual-do-sistema.md)**: Passo a passo de todos os fluxos e telas.
- 🏗️ **[Arquitetura do Sistema](./docs/arquitetura.md)**: Detalhes de infraestrutura, autenticação e parser.
- 📋 **[Catálogo de Regras de Negócio](./docs/regras-de-negocio/regras.md)**: Regras oficiais de taxação e arredondamento da SEE-MG.
- 🗄️ **[Esquema de Banco de Dados](./docs/banco-de-dados/esquema.md)**: Dicionário de dados, tabelas e chaves estrangeiras.

---

**Secretaria de Estado de Educação de Minas Gerais — SEE-MG**  
*G-Guia.IA — Inovação, Conformidade e Produtividade na Gestão de Pessoas.*

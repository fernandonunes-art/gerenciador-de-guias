# Guia Definitivo de Migração e Configuração: Supabase PostgreSQL (Localhost & Produção)

Este documento detalha o procedimento completo para executar o **Portal de Guias SEE-MG** localmente (`localhost:3000`) integrado ao banco de dados remoto **Supabase (PostgreSQL 15+)** e à API do **Google Gemini**.

---

## 1. Arquitetura da Solução

- **Frontend & Backend:** Node.js (Express + TypeScript + Vite + React 19) rodando em `localhost:3000`.
- **Banco de Dados Remoto:** Supabase (PostgreSQL 15+) gerenciado via Connection String com pooling inteligente (`pg.Pool`).
- **Inteligência Artificial & OCR:** Google Gemini 2.5 Flash (`@google/genai`).
- **Autenticação:** JWT Seguro com isolamento geográfico multi-tenant (`sre_id` / `escola_id`).

---

## 2. Passo a Passo: Configuração do Supabase

### Opção A: Executar o Schema via Supabase Dashboard (Recomendado)
1. Acesse o painel do seu projeto no **Supabase** ([supabase.com](https://supabase.com)).
2. No menu lateral esquerdo, clique no ícone **SQL Editor**.
3. Clique em **+ New Query**.
4. Abra o arquivo `supabase/schema.sql` deste projeto, copie todo o seu conteúdo e cole no editor do Supabase.
5. Clique em **Run** (ou pressione `Ctrl+Enter`).
6. Todas as 26 tabelas, índices, restrições e dados iniciais de homologação serão criados instantaneamente.

### Opção B: Executar a Migração via Linha de Comando (CLI / Script)
Configure a variável `DATABASE_URL` no seu arquivo `.env` e execute:
```bash
npm run db:migrate
```
Para aplicar ou atualizar os dados iniciais (seeds):
```bash
npm run db:seed
```

---

## 3. Configuração do Arquivo `.env` Local

Crie ou edite o arquivo `.env` na raiz do projeto (o arquivo `.env` já está protegido no `.gitignore`):

```env
# ==============================================================================
# PORTAL DE GUIAS SEE-MG - VARIÁVEIS DE AMBIENTE LOCAL
# ==============================================================================

# Google Gemini API Key
GEMINI_API_KEY="AIzaSyYourGeminiApiKeyHere"

# Chave Secreta para Assinatura JWT
JWT_SECRET="see-mg-jwt-secret-key-2026-homologacao"

# URL da Aplicação
APP_URL="http://localhost:3000"

# Banco de Dados Supabase (PostgreSQL)
# Dica: No Supabase > Project Settings > Database > Connection String > URI
# Para Pooling (Porta 6543):
DATABASE_URL="postgresql://postgres.[SEU-PROJECT-REF]:[SUA-SENHA]@aws-0-[SUA-REGIAO].pooler.supabase.com:6543/postgres"

# E-mails com Permissão de Administrador Central
AUTHORIZED_EMAILS="fernando.nunes@educacao.mg.gov.br,ariane.pedrosa@educacao.mg.gov.br,elienay.domingues@educacao.mg.gov.br,vanessa.oliveira@educacao.mg.gov.br"

# Credenciais do Usuário de Teste / QA
TEST_USER="teste.homologacao@educacao.mg.gov.br"
TEST_PASSWORD="QA_sucesso_2026!"
```

---

## 4. Como Obter a Connection String no Supabase

1. Acesse o seu projeto no **Supabase**.
2. Vá em **Project Settings** (ícone de engrenagem) > **Database**.
3. Na seção **Connection String**, selecione a aba **URI**.
4. Escolha **Mode: Session** (porta 5432) ou **Mode: Transaction** (porta 6543).
5. Substitua `[YOUR-PASSWORD]` pela senha do seu banco de dados PostgreSQL.

---

## 5. Inicialização do Projeto

Execute os comandos abaixo no seu terminal local:

```bash
# 1. Instalar dependências
npm install

# 2. (Opcional) Executar migração remota
npm run db:migrate

# 3. Iniciar o servidor de desenvolvimento
npm run dev
```

A aplicação estará disponível em **`http://localhost:3000`**.

---

## 6. Usuários e Acessos de Teste Padrão

| Perfil | E-mail | Senha Padrão | Escopo / Permissão |
| :--- | :--- | :--- | :--- |
| **Super Admin / QA** | `teste.homologacao@educacao.mg.gov.br` | `QA_sucesso_2026!` | Acesso Total Global |
| **Admin Central** | `fernando.nunes@educacao.mg.gov.br` | `superadmin123` | Acesso Total Global |
| **SRE Carangola** | `sre.carangola@educacao.mg.gov.br` | `sre123` | Regional SRE Carangola |
| **Taxador SRE** | `taxador.carangola@educacao.mg.gov.br` | `sre123` | Taxação de Guias / Auditoria |
| **Escola 5097012** | `escola.5097012@educacao.mg.gov.br` | `escola123` | E.E. Emília Esteves Marques |
| **Diretor** | `diretor.5097012@educacao.mg.gov.br` | `escola123` | Assinatura e Envio |

---

## 7. Segurança e Boas Práticas

- **Sem Hardcoded Secrets:** Nenhuma credencial ou URL sensível está exposta no código-fonte do frontend ou repositório.
- **Proteção do Git:** Arquivos `.env`, `.env.local` e bancos SQLite locais estão explicitamente bloqueados no `.gitignore`.
- **SSL Ativo:** Conexões com o Supabase utilizam criptografia SSL automática (`rejectUnauthorized: false` para poolers).
- **Fallback Automático:** Caso `DATABASE_URL` não esteja configurada em um ambiente isolado sem internet, o backend utiliza o SQLite local como fallback de contingência.

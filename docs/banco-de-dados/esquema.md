# Esquema de Banco de Dados (SQLite) — SEE-MG

Este documento detalha o modelo relacional e as tabelas existentes no arquivo de banco de dados `guias_database.db`.

---

## 1. Visão Geral das Tabelas

```
+------------------+         +--------------------+         +-----------------------+
|  school_users    | <-----> |      escolas       | <-----> |         sres          |
+------------------+         +--------------------+         +-----------------------+
        |                             |
        v                             v
+------------------+         +--------------------+
|  invite_tokens   |         |      uploads       |
+------------------+         +--------------------+
                                      |
                                      v
                             +--------------------+
                             | guia_faltas_records|
                             +--------------------+
```

---

## 2. Dicionário de Tabelas

### 2.1. Tabela `users` (Usuários do Sistema)
Armazena as credenciais e perfis globais e regionais.
- `id` (TEXT PRIMARY KEY): UUID v4 do usuário.
- `username` (TEXT UNIQUE): E-mail ou usuário de acesso.
- `password_hash` (TEXT): Senha criptografada com `bcrypt`.
- `role` (TEXT): Role global (`ADMIN`, `SRE_ADMIN`, `SRE`, `SCHOOL`).
- `name` (TEXT): Nome completo do usuário.
- `sre_id` (TEXT): ID da SRE de vinculação (FK para `sres`).
- `escola_id` (TEXT): ID da escola de vinculação (FK para `escolas`).

### 2.2. Tabela `school_users` (Usuários de Unidade Escolar)
Controle específico de permissões locais e sub-roles da escola.
- `id` (TEXT PRIMARY KEY): ID do usuário de escola.
- `escola_id` (TEXT): Código/ID da escola.
- `username` (TEXT): E-mail do usuário.
- `password_hash` (TEXT): Hash da senha.
- `nome` (TEXT): Nome completo.
- `role` (TEXT): Papel na escola (`DIRETOR` ou `SERVIDOR`).
- `cpf` (TEXT): CPF do usuário.
- `email_escola` (TEXT): E-mail institucional.
- `status` (TEXT): Estado do cadastro (`PENDENTE_CADASTRO`, `PENDENTE_APROVACAO`, `Ativo`).
- `must_change_password` (INTEGER): Flag `0` ou `1` para exigir troca de senha no primeiro login.

### 2.3. Tabela `invite_tokens` (Tokens de Convite)
Gerenciamento de convites de uso único para diretores e emissores.
- `id` (TEXT PRIMARY KEY): UUID do convite.
- `token` (TEXT UNIQUE NOT NULL): Token aleatório seguro.
- `email` (TEXT NOT NULL): E-mail do convidado.
- `role` (TEXT NOT NULL): Role atribuída (`DIRETOR` ou `SERVIDOR`).
- `escola_id` (TEXT NOT NULL): Código da escola.
- `created_by` (TEXT): ID do usuário criador.
- `used` (INTEGER DEFAULT 0): `0` = Não usado, `1` = Utilizado.
- `expires_at` (DATETIME): Data e hora de expiração (24h).

### 2.4. Tabela `escolas` (Unidades Escolares)
Cadastro de escolas ativas.
- `id` (TEXT PRIMARY KEY): Código da escola (ex: `5097012`).
- `nome` (TEXT): Nome oficial da escola.
- `sre_id` (TEXT): ID da SRE supervisora.
- `cpf`, `telefone`, `ramal`, `avatar_url`, `masp`, `cargo`: Dados institucionais e do gestor responsável.

### 2.5. Tabela `sres` (Superintendências Regionais)
- `id` (TEXT PRIMARY KEY): ID da SRE (ex: `sre-carangola`).
- `nome` (TEXT): Nome da SRE (ex: `SRE Carangola`).
- `municipio` (TEXT): Cidade sede.

### 2.6. Tabela `uploads` (Guias de QI e Guias de Ocorrência)
Armazena os documentos criados, lotes e metadados extraídos.
- `id` (TEXT PRIMARY KEY): ID da guia.
- `escola_id` (TEXT): ID da escola emissora.
- `original_filename` (TEXT): Nome do arquivo PDF original.
- `status` (TEXT): Status atual (`EM_PREENCHIMENTO`, `AGUARDANDO_ASSINATURA`, `AGUARDANDO_TAXACAO`, `APROVADA`, `REPROVADA`).
- `servidores_json` (TEXT): JSON serializado contendo todos os servidores e campos extraídos/editados.
- `tipo_guia` (TEXT): `QI` ou `OCORRENCIA`.
- `assinatura_diretor_data`, `assinatura_diretor_ip`, `assinatura_diretor_hash`, `assinatura_diretor_nome`: Metadados da assinatura eletrônica SHA-256.
- `parecer_sre` (TEXT): Parecer técnico do Taxador em caso de devolução.

### 2.7. Tabela `guia_faltas_records` (Registros Individuais de Faltas)
- `id` (TEXT PRIMARY KEY): ID do registro de falta.
- `guia_id` (TEXT): FK para a tabela `uploads`.
- `masp` (TEXT), `adm` (TEXT), `nome` (TEXT), `cargo` (TEXT).
- `motivo_codigo` (TEXT), `motivo_descricao` (TEXT).
- `data_inicio` (DATE), `data_fim` (DATE), `aulas_quantidade` (INTEGER), `dias_convertidos` (REAL).

### 2.8. Tabela `audit_logs` (Trilha de Auditoria LGPD)
- `id` (TEXT PRIMARY KEY): ID do log.
- `user_id` (TEXT), `username` (TEXT), `role` (TEXT).
- `endpoint` (TEXT), `method` (TEXT), `status_code` (INTEGER).
- `details` (TEXT): Descrição amigável da operação realizada.
- `timestamp` (DATETIME DEFAULT CURRENT_TIMESTAMP).

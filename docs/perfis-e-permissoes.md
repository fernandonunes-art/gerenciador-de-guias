# Perfis de Acesso e Matriz de Permissões (RBAC) — SEE-MG

Este documento descreve detalhadamente todos os perfis de usuários existentes no **Sistema de Gerenciamento de Guias**, suas funções, permissões, telas acessíveis, fluxos de convite, atribuição e tramitação.

---

## 1. Visão Geral dos Perfis

A aplicação adota um modelo de **Role-Based Access Control (RBAC)** com suporte a escopo **multitenant** (por Unidade Escolar e por Superintendência Regional de Ensino - SRE).

```
                      +-----------------------------+
                      |   SUPER ADMINISTRADOR       |
                      |          (ADMIN)            |
                      +-----------------------------+
                                     |
                         +-----------+-----------+
                         |                       |
                         v                       v
            +------------------------+  +------------------------+
            |  ADMINISTRADOR SRE     |  |   TAXADOR SRE          |
            |     (SRE_ADMIN)        |  |     (SRE)              |
            +------------------------+  +------------------------+
                         |                       |
                         v                       v
            +----------------------------------------------------+
            |               UNIDADE ESCOLAR                      |
            |  +---------------------+  +---------------------+  |
            |  |  DIRETOR DE ESCOLA  |  |  EMISSOR / SERVIDOR |  |
            |  |  (SCHOOL / DIRETOR) |  | (SCHOOL / SERVIDOR) |  |
            |  +---------------------+  +---------------------+  |
            +----------------------------------------------------+
```

---

## 2. Detalhamento dos Perfis

### 2.1. Super Administrador (`ADMIN`)
- **Função**: Gestão global da infraestrutura do sistema, cadastro de SREs, gerenciamento de liberadores temporais e auditoria total.
- **Escopo**: Estatal / Global (Todas as SREs e Escolas).
- **Telas Acessíveis**:
  - Cockpit Global / Dashboard Administrativo.
  - Gestão de SREs e Escolas.
  - Central de Matrizes Curriculares e Componentes.
  - Relatórios Globais e Auditoria LGPD (`audit_logs`).
  - Configurações do Sistema (Liberador Temporal de Guias).
- **Ações Permitidas**:
  - Criar, editar e excluir SREs.
  - Criar, editar, ativar e excluir Unidades Escolares.
  - Pré-cadastrar e aprovar Diretores de Escola.
  - Alterar datas do Liberador Temporal de QI e de Ocorrências.
  - Fazer upload de matrizes globais (INSS, RPPS e Componentes Curriculares).
  - Consultar relatórios consolidados e logs de auditoria.
- **Ações Não Permitidas**:
  - Não assina guias como emissor ou diretor de escola específica (salvo em ambiente de teste/simulação).
- **Fluxo de Entrada**: Autenticação com e-mail master e senha corporativa.
- **Fluxo de Saída / Tramitação**: Não tramita guias; gerencia a estrutura que sustenta as tramitações.

---

### 2.2. Administrador da SRE Regional (`SRE_ADMIN`)
- **Função**: Gerenciamento territorial das Unidades Escolares vinculadas à sua SRE, cadastramento e delegação de diretores e taxadores.
- **Escopo**: Territorial (Jurisdição da sua SRE).
- **Telas Acessíveis**:
  - Painel de Gestão da SRE Regional.
  - Cadastro de Unidades Escolares da SRE.
  - Delegação de Diretores e Cadastro de Taxadores.
  - Cockpit de Acompanhamento das Escolas da Jurisdição.
- **Ações Permitidas**:
  - Cadastrar novas escolas vinculadas à sua SRE.
  - Convidar e pré-cadastrar Diretores de Escola (geração de convite/token de 24h).
  - Aprovar cadastro de Diretores de Escola (`PENDENTE_APROVACAO` ➔ `Ativo`).
  - Cadastrar e remover Taxadores da SRE.
- **Ações Não Permitidas**:
  - Não altera configurações de SREs pertencentes a outros territórios.
  - Não faz taxação direta sem papel de taxador.

---

### 2.3. Taxador SRE / Analista de Pagamento (`SRE`)
- **Função**: Auditoria técnica regional, conferência de proventos/descontos, execução da Calculadora de Prev/Ocorrências e homologação ou devolução das guias recebidas das escolas.
- **Escopo**: Territorial (SRE de Lotação).
- **Telas Acessíveis**:
  - Cockpit do Taxador (Fila de Guias Recebidas).
  - Visualizador e Auditor de Guia de QI e Guia de Ocorrência.
  - Calculadora de Previdência / Ocorrências.
  - Histórico de Devoluções e Homologações.
- **Ações Permitidas**:
  - Analisar guias no estado `AGUARDANDO_TAXACAO`.
  - Aprovar e homologar guias (`APROVADA` / `CONCLUIDO_E_ASSINADO`).
  - Reprovar / Devolver guias com Parecer Técnico motivado (`REPROVADA`).
  - Executar cálculos de previdência e validar descontos/cargas horárias.
- **Tramita para**: Devolve para a **Escola Emissora** em caso de pendência ou conclui a tramitação em caso de homologação.

---

### 2.4. Diretor de Escola / Homologador Local (`SCHOOL` / Sub-role `DIRETOR`)
- **Função**: Responsável legal pela Unidade Escolar. Realiza a conferência final, aprovação interna e assinatura eletrônica das guias antes da transmissão para a SRE.
- **Escopo**: Local (Sua Unidade Escolar).
- **Telas Acessíveis**:
  - Dashboard da Escola (Aba Direção / Gaveta do Diretor).
  - Modal de Visualização e Conferência do Lote de Guias.
  - Modal de Assinatura Eletrônica (Hash SHA-256).
  - Painel de Delegação de Emissores / Secretários.
- **Ações Permitidas**:
  - Visualizar guias no estado `AGUARDANDO_ASSINATURA`.
  - Assinar eletronicamente o lote de guias (registrando IP, timestamp, CPF/MASP e Hash SHA-256).
  - Tramitar o lote assinado para a SRE (`AGUARDANDO_TAXACAO`).
  - Devolver a guia ao Emissor para correções (`EM_PREENCHIMENTO`).
  - Delegar / Convidar Servidores Emissores para a sua escola.
- **Ações Não Permitidas**:
  - Não pode alterar o status de guias de outras escolas.
- **Tramita para**: **Taxador SRE** (após assinatura) ou **Emissor / Servidor** (em caso de recusa interna).

---

### 2.5. Servidor Responsável / Emissor (`SCHOOL` / Sub-role `SERVIDOR`)
- **Função**: Operacionalização do envio e conferência inicial das guias (QI e Ocorrências).
- **Escopo**: Local (Sua Unidade Escolar).
- **Telas Acessíveis**:
  - Cockpit do Emissor / Módulo de Upload de PDFs em Lote.
  - Tela de Conferência e Edição de QI (`GuiaConferenciaPage.tsx`).
  - Gerenciador de Guia de Ocorrências e Faltas (`GuiaFaltasManager.tsx`).
  - Modal de Prévia e Declaração de Conformidade.
  - Meu Perfil / Edição de Avatar e Alteração de Senha.
- **Ações Permitidas**:
  - Fazer upload de arquivos PDF de QI em lote.
  - Conferir dados extraídos pelo parser de PDF e corrigir inconsistências preliminares.
  - Lançar ocorrências de faltas (até 15 linhas por guia de ocorrência).
  - Anexar requerimentos e documentos comprobatórios.
  - Declarar conformidade formal do lote.
  - Tramitar a guia para a Gaveta do Diretor (`AGUARDANDO_ASSINATURA`) ou diretamente para a SRE conforme delegação.
- **Ações Não Permitidas**:
  - Não altera regras globais ou de outras unidades escolares.
- **Tramita para**: **Diretor de Escola** ou **Taxador SRE**.

---

## 3. Fluxo de Convites e Cadastro de Usuários (Invite Tokens)

1. **Pré-cadastro do Diretor pelo Admin/SRE**:
   - Endpoint: `/api/admin/pre-register-director`
   - O Admin informa Nome, E-mail e Escola.
   - O sistema gera um token em `invite_tokens` com expiração de 24 horas.
2. **Conclusão de Cadastro pelo Diretor**:
   - Endpoint: `/api/director/complete-registration`
   - O Diretor clica no link, informa CPF, MASP, Telefone e cria sua senha.
   - O status muda para `PENDENTE_APROVACAO`.
3. **Aprovação Formal**:
   - Endpoint: `/api/admin/approve-director/:id`
   - A SRE/Admin revisa e aprova, alterando o status do Diretor para `Ativo`.
4. **Delegação do Servidor Emissor pelo Diretor**:
   - Endpoint: `/api/director-escola/invite-server`
   - Somente Diretores com status `Ativo` podem convidar servidores para a escola.

---

## 4. Matriz Resumida de Permissões (RBAC)

| Funcionalidade / Rota | ADMIN | SRE_ADMIN | SRE (Taxador) | DIRETOR | SERVIDOR (Emissor) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Upload de PDFs de QI | ❌ | ❌ | ❌ | ❌ | ✅ |
| Edição / Conferência de QI | ❌ | ❌ | ❌ | ✅ | ✅ |
| Lançamento de Ocorrências | ❌ | ❌ | ❌ | ✅ | ✅ |
| Assinatura Eletrônica (SHA-256) | ❌ | ❌ | ❌ | ✅ | ❌ (Salvo emissor delegado) |
| Tramitar para SRE | ❌ | ❌ | ❌ | ✅ | ✅ |
| Analisar e Homologar Guia | ❌ | ❌ | ✅ | ❌ | ❌ |
| Devolver Guia com Parecer | ❌ | ❌ | ✅ | ✅ | ❌ |
| Cadastrar Escolas | ✅ | ✅ | ❌ | ❌ | ❌ |
| Configurar Liberador Temporal | ✅ | ❌ | ❌ | ❌ | ❌ |
| Consultar Logs de Auditoria | ✅ | ✅ | ❌ | ❌ | ❌ |

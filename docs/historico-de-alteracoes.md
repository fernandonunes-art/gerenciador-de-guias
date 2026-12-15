# Histórico de Alterações (Changelog Vivo) — SEE-MG

Este documento registra todas as alterações funcionais, refatorações, correções de bugs e atualizações arquiteturais realizadas no **Sistema de Gerenciamento de Guias**.

---

## Registros de Alterações

### Registro #004 — Reestruturação da Tabela da Guia de Ocorrência & Agrupamento
- **DATA**: 30/07/2026
- **VERSÃO/COMMIT**: `v2.4.1-build`
- **MÓDULO**: Guia de QI & Guia Preview Modal (`GuiaDeQiDocument.tsx` / `GuiaPreviewModal.tsx`)
- **ALTERAÇÃO**:
  - Implementação da função `buildGroupedServerRows` para mesclagem visual de MASP e ADM via `rowSpan` nos registros da Guia de Ocorrência.
  - Alinhamento visual da coluna "COD. SIT" dividida sub-estruturalmente em `EX` e `AF`.
  - Normalização e formatação BR de datas de afastamento no formato `DD/MM/AAAA`.
- **MOTIVO**: Adequação estrita do layout da Guia de Ocorrência às normas visuais da SEE-MG, evitando repetição desnecessária de cabeçalhos de identificação do servidor para múltiplos afastamentos.
- **IMPACTO**:
  - Exibição limpa, coesa e agrupada dos servidores com afastamentos secundários.
  - Sem impacto negativo nos dados originais nem nas regras de banco de dados.
- **DOCUMENTAÇÃO ATUALIZADA**: `docs/modulos/ocorrencias.md`, `docs/modulos/qi.md`

---

### Registro #003 — Reestruturação UX/UI do Perfil Emissor & Módulo de Avatar
- **DATA**: 28/07/2026
- **VERSÃO/COMMIT**: `v2.4.0-build`
- **MÓDULO**: Perfil de Usuário & Autenticação (`App.tsx`, `server.ts`, `CardPerfilUsuario.tsx`)
- **ALTERAÇÃO**:
  - Remoção da seção estática de "Segurança" da Home do Emissor.
  - Implementação de dropdown de usuário no topo da navbar com atalhos para Meu Perfil, Editar Perfil, Alterar Senha e Sair.
  - Inclusão do módulo de foto de perfil com redimensionamento automático via Canvas HTML5 (máx 400x400, JPG/PNG/WEBP, limite 5MB) e endpoints de salvamento/remoção de avatar.
  - Criação do modal dedicado de troca de senha com validações de complexidade.
- **MOTIVO**: Melhorar a usabilidade e a privacidade do usuário final, alinhando a interface aos padrões corporativos modernos.
- **IMPACTO**: Redução do ruído visual na home e maior autonomia do usuário para gerenciar seus dados de contato e credenciais.
- **DOCUMENTAÇÃO ATUALIZADA**: `docs/perfis-e-permissoes.md`, `docs/manual-do-sistema.md`

---

### Registro #002 — Lançamento da Guia de Faltas/Ocorrência & Trava de 15 Linhas
- **DATA**: 15/07/2026
- **VERSÃO/COMMIT**: `v2.3.0-build`
- **MÓDULO**: Guia de Ocorrência (`GuiaFaltasManager.tsx`, `server.ts`)
- **ALTERAÇÃO**:
  - Implementação do gerenciador de Guia de Ocorrência com suporte a até 15 linhas/ocorrências por documento.
  - Trava de validação para impedir cadastros duplicados (mesmo MASP, motivo e período na mesma guia).
  - Matriz de conversão semanal de aulas (1 a 16 aulas) e regra de arredondamento customizado (`<= 0.5` para baixo, `>= 0.6` para cima).
  - Lixeira para exclusão individual de itens em rascunho.
- **MOTIVO**: Atender à resolução orçamentária e de pessoal para apuração oficial de faltas e impactos previdenciários nas escolas estaduais.
- **IMPACTO**: Otimização do tempo do secretário escolar e erradicação de erros manuais no lançamento de faltas.
- **DOCUMENTAÇÃO ATUALIZADA**: `docs/modulos/ocorrencias.md`, `docs/regras-de-negocio/regras.md`

---

### Registro #001 — Atualização do Parser de PDF & Normalização dos Campos 5 e 17
- **DATA**: 02/07/2026
- **VERSÃO/COMMIT**: `v2.2.0-build`
- **MÓDULO**: Parser de PDF (`server/parser.ts`, `sortServidores.ts`)
- **ALTERAÇÃO**:
  - Eliminação de datas chumbadas/estáticas (ex: `"10/07/2026"`).
  - Extração dinâmica do Campo 17 (Início do Período) e Campo 18 (Fim do Período).
  - Mapeamento reativo do Campo 5 para discriminar automaticamente contratos de admissão e dispensas com natureza do grupo.
- **MOTIVO**: Garantir precisão histórica absoluta na geração automatizada de guias de QI sem contaminação de datas simuladas.
- **IMPACTO**: 100% de integridade dos dados extraídos de arquivos PDF oficiais da SEE-MG.
- **DOCUMENTAÇÃO ATUALIZADA**: `docs/modulos/qi.md`, `docs/arquitetura.md`

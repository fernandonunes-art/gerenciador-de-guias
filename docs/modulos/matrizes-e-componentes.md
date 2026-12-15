# Módulo: Matrizes Curriculares e Componentes Globais — SEE-MG

Este documento descreve a gestão de **Matrizes Curriculares**, Dicionário de Componentes, Disciplinas e Tabelas Tributárias/Previdenciárias (INSS e RPPS).

---

## 1. Visão Geral

Para garantir a conformidade dos dados de contratação e designação de professores e especialistas da Educação Básica, o sistema mantém tabelas globais parametrizadas:
- **Tabela de Componentes Curriculares**: Relação oficial de códigos de disciplinas, eixos temáticos e matérias.
- **Tabela de Matrizes INSS**: Alíquotas e faixas de contribuição do Regime Geral de Previdência Social.
- **Tabela de Matrizes RPPS**: Alíquotas e regras do Regime Próprio de Previdência Social do Estado de Minas Gerais.

---

## 2. Ingestão Rápida e Mapeamento Excel

O sistema disponibiliza aos administradores o componente `ModalIngestaoComponentes.tsx` e `CentralMatrizesGlobais.tsx` para importação massiva de dados via planilhas Excel (`.xlsx` / `.xls`):

- **Rota de Ingestão**: `POST /api/v1/admin/matriz/ingestao-rapida/:tipo_matriz`
- **Tipos Suportados**: `componentes`, `inss`, `rpps`.
- **Mapeador Inteligente**: O servidor identifica automaticamente os cabeçalhos da planilha (Ex: Código, Nome do Componente, Carga Horária, Alíquota) e realiza o `UPSERT` atômico no banco de dados SQLite.

---

## 3. Utilitários de Mapeamento Client-Side

No front-end, a aplicação conta com os utilitários:
- `src/utils/componentesCurricularesLookup.ts`: Busca reativa rápida de códigos e nomes de componentes.
- `src/utils/materiasLookup.ts`: Mapeamento das matérias do currículo referência de Minas Gerais.
- Fallback Local em JSON: `src/data/tabela_componentes_curriculares.json` e `src/data/tabela_materias.json`.

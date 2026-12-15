# Módulo: Guia de Ocorrência e Faltas — SEE-MG

Este documento especifica o módulo da **Guia de Ocorrência**, apuração de faltas, registro de afastamentos secundários, anexação de requerimentos e homologação.

---

## 1. Visão Geral e Finalidade

A **Guia de Ocorrência** (também conhecida como Guia de Faltas) é o instrumento oficial utilizado pelas Unidades Escolares para registrar faltas, afastamentos temporários, licenças médicas, licenças para tratamento de saúde, ausências injustificadas e alterações de carga horária que impactem a folha de pagamento ou a contagem de tempo de serviço do servidor.

Diferente da Guia de QI (que é estritamente extrativa do PDF oficial do estado), a Guia de Ocorrência permite o lançamento dinâmico e corretivo por parte da Unidade Escolar.

---

## 2. Componentes e Telas do Módulo

1. **`GuiaFaltasManager.tsx`**: Interface do Emissor para adição de ocorrências, seleção de motivos, definição do período de faltas e aulas.
2. **`GuiaFaltasPreviewModal.tsx`**: Modal de conferência rápida da Guia de Faltas da escola.
3. **`GuiaDeQiDocument.tsx` / `GuiaPreviewModal.tsx`**: Renderizadores oficiais no formato oficial da SEE-MG com suporte a agrupamento inteligente (`buildGroupedServerRows`).

---

## 3. Regras de Negócio e Validações Estritas

### 3.1. Trava de Limite de 15 Linhas / Ocorrências por Guia
- Para manter a integridade visual da folha oficial de ocorrência da SEE-MG e evitar sobreposição na impressão, cada Guia de Ocorrência é **limitada a no máximo 15 registros/linhas**.
- Tentar adicionar a 16ª linha dispara um alerta impeditivo no sistema.

### 3.2. Bloqueio de Lançamentos Duplicados
- O sistema valida em tempo real se já existe um lançamento para o mesmo **MASP**, **Motivo/Código de Afastamento** e **Mesmo Período (Início e Fim)** na mesma guia de rascunho.
- O lançamento duplicado é rejeitado e notificado ao usuário.

### 3.3. Agrupamento Visual de Servidores (`buildGroupedServerRows`)
- Quando um mesmo servidor possui mais de um afastamento ou ocorrência na mesma Guia de Ocorrência:
  - Os campos **MASP** e **Nº ADM** são mesclados verticalmente (`rowSpan`).
  - O **Nome** e **Cargo** aparecem na primeira linha principal, com o detalhamento das sub-linhas de afastamentos exibidos em blocos destacados.
  - A coluna **COD. SIT** é dividida visualmente em duas sub-colunas: **EX** (Situação de Exercício) e **AF** (Situação de Afastamento).

### 3.4. Matriz de Conversão Semanal de Aulas e Arredondamento
- Quando as faltas são apuradas por número de aulas em vez de dias corridos, o sistema utiliza a matriz de conversão proporcional (1 a 16 aulas).
- Regra de Arredondamento Oficial:
  - Frações de dia `<= 0,5` são arredondadas para baixo.
  - Frações de dia `>= 0,6` são arredondadas para cima (1 dia completo).

---

## 4. Anexação de Requerimentos e Documentos Comprobatórios

A Guia de Ocorrência exige a vinculação de documentos comprobatórios para cada afastamento registrado:
- **Atestados Médicos / Licenças Saúde**: Upload obrigatorio de PDF comprovante.
- **Termos de Requerimento da Escola**: Gerados automaticamente pelo sistema ou enviados em PDF.
- **Validação de Anexos**: A guia só pode ser tramitada para a SRE após todos os afastamentos possuírem seus respectivos requerimentos/anexos confirmados.

---

## 5. Diferenças Fundamentais no Sistema

| Característica | Guia de QI | Guia de Ocorrência |
| :--- | :--- | :--- |
| **Origem dos Dados** | Extração primária via PDF emitido pelo sistema central da SEE-MG | Lançamento manual/corretivo pela Unidade Escolar |
| **Edição de Servidores** | Bloqueada (Preserva fielmente o PDF importado) | Permitida (Adição, edição e remoção de ocorrências) |
| **Afastamentos Secundários** | Somente os contidos no PDF | Permite inserção de múltiplos afastamentos por servidor |
| **Limite de Registros** | Limitado pelo PDF importado | Máximo de 15 linhas por guia |
| **Requerimentos Anexos** | Não aplicável | Obrigatório para licenças e faltas justificadas |

# Módulo: Taxação e Homologação Regional — SRE

Este documento descreve o funcionamento do módulo de **Taxação**, auditoria regional e homologação mantido pelos Analistas de Pagamento da Superintendência Regional de Ensino (SRE).

---

## 1. Finalidade do Módulo de Taxação

A **Taxação** é o processo de auditoria técnica no qual a SRE verifica se as guias encaminhadas pelas Unidades Escolares (Guias de QI e Guias de Ocorrência) cumprem todos os requisitos legais, orçamentários e de registro de pessoal antes da consolidação definitiva na folha de pagamento do Estado de Minas Gerais.

---

## 2. Cockpit do Taxador SRE

Ao realizar o login como Taxador (`SRE`), o usuário é direcionado para a central de auditoria regional:
- **Fila de Trabalho**: Exibe todas as guias tramitadas pelas escolas da sua jurisdição territorial com o status `AGUARDANDO_TAXACAO`.
- **Filtros e Buscas**: Busca por Nome da Escola, Código da Escola, Código da Guia, MASP do Servidor e Data de Envio.
- **Painel de Indicadores**: Totais de guias pendentes de análise, guias homologadas no mês e guias devolvidas.

---

## 3. Fluxo de Análise Técnica do Taxador

```
1. RECEBIMENTO DA GUIA ➔ 2. AUDITORIA DOS SERVIDORES ➔ 3. CALCULADORA PREVIDENCIÁRIA
       ➔ 4. DECISÃO TÉCNICA (HOMOLOGAÇÃO OU DEVOLUÇÃO COM PARECER)
```

### Etapa 1: Visualização da Guia na Íntegra
- O Taxador clica na guia pendente para abrir o visualizador oficial (`GuiaPreviewModal`).
- Verifica a assinatura eletrônica do Diretor da Escola e o Hash SHA-256.

### Etapa 2: Conferência dos Registros
- Para Guias de QI: Verifica a compatibilidade entre a codificação de situação de exercício/afastamento (`cod_sit_ex` / `cod_sit_af`) e os proventos/descontos devidos.
- Para Guias de Ocorrência: Audita os requerimentos anexos, períodos de faltas e dias corridos/aulas.

### Etapa 3: Execução da Calculadora Previdenciária (`/api/v1/sre/calculadora/previdencia`)
- O Taxador utiliza a calculadora integrada para cruzar as matrizes globais de INSS e RPPS.
- O sistema calcula o impacto tributário e previdenciário do afastamento ou contratação.

### Etapa 4: Decisão Técnica (Homologar vs Devolver)

#### Opção A: Homologar / Aprovar (`APROVADA` / `CONCLUIDO_E_ASSINADO`)
- O Taxador confirma a conformidade total da guia.
- O sistema registra o timestamp, IP e id do taxador em `audit_logs`.
- O status da guia muda para `APROVADA` e é arquivada no histórico de concluídas.

#### Opção B: Reprovar / Devolver com Parecer Técnico (`REPROVADA`)
- Se houver divergência de dados, falta de anexo ou erro de codificação:
- O Taxador seleciona a opção **Devolver para a Escola**.
- Preenche obrigatoriamente o campo **Parecer Técnico de Rejeição / Justificativa**.
- O status da guia passa para `REPROVADA` e ela retorna imediatamente para o Cockpit da Escola no estado de `EM_PREENCHIMENTO` com as notas de correção destacadas.

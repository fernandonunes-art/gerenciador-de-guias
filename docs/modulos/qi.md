# Módulo: Guia de QI (Quadro Informativo) — SEE-MG

Este documento especifica as regras, fluxos, extração de dados e interface do módulo da **Guia de QI (Quadro Informativo)** do Sistema de Gerenciamento de Guias.

---

## 1. Visão Geral do Módulo

O QI (Quadro Informativo) é o documento oficial emitido pelas Unidades Escolares para informar movimentações de pessoal à Secretaria de Estado de Educação de Minas Gerais (SEE-MG). O módulo de QI automatiza o processamento de dois tipos fundamentais de movimentações:
1. **QI de Contratação / Admissão (Motivo 1)**: Registro de novos contratos temporários, designações ou inícios de exercício de pessoal do Magistério e do Quadro Administrativo.
2. **QI de Dispensa / Desligamento (Motivo 2)**: Registro de encerramentos de contrato, dispensas a pedido ou de ofício, rescisões e dispensas por término de convocação.

---

## 2. Fluxo Passo a Passo do Módulo de QI

```
1. UPLOAD DO PDF ➔ 2. PARSER & EXTRAÇÃO ➔ 3. TELA DE CONFERÊNCIA ➔ 4. DECLARAÇÃO DE LOTE 
       ➔ 5. GERAÇÃO DA GUIA ➔ 6. ASSINATURA ELETRÔNICA ➔ 7. TRAMITAÇÃO SRE
```

### Etapa 1: Upload do Arquivo PDF
- O Emissor (Servidor/Secretário) acessa o módulo de upload.
- Seleciona um ou múltiplos arquivos em PDF expedidos pelo sistema oficial da SEE-MG.
- O arquivo é enviado via multipart/form-data para `/api/v1/qi/upload`.

### Etapa 2: Parsing & Extração Automatizada
- O backend (`server/parser.ts`) intercepta o PDF e extrai o texto codificado.
- Executa expressões regulares para classificar o tipo (`QI_DISPENSA` vs `QI_CONTRATO`).
- Mapeia os campos estruturados (MASP, ADM, Nome, Cargo, Cod Sit EX, Cod Sit AF, Campo 5, Campo 17, Campo 18).

### Etapa 3: Conferência & Correção (`GuiaConferenciaPage.tsx`)
- O emissor abre a tela de conferência.
- O sistema exibe lado a lado: os dados extraídos em tabela formatada e a lista de alertas ou inconsistências encontradas.
- O emissor pode realizar ajustes finos nas informações adicionais e de RH.

### Etapa 4: Popup de Declaração de Conformidade de Lote
- Antes da emissão final da Guia, o emissor deve aprovar formalmente o termo de declaração de conformidade legal.
- A ação registra aceite explícito e libera a tramitação.

### Etapa 5: Geração da Guia Formata de QI
- A guia é montada com o cabeçalho oficial da SEE-MG, identificador da Unidade Escolar, código da SRE e tabela de servidores ordenados alfabeticamente.

### Etapa 6: Assinatura do Diretor
- A Guia passa para a "Gaveta do Diretor" (`AGUARDANDO_ASSINATURA`).
- O Diretor insere sua confirmação eletrônica, gerando um Hash Criptográfico SHA-256.

### Etapa 7: Tramitação para a SRE
- A Guia assume o status `AGUARDANDO_TAXACAO` e entra na fila de análise da SRE Regional.

---

## 3. Campos Extraídos do QI

| Nº Campo | Nome do Campo | Descrição e Regras | Tipo | Exibição na Interface / Guia |
| :---: | :--- | :--- | :---: | :--- |
| **01** | MASP | Matrícula do Servidor Público na SEE-MG | Texto/Número | Coluna MASP na tabela |
| **02** | Nº ADM | Número do Vínculo de Admissão | Número (1, 2, 3...) | Coluna Nº ADM na tabela |
| **03** | Nome do Servidor | Nome completo do servidor | Texto em Caixas Altas | Coluna NOME DO SERVIDOR |
| **04** | Cargo | Código e Sigla do Cargo (ex: PEB, EEB, ATB) | Texto | Coluna CARGO |
| **05** | Motivo / Natureza | Discriminação do tipo de QI (Contratação vs Dispensa) | Texto estruturado | Coluna INFORMAÇÕES ADICIONAIS DO QI |
| **06** | Cod. Sit. EX | Código da Situação de Exercício | Número / Código | Coluna COD. SIT EX |
| **07** | Cod. Sit. AF | Código da Situação de Afastamento | Número / Código | Coluna COD. SIT AF |
| **17** | Início do Período | Data de Início da Vigorância do QI | Data (`DD/MM/AAAA`) | Formata o texto do Campo 5 / Info Adicional |
| **18** | Fim do Período | Data de Término do Contrato/Designação | Data (`DD/MM/AAAA`) | Formata o texto do Campo 5 / Info Adicional |

---

## 4. Diferenças entre QI de Contratação e QI de Dispensa

- **QI de Contratação**:
  - Exibe a legenda: `QI DE CONTRATAÇÃO DE [DATA INÍCIO] A [DATA FIM]`.
  - Indica o preenchimento de vaga decorrente de contratação temporária ou atribuição de aulas.
- **QI de Dispensa**:
  - Exibe a legenda: `QI DE DISPENSA EM [DATA] - NAT. [GRUPO]-[NATUREZA] (PROCESSADO)`.
  - Extrai a data do evento diretamente do **Campo 17** e a classificação de natureza do **Campo 5**.

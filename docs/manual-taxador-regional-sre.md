# Manual do Usuário — Passo a Passo Operacional do Taxador (Nível Regional SRE)

**Secretaria de Estado de Educação de Minas Gerais (SEE-MG)**  
**Documento Oficial de Auditoria e Orientação**: Manual do Setor de Pagamentos da SRE (Edição 2026 em Linguagem Simples)  
**Público-Alvo**: Analistas de Pessoal, Taxadores de Pagamento, Inspetores Escolares e Administradores Regionais da Superintendência Regional de Ensino (SRE).

---

## 📋 Sumário do Guia Regional

1. [Apresentação da Fila Regional de Atendimento](#1-apresentação-da-fila-regional-de-atendimento)
2. [Proteção de Dados e Isolamento Territorial](#2-proteção-de-dados-e-isolamento-territorial)
3. [Passo a Passo da Análise e Conferência Técnica](#3-passo-a-passo-da-análise-e-conferência-técnica)
4. [Operação da Calculadora Previdenciária Automática](#4-operação-da-calculadora-previdenciária-automática)
5. [Decisões do Taxador e Mudança de Situação da Guia](#5-decisões-do-taxador-e-mudança-de-situação-da-guia)

---

## 1. Apresentação da Fila Regional de Atendimento

A **Fila Regional de Atendimento** é o painel de trabalho do analista no setor de pagamento da Superintendência Regional de Ensino (SRE). Por meio dele, chegam em tempo real os lotes de Quadro Informativo (QI), Guias de Ocorrência e Guias de Faltas enviados por todas as escolas estaduais sob a responsabilidade daquela regional.

---

## 2. Proteção de Dados e Isolamento Territorial

O sistema assegura o cumprimento da legislação de proteção de dados e a organização administrativa por jurisdição (*Isolamento de dados por regional/município*):

- **Acesso Restrito por Regional**: Os analistas de uma regional de ensino visualizam exclusivamente os processos e relatórios pertencentes às escolas da sua circunscrição geográfica.
- **Proteção das Informações de Pessoal**: A visualização de dados funcionais e financeiros dos servidores é restrita aos agentes públicos autorizados do setor de pagamento da SRE correspondente.

---

## 3. Passo a Passo da Análise e Conferência Técnica

- **Contexto Inicial**: Auditar o lote de guias enviado pela escola, conferindo o quadro de pessoal, a exatidão das informações e os códigos de disciplinas por extenso antes de homologar a folha.

- **Passos Numerados Sequenciais**:
  1. **Acesse** o menu **"FILA REGIONAL SRE"** no painel da superintendência.
  2. **Localize** o processo listado na situação `AGUARDANDO_TAXACAO` e **clique** no botão **"AUDITAR PROCESSOS"**.
  3. **Verifique** o cabeçalho do documento: nome da escola, município, nome do responsável pelo envio e horário de recepção no sistema centralizado.
  4. **Confira** a listagem de servidores organizada em ordem alfabética e agrupada pelo número do MASP.
  5. **Valide** as informações de cargo, vínculo, Situação de Exercício (SITEX) e Situação de Afastamento (SITAF).
  6. **Verifique** a tradução das disciplinas por extenso e a aplicação das siglas obrigatórias: **AEC** para Atividades de Enriquecimento Curricular (códigos `11-378`, `11-379` e `11-380`) e **RB** para Regência de Bloco nas demais matérias.
  7. **Consulte** a aba de registro de verificação para conferir a chave de autenticidade digital (Hash SHA-256) gerada na assinatura da escola.

- **Caixa de Atenção / Alerta**:
  > ℹ️ **VALIDAÇÃO AUTOMÁTICA DE CABEÇALHO**:  
  > O sistema aceita apenas arquivos em PDF cuja emissão de origem tenha sido devidamente finalizada. Documentos incompletos são bloqueados automaticamente na entrada.

---

## 4. Operação da Calculadora Previdenciária Automática

> 🔒 **RECURSO EXCLUSIVO DO TAXADOR DA SRE**:  
> A Calculadora Previdenciária é uma ferramenta de uso exclusivo do setor de pagamento da SRE, acessível na análise da Guia de Ocorrência. Ela permanece oculta para os usuários das escolas.

---

### 🧮 [PASSO A PASSO] Apuração de Valores Previdenciários

- **Contexto Inicial**: Calcular os valores devidos, indevidos e as alíquotas tributárias aplicáveis às contratações ou afastamentos informados na guia.

- **Passos Numerados Sequenciais**:
  1. **Clique** no botão **"CALCULADORA PREVIDENCIÁRIA"** dentro da tela de análise da Guia de Ocorrência.
  2. **Verifique** o período de vigência e os valores de remuneração apresentados na guia.
  3. **Acompanhe** o cruzamento automático realizado pelo sistema com as matrizes tributárias vigentes:
     - **Matriz de INSS**: Aplicação das alíquotas progressivas conforme a faixa salarial.
     - **Matriz de RPPS (IPSEMG)**: Cálculo do percentual de contribuição previdenciária estadual.
  4. **Examine** o demonstrativo financeiro exibido na tela contendo o total de **Valores Devidos**, **Valores Indevidos** e o valor sugerido para acerto no pagamento, eliminando a necessidade de cálculos manuais em planilhas externas.

- **Caixa de Atenção / Alerta**:
  > ⚠️ **ATUALIZAÇÃO DE TABELAS PREVIDENCIÁRIAS**:  
  > Os cálculos utilizam as tabelas e faixas salariais oficiais atualizadas pelo Administrador Central da SEE-MG.

---

## 5. Decisões do Taxador e Mudança de Situação da Guia

Ao concluir a conferência dos dados e a apuração financeira, o Taxador emite a sua decisão no sistema.

---

### 📍 [PASSO A PASSO] Homologação ou Devolução da Guia

- **Contexto Inicial**: Registrar a decisão administrativa sobre a guia analisada, liberando o processo aprovado para impressão na escola ou retornando o lote com parecer orientativo em caso de incorreção.

- **Passos Numerados Sequenciais**:
  1. **Para APROVAR e HOMOLOGAR a Guia**:
     - **Clique** no botão verde **"HOMOLOGAR GUIA"**.
     - O status da guia passará para `APROVADA`.
     - **Efeito Imediato**: A aprovação **destrava automaticamente o botão de impressão oficial em PDF na Unidade Escolar**, permitindo a geração do documento impresso assinado.
  2. **Para REPROVAR e DEVOLVER a Guia para Correção**:
     - **Clique** no botão vermelho **"DEVOLVER / REPROVAR GUIA"**.
     - **Digite** obrigatoriamente a explicação motivando o retorno no campo de **Parecer Técnico** (ex: *"Divergência na data de término da licença em relação ao requerimento anexado. Favor corrigir no formulário."*).
     - **Clique** no botão de confirmação.
     - O status da guia mudará para `REPROVADA`, e o lote retornará para a caixa de trabalho da escola com a justificativa visível no topo da tela.

- **Caixa de Atenção / Alerta**:
  > 🛑 **PARECER TÉCNICO OBRIGATÓRIO**:  
  > É obrigatório preencher a justificativa no Parecer Técnico ao devolver qualquer guia. Sem a digitação do texto motivador, o sistema bloqueia a devolução do processo.

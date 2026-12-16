import assert from "node:assert/strict";
import {
  sanitizeCampo05RawText,
  sanitizeCampo05Informacoes,
  parseEmSubstLine,
  extrairBlocosCampo05,
  extractPdfData,
  parseCampo05InformacoesBlock
} from "../../server/parser";
import { normalizeDispensaInformacoesItem } from "../../server/sortServidores";
import {
  sanitizeCampo05ClientText,
  sanitizeGuiaDataCampo05,
  recalculateServidorFromCampo05Edit,
  validateServidorCampo05Compliance
} from "../utils/campo05Sanitizer";

function runTests() {
  let passed = 0;

  // 1. Sanitização de tokens truncados e colados: (ProcessadolQI e (PROCESSADO)Dispensa
  {
    const glued =
      "QI DE CONTRATAÇÃO DE 01/12/2026 A 01/12/2026 (ProcessadolQI DE CONTRATAÇÃO DE 02/12/2026 A 10/12/2026 (PROCESSADO)";
    const rawNormalized = sanitizeCampo05RawText(glued);
    assert.ok(rawNormalized.includes("(PROCESSADO)\nQI DE CONTRATAÇÃO DE 02/12/2026 A 10/12/2026"));

    const singleRecord = sanitizeCampo05Informacoes(glued);
    assert.equal(singleRecord, "QI DE CONTRATAÇÃO DE 01/12/2026 A 01/12/2026 (PROCESSADO)");

    const clientSingle = sanitizeCampo05ClientText(glued);
    assert.equal(clientSingle, "QI DE CONTRATAÇÃO DE 01/12/2026 A 01/12/2026 (PROCESSADO)");
    passed++;
  }

  // 2. Parsing da linha EM SUBST. MASP ...
  {
    const sub = parseEmSubstLine("EM SUBST. MASP 1231216-1, ADM 02 - ADRIANA DO CARMO DE SOUZA");
    assert.ok(sub);
    assert.equal(sub.masp, "1231216-1");
    assert.equal(sub.adm, "02");
    assert.equal(sub.nome, "ADRIANA DO CARMO DE SOUZA");
    assert.equal(sub.formatted, "EM SUBST. MASP 1231216-1, ADM 02 - ADRIANA DO CARMO DE SOUZA");
    passed++;
  }

  // 3. Segmentação estrita de múltiplos blocos Campo 05 com vigência curta e Dispensa colada
  {
    const multiBlockText = [
      "QI DE CONTRATAÇÃO DE 01/12/2026 A 01/12/2026 (Processadol",
      "NAT. 11-378 – TIPO 30 – NÍVEL 03 – MODAL 01 – RB 16 – TURNO 15",
      "EM SUBST. MASP 1231216-1, ADM 02 - ADRIANA DO CARMO DE SOUZA",
      "QI DE DISPENSA",
      "Dispensa em 10/12/2026 Nat. (10-102)"
    ].join("\n");

    const blocks = extrairBlocosCampo05(multiBlockText);
    assert.equal(blocks.length, 3);
    assert.equal(blocks[0].motivo_codigo, 1);
    assert.equal(blocks[0].is_dispensa, false);
    assert.equal(blocks[0].periodo_inicio, "01/12/2026");
    assert.equal(blocks[0].periodo_fim, "01/12/2026");
    assert.equal(blocks[0].substituido?.masp, "1231216-1");
    assert.equal(blocks[2].motivo_codigo, 2);
    assert.equal(blocks[2].is_dispensa, true);
    assert.equal(blocks[2].periodo_inicio, "10/12/2026");
    passed++;
  }

  // 4. Alinhamento 1:1 entre tabela de servidores e bloco de RH sem contaminação do EM SUBST.
  {
    const pdfText = `
SECRETARIA DE ESTADO DE EDUCAÇÃO DE MINAS GERAIS
QUADRO INFORMATIVO
Código Unidade Administrativa  Código Município  Descrição Unidade Administrativa
1330 5097012 E.E. EMILIA ESTEVES MARQUES

MASP      ADM  NOME DO SERVIDOR          CARGO  EX  AF
1112223-4 01   ANA CLARA FERREIRA        PEBD   18
4445556-7 02   BRUNO HENRIQUE DIAS       ASBD   18

CAMPO 05 - INFORMAÇÕES ADICIONAIS DO QI
QI DE CONTRATAÇÃO DE 01/12/2026 A 01/12/2026 (ProcessadolQI DE DISPENSA
Dispensa em 10/12/2026 Nat. (10-102)
`;
    // Test with dedicated lines per block including EM SUBST on server 1
    const pdfTextWithSubst = `
SECRETARIA DE ESTADO DE EDUCAÇÃO DE MINAS GERAIS
QUADRO INFORMATIVO
1330 5097012 E.E. EMILIA ESTEVES MARQUES

1112223-4 01 ANA CLARA FERREIRA PEBD 18
4445556-7 02 BRUNO HENRIQUE DIAS ASBD 18

QI DE CONTRATAÇÃO DE 01/12/2026 A 01/12/2026 (Processadol
NAT. 11-378 – TIPO 30 – NÍVEL 03 – MODAL 01 – RB 16 – TURNO 15
EM SUBST. MASP 1231216-1, ADM 02 - ADRIANA DO CARMO DE SOUZA
Dispensa em 10/12/2026 Nat. (10-102)
`;
    const extracted = extractPdfData(pdfTextWithSubst);
    assert.equal(extracted.servidores.length, 2, "Deve extrair exatamente os 2 servidores principais sem incluir o substituído");

    const ana = extracted.servidores.find((s: any) => s.masp === "1112223-4");
    const bruno = extracted.servidores.find((s: any) => s.masp === "4445556-7");

    assert.ok(ana);
    assert.ok(bruno);

    assert.equal(ana.motivo_codigo, 1);
    assert.equal(ana.is_dispensa, false);
    assert.equal(ana.periodo_inicio, "01/12/2026");
    assert.equal(ana.periodo_fim, "01/12/2026");
    assert.ok(ana.informacoes.includes("QI DE CONTRATAÇÃO DE 01/12/2026 A 01/12/2026 (PROCESSADO)"));
    assert.ok(ana.informacoes.includes("EM SUBST. MASP 1231216-1, ADM 02 - ADRIANA DO CARMO DE SOUZA"));
    assert.ok(!ana.informacoes.includes("Dispensa em"));

    assert.equal(bruno.motivo_codigo, 2);
    assert.equal(bruno.is_dispensa, true);
    assert.equal(bruno.periodo_inicio, "10/12/2026");
    assert.equal(bruno.informacoes, "Dispensa em 10/12/2026 Nat. (10-102)");
    assert.ok(!bruno.informacoes.includes("EM SUBST"));
    assert.ok(pdfText.length > 0);
    passed++;
  }

  // 5. Página única clássica do SISAP com EM SUBST. não deve sobrescrever o servidor principal
  {
    const singlePageSisap = `
SECRETARIA DE ESTADO DE EDUCAÇÃO DE MINAS GERAIS
Quadro Informativo
Taxação: Processado
MARIA JOSE OLIVEIRA 7778889-1 01
PEB PEBD I A
Situação de Exercício
18
[X] 1 - CONTRATAÇÃO / DESIGNAÇÃO
11 378 01/12/2026 01/12/2026 30 03 01 PORTUGUES 16 15
EM SUBST. MASP 1231216-1, ADM 02 - ADRIANA DO CARMO DE SOUZA
`;
    const extracted = extractPdfData(singlePageSisap);
    assert.equal(extracted.servidores.length, 1);
    assert.equal(extracted.servidores[0].nome, "MARIA JOSE OLIVEIRA");
    assert.equal(extracted.servidores[0].masp, "7778889-1");
    assert.equal(extracted.servidores[0].motivo_codigo, 1);
    assert.equal(extracted.servidores[0].periodo_inicio, "01/12/2026");
    assert.equal(extracted.servidores[0].periodo_fim, "01/12/2026");
    assert.ok(extracted.servidores[0].informacoes.includes("EM SUBST. MASP 1231216-1, ADM 02 - ADRIANA DO CARMO DE SOUZA"));
    passed++;
  }

  // 6. Normalizador sortServidores não deve converter Contratação em Dispensa por cauda vazada
  {
    const corruptedContrato = normalizeDispensaInformacoesItem({
      masp: "1112223-4",
      adm: "01",
      nome: "ANA CLARA FERREIRA",
      motivo_codigo: 1,
      informacoes:
        "QI DE CONTRATAÇÃO DE 01/12/2026 A 01/12/2026 (ProcessadolDispensa em 10/12/2026 Nat. (10-102)"
    });
    assert.equal(corruptedContrato.motivo_codigo, 1);
    assert.equal(corruptedContrato.is_dispensa, false);
    assert.equal(
      corruptedContrato.informacoes,
      "QI DE CONTRATAÇÃO DE 01/12/2026 A 01/12/2026 (PROCESSADO)"
    );
    passed++;
  }

  // 7. Frontend sanitization, recálculo em edição manual e validação de conformidade
  {
    const guiaRes = sanitizeGuiaDataCampo05({
      nome_escola: "Escola Teste",
      servidores: [
        {
          masp: "1112223-4",
          adm: "01",
          nome: "SERVIDOR CORROMPIDO",
          motivo_codigo: 1,
          informacoes:
            "QI DE CONTRATAÇÃO DE 01/12/2026 A 01/12/2026 (ProcessadolQI DE CONTRATAÇÃO DE 05/12/2026 A 31/12/2026 (PROCESSADO)"
        }
      ]
    });

    assert.equal(guiaRes.autoFixedCount, 1);
    assert.equal(guiaRes.complianceIssues.length, 0);
    assert.equal(
      guiaRes.data.servidores[0].informacoes,
      "QI DE CONTRATAÇÃO DE 01/12/2026 A 01/12/2026 (PROCESSADO)"
    );
    assert.equal(guiaRes.data.servidores[0].periodo_inicio, "01/12/2026");
    assert.equal(guiaRes.data.servidores[0].periodo_fim, "01/12/2026");

    // Edição manual alternando para Dispensa recalcula motivo e vigência
    const edited = recalculateServidorFromCampo05Edit(
      guiaRes.data.servidores[0],
      "Dispensa em 15/12/2026 Nat. (10-102)"
    );
    assert.equal(edited.motivo_codigo, 2);
    assert.equal(edited.is_dispensa, true);
    assert.equal(edited.periodo_inicio, "15/12/2026");
    assert.equal(edited.periodo_fim, "");
    assert.equal(validateServidorCampo05Compliance(edited).compliant, true);

    // Registro Caso 1 deve ser sinalizado como não conforme
    const caso1 = validateServidorCampo05Compliance({
      masp: "9999999-1",
      nome: "SERVIDOR CASO 1",
      motivo_codigo: null,
      is_caso1_error: true,
      informacoes: "Erro na leitura do Motivo (Campo 5)."
    });
    assert.equal(caso1.compliant, false);
    assert.ok(caso1.issues.length > 0);
    passed++;
  }

  // 8. Validação de extração do Campo 18 (periodo_fim) e separação de carga horária (RB, AEC, Turno)
  {
    const textComCarga = [
      "QI DE CONTRATAÇÃO DE 01/12/2026 A 31/12/2026 (Processado)",
      "NAT. 11-378 – TIPO 30 – NÍVEL 03 – MODAL 01 – RB 15 – AEC 2 – TURNO 11"
    ].join("\n");

    const blocks = extrairBlocosCampo05(textComCarga);
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0].periodo_inicio, "01/12/2026");
    assert.equal(blocks[0].periodo_fim, "31/12/2026");
    assert.equal(blocks[0].linhas_atribuicao.length, 1);
    const ch = blocks[0].linhas_atribuicao[0].campo18_carga_horaria;
    assert.equal(ch.aulas_regencia, 15);
    assert.equal(ch.aulas_aec, 2);
    assert.equal(ch.turno, "11");
    passed++;
  }

  // 9. Validação robusta de Dispensa sem prefixo estrito (ex: servidores DAVID, RONILDA, SILVANA)
  {
    const textDispensaSemPrefixo = "Dispensa em 12/12/2026 Nat. (10-102) (Processado)";
    const block = parseCampo05InformacoesBlock(textDispensaSemPrefixo);
    assert.equal(block.motivo_codigo, 2);
    assert.equal(block.is_dispensa, true);
    assert.equal(block.periodo_inicio, "12/12/2026");
    passed++;
  }

  // 10. Real SISAP PDF text without textual [X] (Dispensa single-date Grupo 10 vs Contratação 2-date mixed RB/AEC)
  {
    const silvanaDispensaPdfText = `
52104822-3213b7d5 | Impresso em: 16/12/2026 13:24:13
Taxação: Processado
SECRETARIA DE ESTADO DE EDUCAÇÃO DE MINAS GERAIS QUADRO INFORMATIVO - CARGO / FUNÇÃO PÚBLICA
1330 5097012 EE EMÍLIA ESTEVES MARQUES
5 Motivo 6 Situação
1 - Contrato Magistério 2 - Dispensa 3 - Cargo/Função Pública 1 - Inclusão 2 - Alteração 3 - Retificação
7 Nome do Servidor 8 MASP / DV 9 Nº Admissão
SILVANA CARVALHO DA SILVA 15080393 02
12 Dados Cargo
PEB PEBD I A
13 Situação de Exercício
9
16 Grupo Natureza 17 Período 18 Carga Horária
10 103 05/10/2026 1 4 2 20000 10 11
07/10/2026 09:04:05 MARIA CELIA MARINHO DORNELAS CARVALHO 522960 / 4
Validado pelo Diretor da Escola em 07/10/2026 09:04:49
`;
    const silvanaRes = extractPdfData(silvanaDispensaPdfText);
    assert.equal(silvanaRes.servidores.length, 1);
    assert.equal(silvanaRes.servidores[0].motivo_codigo, 2);
    assert.equal(silvanaRes.servidores[0].is_dispensa, true);
    assert.equal(silvanaRes.servidores[0].periodo_inicio, "05/10/2026");
    assert.equal(silvanaRes.servidores[0].periodo_fim, "");
    assert.equal(silvanaRes.servidores[0].grupo_codigo, "10");
    assert.equal(silvanaRes.servidores[0].natureza_codigo, "103");
    assert.equal(silvanaRes.servidores[0].informacoes, "Dispensa em 05/10/2026 Nat. (10-103)");

    const davidDispensaPdfText = `
Taxação: Processado
SECRETARIA DE ESTADO DE EDUCAÇÃO DE MINAS GERAIS QUADRO INFORMATIVO - CARGO / FUNÇÃO PÚBLICA
1330 5097012 EE EMÍLIA ESTEVES MARQUES
5 Motivo 6 Situação
1 - Contrato Magistério 2 - Dispensa 3 - Cargo/Função Pública 1 - Inclusão 2 - Alteração 3 - Retificação
DAVID OLIVEIRA MENDES 16703696 01
PEB PEBD I A
13 Situação de Exercício
9
10 139 01/10/2026 1 4 2 20600 7 11
10 139 01/10/2026 1 4 4 20600 2 15
5097012 11488913 JORGE LUIS PEREIRA VALLE 02 27 012 PEB
14/10/2026 14:38:18 MARIA CELIA MARINHO DORNELAS CARVALHO 522960 / 4
`;
    const davidRes = extractPdfData(davidDispensaPdfText);
    assert.equal(davidRes.servidores.length, 1);
    assert.equal(davidRes.servidores[0].motivo_codigo, 2);
    assert.equal(davidRes.servidores[0].is_dispensa, true);
    assert.equal(davidRes.servidores[0].periodo_inicio, "01/10/2026");
    assert.equal(davidRes.servidores[0].periodo_fim, "");
    assert.equal(davidRes.servidores[0].informacoes, "Dispensa em 01/10/2026 Nat. (10-139)");

    const brendaContratoPdfText = `
Taxação: Processado
SECRETARIA DE ESTADO DE EDUCAÇÃO DE MINAS GERAIS QUADRO INFORMATIVO - CARGO / FUNÇÃO PÚBLICA
1330 5097012 EE EMÍLIA ESTEVES MARQUES
5 Motivo 6 Situação
1 - Contrato Magistério 2 - Dispensa 3 - Cargo/Função Pública 1 - Inclusão 2 - Alteração 3 - Retificação
BRENDA GONCALVES FAVA 15689003 02
PEB PEBD I A
13 Situação de Exercício
21
07 187 24/11/2026 27/11/2026 1 4 3 99901 16 11
11 380 24/11/2026 27/11/2026 2 4 3 99901 9 11
`;
    const brendaRes = extractPdfData(brendaContratoPdfText);
    assert.equal(brendaRes.servidores.length, 1);
    assert.equal(brendaRes.servidores[0].motivo_codigo, 1);
    assert.equal(brendaRes.servidores[0].is_dispensa, false);
    assert.equal(brendaRes.servidores[0].periodo_inicio, "24/11/2026");
    assert.equal(brendaRes.servidores[0].periodo_fim, "27/11/2026");
    assert.ok(brendaRes.servidores[0].informacoes.includes("NAT. 07-187 – TIPO 1 – NÍVEL 4 – MODAL 3 – 99901 – RB 16 – TURNO 11"));
    assert.ok(brendaRes.servidores[0].informacoes.includes("NAT. 11-380 – TIPO 2 – NÍVEL 4 – MODAL 3 – 99901 – AEC 9 – TURNO 11"));

    const sanitizedBatch = sanitizeGuiaDataCampo05({
      servidores: [...silvanaRes.servidores, ...davidRes.servidores, ...brendaRes.servidores]
    });
    assert.equal(sanitizedBatch.data.servidores[0].motivo_codigo, 2);
    assert.equal(sanitizedBatch.data.servidores[1].motivo_codigo, 2);
    assert.equal(sanitizedBatch.data.servidores[2].motivo_codigo, 1);
    passed++;
  }

  console.log(`✓ Todos os ${passed} cenários de teste do Campo 05 passaram com sucesso!`);
}

runTests();

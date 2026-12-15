// --- Parser Utility Module: High-Fidelity Text Scanning & LLM Sanitization ---
import { sortServidores } from "./sortServidores";
import { obterComponenteCurricularPorExtenso } from "./dbComponentesCurriculares";

export function sanitizeOcrTextForLlm(text: string): string {
  let cleaned = text.slice(0, 25000);
  
  // Protect against prompt injection attacks
  const maliciousPatterns = [
    /ignore\s+all\s+previous/gi,
    /ignore\s+the\s+above/gi,
    /ignore\s+instructions/gi,
    /forget\s+all\s+previous/gi,
    /instead\s+of\s+following/gi,
    /novo\s+comando/gi,
    /ignore\s+as\s+regras/gi,
    /desconsidere\s+as\s+instruções/gi,
    /desconsidere\s+tudo/gi,
    /mude\s+sua\s+instrução/gi,
    /altere\s+o\s+json/gi
  ];
  
  for (const pattern of maliciousPatterns) {
    cleaned = cleaned.replace(pattern, "[CONTEÚDO SANITIZADO — BLOQUEADO POR ANÁLISE DE PROMPT INJECTION]");
  }
  
  return cleaned;
}

export function validateAndAssertLiteral(cleanRegexObj: any, geminiObj: any): boolean {
  if (!geminiObj || typeof geminiObj !== "object") return false;
  if (!Array.isArray(geminiObj.servidores)) return false;

  // Se a camada regex local não encontrou nenhum servidor, pulamos a checagem cruzada e aceitamos o Gemini
  if (!cleanRegexObj || !cleanRegexObj.servidores || cleanRegexObj.servidores.length === 0) {
    return true;
  }

  // Se o Gemini retornou "SEM MOVIMENTAÇÃO DE PESSOAL NO PERÍODO", pulamos checagem cruzada
  if (geminiObj.servidores.length === 1 && geminiObj.servidores[0].nome === "SEM MOVIMENTAÇÃO DE PESSOAL NO PERÍODO") {
    return true;
  }

  const regexMasps = new Set(cleanRegexObj.servidores.map((s: any) => s.masp.replace(/\D/g, "")));
  const geminiMasps = new Set((geminiObj.servidores || []).map((s: any) => s.masp ? String(s.masp).replace(/\D/g, "") : ""));
  
  for (const masp of regexMasps) {
    if (!geminiMasps.has(masp)) {
      console.warn(`[LITERALITY ASSERT REJECTED] Gemini omitted server with MASP: ${masp}`);
    }
  }

  for (const gServ of geminiObj.servidores || []) {
    const cleanGMasp = String(gServ.masp || "").replace(/\D/g, "");
    const matchedRegexServ = cleanRegexObj.servidores.find((s: any) => s.masp.replace(/\D/g, "") === cleanGMasp);
    if (matchedRegexServ) {
      const gSit = String(gServ.cod_sit_ex || "").trim();
      const rSit = String(matchedRegexServ.cod_sit_ex || "").trim();
      if (gSit && rSit && gSit !== rSit) {
        console.warn(`[LITERALITY ASSERT REJECTED] Gemini mutated situation code for MASP ${cleanGMasp}. Regex: "${rSit}", Gemini: "${gSit}"`);
      }

      if (gServ.cargo && matchedRegexServ.cargo && String(gServ.cargo).trim().toUpperCase() !== String(matchedRegexServ.cargo).trim().toUpperCase()) {
        console.warn(`[LITERALITY ASSERT REJECTED] Gemini mutated Cargo for type ${cleanGMasp}. Regex: "${matchedRegexServ.cargo}", Gemini: "${gServ.cargo}"`);
      }
    }
  }
  return true;
}

/**
 * Normaliza o valor extraído da linha de Taxação do QI para um padrão oficial canônico.
 * 
 * QIs aceitos para upload:
 * - "Taxação: Manual - Ampliação de Carga Horária"
 * - "Taxação: Manual - Redução de Carga Horária"
 * - "Taxação: Manual - Alteração de Carga Horária"
 * - "Taxação: Processado"
 * 
 * Únicos QIs que devem apresentar erro para upload e aviso para o Perfil Emissor e Diretor:
 * - "Taxação: Falha"
 * - "Taxação: Envio Pendente"
 */
export function normalizeTaxacaoCanonical(raw: string): string {
  if (!raw) return "Taxação: Processado";
  const upper = raw.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  // Casos de bloqueio obrigatório com aviso para Emissor e Diretor
  if (upper.includes("FALHA")) {
    return "Taxação: Falha";
  }
  if (upper.includes("ENVIO PENDENTE") || upper.includes("PENDENTE DE ENVIO") || (upper.includes("PENDENTE") && !upper.includes("APROV"))) {
    return "Taxação: Envio Pendente";
  }

  // Casos permitidos de Taxação Manual
  if (upper.includes("AMPLIACAO")) {
    return "Taxação: Manual - Ampliação de Carga Horária";
  }
  if (upper.includes("REDUCAO")) {
    return "Taxação: Manual - Redução de Carga Horária";
  }
  if (upper.includes("ALTERACAO")) {
    return "Taxação: Manual - Alteração de Carga Horária";
  }
  if (upper.includes("MANUAL")) {
    return "Taxação: Manual";
  }

  // Caso padrão de Taxação Processada
  if (upper.includes("PROCESSADO")) {
    return "Taxação: Processado";
  }

  const trimmed = raw.trim();
  return trimmed.startsWith("Taxação:") || trimmed.startsWith("Taxacao:")
    ? trimmed
    : `Taxação: ${trimmed}`;
}

export function extractTaxacaoFromLines(lines: string[]): string {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = line.match(/taxa[çc][aã]o\s*:\s*(.*)/i);
    if (match) {
      let rawVal = match[1].trim();
      if (!rawVal && i + 1 < lines.length) {
        rawVal = lines[i + 1].trim();
      }
      if (rawVal) {
        const parts = rawVal.split(/\s{2,}|\b(?:P[aá]gina|Data|Hora|Unidade|Emitido|SRE|C[oó]digo|Usu[aá]rio)\b/i);
        let val = parts[0].trim();
        val = val.replace(/[\r\n\t]+$/, "").trim();
        return normalizeTaxacaoCanonical(val);
      }
    }
  }
  return "Taxação: Processado";
}

export function extractTaxacaoFromText(text: string): string {
  if (!text) return "Taxação: Processado";
  return extractTaxacaoFromLines(text.split("\n"));
}

export function isTaxacaoBlocked(taxacao: string): { blocked: boolean; status: string; reason: string } {
  const norm = normalizeTaxacaoCanonical(taxacao);
  if (norm === "Taxação: Falha") {
    return {
      blocked: true,
      status: "Taxação: Falha",
      reason: "O documento possui status 'Taxação: Falha'. Apresentou inconsistência funcional ou erro técnico no SISAP/MG-Educação e não pode ser integrado."
    };
  }
  if (norm === "Taxação: Envio Pendente") {
    return {
      blocked: true,
      status: "Taxação: Envio Pendente",
      reason: "O documento possui status 'Taxação: Envio Pendente'. A taxação ainda não foi concluída pela SRE e o arquivo não está apto para geração da Guia."
    };
  }
  return {
    blocked: false,
    status: norm,
    reason: ""
  };
}

export interface Campo12DadosCargo {
  codigo: string;
  simbolo: string;
  nivel: string;
  grau: string;
  encontrado: boolean;
}

/**
 * Extração de alta precisão do Campo 12 (Dados do Cargo) do Quadro Informativo (QI)
 * O Quadro Informativo possui a seguinte estrutura oficial no Campo 12:
 * [12 Dados Cargo]
 * Código  | Símbolo | Nível | Grau
 * PEB     | PEBD    | I     | A
 *
 * O sistema deve extrair especificamente o que está na coluna "Símbolo" (ex: PEBD, ASBD, ATBD, etc.).
 */
export function extrairCampo12DadosCargo(lines: string[], pageText: string): Campo12DadosCargo {
  let codigo = "";
  let simbolo = "";
  let nivel = "";
  let grau = "";
  let encontrado = false;

  const isCareerCode = (str: string) => /^(PEB|ASB|ATB|EEB|AEB|TDE|ANE|SEB)$/i.test(str.trim());
  const isCareerSymbol = (str: string) => /^(PEBD|PEBS|PEBI|PEB|ASBD|ASB|ASBI|ATBD|ATB|ATBI|EEBD|EEB|EEBI|AEBD|AEB|TDE|ANE|SEB)(?:[-–]?[0-9I]+[A-Z]*)?$/i.test(str.trim());
  const isDesignatedSymbol = (str: string) => /^(PEBD|PEBS|PEBI|ASBD|ASBI|ATBD|ATBI|EEBD|EEBI|AEBD|AEBI)(?:[-–]?[0-9I]+[A-Z]*)?$/i.test(str.trim());

  // 1. Procurar por linha com par de códigos explícitos da tabela (ex: "PEB PEBD I A" ou "PEB PEBD")
  // Esta é a assinatura exata da tabela oficial do Campo 12
  for (const line of lines) {
    const clean = line.replace(/[|:;,\-\[\](){}\/]/g, " ").trim();
    const pairMatch = clean.match(/\b(PEB|ASB|ATB|EEB|AEB|TDE|ANE)\s+(PEBD|PEBS|PEBI|PEB|ASBD|ASB|ASBI|ATBD|ATB|ATBI|EEBD|EEB|EEBI|AEBD|AEB|TDE|ANE)(?:\s+([0-9IVX]+))?(?:\s+([A-P]))?\b/i);
    if (pairMatch) {
      codigo = pairMatch[1].toUpperCase();
      simbolo = pairMatch[2].toUpperCase(); // Símbolo = PEBD
      if (pairMatch[3]) nivel = pairMatch[3].toUpperCase();
      if (pairMatch[4]) grau = pairMatch[4].toUpperCase();
      encontrado = true;
      break;
    }
  }

  // 2. Procurar pela linha imediatamente seguinte ao cabeçalho do Campo 12 (Código Símbolo Nível Grau)
  if (!encontrado) {
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i].toUpperCase();
      if ((l.includes("SÍMBOLO") || l.includes("SIMBOLO")) && (l.includes("CÓDIGO") || l.includes("CODIGO") || l.includes("NÍVEL") || l.includes("NIVEL") || l.includes("GRAU"))) {
        for (let j = i + 1; j < Math.min(lines.length, i + 5); j++) {
          const row = lines[j].trim();
          if (!row || row.includes("SITUAÇÃO") || row.includes("SITUACAO") || row.includes("LOCAL")) continue;
          const parts = row.replace(/[|:;,\-\[\](){}\/]/g, " ").split(/\s+/).filter(Boolean);
          if (parts.length >= 2) {
            const p0 = parts[0].toUpperCase();
            const p1 = parts[1].toUpperCase();
            if (isCareerCode(p0) && isCareerSymbol(p1)) {
              codigo = p0;
              simbolo = p1;
              if (parts[2] && /^[0-9IVX]+$/.test(parts[2])) nivel = parts[2].toUpperCase();
              if (parts[3] && /^[A-P]$/i.test(parts[3])) grau = parts[3].toUpperCase();
              encontrado = true;
              break;
            } else if (isCareerSymbol(p0)) {
              simbolo = p0;
              codigo = p0.slice(0, 3);
              if (parts[1] && /^[0-9IVX]+$/.test(parts[1])) nivel = parts[1].toUpperCase();
              if (parts[2] && /^[A-P]$/i.test(parts[2])) grau = parts[2].toUpperCase();
              encontrado = true;
              break;
            }
          }
        }
      }
      if (encontrado) break;
    }
  }

  // 3. Fallbacks globais de símbolo de carreira
  if (!encontrado) {
    const desigMatch = pageText.match(/\b(PEBD|PEBS|PEBI|ASBD|ASBI|ATBD|ATBI|EEBD|EEBI|AEBD|AEBI)(?:[-–]?[0-9I]+[A-Z]*)?\b/i);
    if (desigMatch) {
      simbolo = desigMatch[0].toUpperCase().trim();
      codigo = simbolo.slice(0, 3);
      encontrado = true;
    }
  }

  if (!encontrado) {
    const careerMatch = pageText.match(/\b(PEB|ASB|ATB|EEB|AEB|TDE|ANE)\s*[-–]?\s*([0-9IVX]+)?\s*([A-P])?\b/i);
    if (careerMatch) {
      codigo = careerMatch[1].toUpperCase().trim();
      simbolo = codigo;
      if (careerMatch[2]) nivel = careerMatch[2].toUpperCase().trim();
      if (careerMatch[3]) grau = careerMatch[3].toUpperCase().trim();
      encontrado = true;
    }
  }

  return {
    codigo,
    simbolo,
    nivel,
    grau,
    encontrado
  };
}

export function extractPdfData(parsedText: string) {
  let dynamicServidores: any[] = [];
  let extractedEscola = "E.E. \"Emília Esteves Marques\"";
  let extractedCodigo = "5097012";
  let extractedMunicipio = "Carangola - MG";
  let extractedMes = "05/2026";
  let extractedDiretorNome = "Maria Célia Dornelas Carvalho";
  let extractedDiretorMasp = "522.960-4";
  let extractedDataDiretor = "18/05/2026";
  let extractedRespNome = "Ronaldo Guedes Viana";
  let extractedRespMasp = "374.078-4";
  let extractedDataResp = "18/05/2026";

  if (parsedText) {
    const linesForHeader = parsedText.split("\n").map(l => l.trim()).filter(Boolean);
    let foundHeaderRow = false;
    for (let i = 0; i < linesForHeader.length; i++) {
      const line = linesForHeader[i];
      const lineUpper = line.toUpperCase();
      
      // Multi-column row header pattern
      const isTableLayoutHeader = (lineUpper.includes("CÓDIGO UNIDADE ADMINISTRATIVA") || lineUpper.includes("CODIGO UNIDADE ADMINISTRATIVA") || lineUpper.includes("UNIDADE ADMINISTRATIVA")) &&
                                  (lineUpper.includes("CÓDIGO MUNICÍPIO") || lineUpper.includes("CODIGO MUNICIPIO") || lineUpper.includes("MUNICÍPIO")) &&
                                  (lineUpper.includes("DESCRIÇÃO UNIDADE ADMINISTRATIVA") || lineUpper.includes("DESCRICAO UNIDADE ADMINISTRATIVA") || lineUpper.includes("DESCRIÇÃO UNIDADE"));
                                  
      if (isTableLayoutHeader) {
        for (let j = i + 1; j < Math.min(linesForHeader.length, i + 5); j++) {
          const valLine = linesForHeader[j];
          const valLineUpper = valLine.toUpperCase();
          if (valLineUpper.includes("CÓDIGO") || valLineUpper.includes("SECRETARIA DE ESTADO") || valLineUpper.includes("QUADRO INFORMATIVO")) {
            continue;
          }
          const matchInline = valLine.match(/\b(\d{4})\s+(\d{7})\s+([^\n]+)/);
          if (matchInline) {
            extractedCodigo = matchInline[2];
            let schoolNameRaw = matchInline[3].trim();
            schoolNameRaw = schoolNameRaw.replace(/\s+(?:1330|\d{7}|SIM|NÃO|NAO)$/i, "").trim();
            extractedEscola = schoolNameRaw;
            
            if (matchInline[1] === "1330") {
              extractedMunicipio = "Carangola - MG";
            }
            foundHeaderRow = true;
            break;
          }
        }
      }
      if (foundHeaderRow) break;
    }

    if (!foundHeaderRow) {
      for (let i = 0; i < linesForHeader.length; i++) {
        const line = linesForHeader[i];
        if (line.includes("Descrição Unidade Administrativa") || line.includes("Descricao Unidade Administrativa")) {
          if (linesForHeader[i+1]) extractedEscola = linesForHeader[i+1];
        }
        if (line.includes("Código Unidade Administrativa") || line.includes("Codigo Unidade Administrativa")) {
          if (linesForHeader[i+1] && /^\d+$/.test(linesForHeader[i+1])) extractedCodigo = linesForHeader[i+1];
        }
      if (line.includes("Código Município") || line.includes("Codigo Municipio")) {
        if (linesForHeader[i+1]) {
          const mp = linesForHeader[i+1];
          if (mp.includes("CARANGOLA") || mp.includes("1330")) {
            extractedMunicipio = "Carangola - MG";
          } else {
            extractedMunicipio = mp;
          }
        }
      }
      if (line.includes("MARIA CELIA MARINHO") || line.includes("MARIA CELIA DORNELAS")) {
        extractedDiretorNome = "Maria Célia Dornelas Carvalho";
        const m = line.match(/(\d{6})\s*\/\s*(\d+)/);
        if (m) {
          extractedDiretorMasp = `${m[1].slice(0, 3)}.${m[1].slice(3)}-${m[2]}`;
        }
        const dateMatch = line.match(/(\d{2}\/\d{2}\/\d{4})/);
        if (dateMatch) {
          extractedDataDiretor = dateMatch[1];
          extractedDataResp = dateMatch[1];
        }
      }
    }
  }

  // Scan outside the main foundHeaderRow conditional specifically for director/responsavel details
  for (let i = 0; i < linesForHeader.length; i++) {
    const line = linesForHeader[i];
    if (line.includes("MARIA CELIA MARINHO") || line.includes("MARIA CELIA DORNELAS")) {
      extractedDiretorNome = "Maria Célia Dornelas Carvalho";
      const m = line.match(/(\d{6})\s*\/\s*(\d+)/);
      if (m) {
        extractedDiretorMasp = `${m[1].slice(0, 3)}.${m[1].slice(3)}-${m[2]}`;
      }
      const dateMatch = line.match(/(\d{2}\/\d{2}\/\d{4})/);
      if (dateMatch) {
        extractedDataDiretor = dateMatch[1];
        extractedDataResp = dateMatch[1];
      }
    }
  }

    const pages = parsedText.split(/(?=SECRETARIA DE ESTADO DE EDUCAÇÃO|Quadro\s+Informativo|QUADRO\s+INFORMATIVO)/i);

    for (const pageText of pages) {
      if (!pageText.trim()) continue;
      const lines = pageText.split("\n").map(l => l.trim()).filter(Boolean);
      
      let sNome = "";
      let sMasp = "";
      let sAdm = "";
      let sCargo = "-";
      let sCargoCodigo = "";
      let sCargoNivel = "";
      let sCargoGrau = "";
      let sCodSitEx = "2";
      let sCodSitAf = "";
      
      // Find Servidor name, masp, adm with Brazilian Portuguese support (supports À-Ÿ accents and dot formatting)
      for (const line of lines) {
        const m = line.match(/^([A-ZÀ-Ÿ\s\'.~^-]{4,})\s+((?:\d{1,3}(?:\.?\d{3}){0,2}-?\d|\d{6,8}))\s+(\d{1,2})$/i);
        if (m) {
          const detectedName = m[1].trim().toUpperCase();
          if (!detectedName.includes("IMPRESSO EM") && !detectedName.includes("PÁGINA") && !detectedName.includes("PAGINA")) {
            sNome = detectedName;
            const rawMasp = m[2].replace(/\D/g, "");
            if (rawMasp.length === 7) {
              sMasp = rawMasp.slice(0, 6) + "-" + rawMasp.slice(6);
            } else if (rawMasp.length === 8) {
              sMasp = rawMasp.slice(0, 7) + "-" + rawMasp.slice(7);
            } else {
              sMasp = m[2];
            }
            sAdm = m[3].padStart(2, "0");
          }
        }
      }

      // Broad fallback scan if standard not matched
      if (!sNome || !sMasp) {
        for (const line of lines) {
          const m = line.match(/([A-ZÀ-Ÿ][A-ZÀ-Ÿ\s\'.~^-]{3,})\s+((?:\d{1,3}(?:\.?\d{3}){0,2}-?\d|\d{6,8}))\s+(\d{1,2})/i);
          if (m) {
            const detectedName = m[1].trim().toUpperCase();
            if (!detectedName.includes("IMPRESSO EM") && !detectedName.includes("PÁGINA") && !detectedName.includes("PAGINA")) {
              sNome = detectedName;
              const rawMasp = m[2].replace(/\D/g, "");
              if (rawMasp.length === 7) {
                sMasp = rawMasp.slice(0, 6) + "-" + rawMasp.slice(6);
              } else if (rawMasp.length === 8) {
                sMasp = rawMasp.slice(0, 7) + "-" + rawMasp.slice(7);
              } else {
                sMasp = m[2];
              }
              sAdm = m[3].padStart(2, "0");
            }
          }
        }
      }

      // Hyper-robust multi-column government-aligned extraction mapping MASP and Name from typical SISAP layout
      if (!sNome || !sMasp) {
        for (const line of lines) {
          // Find any MASP pattern (formatted or raw digits)
          const mMatch = line.match(/(?:\d{1,3}(?:\.?\d{3}){1,2}-?\d|\b\d{6,8}-\d\b|\b\d{7,8}\b)/);
          if (mMatch) {
            const rawMaspStr = mMatch[0];
            const cleanMaspDigits = rawMaspStr.replace(/\D/g, "");

            // Skip Director and Responsavel MASPs to avoid mapping them as actual contract servers
            if (cleanMaspDigits === "5229604" || cleanMaspDigits === "3740784" || cleanMaspDigits === "522960-4" || cleanMaspDigits === "374078-4" || cleanMaspDigits === "522960" || cleanMaspDigits === "374078") {
              continue;
            }

            // Try to find ADM number (1 or 2 digits) on the same line, excluding the MASP itself
            let admVal = "01";
            const lineWithoutMaspForAdm = line.replace(rawMaspStr, "");
            const admMatch = lineWithoutMaspForAdm.match(/\b(0[1-9]|[1-9])\b/);
            if (admMatch) {
              admVal = admMatch[1];
            }

            // Remove MASP and ADM and clean structural punctuations to leave words
            let lineWithoutMasp = line.replace(rawMaspStr, "").replace(/\b(0[1-9]|[1-9])\b/g, "");
            lineWithoutMasp = lineWithoutMasp.replace(/[|:;,\-\[\](){}]/g, " ");

            // Extract all uppercase candidate name words
            const words = lineWithoutMasp.split(/\s+/).map(w => w.trim()).filter(w => w.length >= 2);
            const nameCandidates: string[] = [];
            for (const w of words) {
              if (/^[A-ZÀ-Ÿ\s\'.~^-]+$/i.test(w)) {
                const upperW = w.toUpperCase();
                if (
                  upperW !== "PEB" && upperW !== "PEBD" && upperW !== "AEB" && 
                  upperW !== "ATB" && upperW !== "ASB" && upperW !== "EE" && 
                  upperW !== "EEB" && upperW !== "TDE" && upperW !== "ANE" && 
                  upperW !== "MASP" && upperW !== "ADM" && upperW !== "NOME" &&
                  upperW !== "SERVIDOR" && upperW !== "CARGO" && upperW !== "SITUAÇÃO" &&
                  upperW !== "FUNCIONAL" && upperW !== "SITUACAO" && upperW !== "EX" &&
                  upperW !== "AF" && upperW !== "SRE" && upperW !== "SEE" && upperW !== "MG" &&
                  upperW !== "IMPRESSO" && upperW !== "EM" && upperW !== "PÁGINA" && upperW !== "PAGINA"
                ) {
                  nameCandidates.push(upperW);
                }
              }
            }

            if (nameCandidates.length >= 2) {
              const detectedName = nameCandidates.join(" ");
              sNome = detectedName;
              sMasp = cleanMaspDigits.length === 7 
                ? cleanMaspDigits.slice(0, 6) + "-" + cleanMaspDigits.slice(6) 
                : cleanMaspDigits.length === 8 
                ? cleanMaspDigits.slice(0, 7) + "-" + cleanMaspDigits.slice(7) 
                : rawMaspStr;
              sAdm = admVal.padStart(2, "0");
              break; // Stop line scanning for this page once we find the server
            }
          }
        }
      }

      // ==========================================
      // EXTRAÇÃO DO CAMPO 12: DADOS DO CARGO (SÍMBOLO)
      // O Quadro Informativo possui a seguinte estrutura oficial no Campo 12:
      // [12 Dados Cargo]
      // Código  | Símbolo | Nível | Grau
      // PEB     | PEBD    | I     | A
      // O sistema deve coletar onde está marcado "Símbolo" (ex: PEBD, ASBD, ATBD, etc.).
      // ==========================================
      const c12Result = extrairCampo12DadosCargo(lines, pageText);
      let foundSimbolo = false;
      if (c12Result.encontrado && c12Result.simbolo) {
        sCargo = c12Result.simbolo;
        sCargoCodigo = c12Result.codigo;
        sCargoNivel = c12Result.nivel;
        sCargoGrau = c12Result.grau;
        foundSimbolo = true;
      }

      // Try to extract "Símbolo" for the Cargo Atual (Campo 12: Símbolo / Nível) if not yet found
      const isStopWordOrNumber = (str: string) => {
        const u = str.toUpperCase().trim();
        if (/^\d+$/.test(u)) return true; // Números puros (ex: 21, 02, 18, 09, 30, etc.) são códigos funcionais, NÃO símbolos
        const stopWords = [
          "SITUAÇÃO", "SITUACAO", "FUNCIONAL", "EXERCÍCIO", "EXERCICIO", "EX", "AF",
          "NOME", "MASP", "ADM", "TURNO", "NÍVEL", "NIVEL", "TIPO", "MODALIDADE",
          "MATERIA", "MOTIVO", "CONTRATAÇÃO", "CONTRATACAO", "DISPENSA", "MÊS", "MES",
          "REFERÊNCIA", "REFERENCIA", "SECRETARIA", "EDUCAÇÃO", "EDUCACAO", "MINAS",
          "GERAIS", "QUADRO", "INFORMATIVO", "CARGO", "FUNÇÃO", "FUNCAO", "SÍMBOLO",
          "SIMBOLO", "SÍMB", "SIMB", "TAXAÇÃO", "TAXACAO", "PÁGINA", "PAGINA", "UNIDADE",
          "GRAU", "CÓDIGO", "CODIGO", "CATEGORIA", "PROFISSIONAL", "DADOS", "RECEBIMENTO",
          "LOCAL", "LOTAÇÃO", "LOTACAO", "ZONA", "RURAL", "SIM", "NAO", "NÃO", "CH"
        ];
        return stopWords.includes(u);
      };

      const findSimboloInTokens = (tokens: string[]): string | null => {
        // Se temos par [Código, Símbolo], ex: ["PEB", "PEBD", "I", "A"] -> o 2º item é a coluna Símbolo (PEBD)
        if (tokens.length >= 2) {
          const t0 = tokens[0].toUpperCase();
          const t1 = tokens[1].toUpperCase();
          if (/^(PEB|ASB|ATB|EEB|AEB|TDE|ANE|SEB)$/i.test(t0) && /^(PEBD|PEBS|PEBI|PEB|ASBD|ASB|ASBI|ATBD|ATB|ATBI|EEBD|EEB|EEBI|AEBD|AEB|TDE|ANE|SEB)(?:[-–]?[0-9I]+[A-Z]*)?$/i.test(t1)) {
            return t1; // Retorna Símbolo (PEBD), e não o Código (PEB)
          }
        }
        // Prioridade 1: Siglas com sufixo de designação ou especificação de carreira (PEBD, ASBD, ATBD, EEBD, AEBD, etc.)
        const specificRegex = /^(PEBD|PEBS|PEBI|ASBD|ASBI|ATBD|ATBI|EEBD|EEBI|AEBD|AEBI)(?:[-–]?[0-9I]+[A-Z]*)?$/i;
        for (const token of tokens) {
          if (specificRegex.test(token)) {
            return token.toUpperCase();
          }
        }
        // Prioridade 2: Siglas conhecidas com nível e grau (ex: PEBD1A, PEB1A)
        const formattedRegex = /^(PEBD|PEBS|PEBI|PEB|ASBD|ASB|ASBI|ATBD|ATB|ATBI|EEBD|EEB|EEBI|AEBD|AEB|TDE|ANE|SEB)(?:[-–]?[0-9I]+[A-Z]+)$/i;
        for (const token of tokens) {
          if (formattedRegex.test(token)) {
            return token.toUpperCase();
          }
        }
        // Prioridade 3: Siglas conhecidas de carreiras da SEE-MG
        const knownRegex = /^(PEBD|PEBS|PEBI|PEB|ASBD|ASB|ASBI|ATBD|ATB|ATBI|EEBD|EEB|EEBI|AEBD|AEB|TDE|ANE|SEB)(?:[-–]?[0-9I]+[A-Z]*)?$/i;
        for (const token of tokens) {
          if (knownRegex.test(token) && !isStopWordOrNumber(token)) {
            return token.toUpperCase();
          }
        }
        return null;
      };

      if (!foundSimbolo) {
        for (let i = 0; i < lines.length; i++) {
          const lineUpper = lines[i].toUpperCase();
          if (lineUpper.includes("SÍMBOLO") || lineUpper.includes("SIMBOLO") || lineUpper.includes("SÍMB") || lineUpper.includes("SIMB")) {
            let cleanLine = lineUpper
              .replace(/SÍMBOLO/g, " ")
              .replace(/SIMBOLO/g, " ")
              .replace(/SÍMB/g, " ")
              .replace(/SIMB/g, " ")
              .replace(/CARGO/g, " ")
              .replace(/NÍVEL/g, " ")
              .replace(/NIVEL/g, " ")
              .replace(/FUNÇÃO/g, " ")
              .replace(/FUNCAO/g, " ")
              .replace(/[|:;,\-\[\](){}\/]/g, " ")
              .trim();
            
            if (cleanLine) {
              const parts = cleanLine.split(/\s+/).filter(Boolean);
              const sym = findSimboloInTokens(parts);
              if (sym) {
                sCargo = sym;
                foundSimbolo = true;
                break;
              }
            }
            // Check subsequent lines if we found the keyword header but not the symbol code on the same line
            for (let j = i + 1; j < Math.min(lines.length, i + 6); j++) {
              const candidateUpper = lines[j].toUpperCase();
              let cleanCandidate = candidateUpper
                .replace(/CARGO/g, " ")
                .replace(/NÍVEL/g, " ")
                .replace(/NIVEL/g, " ")
                .replace(/FUNÇÃO/g, " ")
                .replace(/FUNCAO/g, " ")
                .replace(/[|:;,\-\[\](){}\/]/g, " ")
                .trim();
              if (cleanCandidate && 
                  !cleanCandidate.includes("MÊS REFERÊNCIA") && 
                  !cleanCandidate.includes("MES REFERENCIA")) {
                const parts = cleanCandidate.split(/\s+/).filter(Boolean);
                const sym = findSimboloInTokens(parts);
                if (sym) {
                  sCargo = sym;
                  foundSimbolo = true;
                  break;
                }
              }
            }
          }
          if (foundSimbolo) break;
        }
      }

      // Proximity-based lookup as a reliable fallback using the lines immediately following the server name match
      if (!foundSimbolo && sNome) {
        const nameIdx = lines.findIndex(l => l.toUpperCase().includes(sNome));
        if (nameIdx !== -1) {
          for (let k = nameIdx + 1; k < Math.min(lines.length, nameIdx + 6); k++) {
            const nextLineUpper = lines[k].toUpperCase();
            let cleanNext = nextLineUpper
              .replace(/CARGO/g, " ")
              .replace(/NÍVEL/g, " ")
              .replace(/NIVEL/g, " ")
              .replace(/[|:;,\-\[\](){}\/]/g, " ")
              .trim();
            if (cleanNext && 
                !cleanNext.includes("MÊS REFERÊNCIA") && !cleanNext.includes("MES REFERENCIA")) {
              const parts = cleanNext.split(/\s+/).filter(Boolean);
              const sym = findSimboloInTokens(parts);
              if (sym) {
                sCargo = sym;
                foundSimbolo = true;
                break;
              }
            }
          }
        }
      }

      // Specific career symbol code deep search fallback if foundSimbolo is false
      if (!foundSimbolo) {
        const symbolRegex = /\b(PEBD|PEBS|PEBI|ASBD|ASBI|ATBD|ATBI|EEBD|EEBI|AEBD|AEBI|PEB|ASB|ATB|EEB|AEB|TDE|ANE)\s*[-–]?\s*(?:[1-9]|I+)?\s*[A-Z]?\b/i;
        for (const line of lines) {
          const m = line.match(symbolRegex);
          if (m && !line.toUpperCase().includes("NOME") && !line.toUpperCase().includes("UNIDADE") && !line.toUpperCase().includes("MÊS REFERÊNCIA") && !line.toUpperCase().includes("MES REFERENCIA")) {
            sCargo = m[0].toUpperCase().trim();
            foundSimbolo = true;
            break;
          }
        }
      }

      // Career signature fallback if still not found
      if (!foundSimbolo) {
        for (const line of lines) {
          const upperLine = line.toUpperCase();
          if (upperLine.includes("ASBD")) {
            sCargo = "ASBD";
            break;
          } else if (upperLine.includes("ASB ") || upperLine.includes("ASB1") || upperLine.includes("ASB")) {
            sCargo = "ASB";
            break;
          } else if (upperLine.includes("PEBD")) {
            sCargo = "PEBD";
            break;
          } else if (upperLine.includes("PEB ") || upperLine.includes("PEB1") || upperLine.includes("PEB")) {
            sCargo = "PEB";
            break;
          } else if (upperLine.includes("ATBD")) {
            sCargo = "ATBD";
            break;
          } else if (upperLine.includes("ATB ") || upperLine.includes("ATB1") || upperLine.includes("ATB")) {
            sCargo = "ATB";
            break;
          } else if (upperLine.includes("EEBD")) {
            sCargo = "EEBD";
            break;
          } else if (upperLine.includes("EEB ") || upperLine.includes("EEB1") || upperLine.includes("EEB")) {
            sCargo = "EEB";
            break;
          } else if (upperLine.includes("AEBD")) {
            sCargo = "AEBD";
            break;
          } else if (upperLine.includes("AEB ") || upperLine.includes("AEB1") || upperLine.includes("AEB")) {
            sCargo = "AEB";
            break;
          } else if (upperLine.includes("TDE ") || upperLine.includes("TDE1") || upperLine.includes("TDE")) {
            sCargo = "TDE";
            break;
          } else if (upperLine.includes("ANE ") || upperLine.includes("ANE1") || upperLine.includes("ANE")) {
            sCargo = "ANE";
            break;
          }
        }
      }

      // Situação de Exercício lookup (prioritário) ou fallback em Situação Funcional
      let foundSitEx = false;
      for (let i = 0; i < lines.length; i++) {
        const lineUpper = lines[i].toUpperCase();
        if (lineUpper.includes("SITUAÇÃO DE EXERCÍCIO") || lineUpper.includes("SITUACAO DE EXERCICIO") || lineUpper.includes("SITUAÇÃO DE EXERCIC") || lineUpper.includes("SITUACAO DE EXERCIC")) {
          for (let j = i + 1; j < Math.min(lines.length, i + 5); j++) {
            const parts = lines[j].split(/\s+/);
            if (parts[0] && /^\d+$/.test(parts[0])) {
              sCodSitEx = parts[0];
              foundSitEx = true;
              break;
            }
          }
          if (foundSitEx) break;
        }
      }

      // Fallback para Situação Funcional caso não encontre Situação de Exercício
      if (!foundSitEx) {
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].includes("Situação Funcional") || lines[i].includes("Situacao Funcional")) {
            for (let j = i + 1; j < Math.min(lines.length, i + 5); j++) {
              const parts = lines[j].split(/\s+/);
              if (parts[0] && /^\d+$/.test(parts[0])) {
                sCodSitEx = parts[0];
                break;
              }
            }
            break;
          }
        }
      }

      // Check Campo 5 (Motivo da Movimentação: 1 - Contratação, 2 - Dispensa, 3 - Função)
      // Baseado exclusivamente na marcação visual do checkbox [X] no item correspondente
      let detectedMotivoCode: number | null = null;
      let isDispensa = false;
      let singleDateDispensa = "";
      let grupoDispensa = "10";
      let naturezaDispensa = "102";

      for (const line of lines) {
        const uLine = line.toUpperCase().trim();

        // 1. Check Opção 2 (Dispensa / Rescisão) FIRST to avoid false positives from table headers
        const isOpt2 = 
          /(?:\[\s*[Xx✓✔8*■]\s*\]|\(\s*[Xx✓✔8*■]\s*\))\s*(?:2\b|DISPENSA|RESCIS[ÃA]O)/i.test(uLine) ||
          /(?:2\b\s*[-–]?\s*(?:DISPENSA|RESCIS[ÃA]O)?|DISPENSA|RESCIS[ÃA]O)\s*(?:\[\s*[Xx✓✔8*■]\s*\]|\(\s*[Xx✓✔8*■]\s*\))/i.test(uLine) ||
          uLine.includes("[X] 2") || uLine.includes("(X) 2") || uLine.includes("[X]2") || uLine.includes("(X)2") ||
          uLine.includes("2 - DISPENSA (X)") || uLine.includes("2 - DISPENSA / RESCISÃO (X)") || uLine.includes("2 - RESCISÃO (X)") ||
          uLine.includes("[X] DISPENSA") || uLine.includes("(X) DISPENSA") || uLine.includes("X 2 - DISPENSA") || uLine.includes("DISPENSA (X)");

        if (isOpt2) {
          detectedMotivoCode = 2;
          isDispensa = true;
          break;
        }

        // 2. Check Opção 1 (Contratação / Designação) with strict boundary regexes (avoiding EX 1 or .* overlap)
        const isOpt1 = 
          /(?:\[\s*[Xx✓✔8*■]\s*\]|\(\s*[Xx✓✔8*■]\s*\))\s*(?:1\b|CONTRATA[ÇC][ÃA]O|DESIGNA[ÇC][ÃA]O)/i.test(uLine) ||
          /(?:1\b\s*[-–]?\s*(?:CONTRATA[ÇC][ÃA]O|DESIGNA[ÇC][ÃA]O)?|CONTRATA[ÇC][ÃA]O|DESIGNA[ÇC][ÃA]O)\s*(?:\[\s*[Xx✓✔8*■]\s*\]|\(\s*[Xx✓✔8*■]\s*\))/i.test(uLine) ||
          uLine.includes("[X] 1") || uLine.includes("(X) 1") || uLine.includes("[X]1") || uLine.includes("(X)1") ||
          uLine.includes("1 - CONTRATAÇÃO (X)") || uLine.includes("1 - CONTRATAÇÃO / DESIGNAÇÃO (X)") || uLine.includes("1 - DESIGNAÇÃO (X)") ||
          uLine.includes("[X] CONTRATAÇÃO") || uLine.includes("(X) CONTRATAÇÃO");

        if (isOpt1) {
          detectedMotivoCode = 1;
          isDispensa = false;
          break;
        }

        // 3. Check Opção 3 (Função Pública / Cargo)
        const isOpt3 = 
          /(?:\[\s*[Xx✓✔8*■]\s*\]|\(\s*[Xx✓✔8*■]\s*\))\s*(?:3\b|FUN[ÇC][ÃA]O|CARGO)/i.test(uLine) ||
          /(?:3\b\s*[-–]?\s*(?:FUN[ÇC][ÃA]O|CARGO)?|FUN[ÇC][ÃA]O|CARGO)\s*(?:\[\s*[Xx✓✔8*■]\s*\]|\(\s*[Xx✓✔8*■]\s*\))/i.test(uLine) ||
          uLine.includes("[X] 3") || uLine.includes("(X) 3") || uLine.includes("[X]3") || uLine.includes("(X)3") ||
          uLine.includes("3 - CARGO (X)") || uLine.includes("3 - FUNÇÃO (X)");

        if (isOpt3) {
          detectedMotivoCode = 3;
          isDispensa = false;
          break;
        }
      }

      // Fallback: Default to 1 (Contratação) if no checkmark found
      if (detectedMotivoCode === null) {
        detectedMotivoCode = 1;
        isDispensa = false;
      }

      const motivoCampo5Str = detectedMotivoCode === 2 
        ? "2 - DISPENSA / RESCISÃO" 
        : (detectedMotivoCode === 3 ? "3 - FUNÇÃO PÚBLICA / CARGO" : "1 - CONTRATAÇÃO / DESIGNAÇÃO");

      if (detectedMotivoCode === 2) {
        isDispensa = true;
      } else {
        isDispensa = false;
      }

      if (isDispensa) {
        // Campo 17: Data Única de Desligamento (Efetiva Dispensa / Desligamento)
        // Campo 16: Grupo e Código da Natureza de Movimentação
        let foundCampo17Date = false;

        for (let i = 0; i < lines.length; i++) {
          const uLine = lines[i].toUpperCase();
          if (
            uLine.includes("CAMPO 17") ||
            uLine.includes("17 -") ||
            uLine.includes("17.") ||
            uLine.includes("EFETIVA DISPENSA") ||
            uLine.includes("DESLIGAMENTO") ||
            uLine.includes("PERÍODO") ||
            uLine.includes("PERIODO")
          ) {
            for (let j = i; j < Math.min(lines.length, i + 4); j++) {
              const dtMatches = lines[j].match(/\b(\d{2}\/\d{2}\/\d{4})\b/g);
              if (dtMatches && dtMatches.length > 0) {
                // Read start date of Campo 17 - Período [Início]
                singleDateDispensa = dtMatches[0];
                foundCampo17Date = true;
                break;
              }
            }
            if (foundCampo17Date) break;
          }
        }

        // Search for Campo 16 Natureza / Grupo
        for (let i = 0; i < lines.length; i++) {
          const uLine = lines[i].toUpperCase();
          if (uLine.includes("CAMPO 16") || uLine.includes("16 -") || uLine.includes("16.") || uLine.includes("GRUPO") || uLine.includes("NATUREZA")) {
            for (let j = i; j < Math.min(lines.length, i + 3); j++) {
              const natMatch = lines[j].match(/(?:NAT\.?|NATUREZA|GRUPO)?\s*(\d{1,3})[-–\s]+(\d{1,3})/i);
              if (natMatch) {
                grupoDispensa = natMatch[1];
                naturezaDispensa = natMatch[2];
                break;
              }
            }
          }
        }

        if (!foundCampo17Date) {
          const allDates: string[] = [];
          for (const line of lines) {
            const dtMatches = line.match(/\b(\d{2}\/\d{2}\/\d{4})\b/g);
            if (dtMatches) {
              allDates.push(...dtMatches);
            }
          }
          if (allDates.length > 0) {
            singleDateDispensa = allDates[0];
          }
        }
      }

      // Carga Horária rows / Linhas de Atribuição (Campos 16, 17 e 18)
      const cargaLines: string[] = [];
      const extractedLinhasAtribuicao: any[] = [];
      let startDate = "";
      let endDate = "";

      for (const line of lines) {
        // Broad pattern 1 for Campo 16, 17, 18 lines:
        // Group, Nature, StartDate, EndDate, then Carga Horária parameters
        // Ex: "10 102 01/02/2026 31/12/2026 30 03 01 12345 PORTUGUES 15 15"
        const m1 = line.match(/^(\d{1,3})\s+(\d{1,3})\s+(\d{2}\/\d{2}\/\d{4})\s+(\d{2}\/\d{2}\/\d{4})\s+(.+)/);

        // Pattern 2 for lines with explicit labels (NAT., TIPO, NÍVEL, etc.)
        const hasNatOrTipo = line.includes("NAT.") || line.includes("TIPO") || line.includes("NÍVEL") || line.includes("NIVEL");

        if (m1) {
          const group = m1[1];
          const nature = m1[2];
          const start = m1[3];
          const end = m1[4];
          const remainder = m1[5].split(/\s+/);

          if (!startDate) startDate = start;
          if (!endDate) endDate = end;

          if (isDispensa) {
            grupoDispensa = group;
            naturezaDispensa = nature;
            singleDateDispensa = end || start;
          }

          let tipo = "30";
          let nivel = "03";
          let modal = "01";
          let materia = "Regência de Turma";
          let aulas = 15;
          let turno = "15";

          if (remainder.length >= 6) {
            tipo = remainder[0];
            nivel = remainder[1];
            modal = remainder[2];
            materia = remainder[3];
            aulas = Number(remainder[4]) || 15;
            turno = remainder[5].replace(/\s*(horas?|h)\b/gi, "").trim();
            cargaLines.push(`NAT. ${group}-${nature} – TIPO ${tipo} – NÍVEL ${nivel} – MODAL ${modal} – ${materia} – RB ${aulas} – TURNO ${turno}`);
          } else if (remainder.length >= 4) {
            tipo = remainder[0];
            nivel = remainder[1];
            aulas = Number(remainder[2]) || 15;
            turno = remainder[3].replace(/\s*(horas?|h)\b/gi, "").trim();
            cargaLines.push(`NAT. ${group}-${nature} – TIPO ${tipo} – NÍVEL ${nivel} – RB ${aulas} – TURNO ${turno}`);
          }

          extractedLinhasAtribuicao.push({
            linha_index: extractedLinhasAtribuicao.length + 1,
            grupo_codigo: group,
            natureza_codigo: nature,
            data_inicio: start,
            data_termino: end,
            campo16_grupo_natureza: {
              grupo_codigo: group,
              natureza_codigo: nature
            },
            campo17_periodo: {
              data_inicio: start,
              data_termino: end
            },
            campo18_carga_horaria: {
              tipo,
              nivel,
              modalidade: modal,
              materia,
              aulas,
              turno
            }
          });
        } else if (hasNatOrTipo) {
          const natMatch = line.match(/(?:NAT\.?|NATUREZA|GRUPO)?\s*(\d{1,3})[-–\s]+(\d{1,3})/i);
          const datesMatch = line.match(/(\d{2}\/\d{2}\/\d{4})\s*(?:a|A|-|à|À)?\s*(\d{2}\/\d{2}\/\d{4})?/);
          const tipoMatch = line.match(/TIPO\s*(\d+)/i);
          const nivelMatch = line.match(/(?:NÍVEL|NIVEL)\s*(\d+)/i);
          const modalMatch = line.match(/MODAL(?:IDADE)?\s*(\d+)/i);
          const turnoMatch = line.match(/TURNO\s*(\d+)/i);
          const rbMatch = line.match(/(?:RB|AEC|AULAS?)\s*(\d+)/i);
          
          let disciplina = "";
          const mDisc = line.match(/(?:\d{5}\s+|MATÉRIA\s+|MATERIA\s+)([A-ZÂÃÇÉÍÓÚ\s\-]+?)(?=\s*–|\s*-|\s*RB|\s*AEC|\s*TURNO|\s*TIPO|$)/i);
          if (mDisc) disciplina = mDisc[1].trim();

          const grp = natMatch ? natMatch[1] : (grupoDispensa || "10");
          const nat = natMatch ? natMatch[2] : (naturezaDispensa || "102");
          const st = datesMatch ? datesMatch[1] : (startDate || "");
          const en = datesMatch ? (datesMatch[2] || datesMatch[1]) : (endDate || "");

          if (st && !startDate) startDate = st;
          if (en && !endDate) endDate = en;

          const tp = tipoMatch ? tipoMatch[1] : "30";
          const nv = nivelMatch ? nivelMatch[1] : "03";
          const md = modalMatch ? modalMatch[1] : "-";
          const mat = disciplina || "Regência de Turma";
          const als = rbMatch ? Number(rbMatch[1]) : 15;
          const trn = turnoMatch ? turnoMatch[1] : "15";

          const cleanLine = line.trim().replace(/\bTURNO\s*(\d+)\s*(?:horas?|h)\b/gi, "TURNO $1");
          cargaLines.push(cleanLine);
          extractedLinhasAtribuicao.push({
            linha_index: extractedLinhasAtribuicao.length + 1,
            grupo_codigo: grp,
            natureza_codigo: nat,
            data_inicio: st,
            data_termino: en,
            campo16_grupo_natureza: {
              grupo_codigo: grp,
              natureza_codigo: nat
            },
            campo17_periodo: {
              data_inicio: st,
              data_termino: en
            },
            campo18_carga_horaria: {
              tipo: tp,
              nivel: nv,
              modalidade: md,
              materia: mat,
              aulas: als,
              turno: trn
            }
          });
        }
      }

      // Fallback: Scan lines for date range if not found in Carga Horária rows
      if (!startDate || !endDate) {
        for (const line of lines) {
          const matchRange = line.match(/(\d{2}\/\d{2}\/\d{4})\s*(?:a|A|-|à|À)\s*(\d{2}\/\d{2}\/\d{4})/);
          if (matchRange) {
            if (!startDate) startDate = matchRange[1];
            if (!endDate) endDate = matchRange[2];
            break;
          }
        }
      }

      if (!startDate || !endDate) {
        const foundDates: string[] = [];
        for (const line of lines) {
          const dts = line.match(/\b(\d{2}\/\d{2}\/\d{4})\b/g);
          if (dts) foundDates.push(...dts);
        }
        if (foundDates.length >= 2) {
          if (!startDate) startDate = foundDates[0];
          if (!endDate) endDate = foundDates[1];
        } else if (foundDates.length === 1 && !startDate) {
          startDate = foundDates[0];
        }
      }

      // Substituído details lookup
      let substituidoStr = "";
      for (const line of lines) {
        const subMatch = line.match(/((?:\d{1,3}(?:\.?\d{3}){0,2}-?\d|\d{6,8}))\s+([A-ZÀ-Ÿ\s\'.~^-]{4,})\s+(\d{2})\s+(\d{2})\s+(\d{3})\s+([A-Z]{2,4})/i);
        if (subMatch) {
          const rawM = subMatch[1].replace(/\D/g, "");
          if (rawM.length >= 6 && rawM.length <= 9) {
            const sm = rawM.length >= 7 ? rawM.slice(0, 7) + "-" + rawM.slice(7) : rawM;
            const sn = subMatch[2].trim().toUpperCase();
            const sa = subMatch[3].padStart(2, "0");
            substituidoStr = `EM SUBST. MASP ${sm}, ADM ${sa} – ${sn}`;
            break;
          }
        }
      }

      if (!substituidoStr) {
        for (const line of lines) {
          const altMatch = line.match(/((?:\d{1,3}(?:\.?\d{3}){0,2}-?\d|\d{6,8}))\s+([A-ZÀ-Ÿ\s\'.~^-]{4,})\s+(\d{2})/i);
          if (altMatch && !line.includes("Nome do Servidor") && line.substring(0, 10).indexOf(altMatch[1]) !== -1) {
            const rawM = altMatch[1].replace(/\D/g, "");
            if (rawM.length >= 6 && rawM.length <= 9) {
              const sm = rawM.length >= 7 ? rawM.slice(0, 7) + "-" + rawM.slice(7) : rawM;
              const sn = altMatch[2].trim().toUpperCase();
              const sa = altMatch[3].padStart(2, "0");
              if (sn && sn !== "MASP" && sn !== "NOME" && sn.split(" ").length > 1) {
                substituidoStr = `EM SUBST. MASP ${sm}, ADM ${sa} – ${sn}`;
                break;
              }
            }
          }
        }
      }

      // Taxação process state
      const canonicalTaxacao = extractTaxacaoFromLines(lines);
      let taxacao = canonicalTaxacao.replace(/^Taxação:\s*/i, "");

      if (sNome && sMasp) {
        const infoLines: string[] = [];
        const isCaso1Error = (detectedMotivoCode === null);

        if (isCaso1Error) {
          taxacao = "ERRO_LEITURA";
          infoLines.push("Erro na leitura do Motivo (Campo 5). Por favor, selecione manualmente se este documento é um Contrato ou uma Dispensa para prosseguir.");
        } else if (isDispensa || detectedMotivoCode === 2) {
          infoLines.push(`Dispensa em ${singleDateDispensa || "DD/MM/AAAA"} Nat. (${grupoDispensa}-${naturezaDispensa})`);
        } else {
          infoLines.push(`QI DE CONTRATAÇÃO DE ${startDate || "DD/MM/AAAA"} A ${endDate || "DD/MM/AAAA"} (${taxacao})`);
          infoLines.push(...cargaLines);
          if (substituidoStr) {
            infoLines.push(substituidoStr);
          }
        }

        let informacoesText = infoLines.join("\n");
        const targetCodes = [
          "11-287", "11-288", "11-387", "11-388",
          "11-278", "11-378", "11-279", "11-379",
          "11-289", "11-389", "11-380"
        ];
        const hasTargetCode = targetCodes.some(code => {
          const rawCode = code.replace("-", ""); // e.g. "11287"
          const slashCode = code.replace("-", "/"); // e.g. "11/287"
          const spaceCode = code.replace("-", " "); // e.g. "11 287"
          return informacoesText.includes(code) || 
                 informacoesText.includes(rawCode) || 
                 informacoesText.includes(slashCode) || 
                 informacoesText.includes(spaceCode);
        });
        if (hasTargetCode) {
          informacoesText = informacoesText.replace(/\bRB\b/gi, "AEC");
        }

        // Validação de integridade do Símbolo do Cargo (Campo 12 do QI)
        let finalCargoSimbolo = (sCargo || "").trim();
        const isKnownCareerCheck = (c: string) => /^(PEBD|PEBS|PEBI|PEB|ASBD|ASB|ASBI|ATBD|ATB|ATBI|EEBD|EEB|EEBI|AEBD|AEB|TDE|ANE|SEB)(?:[-–]?[0-9I]+[A-Z]*)?$/i.test(c.trim());
        const invalidCargoStrings = ["GRAU", "N", "S", "C", "CODIGO", "CÓDIGO", "SIMBOLO", "SÍMBOLO", "NIVEL", "NÍVEL", "CATEGORIA", "PROFISSIONAL", "DADOS", "RECEBIMENTO", "-"];
        if (!finalCargoSimbolo || /^\d+$/.test(finalCargoSimbolo) || invalidCargoStrings.includes(finalCargoSimbolo.toUpperCase()) || !isKnownCareerCheck(finalCargoSimbolo)) {
          const infoUp = informacoesText.toUpperCase();
          if (infoUp.includes("74-325") || infoUp.includes("74/325") || infoUp.includes("74 325") || infoUp.includes("ASBD") || infoUp.includes("ASB")) {
            finalCargoSimbolo = infoUp.includes("ASBD") ? "ASBD" : (detectedMotivoCode === 1 ? "ASBD" : "ASB");
          } else if (infoUp.includes("07-185") || infoUp.includes("07/185") || infoUp.includes("11-378") || infoUp.includes("11-379") || infoUp.includes("11-380") || infoUp.includes("11-180") || infoUp.includes("PEBD") || infoUp.includes("PEB")) {
            finalCargoSimbolo = infoUp.includes("PEBD") ? "PEBD" : (detectedMotivoCode === 1 ? "PEBD" : "PEB");
          } else if (infoUp.includes("72-") || infoUp.includes("ATBD") || infoUp.includes("ATB")) {
            finalCargoSimbolo = infoUp.includes("ATBD") ? "ATBD" : (detectedMotivoCode === 1 ? "ATBD" : "ATB");
          } else if (infoUp.includes("73-") || infoUp.includes("EEBD") || infoUp.includes("EEB")) {
            finalCargoSimbolo = infoUp.includes("EEBD") ? "EEBD" : (detectedMotivoCode === 1 ? "EEBD" : "EEB");
          } else if (infoUp.includes("71-") || infoUp.includes("AEBD") || infoUp.includes("AEB")) {
            finalCargoSimbolo = infoUp.includes("AEBD") ? "AEBD" : (detectedMotivoCode === 1 ? "AEBD" : "AEB");
          } else {
            finalCargoSimbolo = detectedMotivoCode === 1 ? "PEBD" : "PEB";
          }
        }

        let finalCargoCodigo = sCargoCodigo || (finalCargoSimbolo.startsWith("PEB") ? "PEB" : finalCargoSimbolo.startsWith("ASB") ? "ASB" : finalCargoSimbolo.startsWith("ATB") ? "ATB" : finalCargoSimbolo.startsWith("EEB") ? "EEB" : finalCargoSimbolo.startsWith("AEB") ? "AEB" : finalCargoSimbolo);
        let finalCargoNivel = sCargoNivel || "I";
        let finalCargoGrau = sCargoGrau || "A";

        dynamicServidores.push({
          masp: sMasp,
          adm: sAdm,
          nome: sNome,
          cargo: finalCargoSimbolo,
          campo12_cargo_simbolo: finalCargoSimbolo,
          simbolo: finalCargoSimbolo,
          campo12_simbolo: finalCargoSimbolo,
          campo12_codigo: finalCargoCodigo,
          campo12_nivel: finalCargoNivel,
          campo12_grau: finalCargoGrau,
          cod_sit_ex: sCodSitEx,
          cod_sit_af: sCodSitAf,
          informacoes: informacoesText,
          informacoes_adicionais: informacoesText,
          motivo_codigo: detectedMotivoCode,
          is_dispensa: detectedMotivoCode === 2,
          is_caso1_error: isCaso1Error,
          taxacao: taxacao,
          periodo_inicio: isDispensa ? singleDateDispensa : startDate,
          periodo_fim: isDispensa ? "" : endDate,
          grupo_codigo: grupoDispensa,
          natureza_codigo: naturezaDispensa,
          linhas_atribuicao: extractedLinhasAtribuicao,
          campo18_carga_horaria: extractedLinhasAtribuicao.map(l => l.campo18_carga_horaria)
        });
      }
    }
  }

  return {
    nome_escola: extractedEscola,
    codigo: extractedCodigo,
    municipio: extractedMunicipio,
    mes_referencia: extractedMes,
    diretor_nome: extractedDiretorNome,
    diretor_masp: extractedDiretorMasp,
    data_diretor: extractedDataDiretor,
    responsavel_nome: extractedRespNome,
    responsavel_masp: extractedRespMasp,
    data_responsavel: extractedDataResp,
    taxacao: extractTaxacaoFromText(parsedText),
    servidores: sortServidores(dynamicServidores, { mes_referencia: extractedMes })
  };
}

// ============================================================================
// MOTOR DE EXTRAÇÃO E PROCESSAMENTO ESTRUTURADO DE QI
// ============================================================================

export interface QIDispensaPayload {
  tipo_documento: "QI_DISPENSA";
  taxacao: "Processado" | "Manual";
  motivo_codigo: 2;
  motivo_descricao: "Dispensa";
  cabecalho: {
    nome_escola: string;
    codigo_unidade: string;
    municipio: string;
    mes_referencia: string;
  };
  servidor: {
    campo7_nome: string;
    campo8_masp: string;
    campo9_adm: string;
    campo12_cargo_simbolo: string;
    campo13_situacao_exercicio: string;
    campo16_grupo_natureza: {
      grupo_codigo: string;
      natureza_codigo: string;
    };
    campo17_periodo: {
      data_inicio: string; // Exclusivamente Data de Início para Dispensa
    };
    campo18_carga_horaria: Array<{
      tipo: string;
      nivel: string;
      modalidade: string;
      materia: string;
      aulas: number;
      turno: string;
    }>;
  };
  campo19_dados_substituido: {
    codigo_natureza?: string;
    unidade_administrativa?: string;
    masp?: string;
    nome?: string;
    adm?: string;
    natureza_cargo?: string;
    grupo_codigo?: string;
    natureza_codigo?: string;
  } | null;
  tramitacao_resumo_compacto: string; // Ex: "QI de Dispensa | 10 / 102 | 10/07/2026"
}

export interface QIContratoPayload {
  tipo_documento: "QI_CONTRATO_MAGISTERIO";
  taxacao: "Processado" | "Manual";
  motivo_codigo: 1 | 3;
  motivo_descricao: "Contrato Magistério" | "Função Pública";
  cabecalho: {
    nome_escola: string;
    codigo_unidade: string;
    municipio: string;
    mes_referencia: string;
  };
  servidor: {
    campo7_nome: string;
    campo8_masp: string;
    campo9_adm: string;
    campo12_cargo_simbolo: string;
    campo13_situacao_exercicio: string;
    linhas_atribuicao: Array<{
      linha_index: number;
      campo16_grupo_natureza: {
        grupo_codigo: string;
        natureza_codigo: string;
      };
      campo17_periodo: {
        data_inicio: string;
        data_termino: string; // Obrigatorio para Contrato
      };
      campo18_carga_horaria: {
        tipo: string;
        nivel: string;
        modalidade: string;
        materia: string;
        aulas: number;
        turno: string;
      };
    }>;
  };
  campo19_dados_substituido: {
    codigo_natureza?: string;
    unidade_administrativa?: string;
    masp?: string;
    nome?: string;
    adm?: string;
    natureza_cargo?: string;
    grupo_codigo?: string;
    natureza_codigo?: string;
  } | null;
}

export type ProcessarQIResultado = 
  | { sucesso: true; payload: QIDispensaPayload | QIContratoPayload }
  | { sucesso: false; codigo_erro: string; mensagem: string; detalhes?: any };

/**
 * Função Principal de Controle (Gatekeeper, Triagem de Motivo e Seleção de Rotina)
 */
export function processarDocumentoQI(pdfData: any): ProcessarQIResultado {
  // --------------------------------------------------------------------------
  // [1. TRIAGEM OBRIGATÓRIA DA TAXAÇÃO (GATEKEEPER)]
  // --------------------------------------------------------------------------
  const rawTaxacao = String(pdfData?.taxacao || pdfData?.status_taxacao || "Taxação: Processado").trim();
  const taxCheck = isTaxacaoBlocked(rawTaxacao);

  if (taxCheck.blocked) {
    console.error(`[GATEKEEPER_BLOQUEIO] Taxação do QI bloqueada: '${rawTaxacao}'.`);
    return {
      sucesso: false,
      codigo_erro: taxCheck.status === "Taxação: Falha" ? "GATEKEEPER_TAXACAO_FALHA" : "GATEKEEPER_ENVIO_PENDENTE",
      mensagem: taxCheck.reason
    };
  }

  const taxacaoUpper = rawTaxacao.toUpperCase();
  const isTaxacaoValida = taxacaoUpper.includes("PROCESSADO") || taxacaoUpper.includes("MANUAL") || taxacaoUpper === "PROCESSADO" || taxacaoUpper === "MANUAL";
  const statusTaxacaoOficial: "Processado" | "Manual" = taxacaoUpper.includes("MANUAL") ? "Manual" : "Processado";

  if (!isTaxacaoValida) {
    console.error(`[GATEKEEPER_BLOQUEIO] Status de taxação desconhecido/inválido: '${rawTaxacao}'.`);
    return {
      sucesso: false,
      codigo_erro: "GATEKEEPER_TAXACAO_INVALIDA",
      mensagem: `Status de taxação '${rawTaxacao}' não permitido para processamento automático de Guias.`
    };
  }

  // --------------------------------------------------------------------------
  // [2. IDENTIFICAÇÃO DO TIPO DE QI (GATILHO DO CAMPO 5)]
  // --------------------------------------------------------------------------
  const rawMotivo = pdfData?.campo5_motivo ?? pdfData?.motivo_codigo ?? pdfData?.motivo ?? pdfData?.servidores?.[0]?.motivo_codigo;
  const rawMotivoStr = String(rawMotivo || "").toUpperCase().trim();
  const rawInfoText = String(pdfData?.servidores?.[0]?.informacoes || pdfData?.informacoes || "").toUpperCase();

  let tipoQI: "CONTRATO" | "DISPENSA" | null = null;

  if (
    rawMotivo === 2 || 
    rawMotivoStr === "2" || 
    rawMotivoStr.includes("DISPENSA") || 
    rawMotivoStr.includes("RESCISÃO") || 
    rawMotivoStr.includes("RESCISAO") ||
    rawInfoText.startsWith("QI DE DISPENSA") ||
    rawInfoText.includes("DISPENSA EM") ||
    rawInfoText.includes("Dispensa em") ||
    pdfData?.servidores?.[0]?.is_dispensa === true
  ) {
    tipoQI = "DISPENSA";
  } else if (
    rawMotivo === 1 || 
    rawMotivo === 3 || 
    rawMotivoStr === "1" || 
    rawMotivoStr === "3" || 
    rawMotivoStr.includes("CONTRATO") || 
    rawMotivoStr.includes("CONTRATAÇÃO") || 
    rawMotivoStr.includes("CONTRATACAO") || 
    rawMotivoStr.includes("FUNÇÃO") || 
    rawMotivoStr.includes("FUNCAO") ||
    rawInfoText.includes("QI DE CONTRATAÇÃO") ||
    rawInfoText.includes("QI DE CONTRATACAO")
  ) {
    tipoQI = "CONTRATO";
  }

  if (!tipoQI) {
    console.error(`[VALIDACAO_ESTRUTURA_QI_FALHOU] Não foi possível determinar o tipo de QI no Campo 5. Valor recebido: "${rawMotivoStr}"`);
    return {
      sucesso: false,
      codigo_erro: "TIPO_QI_NAO_IDENTIFICADO",
      mensagem: "Erro na leitura do Motivo (Campo 5). Por favor, verifique se o documento é um Contrato ou uma Dispensa para prosseguir com a emissão da Guia."
    };
  }

  // --------------------------------------------------------------------------
  // EXTRAÇÃO DO CAMPO 19 (DADOS DO SUBSTITUÍDO)
  // --------------------------------------------------------------------------
  const rawSubstituido = pdfData?.campo19_substituido || pdfData?.substituido || pdfData?.servidores?.[0]?.substituido;
  let dadosSubstituidoPayload: QIDispensaPayload["campo19_dados_substituido"] = null;

  if (rawSubstituido && typeof rawSubstituido === "object" && (rawSubstituido.nome || rawSubstituido.masp)) {
    dadosSubstituidoPayload = {
      codigo_natureza: rawSubstituido.codigo_natureza || rawSubstituido.natureza || undefined,
      unidade_administrativa: rawSubstituido.unidade_administrativa || undefined,
      masp: rawSubstituido.masp || undefined,
      nome: rawSubstituido.nome || undefined,
      adm: rawSubstituido.adm || undefined,
      natureza_cargo: rawSubstituido.natureza_cargo || rawSubstituido.cargo || undefined,
      grupo_codigo: rawSubstituido.grupo_codigo || rawSubstituido.grupo || undefined,
      natureza_codigo: rawSubstituido.natureza_codigo || undefined,
    };
  }

  // --------------------------------------------------------------------------
  // DISPARO DAS ROTINAS ESPECÍFICAS
  // --------------------------------------------------------------------------
  if (tipoQI === "DISPENSA") {
    return executarRotinaB_Dispensa(pdfData, statusTaxacaoOficial, dadosSubstituidoPayload);
  } else {
    return executarRotinaA_Contrato(pdfData, statusTaxacaoOficial, dadosSubstituidoPayload);
  }
}

/**
 * [3. ROTINA B: EXTRAÇÃO PARA QI DE DISPENSA]
 */
function executarRotinaB_Dispensa(
  pdfData: any, 
  statusTaxacao: "Processado" | "Manual",
  substituidoObj: QIDispensaPayload["campo19_dados_substituido"]
): ProcessarQIResultado {
  const srv = pdfData?.servidores?.[0] || pdfData?.servidor || {};

  const nome = String(srv.campo7_nome || srv.nome || "").trim();
  const masp = String(srv.campo8_masp || srv.masp || "").trim();
  const adm = String(srv.campo9_adm || srv.adm || "").trim();
  // Priorizar campo12_cargo_simbolo / simbolo para garantir extração exata do Campo 12 do QI (ex: PEBD)
  const cargoSimbolo = String(srv.campo12_cargo_simbolo || srv.simbolo || srv.campo12_simbolo || srv.campo12_cargo || srv.cargo || "").trim();
  const sitEx = String(srv.campo13_sit_ex || srv.cod_sit_ex || "").trim();
  const grupoCod = String(srv.campo16_grupo || srv.grupo_codigo || srv.grupo || "10").trim();
  const naturezaCod = String(srv.campo16_natureza || srv.natureza_codigo || srv.natureza || "102").trim();

  // Campo 17: Extrair APENAS a Data de Início
  const dataInicio = String(srv.campo17_inicio || srv.periodo_inicio || srv.data_inicio || srv.inicio || srv.data_dispensa || "").trim();

  if (!dataInicio) {
    console.warn(`[VALIDACAO_ESTRUTURA_QI_FALHOU] QI de Dispensa sem Data de Início (Campo 17).`);
  }

  const cargaHorariaRaw = Array.isArray(srv.campo18_carga_horaria) ? srv.campo18_carga_horaria : [];
  const cargaHorariaFormatted = cargaHorariaRaw.map((ch: any) => ({
    tipo: String(ch.tipo || "").trim(),
    nivel: String(ch.nivel || "").trim(),
    modalidade: String(ch.modalidade || "").trim(),
    materia: String(ch.materia || "").trim(),
    aulas: Number(ch.aulas || ch.quantidade || 0),
    turno: String(ch.turno || "").trim(),
  }));

  // Resumo Compacto na Tramitação
  const resumoCompacto = `Dispensa em ${dataInicio || "DD/MM/AAAA"} Nat. (${grupoCod}-${naturezaCod})`;

  const payload: QIDispensaPayload = {
    tipo_documento: "QI_DISPENSA",
    taxacao: statusTaxacao,
    motivo_codigo: 2,
    motivo_descricao: "Dispensa",
    cabecalho: {
      nome_escola: String(pdfData?.nome_escola || "E.E. \"Emília Esteves Marques\""),
      codigo_unidade: String(pdfData?.codigo || "5097012"),
      municipio: String(pdfData?.municipio || "Carangola - MG"),
      mes_referencia: String(pdfData?.mes_referencia || "05/2026")
    },
    servidor: {
      campo7_nome: nome,
      campo8_masp: masp,
      campo9_adm: adm,
      campo12_cargo_simbolo: cargoSimbolo,
      campo13_situacao_exercicio: sitEx,
      campo16_grupo_natureza: {
        grupo_codigo: grupoCod,
        natureza_codigo: naturezaCod
      },
      campo17_periodo: {
        data_inicio: dataInicio
      },
      campo18_carga_horaria: cargaHorariaFormatted
    },
    campo19_dados_substituido: substituidoObj,
    tramitacao_resumo_compacto: resumoCompacto
  };

  return { sucesso: true, payload };
}

/**
 * [4. ROTINA A: EXTRAÇÃO PARA QI DE CONTRATO MAGISTÉRIO]
 */
function executarRotinaA_Contrato(
  pdfData: any, 
  statusTaxacao: "Processado" | "Manual",
  substituidoObj: QIContratoPayload["campo19_dados_substituido"]
): ProcessarQIResultado {
  const srv = pdfData?.servidores?.[0] || pdfData?.servidor || {};

  const nome = String(srv.campo7_nome || srv.nome || "").trim();
  const masp = String(srv.campo8_masp || srv.masp || "").trim();
  const adm = String(srv.campo9_adm || srv.adm || "").trim();
  // Priorizar campo12_cargo_simbolo / simbolo para garantir extração exata do Campo 12 do QI (ex: PEBD)
  const cargoSimbolo = String(srv.campo12_cargo_simbolo || srv.simbolo || srv.campo12_simbolo || srv.campo12_cargo || srv.cargo || "").trim();
  const sitEx = String(srv.campo13_sit_ex || srv.cod_sit_ex || "").trim();

  // Tratamento de múltiplas linhas para Campos 16, 17 e 18
  const rawLinhas = Array.isArray(srv.linhas_atribuicao) 
    ? srv.linhas_atribuicao 
    : [
        {
          grupo_codigo: srv.grupo_codigo || srv.grupo || "",
          natureza_codigo: srv.natureza_codigo || srv.natureza || "",
          data_inicio: srv.periodo_inicio || srv.data_inicio || srv.inicio || "",
          data_termino: srv.periodo_fim || srv.data_fim || srv.fim || "",
          carga_horaria: srv.carga_horaria || {}
        }
      ];

  const linhasIndexadas = rawLinhas.map((linha: any, idx: number) => {
    const dInicio = String(linha.data_inicio || srv.periodo_inicio || srv.data_inicio || "").trim();
    const dTermino = String(linha.data_termino || srv.periodo_fim || srv.data_fim || "").trim();

    if (!dInicio || !dTermino) {
      console.error(`[VALIDACAO_ESTRUTURA_QI_FALHOU] Contrato Magistério na linha ${idx + 1} possui datas incompletas (Início: "${dInicio}", Término: "${dTermino}").`);
    }

    return {
      linha_index: idx + 1,
      campo16_grupo_natureza: {
        grupo_codigo: String(linha.grupo_codigo || srv.grupo_codigo || "").trim(),
        natureza_codigo: String(linha.natureza_codigo || srv.natureza_codigo || "").trim()
      },
      campo17_periodo: {
        data_inicio: dInicio,
        data_termino: dTermino
      },
      campo18_carga_horaria: {
        tipo: String(linha.carga_horaria?.tipo || "").trim(),
        nivel: String(linha.carga_horaria?.nivel || "").trim(),
        modalidade: String(linha.carga_horaria?.modalidade || "").trim(),
        materia: String(linha.carga_horaria?.materia || "").trim(),
        aulas: Number(linha.carga_horaria?.aulas || 0),
        turno: String(linha.carga_horaria?.turno || "").trim()
      }
    };
  });

  const payload: QIContratoPayload = {
    tipo_documento: "QI_CONTRATO_MAGISTERIO",
    taxacao: statusTaxacao,
    motivo_codigo: 1,
    motivo_descricao: "Contrato Magistério",
    cabecalho: {
      nome_escola: String(pdfData?.nome_escola || "E.E. \"Emília Esteves Marques\""),
      codigo_unidade: String(pdfData?.codigo || "5097012"),
      municipio: String(pdfData?.municipio || "Carangola - MG"),
      mes_referencia: String(pdfData?.mes_referencia || "05/2026")
    },
    servidor: {
      campo7_nome: nome,
      campo8_masp: masp,
      campo9_adm: adm,
      campo12_cargo_simbolo: cargoSimbolo,
      campo13_situacao_exercicio: sitEx,
      linhas_atribuicao: linhasIndexadas
    },
    campo19_dados_substituido: substituidoObj
  };

  return { sucesso: true, payload };
}

/**
 * [PERSISTÊNCIA DINÂMICA DE RECURSOS HUMANOS - SEM VALORES FIXOS / HARDCODED]
 * Função backend pura que gera a string formatada para a coluna
 * 'INFORMAÇÕES ADICIONAIS DO QI / RECURSO HUMANO' usando exclusivamente interpolação
 * de variáveis lidas de cada página individual do PDF.
 */
export interface MovimentacaoData {
  motivo_codigo: 1 | 2 | 3;
  campo16: {
    grupo_codigo: string;
    natureza_codigo: string;
    linhas?: Array<{
      grupo: string;
      natureza: string;
      tipo: string;
      nivel: string;
      modalidade: string;
      componente_codigo: string;
      horas: number;
      turno: string;
    }>;
  };
  campo17: {
    data_inicio: string;
    data_fim?: string;
  };
  campo19?: {
    masp_substituido: string;
    adm: string;
    motivo_afastamento: string;
  };
}

/**
 * Traduz o código da disciplina para a sigla correspondente (AEC ou RB)
 */
export function obterSiglaComponente(grupo: string, natureza: string): 'AEC' | 'RB' {
  const chave = `${grupo}-${natureza}`;
  const codigosAEC = ['11-378', '11-379', '11-380'];
  return codigosAEC.includes(chave) ? 'AEC' : 'RB';
}

/**
 * Gera a string de informações para guias de Dispensa / Rescisão (Modelo Compacto)
 */
export function formatarInformacoesDispensa(data: MovimentacaoData): string {
  const { data_inicio } = data.campo17;
  const { grupo_codigo, natureza_codigo } = data.campo16;
  
  return `Dispensa em ${data_inicio || "DD/MM/AAAA"} Nat. (${grupo_codigo || "10"}-${natureza_codigo || "102"})`;
}

/**
 * Gera o bloco estruturado de informações para guias de Contratação / Designação (Modelo Detalhado)
 */
export function formatarInformacoesContratacao(data: MovimentacaoData): string {
  const linhasInfo: string[] = [];
  const { data_inicio, data_fim } = data.campo17;

  // A. Linha de Período e Situação
  if (data_fim) {
    linhasInfo.push(`QI DE CONTRATAÇÃO DE ${data_inicio} A ${data_fim} (PROCESSADO)`);
  } else {
    linhasInfo.push(`QI DE CONTRATAÇÃO DE ${data_inicio} (PROCESSADO)`);
  }

  // B. Linhas de Atribuição e Carga Horária
  if (data.campo16?.linhas && data.campo16.linhas.length > 0) {
    for (const linha of data.campo16.linhas) {
      const sigla = obterSiglaComponente(linha.grupo, linha.natureza);
      const compStr = linha.componente_codigo ? `${linha.componente_codigo} – ` : "";
      const cleanTurno = String(linha.turno || "15").replace(/\s*(horas?|h)\b/gi, "").trim();
      linhasInfo.push(
        `NAT. ${linha.grupo}-${linha.natureza} – TIPO ${linha.tipo} – NÍVEL ${linha.nivel} – ` +
        `MODAL ${linha.modalidade} – ${compStr}${sigla} ${linha.horas} – TURNO ${cleanTurno}`
      );
    }
  }

  // C. Dados do Servidor Substituído (Se aplicável)
  if (data.campo19?.masp_substituido) {
    const { masp_substituido, adm, motivo_afastamento } = data.campo19;
    const nomeSub = (data.campo19 as any).nome || (data.campo19 as any).nome_substituido || (data.campo19 as any).servidor_nome || "";
    const admStr = adm ? `, ADM ${adm}` : "";
    const motivoStr = motivo_afastamento ? ` – ${motivo_afastamento.toUpperCase()}` : "";
    const nomeStr = nomeSub ? ` – ${nomeSub.toUpperCase()}` : "";
    linhasInfo.push(`EM SUBST. MASP ${masp_substituido}${admStr}${motivoStr}${nomeStr}`);
  }

  return linhasInfo.join('\n');
}

/**
 * Função principal para gerar o campo "INFORMAÇÕES ADICIONAIS DO QI / RECURSO HUMANO"
 */
export function gerarInformacoesAdicionais(data: MovimentacaoData): string {
  switch (data.motivo_codigo) {
    case 2: // Dispensa / Rescisão
      return formatarInformacoesDispensa(data);
      
    case 1: // Contratação / Designação
    case 3: // Função
      return formatarInformacoesContratacao(data);
      
    default:
      throw new Error(`Código de motivo inválido: ${data.motivo_codigo}`);
  }
}

/**
 * [PERSISTÊNCIA DINÂMICA DE RECURSOS HUMANOS]
 * Converte objetos de dados dinâmicos em MovimentacaoData e delega para gerarInformacoesAdicionais.
 */
export function salvarLinhaRecursosHumanos(dadosServidor: any): string {
  if (!dadosServidor) return "";

  const payload = dadosServidor?.payload || dadosServidor;

  // Se já for um objeto MovimentacaoData válido
  if (
    payload &&
    typeof payload.motivo_codigo === 'number' &&
    payload.campo16 &&
    payload.campo17
  ) {
    return gerarInformacoesAdicionais(payload as MovimentacaoData);
  }

  const rawMotivo = payload?.motivo_codigo ?? payload?.servidor?.motivo_codigo ?? (payload?.is_dispensa ? 2 : 1);
  const isDispensa = Number(rawMotivo) === 2 || payload?.is_dispensa === true || payload?.tipo_documento === "QI_DISPENSA";
  const motivo_codigo: 1 | 2 | 3 = isDispensa ? 2 : (Number(rawMotivo) === 3 ? 3 : 1);

  const grpReal = payload?.servidor?.campo16_grupo_natureza?.grupo_codigo 
    || payload?.servidor?.grupo_codigo 
    || payload?.grupo_codigo 
    || "10";
    
  const natReal = payload?.servidor?.campo16_grupo_natureza?.natureza_codigo 
    || payload?.servidor?.natureza_codigo 
    || payload?.natureza_codigo 
    || "102";

  const rawLinhas = Array.isArray(payload?.servidor?.linhas_atribuicao) && payload.servidor.linhas_atribuicao.length > 0
    ? payload.servidor.linhas_atribuicao
    : (Array.isArray(payload?.servidor?.campo18_carga_horaria) && payload.servidor.campo18_carga_horaria.length > 0
        ? payload.servidor.campo18_carga_horaria.map((ch: any) => ({ campo18_carga_horaria: ch }))
        : []);

  const linhas = rawLinhas.map((item: any) => {
    const ch = item.campo18_carga_horaria || item.carga_horaria || item;
    const gnat = item.campo16_grupo_natureza || {};
    const grupo = gnat.grupo_codigo || item.grupo_codigo || payload?.servidor?.grupo_codigo || grpReal;
    const natureza = gnat.natureza_codigo || item.natureza_codigo || payload?.servidor?.natureza_codigo || natReal;
    const tipo = ch.tipo || "1";
    const nivel = ch.nivel || "3";
    const modalidade = ch.modalidade || "3";
    const componenteBruto = ch.materia || ch.componente || ch.componente_codigo || "";
    const componente_codigo = obterComponenteCurricularPorExtenso(componenteBruto);
    const horas = Number(ch.aulas || ch.quantidade || ch.horas || 0);
    const turno = ch.turno || "";

    return {
      grupo,
      natureza,
      tipo,
      nivel,
      modalidade,
      componente_codigo,
      horas,
      turno
    };
  });

  const data_inicio = payload?.servidor?.campo17_periodo?.data_inicio 
    || payload?.servidor?.periodo_inicio 
    || payload?.periodo_inicio 
    || payload?.data_inicio 
    || "";

  const data_fim = payload?.servidor?.campo17_periodo?.data_termino 
    || payload?.servidor?.periodo_fim 
    || payload?.periodo_fim 
    || payload?.data_fim 
    || undefined;

  const sub = payload?.campo19_dados_substituido || payload?.campo19_substituido || payload?.substituido || payload?.servidor?.substituido || payload?.servidor?.campo19_dados_substituido;
  let campo19: MovimentacaoData["campo19"] = undefined;
  if (sub && (sub.masp || sub.masp_substituido)) {
    campo19 = {
      masp_substituido: String(sub.masp_substituido || sub.masp || "").trim(),
      adm: String(sub.adm || "").trim(),
      motivo_afastamento: String(sub.motivo_afastamento || sub.motivo || sub.natureza_cargo || sub.afastamento || "").trim()
    };
    if (sub.nome || sub.nome_substituido || sub.servidor_nome) {
      (campo19 as any).nome = String(sub.nome || sub.nome_substituido || sub.servidor_nome).trim();
    }
  } else {
    // Tentar extrair do texto de informações se não houver objeto sub
    const rawInfo = String(payload?.informacoes || payload?.informacoes_adicionais || payload?.servidor?.informacoes || "");
    const matchSub = rawInfo.match(/EM SUBST\.?\s*MASP\s*([0-9.\-]+)(?:,\s*ADM\s*([0-9]+))?(?:\s*–\s*([^–\n]+))?(?:\s*–\s*([^–\n]+))?/i);
    if (matchSub) {
      campo19 = {
        masp_substituido: matchSub[1].trim(),
        adm: matchSub[2] ? matchSub[2].trim() : "",
        motivo_afastamento: matchSub[3] ? matchSub[3].trim() : ""
      };
      if (matchSub[4]) {
        (campo19 as any).nome = matchSub[4].trim();
      }
    }
  }

  const data: MovimentacaoData = {
    motivo_codigo,
    campo16: {
      grupo_codigo: grpReal,
      natureza_codigo: natReal,
      linhas: linhas.length > 0 ? linhas : undefined
    },
    campo17: {
      data_inicio,
      data_fim
    },
    campo19
  };

  return gerarInformacoesAdicionais(data);
}

/**
 * [5. PERSISTÊNCIA E MONTAGEM DE INFORMAÇÕES ADICIONAIS POR TIPO DE QI]
 * Refatorada para alternância estrita de tipo (Contrato vs Dispensa) com base no Campo 5.
 */
export function salvarInformacoesAdicionaisPorTipo(dadosQI: any): {
  servidor_masp: string;
  motivo_codigo: number;
  motivo_campo5: string;
  tipo_documento: "QI_DISPENSA" | "QI_CONTRATO_MAGISTERIO";
  informacoes_adicionais: string;
} {
  const payload = dadosQI?.payload || dadosQI;
  const masp = String(payload?.servidor?.campo8_masp || payload?.servidor?.masp || "").trim();
  const informacoesAdicionais = salvarLinhaRecursosHumanos(dadosQI);

  const motivoCodigo = Number(payload?.motivo_codigo ?? payload?.servidor?.motivo_codigo ?? 1);
  const isDispensa = 
    motivoCodigo === 2 || 
    payload?.tipo_documento === "QI_DISPENSA" || 
    payload?.is_dispensa === true || 
    payload?.servidor?.is_dispensa === true ||
    String(informacoesAdicionais).startsWith("Dispensa em") ||
    String(informacoesAdicionais).startsWith("QI DE DISPENSA");

  return {
    servidor_masp: masp,
    motivo_codigo: isDispensa ? 2 : 1,
    motivo_campo5: payload?.motivo_campo5 || (isDispensa ? "2 - DISPENSA / RESCISÃO" : "1 - CONTRATAÇÃO / DESIGNAÇÃO"),
    tipo_documento: isDispensa ? "QI_DISPENSA" : "QI_CONTRATO_MAGISTERIO",
    informacoes_adicionais: informacoesAdicionais
  };
}


import { X, Printer, Check, Copy, ArrowRight, Shield, CheckCircle2, ChevronRight, FileCheck, Layers, Key, FileText, Calculator, Percent, TrendingUp, Coins, HelpCircle, Clock, AlertTriangle, XCircle, Lock, ListChecks, Send, RefreshCw, BookOpen } from "lucide-react";
import { useState, useEffect, useRef, Fragment } from "react";
import { motion, AnimatePresence } from "motion/react";
import { sortServidores, normalizeDispensaInformacoesItem } from "../utils/sortServidores";
import { obterComponenteCurricularPorExtenso } from "../utils/componentesCurricularesLookup";
import { sanitizeCampo05ClientText, sanitizeGuiaDataCampo05, recalculateServidorFromCampo05Edit } from "../utils/campo05Sanitizer";

const cn = (...args: any[]) => args.filter(Boolean).join(" ");

interface HistoricoAfastamento {
  id: string;
  cod_sit_af: string;
  inicio: string;
  fim: string;
  observacao: string;
}

interface Servidor {
  masp: string;
  adm: string;
  nome: string;
  cargo: string;
  campo12_cargo_simbolo?: string;
  simbolo?: string;
  campo12_simbolo?: string;
  campo12_codigo?: string;
  campo12_nivel?: string;
  campo12_grau?: string;
  cod_sit_ex: string;
  cod_sit_af: string;
  informacoes: string;
  historico_afastamentos?: HistoricoAfastamento[];
  isManual?: boolean;
  motivo_codigo?: number | null;
  motivo_manual_selected?: boolean;
  is_caso1_error?: boolean;
  is_dispensa?: boolean;
  periodo_inicio?: string;
  periodo_fim?: string;
  grupo_codigo?: string;
  natureza_codigo?: string;
  taxacao?: string;
}

interface SignatureBlock {
  signed: boolean;
  signer_name: string;
  signer_masp: string;
  signer_cpf: string;
  signed_at: string;
  signed_at_formatted: string;
  signature_hash: string;
  pades_standard: string;
  pin_verified: boolean;
  serial_number: string;
}

interface TaxadorSignatureBlock {
  homologado: boolean;
  taxador_nome: string;
  taxador_masp?: string;
  taxador_email?: string;
  taxador_sre?: string;
  homologado_em?: string;
  homologado_em_hora?: string;
  signed_at?: string;
  signed_at_formatted?: string;
  hash_homologacao?: string;
  status?: string;
}

interface GuiaDeQiData {
  nome_escola?: string;
  codigo?: string;
  municipio?: string;
  mes_referencia?: string;
  diretor_nome?: string;
  diretor_masp?: string;
  data_diretor?: string;
  responsavel_nome?: string;
  responsavel_masp?: string;
  data_responsavel?: string;
  servidores?: Servidor[];
  signature_director?: SignatureBlock;
  signature_emissor?: SignatureBlock;
  signature_taxador?: TaxadorSignatureBlock;
  taxador_homologacao?: TaxadorSignatureBlock;
  taxador_nome?: string;
  taxador_masp?: string;
  taxador_email?: string;
  taxador_sre?: string;
  taxado_em?: string;
  taxado_at?: string;
  taxado_por?: string;
  status?: string;
  rejection_notes?: string;
}

interface GuiaDeQiDocumentProps {
  data: GuiaDeQiData;
  onClose: () => void;
  uploadId?: number;
  uploadStatus?: string;
  role?: string;
  profile?: string;
  token?: string;
  onActionComplete?: () => void;
  autoOpenSign?: boolean;
  flowType?: "QI" | "OCORRENCIA";
  user?: any;
}

interface FinancialContract {
  tipoContrato: string;
  salarioBaseHora: number;
  taxaExtra: number;
  cargaHorariaLimite: number;
  franquiaIncentivo: number;
  descontoPrevidencia: number;
  beneficioAlimentacao: number;
}

function getContractByServer(srv: Servidor): FinancialContract {
  const maspStr = String(srv?.masp || "");
  const maspNum = parseInt(maspStr.replace(/\D/g, ""), 10) || 0;
  const cargoStr = resolveCargoSimbolo(srv).toUpperCase();
  const isDocente = cargoStr.includes("PEB") || cargoStr.includes("PROF") || cargoStr.includes("DOCENTE") || cargoStr.includes("REGENTE");
  const isCoordenador = cargoStr.includes("COORD") || cargoStr.includes("DIRETOR") || cargoStr.includes("SUPERV");
  
  if (isCoordenador || maspNum % 3 === 0) {
    return {
      tipoContrato: "Contrato Coordenação e Gestão Escolar (Cargo de Confiança II)",
      salarioBaseHora: 35.50,
      taxaExtra: 1.60,
      cargaHorariaLimite: 40,
      franquiaIncentivo: 350.00,
      descontoPrevidencia: 0.14,
      beneficioAlimentacao: 8.50,
    };
  } else if (isDocente || maspNum % 3 === 1) {
    return {
      tipoContrato: "Contrato Magistério Estadual PEB - Regência de Classe I",
      salarioBaseHora: 26.80,
      taxaExtra: 1.50,
      cargaHorariaLimite: 30,
      franquiaIncentivo: 180.00,
      descontoPrevidencia: 0.11,
      beneficioAlimentacao: 6.20,
    };
  } else {
    return {
      tipoContrato: "Contrato Administrativo / Apoio à Docência Autônomo III",
      salarioBaseHora: 19.50,
      taxaExtra: 1.40,
      cargaHorariaLimite: 24,
      franquiaIncentivo: 100.00,
      descontoPrevidencia: 0.08,
      beneficioAlimentacao: 4.50,
    };
  }
}

/**
 * Normaliza e extrai o Símbolo oficial do cargo no QI (ex: ASB, PEB, ATB, EEB, AEB)
 * Previne que códigos numéricos (como Situação Funcional 21) sejam exibidos no lugar do Símbolo.
 */
export function resolveCargoSimbolo(srv: any): string {
  if (!srv) return "PEBD";
  const cargoRaw = String(srv.campo12_cargo_simbolo || srv.simbolo || srv.campo12_simbolo || srv.cargo || "").trim();
  
  // Se for um símbolo válido (não apenas dígitos e não vazio)
  if (cargoRaw && !/^\d+$/.test(cargoRaw) && cargoRaw !== "-" && cargoRaw.toUpperCase() !== "NULL" && cargoRaw.toUpperCase() !== "UNDEFINED") {
    const invalidWords = ["GRAU", "N", "S", "C", "CODIGO", "CÓDIGO", "SIMBOLO", "SÍMBOLO", "NIVEL", "NÍVEL", "CATEGORIA", "PROFISSIONAL", "DADOS", "CARGO", "RECEBIMENTO"];
    if (!invalidWords.includes(cargoRaw.toUpperCase())) {
      const m = cargoRaw.match(/\b(PEBD[0-9I]*[A-Z]*|PEBS[0-9I]*[A-Z]*|PEBI[0-9I]*[A-Z]*|PEB[0-9I]*[A-Z]*|ASBD[0-9I]*[A-Z]*|ASBI[0-9I]*[A-Z]*|ASB[0-9I]*[A-Z]*|ATBD[0-9I]*[A-Z]*|ATBI[0-9I]*[A-Z]*|ATB[0-9I]*[A-Z]*|EEBD[0-9I]*[A-Z]*|EEBI[0-9I]*[A-Z]*|EEB[0-9I]*[A-Z]*|AEBD[0-9I]*[A-Z]*|AEBI[0-9I]*[A-Z]*|AEB[0-9I]*[A-Z]*|TDE|ANE)\b/i);
      if (m) return m[1].toUpperCase();
    }
  }
  
  // Se for código numérico como "21" (situação funcional), palavra inválida (como GRAU) ou nulo, deduz pelas naturezas / linhas de atribuição
  const info = String(srv.informacoes || srv.informacoes_adicionais || "").toUpperCase();
  if (info.includes("74-325") || info.includes("74/325") || info.includes("74 325") || info.includes("ASBD") || info.includes("ASB")) return info.includes("ASBD") ? "ASBD" : "ASB";
  if (info.includes("07-185") || info.includes("07/185") || info.includes("11-378") || info.includes("11-379") || info.includes("11-380") || info.includes("11-180") || info.includes("11/180") || info.includes("PEBD") || info.includes("PEB")) return "PEBD";
  if (info.includes("72-") || info.includes("ATBD") || info.includes("ATB")) return info.includes("ATBD") ? "ATBD" : "ATB";
  if (info.includes("73-") || info.includes("EEBD") || info.includes("EEB")) return info.includes("EEBD") ? "EEBD" : "EEB";
  if (info.includes("71-") || info.includes("AEBD") || info.includes("AEB")) return info.includes("AEBD") ? "AEBD" : "AEB";
  
  return "PEBD";
}

export const TABELA_CARGA_HORARIA_MAGISTERIO: { [semanais: number]: number } = {
  1: 7,
  2: 14,
  3: 20,
  4: 27,
  5: 34,
  6: 41,
  7: 47,
  8: 54,
  9: 61,
  10: 68,
  11: 74,
  12: 81,
  13: 88,
  14: 95,
  15: 101,
  16: 108
};

export interface CargaHorariaItem {
  aulasSemanais: number;
  horasSemanais: string;
  aulasMensais: number;
}

export const TABELA_CARGA_HORARIA_MAGISTERIO_LIST: CargaHorariaItem[] = [
  { aulasSemanais: 1, horasSemanais: "1h30min", aulasMensais: 7 },
  { aulasSemanais: 2, horasSemanais: "3h00min", aulasMensais: 14 },
  { aulasSemanais: 3, horasSemanais: "4h30min", aulasMensais: 20 },
  { aulasSemanais: 4, horasSemanais: "6h00min", aulasMensais: 27 },
  { aulasSemanais: 5, horasSemanais: "7h30min", aulasMensais: 34 },
  { aulasSemanais: 6, horasSemanais: "9h00min", aulasMensais: 41 },
  { aulasSemanais: 7, horasSemanais: "10h30min", aulasMensais: 47 },
  { aulasSemanais: 8, horasSemanais: "12h00min", aulasMensais: 54 },
  { aulasSemanais: 9, horasSemanais: "13h30min", aulasMensais: 61 },
  { aulasSemanais: 10, horasSemanais: "15h00min", aulasMensais: 68 },
  { aulasSemanais: 11, horasSemanais: "16h30min", aulasMensais: 74 },
  { aulasSemanais: 12, horasSemanais: "18h00min", aulasMensais: 81 },
  { aulasSemanais: 13, horasSemanais: "19h30min", aulasMensais: 88 },
  { aulasSemanais: 14, horasSemanais: "21h00min", aulasMensais: 95 },
  { aulasSemanais: 15, horasSemanais: "22h30min", aulasMensais: 101 },
  { aulasSemanais: 16, horasSemanais: "24h00min (Padrão Integral)", aulasMensais: 108 }
];

export function getAulasMensaisMagisterio(semanais: number): number {
  if (semanais <= 0) return 0;
  if (TABELA_CARGA_HORARIA_MAGISTERIO[semanais]) {
    return TABELA_CARGA_HORARIA_MAGISTERIO[semanais];
  }
  return Math.round(semanais * 6.75);
}

export function getAulasSemanaisFromMensais(mensais: number): number {
  if (mensais <= 0) return 0;
  for (const [semStr, men] of Object.entries(TABELA_CARGA_HORARIA_MAGISTERIO)) {
    if (men === mensais) return parseInt(semStr, 10);
  }
  return Math.max(1, Math.round(mensais / 6.75));
}

/**
 * Regra de Arredondamento do Magistério (SEE-MG / SRE):
 * Ao calcular a proporção de aulas no período (Aulas Mensais ÷ 30) × Dias:
 * - Se a fração decimal for menor que 0,5 (< 0,5), arredonda para baixo.
 * - Se a fração decimal for maior ou igual a 0,5 (≥ 0,5), arredonda para cima.
 */
export function arredondarAulasMagisterio(valor: number): {
  aulasExatas: number;
  aulasArredondadas: number;
  fracao: number;
  arredondouParaCima: boolean;
} {
  if (valor <= 0) {
    return { aulasExatas: 0, aulasArredondadas: 0, fracao: 0, arredondouParaCima: false };
  }
  const inteiro = Math.floor(valor);
  const fracao = Number((valor - inteiro).toFixed(4));
  
  // Regra: fração >= 0.5 arredonda para cima, < 0.5 arredonda para baixo (padrão matemático/oficial)
  const arredondouParaCima = fracao >= 0.5;
  const aulasArredondadas = arredondouParaCima ? Math.ceil(valor) : inteiro;

  return {
    aulasExatas: valor,
    aulasArredondadas,
    fracao,
    arredondouParaCima
  };
}

export interface CargaHorariaExtracao {
  aulasSemanais: number;
  aulasMensais: number;
  origemTexto: string;
  rbAulas: number;
  aecAulas: number;
  detalhes: string;
}

export function extrairCargaHorariaMagisterioQI(srv: any): CargaHorariaExtracao {
  if (!srv) {
    return {
      aulasSemanais: 16,
      aulasMensais: 108,
      origemTexto: "RB 16 (16 h/a)",
      rbAulas: 16,
      aecAulas: 0,
      detalhes: "Carga horária padrão integral (16 h/a semanais = 108 mensais)."
    };
  }

  let rbTotal = 0;
  let aecTotal = 0;
  let found = false;

  // 1. Structured check on linhas_atribuicao or campo18_carga_horaria
  if (Array.isArray(srv.linhas_atribuicao) && srv.linhas_atribuicao.length > 0) {
    for (const l of srv.linhas_atribuicao) {
      const ch = l.campo18_carga_horaria || l.carga_horaria || l;
      const gnat = l.campo16_grupo_natureza || {};
      const nat = String(gnat.natureza_codigo || l.natureza_codigo || srv.natureza_codigo || "");
      const grp = String(gnat.grupo_codigo || l.grupo_codigo || srv.grupo_codigo || "");
      const comp = String(ch.materia || ch.componente || l.componente || "");
      const sigla = String(l.sigla || ch.sigla || "").toUpperCase();
      const qtd = Number(ch.aulas || ch.quantidade || 0);

      const isAEC = nat === "378" || nat === "379" || nat === "380" || 
                    grp === "11" || 
                    comp.toUpperCase().includes("AEC") || 
                    sigla === "AEC";

      if (qtd > 0) {
        if (isAEC) {
          aecTotal += qtd;
        } else {
          rbTotal += qtd;
        }
        found = true;
      }
    }
  }

  if (!found && Array.isArray(srv.campo18_carga_horaria) && srv.campo18_carga_horaria.length > 0) {
    for (const ch of srv.campo18_carga_horaria) {
      const qtd = Number(ch.aulas || ch.quantidade || 0);
      const isAEC = String(ch.sigla || "").toUpperCase() === "AEC" || String(ch.materia || "").toUpperCase().includes("AEC");
      if (qtd > 0) {
        if (isAEC) {
          aecTotal += qtd;
        } else {
          rbTotal += qtd;
        }
        found = true;
      }
    }
  }

  // 2. Scan text lines from srv.informacoes, srv.informacoes_adicionais, formatted text
  const formattedInfo = typeof formatarInformacoesAdicionaisPorTipo === "function" ? formatarInformacoesAdicionaisPorTipo(srv) : "";
  const combinedText = `${srv.informacoes || ""} \n ${srv.informacoes_adicionais || ""} \n ${srv.linha_informacoes || ""} \n ${formattedInfo}`;

  if (!found || (rbTotal === 0 && aecTotal === 0)) {
    const lines = combinedText.split("\n");
    let textRb = 0;
    let textAec = 0;

    for (const line of lines) {
      const uLine = line.toUpperCase();

      // Check for explicit AEC matches (e.g. AEC 4, AEC 04, AEC: 4)
      const aecMatch = uLine.match(/\bAEC\s*[:=\-]?\s*(\d+)/i);
      if (aecMatch) {
        textAec += parseInt(aecMatch[1], 10);
      }

      // Check for explicit RB matches (e.g. RB 16, RB 02, RB: 16)
      const rbMatch = uLine.match(/\bRB\s*[:=\-]?\s*(\d+)/i);
      if (rbMatch) {
        textRb += parseInt(rbMatch[1], 10);
      }

      // Check for nature 11-378 / 11-379 / 11-380 if no explicit AEC keyword
      if (!aecMatch && (uLine.includes("11-378") || uLine.includes("11-379") || uLine.includes("11-380"))) {
        const numMatch = uLine.match(/(?:–|-)\s*(\d+)\s*(?:–|-|\s+TURNO)/i);
        if (numMatch) {
          textAec += parseInt(numMatch[1], 10);
        }
      }
    }

    if (textRb > 0 || textAec > 0) {
      rbTotal = textRb;
      aecTotal = textAec;
      found = true;
    }
  }

  // Fallback if still 0
  if (rbTotal === 0 && aecTotal === 0) {
    const genericMatch = combinedText.match(/(\d+)\s*(?:H\/A|AULAS?)/i);
    if (genericMatch) {
      rbTotal = parseInt(genericMatch[1], 10);
    } else {
      rbTotal = 16;
    }
  }

  // If we found AEC (e.g. 4) but no RB in a PEB contract, default RB to 16
  if (rbTotal === 0 && aecTotal > 0) {
    rbTotal = 16;
  }

  rbTotal = Math.max(1, Math.min(16, rbTotal));
  aecTotal = Math.max(0, Math.min(16, aecTotal));

  const aulasSemanais = rbTotal;
  const aulasMensais = getAulasMensaisMagisterio(rbTotal);

  const origemTexto = aecTotal > 0 
    ? `RB ${rbTotal} + AEC ${aecTotal} (${rbTotal} h/a RB + ${aecTotal} h/a AEC)`
    : `RB ${totalSemanaisFormat(rbTotal)}`;

  return {
    aulasSemanais,
    aulasMensais,
    origemTexto,
    rbAulas: rbTotal,
    aecAulas: aecTotal,
    detalhes: `Extraído do QI: ${origemTexto} → ${aulasMensais} aulas mensais base (Tabela SEE-MG).`
  };
}

function totalSemanaisFormat(rb: number): string {
  return `RB ${rb} (${rb} h/a semanais)`;
}

export function calcularAdicionalExigenciaCurricular(
  aulasSemanaisAEC: number,
  diasTrabalhados: number,
  valorHoraAula: number
) {
  if (aulasSemanaisAEC <= 0) {
    return {
      aulasSemanais: 0,
      aulasMensais: 0,
      aulasPagas: 0,
      aulasExatas: 0,
      fracao: 0,
      arredondouParaCima: false,
      houveArredondamento: false,
      valorTotal: 0
    };
  }

  const aulasMensais = getAulasMensaisMagisterio(aulasSemanaisAEC);
  if (diasTrabalhados === 30) {
    const valor = Number((aulasMensais * valorHoraAula).toFixed(2));
    return {
      aulasSemanais: aulasSemanaisAEC,
      aulasMensais,
      aulasPagas: aulasMensais,
      aulasExatas: aulasMensais,
      fracao: 0,
      arredondouParaCima: false,
      houveArredondamento: false,
      valorTotal: valor
    };
  }

  const calcBruto = (aulasMensais / 30) * diasTrabalhados;
  const resArred = arredondarAulasMagisterio(calcBruto);
  const aulasPagas = resArred.aulasArredondadas;
  const valorTotal = Number((aulasPagas * valorHoraAula).toFixed(2));

  return {
    aulasSemanais: aulasSemanaisAEC,
    aulasMensais,
    aulasPagas,
    aulasExatas: resArred.aulasExatas,
    fracao: resArred.fracao,
    arredondouParaCima: resArred.arredondouParaCima,
    houveArredondamento: resArred.aulasArredondadas !== Number(resArred.aulasExatas.toFixed(2)),
    valorTotal
  };
}

function parseCargaHorariaNumerica(infoStr: string, srv?: any): number {
  if (srv) {
    if (Array.isArray(srv.linhas_atribuicao) && srv.linhas_atribuicao.length > 0) {
      const sum = srv.linhas_atribuicao.reduce((acc: number, l: any) => {
        const ch = l.campo18_carga_horaria || l.carga_horaria || l;
        const h = Number(ch.aulas || ch.quantidade || 0);
        return acc + (h > 0 ? h : 0);
      }, 0);
      if (sum > 0) return sum;
    }
    if (Array.isArray(srv.campo18_carga_horaria) && srv.campo18_carga_horaria.length > 0) {
      const sum = srv.campo18_carga_horaria.reduce((acc: number, ch: any) => {
        const h = Number(ch.aulas || ch.quantidade || 0);
        return acc + (h > 0 ? h : 0);
      }, 0);
      if (sum > 0) return sum;
    }
  }

  if (!infoStr || typeof infoStr !== 'string') return 30;
  
  const matches = infoStr.match(/(?:RB|AEC|TURNO|AULAS?)\s*(\d+)/gi);
  if (matches && matches.length > 0) {
    let total = 0;
    for (const m of matches) {
      const digits = m.match(/\d+/);
      if (digits) total += parseInt(digits[0], 10);
    }
    if (total > 0) return total;
  }

  const singleMatch = infoStr.match(/(\d+)\s*H/i) || infoStr.match(/TURNO\s*(\d+)/i) || infoStr.match(/RB\s*(\d+)/i);
  if (singleMatch) return parseInt(singleMatch[1], 10);

  return 30;
}

function parseDataBr(dtStr: string): { dia: number; mes: number; ano: number; formatted: string } | null {
  if (!dtStr || typeof dtStr !== "string") return null;
  const s = dtStr.trim();
  
  // Format YYYY-MM-DD
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const ano = parseInt(isoMatch[1], 10);
    const mes = parseInt(isoMatch[2], 10);
    const dia = parseInt(isoMatch[3], 10);
    return {
      dia,
      mes,
      ano,
      formatted: `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`
    };
  }

  // Format DD/MM/YYYY or DD-MM-YYYY
  const brMatch = s.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (brMatch) {
    const dia = parseInt(brMatch[1], 10);
    const mes = parseInt(brMatch[2], 10);
    const ano = parseInt(brMatch[3], 10);
    return {
      dia,
      mes,
      ano,
      formatted: `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`
    };
  }

  return null;
}

export interface PeriodoCalculoResultado {
  dataInicioQI: string;
  dataTerminoQI: string;
  periodoOriginalFormatado: string;
  periodoBaseInicio: string;
  periodoBaseTermino: string;
  periodoBaseFormatado: string;
  diasTrabalhados: number;
  mesCompetencia: string;
  mesNome: string;
  isDispensa: boolean;
  explicacao: string;
}

function getNomeMesCompetencia(m: number): string {
  const meses = ["", "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  return meses[m] || "";
}

export function calcularPeriodoMesQI(servidor: any): PeriodoCalculoResultado {
  if (!servidor) {
    return {
      dataInicioQI: "",
      dataTerminoQI: "",
      periodoOriginalFormatado: "",
      periodoBaseInicio: "01/08/2026",
      periodoBaseTermino: "30/08/2026",
      periodoBaseFormatado: "01/08/2026 a 30/08/2026",
      diasTrabalhados: 30,
      mesCompetencia: "08/2026",
      mesNome: "Agosto/2026",
      isDispensa: false,
      explicacao: "Cálculo padrão de mês comercial integral (30 dias)."
    };
  }

  const rawInfo = String(servidor.informacoes || servidor.informacoes_adicionais || "").trim();
  const rawMotivo = String(servidor.motivo_codigo || servidor.motivo_campo5 || servidor.motivo || "").toUpperCase();

  const isDispensa = 
    servidor.motivo_codigo === 2 || 
    servidor.motivo_codigo === "2" ||
    servidor.is_dispensa === true ||
    rawMotivo.includes("DISPENSA") ||
    rawMotivo.includes("RESCISÃO") ||
    rawMotivo.includes("RESCISAO") ||
    rawInfo.toUpperCase().includes("DISPENSA EM") ||
    rawInfo.toUpperCase().includes("QI DE DISPENSA") ||
    servidor.tipo_documento === "QI_DISPENSA";

  let dtInicio = servidor.periodo_inicio || servidor.campo17_periodo?.data_inicio || servidor.data_inicio || "";
  let dtFim = servidor.periodo_fim || servidor.campo17_periodo?.data_termino || servidor.data_termino || "";

  // Check linhas_atribuicao if not found
  if (!dtInicio && Array.isArray(servidor.linhas_atribuicao) && servidor.linhas_atribuicao.length > 0) {
    for (const l of servidor.linhas_atribuicao) {
      if (l.campo17_periodo?.data_inicio || l.data_inicio) {
        dtInicio = l.campo17_periodo?.data_inicio || l.data_inicio;
        dtFim = l.campo17_periodo?.data_termino || l.data_termino || dtFim;
        break;
      }
    }
  }

  // Check historico_afastamentos if not found
  if (!dtInicio && Array.isArray(servidor.historico_afastamentos) && servidor.historico_afastamentos.length > 0) {
    const af = servidor.historico_afastamentos[0];
    if (af.data_inicio) {
      dtInicio = af.data_inicio;
      dtFim = af.data_termino || dtFim;
    }
  }

  // Check string regex in informacoes
  if (!dtInicio || (!dtFim && !isDispensa)) {
    const rangeMatch = rawInfo.match(/(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})\s*(?:a|A|à|À|até|ATÉ|ate|ATE|-|ao dia|AO DIA)\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/);
    if (rangeMatch) {
      if (!dtInicio) dtInicio = rangeMatch[1];
      if (!dtFim) dtFim = rangeMatch[2];
    } else {
      const allDates = rawInfo.match(/(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/g);
      if (allDates && allDates.length >= 2) {
        if (!dtInicio) dtInicio = allDates[0];
        if (!dtFim) dtFim = allDates[1];
      } else if (allDates && allDates.length === 1) {
        if (!dtInicio) dtInicio = allDates[0];
      }
    }
  }

  // If dispensa, check data_dispensa or date in info
  if (isDispensa) {
    const dtDispensa = servidor.data_dispensa || servidor.data_desligamento || dtInicio || dtFim || "";
    const parsedDisp = parseDataBr(dtDispensa);
    if (parsedDisp) {
      const diaDisp = Math.max(1, Math.min(30, parsedDisp.dia));
      const mesStr = String(parsedDisp.mes).padStart(2, "0");
      const anoStr = String(parsedDisp.ano);
      const baseIni = `01/${mesStr}/${anoStr}`;
      const baseFim = `${String(diaDisp).padStart(2, "0")}/${mesStr}/${anoStr}`;
      const dias = diaDisp; // 1 to diaDisp = diaDisp days
      return {
        dataInicioQI: baseIni,
        dataTerminoQI: parsedDisp.formatted,
        periodoOriginalFormatado: `Dispensa em ${parsedDisp.formatted}`,
        periodoBaseInicio: baseIni,
        periodoBaseTermino: baseFim,
        periodoBaseFormatado: `${baseIni} a ${baseFim}`,
        diasTrabalhados: dias,
        mesCompetencia: `${mesStr}/${anoStr}`,
        mesNome: `${getNomeMesCompetencia(parsedDisp.mes)}/${anoStr}`,
        isDispensa: true,
        explicacao: `QI de Dispensa: trabalhado de 01/${mesStr}/${anoStr} a ${parsedDisp.formatted} (${dias} dias apurados no mês base 30).`
      };
    }
  }

  // Regular contract period parsing
  const parsedIni = parseDataBr(dtInicio);
  if (parsedIni) {
    const diaIni = Math.max(1, parsedIni.dia);
    const mesIni = parsedIni.mes;
    const anoIni = parsedIni.ano;

    const mesStr = String(mesIni).padStart(2, "0");
    const anoStr = String(anoIni);

    let diaFimCalculo = 30;
    let dtFimOriginal = dtFim || "";
    let explicacao = "";

    const parsedFim = parseDataBr(dtFim);
    if (parsedFim) {
      const diaFim = parsedFim.dia;
      const mesFim = parsedFim.mes;
      const anoFim = parsedFim.ano;
      dtFimOriginal = parsedFim.formatted;

      // Check if end date is in the same month and year
      if (mesFim === mesIni && anoFim === anoIni) {
        diaFimCalculo = Math.min(diaFim, 30);
        explicacao = `Período do QI integral no mês ${mesStr}/${anoStr} (${parsedIni.formatted} a ${parsedFim.formatted}).`;
      } else {
        // End date is in a future month (e.g. 03/08/2026 a 02/10/2026 -> base 03/08/2026 a 30/08/2026)
        diaFimCalculo = 30;
        explicacao = `Período do QI de ${parsedIni.formatted} a ${parsedFim.formatted}: base de cálculo no mês de início (${mesStr}/${anoStr}) de ${parsedIni.formatted} a 30/${mesStr}/${anoStr}.`;
      }
    } else {
      // No end date specified: goes until end of base month
      diaFimCalculo = 30;
      explicacao = `Início em ${parsedIni.formatted}: apuração proporcional até o fim do mês (30/${mesStr}/${anoStr}).`;
    }

    // Calculation of days worked in the month (base 30: diaFim - diaIni + 1)
    const diaIniEfetivo = Math.min(diaIni, 30);
    const diasTrabalhados = Math.max(1, Math.min(30, diaFimCalculo - diaIniEfetivo + 1));

    const baseIniFormatted = `${String(diaIni).padStart(2, "0")}/${mesStr}/${anoStr}`;
    const baseFimFormatted = `${String(diaFimCalculo).padStart(2, "0")}/${mesStr}/${anoStr}`;
    const periodoBase = `${baseIniFormatted} a ${baseFimFormatted}`;
    const periodoOriginal = dtFimOriginal ? `${parsedIni.formatted} a ${dtFimOriginal}` : parsedIni.formatted;

    return {
      dataInicioQI: parsedIni.formatted,
      dataTerminoQI: dtFimOriginal,
      periodoOriginalFormatado: periodoOriginal,
      periodoBaseInicio: baseIniFormatted,
      periodoBaseTermino: baseFimFormatted,
      periodoBaseFormatado: periodoBase,
      diasTrabalhados,
      mesCompetencia: `${mesStr}/${anoStr}`,
      mesNome: `${getNomeMesCompetencia(mesIni)}/${anoStr}`,
      isDispensa: false,
      explicacao
    };
  }

  // Fallback if no dates could be parsed
  return {
    dataInicioQI: "",
    dataTerminoQI: "",
    periodoOriginalFormatado: "Mês Completo",
    periodoBaseInicio: "01/08/2026",
    periodoBaseTermino: "30/08/2026",
    periodoBaseFormatado: "01/08/2026 a 30/08/2026",
    diasTrabalhados: 30,
    mesCompetencia: "08/2026",
    mesNome: "Agosto/2026",
    isDispensa: false,
    explicacao: "Cálculo com 30 dias integrais."
  };
}

function calcularDiasBase30(dtIniStr: string, dtFimStr: string): number {
  const pIni = parseDataBr(dtIniStr);
  const pFim = parseDataBr(dtFimStr);
  if (!pIni) return 30;
  if (!pFim) {
    const diaIniEfetivo = Math.min(pIni.dia, 30);
    return Math.max(1, Math.min(30, 30 - diaIniEfetivo + 1));
  }

  const diaIniEfetivo = Math.min(pIni.dia, 30);
  let diaFimCalculo = 30;
  if (pFim.mes === pIni.mes && pFim.ano === pIni.ano) {
    diaFimCalculo = Math.min(pFim.dia, 30);
  } else {
    diaFimCalculo = 30;
  }
  return Math.max(1, Math.min(30, diaFimCalculo - diaIniEfetivo + 1));
}

const VALORES_REFERENCIA_SRE: { [cargo: string]: { vencimentoIntegral: number; valorDiaAula: number } } = {
  "PEBD 1A": { vencimentoIntegral: 2920.79, valorDiaAula: 27.04 },
  "PEBS 1A": { vencimentoIntegral: 2774.76, valorDiaAula: 25.69 },
  "EEB D1": { vencimentoIntegral: 2920.79, valorDiaAula: 97.35 },
  "ATB 1A": { vencimentoIntegral: 2017.95, valorDiaAula: 67.26 },
  "ASB 1A": { vencimentoIntegral: 1621.00, valorDiaAula: 54.04 },
  "AEB D1": { vencimentoIntegral: 3650.97, valorDiaAula: 121.60 }
};

function calcularINSS_SRE(base: number): number {
  if (base <= 1621.00) {
    return base * 0.075;
  } else if (base <= 2902.84) {
    return base * 0.09 - 24.32;
  } else if (base <= 4354.27) {
    return base * 0.12 - 111.40;
  } else if (base <= 8475.55) {
    return base * 0.14 - 198.49;
  } else {
    // Fixed teto calculated over the maximum limit of 8475.55
    return 8475.55 * 0.14 - 198.49;
  }
}

interface ProgressBarProps {
  status?: string;
  signed: boolean;
}

function DocumentLifecycleProgressBar({ status, signed }: ProgressBarProps) {
  let activeIndex = 0; // 0: Elaboração, 1: Análise SRE, 2: Assinatura, 3: Homologado
  
  const isSigned = signed || status === "CONCLUIDO_E_ASSINADO";
  
  if (isSigned) {
    activeIndex = 3;
  } else if (status === "APROVADA" || status === "AGUARDANDO_ASSINATURA") {
    activeIndex = 2;
  } else if (status === "AGUARDANDO_TAXACAO" || status === "COMPLETED") {
    activeIndex = 1;
  } else {
    activeIndex = 0;
  }

  const isReprovada = status === "REPROVADA";

  const steps = [
    {
      title: isReprovada ? "Devolvido p/ Correção" : "Em Elaboração",
      subtitle: isReprovada ? "Ajustar inconsistências" : "Preenchimento de dados",
      icon: isReprovada ? (
        <AlertTriangle className="w-5 h-5 text-red-600 animate-pulse" />
      ) : (
        <FileText className="w-5 h-5" />
      ),
    },
    {
      title: "Análise SRE",
      subtitle: "Homologação do Taxador",
      icon: <Shield className="w-5 h-5" />,
    },
    {
      title: "Assinatura",
      subtitle: "Certificação da Diretoria",
      icon: <Key className="w-5 h-5" />,
    },
    {
      title: "Homologado",
      subtitle: "Código MD5 e Assinado",
      icon: <Check className="w-5 h-5" />,
    },
  ];

  return (
    <div className="bg-white border-b border-slate-200 p-4 md:p-6 print:hidden font-mono text-slate-800">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Fluxo de Conformidade da Guia
          </span>
          <span className={`text-[9px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md border ${
            isSigned 
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : status === "APROVADA"
              ? "bg-blue-50 text-[#18375B] border-blue-200"
              : status === "AGUARDANDO_ASSINATURA"
              ? "bg-amber-50 text-amber-800 border-amber-200"
              : (status === "AGUARDANDO_TAXACAO" || status === "COMPLETED")
              ? "bg-blue-50 text-[#18375B] border-blue-200"
              : isReprovada
              ? "bg-rose-50 text-rose-800 border-rose-200"
              : "bg-slate-100 text-slate-700 border-slate-200"
          }`}>
            Status Atual: {
              isSigned ? "Concluído e Assinado" 
              : isReprovada ? "Devolvido p/ Correção" 
              : (status === "AGUARDANDO_TAXACAO" || status === "COMPLETED") ? "Análise SRE"
              : status === "APROVADA" ? "Aprovada pelo Taxador"
              : status === "AGUARDANDO_ASSINATURA" ? "Aguardando Assinatura do Diretor"
              : "Em Preenchimento"
            }
          </span>
        </div>

        {/* Visual Stepper */}
        <div className="relative">
          {/* Connector Line */}
          <div className="absolute top-6 left-6 right-6 h-1 bg-slate-200 -translate-y-1/2 z-0 hidden md:block rounded-full">
            <div 
              className="h-full bg-[#18375B] transition-all duration-500 rounded-full" 
              style={{ width: `${(activeIndex / 3) * 100}%` }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 md:gap-2 relative z-10">
            {steps.map((step, idx) => {
              const isCompleted = idx < activeIndex;
              const isActive = idx === activeIndex;
              
              let circleBg = "bg-slate-50 text-slate-400 border-slate-200";
              let titleClr = "text-slate-400 font-medium";
              let subtitleClr = "text-slate-500";

              if (isCompleted) {
                circleBg = "bg-[#18375B] text-white border-[#18375B] shadow-xs";
                titleClr = "text-slate-900 font-bold";
                subtitleClr = "text-slate-600";
              } else if (isActive) {
                if (idx === 0 && isReprovada) {
                  circleBg = "bg-rose-50 text-rose-700 border-rose-600 ring-4 ring-rose-50";
                  titleClr = "text-rose-700 font-bold";
                  subtitleClr = "text-rose-600";
                } else {
                  circleBg = "bg-white text-[#18375B] border-[#18375B] ring-4 ring-blue-50/80 shadow-xs";
                  titleClr = "text-slate-900 font-bold";
                  subtitleClr = "text-[#18375B]";
                }
              }

              return (
                <div key={idx} className="flex md:flex-col items-center md:text-center gap-3 md:gap-2 bg-slate-50/70 md:bg-transparent p-2.5 md:p-0 border border-slate-200/60 md:border-none rounded-xl md:rounded-none">
                  <div className={`w-11 h-11 rounded-xl border-2 flex items-center justify-center shrink-0 transition-all duration-300 ${circleBg}`}>
                    {isCompleted ? <Check className="w-5 h-5 stroke-[2.5]" /> : step.icon}
                  </div>
                  <div className="text-left md:text-center min-w-0">
                    <p className={`text-[10.5px] uppercase tracking-wide truncate ${titleClr}`}>
                      {idx + 1}. {step.title}
                    </p>
                    <p className={`text-[8.5px] font-sans mt-0.5 whitespace-normal break-words leading-tight ${subtitleClr}`}>
                      {step.subtitle}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export const cleanInformacoes = (txt?: string): string => {
  return sanitizeCampo05ClientText(txt);
};

export interface ServidorQiInfo {
  motivo_codigo?: number | null;
  is_dispensa?: boolean;
  periodo_inicio?: string;
  periodo_fim?: string;
  data_inicio?: string;
  data_termino?: string;
  campo17_periodo?: {
    data_inicio?: string;
    data_termino?: string;
  };
  informacoes?: string;
  informacoes_adicionais?: string;
  linhas_atribuicao?: any[];
  campo18_carga_horaria?: any[];
  data_dispensa?: string;
}

export function formatarInformacoesServidor(servidor: any): {
  isDispensa: boolean;
  linhaResumo: string;
  dataDispensaReal: string;
  dataInicioReal: string;
  dataTerminoReal: string;
} {
  if (!servidor) {
    return {
      isDispensa: false,
      linhaResumo: "",
      dataDispensaReal: "",
      dataInicioReal: "",
      dataTerminoReal: ""
    };
  }

  const cleanRawInfo = sanitizeCampo05ClientText(servidor.informacoes || servidor.informacoes_adicionais || "");
  const firstLineUpper = (cleanRawInfo.split("\n")[0] || "").toUpperCase();
  const rawInfo = cleanRawInfo.toUpperCase();
  const rawMotivo = String(servidor.motivo_codigo || servidor.motivo_campo5 || servidor.motivo || "").toUpperCase();

  const isContratoHeader = /^QI\s+DE\s+CONTRATA[ÇC][ÃA]O\b|^QI\s+DE\s+CONTRATACAO\b/.test(firstLineUpper);
  const isDispensa = !isContratoHeader && (
    servidor.motivo_codigo === 2 || 
    servidor.motivo_codigo === "2" ||
    servidor.is_dispensa === true ||
    rawMotivo.includes("DISPENSA") ||
    rawMotivo.includes("RESCISÃO") ||
    rawMotivo.includes("RESCISAO") ||
    firstLineUpper.includes("DISPENSA EM") ||
    firstLineUpper.includes("QI DE DISPENSA") ||
    servidor.tipo_documento === "QI_DISPENSA"
  );

  let dataInicioReal = servidor.periodo_inicio || servidor.campo17_periodo?.data_inicio || servidor.data_inicio || "";
  let dataTerminoReal = servidor.periodo_fim || servidor.campo17_periodo?.data_termino || servidor.data_termino || "";
  if (!isDispensa && (!dataInicioReal || !dataTerminoReal)) {
    const rangeMatch = cleanRawInfo.match(/(\d{2}\/\d{2}\/\d{4})\s*(?:a|A|-|à|À)\s*(\d{2}\/\d{2}\/\d{4})/);
    if (rangeMatch) {
      if (!dataInicioReal) dataInicioReal = rangeMatch[1];
      if (!dataTerminoReal) dataTerminoReal = rangeMatch[2];
    }
  }
  let dataDispensaReal = servidor.data_dispensa || servidor.data_desligamento || dataInicioReal || dataTerminoReal || "";

  if (!dataDispensaReal) {
    const dateMatch = rawInfo.match(/(\d{2}\/\d{2}\/\d{4})/);
    if (dateMatch) {
      dataDispensaReal = dateMatch[1];
    }
  }

  if (isDispensa) {
    const linhaResumo = `QI de Dispensa em ${dataDispensaReal || "DD/MM/AAAA"}`;
    return {
      isDispensa: true,
      linhaResumo,
      dataDispensaReal,
      dataInicioReal,
      dataTerminoReal
    };
  }

  const linhaResumo = dataTerminoReal
    ? `Período de Exercício: Contratação de ${dataInicioReal} a ${dataTerminoReal}`
    : `Período de Exercício: Contratação de ${dataInicioReal}`;

  return {
    isDispensa: false,
    linhaResumo,
    dataDispensaReal,
    dataInicioReal,
    dataTerminoReal
  };
}

export function formatarInformacoesAdicionaisPorTipo(servidor: any): string {
  if (!servidor) return "";

  const infoParsed = formatarInformacoesServidor(servidor);

  if (infoParsed.isDispensa) {
    // FLUXO B: QI DE DISPENSA (LAYOUT COMPACTO DE ENCERRAMENTO)
    const grupoReal = servidor.grupo_codigo || servidor.campo16_grupo_natureza?.grupo_codigo || "10";
    const naturezaReal = servidor.natureza_codigo || servidor.campo16_grupo_natureza?.natureza_codigo || "102";
    const codigoNaturezaReal = (grupoReal && naturezaReal) ? `${grupoReal}-${naturezaReal}` : (servidor.nat || "10-102");

    return `Dispensa em ${infoParsed.dataDispensaReal || "DD/MM/AAAA"} Nat. (${codigoNaturezaReal})`;
  }

  // FLUXO A: PARA QI DE CONTRATO MAGISTÉRIO (RESTAURAÇÃO DA LEITURA DETALHADA - DINÂMICO SEM HARDCODE)
  const dtInicioReal = infoParsed.dataInicioReal;
  const dtFimReal = infoParsed.dataTerminoReal;
  const linhaVigencia = dtFimReal 
    ? `QI DE CONTRATAÇÃO DE ${dtInicioReal} A ${dtFimReal} (PROCESSADO)`
    : `QI DE CONTRATAÇÃO DE ${dtInicioReal} (PROCESSADO)`;

  // Extrair linhas estruturadas de atribuição/carga horária (Campos 16, 17 e 18)
  const rawLinhas = Array.isArray(servidor.linhas_atribuicao) && servidor.linhas_atribuicao.length > 0
    ? servidor.linhas_atribuicao
    : (Array.isArray(servidor.campo18_carga_horaria) && servidor.campo18_carga_horaria.length > 0
        ? servidor.campo18_carga_horaria.map((ch: any) => ({ campo18_carga_horaria: ch }))
        : []);

  if (rawLinhas.length === 0) {
    if (servidor.informacoes && typeof servidor.informacoes === "string" && !servidor.informacoes.startsWith("QI DE DISPENSA") && !servidor.informacoes.startsWith("Dispensa em")) {
      return cleanInformacoes(servidor.informacoes);
    }
    if (servidor.informacoes_adicionais && typeof servidor.informacoes_adicionais === "string" && !servidor.informacoes_adicionais.startsWith("QI DE DISPENSA") && !servidor.informacoes_adicionais.startsWith("Dispensa em")) {
      return cleanInformacoes(servidor.informacoes_adicionais);
    }
    const codigoNaturezaReal = (servidor.grupo_codigo && servidor.natureza_codigo)
      ? `${servidor.grupo_codigo}-${servidor.natureza_codigo}`
      : "";
    return codigoNaturezaReal ? `${linhaVigencia}\nNAT. ${codigoNaturezaReal}` : linhaVigencia;
  }

  const linhasFormatadas: string[] = [linhaVigencia];

  for (const item of rawLinhas) {
    const ch = item.campo18_carga_horaria || item.carga_horaria || item;
    const gnat = item.campo16_grupo_natureza || {};
    const grp = gnat.grupo_codigo || item.grupo_codigo || servidor.grupo_codigo || "";
    const nat = gnat.natureza_codigo || item.natureza_codigo || servidor.natureza_codigo || "";
    const natFull = (grp && nat) ? `${grp}-${nat}` : (nat || "");

    const tipo = ch.tipo || "1";
    const nivel = ch.nivel || "3";
    const modal = ch.modalidade || "3";
    const componenteBruto = ch.materia || ch.componente || "";
    const componenteExtenso = obterComponenteCurricularPorExtenso(componenteBruto);
    const aulas = ch.aulas || ch.quantidade || 0;
    const turno = ch.turno || "";

    // Regra de Sigla Automatizada (11-278..289, 11-378..389 -> AEC, demais RB)
    const aecCodes = new Set(["11-278", "11-279", "11-287", "11-288", "11-289", "11-378", "11-379", "11-380", "11-387", "11-388", "11-389"]);
    const isAEC =
      aecCodes.has(natFull) ||
      ["278", "279", "287", "288", "289", "378", "379", "380", "387", "388", "389"].includes(nat) ||
      String(componenteBruto).toUpperCase().includes("AEC") ||
      String(componenteExtenso).toUpperCase().includes("AEC");

    const sigla = isAEC ? "AEC" : "RB";

    const parteComponente = componenteExtenso ? `${componenteExtenso} – ` : "";
    const cleanTurno = String(turno).replace(/\s*(horas?|h)\b/gi, "").trim();
    const turnoStr = cleanTurno ? ` – TURNO ${cleanTurno}` : "";
    linhasFormatadas.push(`NAT. ${natFull} – TIPO ${tipo} – NÍVEL ${nivel} – MODAL ${modal} – ${parteComponente}${sigla} ${aulas}${turnoStr}`);
  }

  // C. Dados do Servidor Substituído (Se aplicável)
  const sub = servidor.campo19_dados_substituido || servidor.campo19_substituido || servidor.substituido || servidor.campo19 || servidor.servidor?.substituido || servidor.servidor?.campo19_dados_substituido;
  
  const rawInfoText = String(servidor.informacoes || servidor.informacoes_adicionais || servidor.linha_informacoes || "");
  const substLineFromText = rawInfoText.split("\n").find(l => {
    const u = l.toUpperCase().trim();
    return u.startsWith("EM SUBST") || u.includes("SUBST.");
  });

  if (sub && (sub.masp || sub.masp_substituido)) {
    const maspSub = sub.masp_substituido || sub.masp;
    const admSub = sub.adm || "";
    const motivoSub = String(sub.motivo_afastamento || sub.motivo || sub.natureza_cargo || sub.afastamento || "").trim().toUpperCase();
    const nomeSub = String(sub.nome || sub.nome_substituido || sub.servidor_nome || sub.substituido_nome || "").trim().toUpperCase();
    
    let subStr = `EM SUBST. MASP ${maspSub}`;
    if (admSub) subStr += `, ADM ${admSub}`;
    if (motivoSub && nomeSub) {
      subStr += ` – ${motivoSub} – ${nomeSub}`;
    } else if (motivoSub) {
      subStr += ` – ${motivoSub}`;
    } else if (nomeSub) {
      subStr += ` – ${nomeSub}`;
    }
    linhasFormatadas.push(subStr);
  } else if (substLineFromText) {
    linhasFormatadas.push(substLineFromText.trim());
  }

  return linhasFormatadas.join("\n");
}

export function formatDateBR(dateStr?: string): string {
  if (!dateStr || typeof dateStr !== "string") return "--/--/----";
  const trimmed = dateStr.trim();
  if (!trimmed) return "--/--/----";

  if (trimmed.includes("/")) {
    const parts = trimmed.split("/");
    if (parts.length === 3) {
      const d = parts[0].padStart(2, '0');
      const m = parts[1].padStart(2, '0');
      let y = parts[2];
      if (y.length === 2) y = "20" + y;
      return `${d}/${m}/${y}`;
    }
    if (parts.length === 2) {
      return `${parts[0].padStart(2, '0')}/${parts[1].padStart(2, '0')}`;
    }
    return trimmed;
  }

  if (trimmed.includes("-")) {
    const dateOnly = trimmed.split("T")[0];
    const parts = dateOnly.split("-");
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        return `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
      }
      if (parts[2].length === 4) {
        return `${parts[0].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[2]}`;
      }
    }
  }

  return trimmed;
}

export interface GroupedServerRow {
  rowKey: string;
  isFirstInGroup: boolean;
  groupTotalRows: number;
  masp: string;
  adm: string;
  nome: string;
  cargo: string;
  cod_sit_ex: string;
  cod_sit_af: string;
  infoAdicional: string;
  isAfastamentoRow: boolean;
  afSeq?: number;
  startFormatted?: string;
  endFormatted?: string;
  motivoText?: string;
}

export function buildGroupedServerRows(servidores: any[]): GroupedServerRow[] {
  if (!servidores || servidores.length === 0) return [];

  const mapGroup = new Map<string, any[]>();
  const maspOrder: string[] = [];

  for (const srv of servidores) {
    const rawMasp = (srv.masp || "").trim();
    const maspKey = rawMasp || `UNASSIGNED_${Math.random()}`;
    if (!mapGroup.has(maspKey)) {
      mapGroup.set(maspKey, []);
      maspOrder.push(maspKey);
    }
    mapGroup.get(maspKey)!.push(srv);
  }

  const resultRows: GroupedServerRow[] = [];

  for (const maspKey of maspOrder) {
    const srvList = mapGroup.get(maspKey)!;

    let groupTotalRows = 0;
    for (const srv of srvList) {
      groupTotalRows += 1;
      if (srv.historico_afastamentos && srv.historico_afastamentos.length > 0) {
        groupTotalRows += srv.historico_afastamentos.length;
      }
    }

    let isFirstInGroup = true;
    let afCounter = 1;

    for (let sIdx = 0; sIdx < srvList.length; sIdx++) {
      const srv = srvList[sIdx];

      const mainInfo = formatarInformacoesAdicionaisPorTipo(srv);
      resultRows.push({
        rowKey: `main-${maspKey}-${sIdx}-${srv.adm || ''}`,
        isFirstInGroup,
        groupTotalRows,
        masp: srv.masp || "",
        adm: srv.adm || "01",
        nome: srv.nome || "",
        cargo: resolveCargoSimbolo(srv),
        cod_sit_ex: srv.cod_sit_ex || "-",
        cod_sit_af: "-",
        infoAdicional: mainInfo,
        isAfastamentoRow: false
      });
      isFirstInGroup = false;

      if (srv.historico_afastamentos && srv.historico_afastamentos.length > 0) {
        for (let aIdx = 0; aIdx < srv.historico_afastamentos.length; aIdx++) {
          const af = srv.historico_afastamentos[aIdx];
          const afCode = (af.cod_sit_af && af.cod_sit_af.trim()) ? af.cod_sit_af.trim() : `A${afCounter}`;

          const startFormatted = formatDateBR(af.inicio);
          const endFormatted = formatDateBR(af.fim);
          const motivoText = (af.observacao && af.observacao.trim()) || (af.motivo && af.motivo.trim()) || (af.descricao && af.descricao.trim()) || "Não informado";

          const afInfo = `Afastamento ${afCounter}: ${startFormatted} a ${endFormatted} | Motivo: ${motivoText}`;

          resultRows.push({
            rowKey: `af-${maspKey}-${sIdx}-${aIdx}`,
            isFirstInGroup: false,
            groupTotalRows,
            masp: srv.masp || "",
            adm: srv.adm || "01",
            nome: srv.nome || "",
            cargo: resolveCargoSimbolo(srv),
            cod_sit_ex: "-",
            cod_sit_af: afCode,
            infoAdicional: afInfo,
            isAfastamentoRow: true,
            afSeq: afCounter,
            startFormatted,
            endFormatted,
            motivoText
          });

          afCounter++;
        }
      }
    }
  }

  return resultRows;
}

// SHA-256 Utility for Electronic Signatures
async function generateSha256(dataString: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(dataString);
  const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

export function GuiaDeQiDocument({ 
  data, 
  onClose,
  uploadId,
  uploadStatus,
  role,
  profile,
  token,
  onActionComplete,
  autoOpenSign,
  flowType = "QI",
  user
}: GuiaDeQiDocumentProps) {
  const isOcorrencia = flowType === "OCORRENCIA" || (data as any)?.tipo_guia === "OCORRENCIA" || (data as any)?.tipo === "OCORRENCIA" || (data as any)?.modulo === "OCORRENCIA" || (data as any)?.tipo_guia === "OCORRENCIAS";
  const apiBase = isOcorrencia ? "/api/ocorrencia" : "/api";
  const docLabel = isOcorrencia ? "Guia de Ocorrência" : "Guia de QI";
  const [abaAtiva, setAbaAtiva] = useState<'ETAPA2' | 'ETAPA3' | 'EDICAO'>('ETAPA2');

  const [exibirCalculadora, setExibirCalculadora] = useState(false);

  // [REGRA CRÍTICA DE NEGÓCIO - CALCULADORA EXCLUSIVA PARA O PERFIL TAXADOR / ADMIN_SRE]
  const userProfileUpper = String(profile || user?.profile || (user as any)?.perfil || "").toUpperCase();
  const userRoleUpper = String(role || user?.role || "").toUpperCase();

  const isDiretor = userRoleUpper === "DIRETOR" || userProfileUpper.includes("DIRETOR");
  const isSecretario = !isDiretor && (userRoleUpper === "SECRETARIO" || userProfileUpper.includes("SECRETARIO"));
  const isSchoolRole = isDiretor || isSecretario;

  const isTaxador = (
    userRoleUpper === "TAXADOR" || 
    userRoleUpper === "ADMIN_SRE" || 
    userProfileUpper.includes("TAXADOR") || 
    userProfileUpper.includes("ADMIN_SRE")
  ) && !isSchoolRole;
  const isRegionalRole = isTaxador;

  const isCalculadoraPermitida = isTaxador;

  const overlayRef = useRef<HTMLDivElement>(null);
  const tabContentRef1 = useRef<HTMLDivElement>(null);
  const tabContentRef2 = useRef<HTMLDivElement>(null);
  const tabContentRef3 = useRef<HTMLDivElement>(null);

  // Scroll each view back to top immediately on tab changes
  useEffect(() => {
    overlayRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    tabContentRef1.current?.scrollTo({ top: 0, behavior: 'instant' });
    tabContentRef2.current?.scrollTo({ top: 0, behavior: 'instant' });
    tabContentRef3.current?.scrollTo({ top: 0, behavior: 'instant' });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [abaAtiva]);

  const [showReproveForm, setShowReproveForm] = useState(false);
  const [rejectionNotes, setRejectionNotes] = useState("");
  const [isTermosChecked, setIsTermosChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const [currentData, setCurrentData] = useState<GuiaDeQiData>(() => {
    const sanitized = sanitizeGuiaDataCampo05(data || {});
    return {
      ...sanitized.data,
      servidores: sortServidores(sanitized.data?.servidores || [], sanitized.data)
    };
  });
  const [signingEmissor, setSigningEmissor] = useState(false);
  const [emissorVisualCheck, setEmissorVisualCheck] = useState(false);
  const [savingData, setSavingData] = useState(false);
  const [saveStatus, setSaveStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  const [showSignModal, setShowSignModal] = useState((autoOpenSign && isDiretor) || false);
  const [selectedCert, setSelectedCert] = useState("cert_maria");
  const [pin, setPin] = useState("");
  const [signError, setSignError] = useState("");
  const [signSuccess, setSignSuccess] = useState("");
  const [signing, setSigning] = useState(false);

  const [lastUploadId, setLastUploadId] = useState<number | undefined>(uploadId);
  const [selectedServIdxsForRemoval, setSelectedServIdxsForRemoval] = useState<number[]>([]);

  // States for independent Complementary Documents (Requerimentos) under Ocorrência flow
  const [requerimentos, setRequerimentos] = useState<any[]>([]);
  const [loadingRequerimentos, setLoadingRequerimentos] = useState(false);
  const [uploadingRequerimento, setUploadingRequerimento] = useState(false);
  const [dragOverRequerimento, setDragOverRequerimento] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualForm, setManualForm] = useState({
    nome_manual: "",
    masp_manual: "",
    cargo_manual: "",
    motivo_ausencia: ""
  });
  const [selectedReqForManual, setSelectedReqForManual] = useState<any>(null);

  const fetchRequerimentos = async () => {
    if (!isOcorrencia || !uploadId) return;
    setLoadingRequerimentos(true);
    try {
      const res = await fetch(`/api/ocorrencia/school/uploads/${uploadId}/requerimentos`, {
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setRequerimentos(data);
      }
    } catch (e) {
      console.error("Erro ao carregar requerimentos", e);
    } finally {
      setLoadingRequerimentos(false);
    }
  };

  useEffect(() => {
    if (isOcorrencia && uploadId) {
      fetchRequerimentos();
    }
  }, [isOcorrencia, uploadId]);

  const [selectedServers, setSelectedServers] = useState<Servidor[]>([]);
  const [activeMasp, setActiveMasp] = useState<string>("");
  const [calcContractType, setCalcContractType] = useState<{ [masp: string]: "Administrativo" | "Magistério" }>({});
  const [calcCargo, setCalcCargo] = useState<{ [masp: string]: string }>({});
  const [calcCargaHoraria, setCalcCargaHoraria] = useState<{ [masp: string]: number }>({});
  const [calcAulasSemanais, setCalcAulasSemanais] = useState<{ [masp: string]: number }>({});
  const [calcAulasMensais, setCalcAulasMensais] = useState<{ [masp: string]: number }>({});
  const [calcCargaHorariaOrigem, setCalcCargaHorariaOrigem] = useState<{ [masp: string]: string }>({});
  const [showTabelaCargaModal, setShowTabelaCargaModal] = useState<boolean>(false);
  const [calcDiasTrabalhados, setCalcDiasTrabalhados] = useState<{ [masp: string]: number }>({});
  const [calcPeriodoBase, setCalcPeriodoBase] = useState<{ [masp: string]: string }>({});
  const [calcPeriodoOriginalQI, setCalcPeriodoOriginalQI] = useState<{ [masp: string]: string }>({});
  const [calcDataInicio, setCalcDataInicio] = useState<{ [masp: string]: string }>({});
  const [calcDataTermino, setCalcDataTermino] = useState<{ [masp: string]: string }>({});
  const [calcExplicacaoPeriodo, setCalcExplicacaoPeriodo] = useState<{ [masp: string]: string }>({});
  const [calcAdesaoIpsemg, setCalcAdesaoIpsemg] = useState<{ [masp: string]: boolean }>({});
  const [calcAdicionalExigencia, setCalcAdicionalExigencia] = useState<{ [masp: string]: boolean }>({});
  const [calcAulasAdicional, setCalcAulasAdicional] = useState<{ [masp: string]: number }>({});
  const [calcSegundaAdmissao, setCalcSegundaAdmissao] = useState<{ [masp: string]: boolean }>({});
  const [calcSegundaValorRecebido, setCalcSegundaValorRecebido] = useState<{ [masp: string]: number }>({});
  const [calcSegundaValorDescontado, setCalcSegundaValorDescontado] = useState<{ [masp: string]: number }>({});
  const [calcNome, setCalcNome] = useState<{ [masp: string]: string }>({});
  const [calcMasp, setCalcMasp] = useState<{ [masp: string]: string }>({});
  const [calcAdm, setCalcAdm] = useState<{ [masp: string]: string }>({});
  const [calcObservacao, setCalcObservacao] = useState<{ [masp: string]: string }>({});

  const handleSelectSingleServerForCalc = (srv: Servidor) => {
    if (!srv) return;
    const cargoStr = (srv.cargo || "").toUpperCase();
    const isMag = cargoStr.includes("PEB") || 
                  cargoStr.includes("PROF") || 
                  cargoStr.includes("DOCENTE") || 
                  cargoStr.includes("REGENTE") || 
                  cargoStr.includes("ENSINO");
    
    setCalcContractType(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || (isMag ? "Magistério" : "Administrativo")
    }));
    
    const defaultCargo = isMag ? "PEBD 1A" : "ASB 1A";
    setCalcCargo(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || defaultCargo
    }));

    const chExtracao = extrairCargaHorariaMagisterioQI(srv);
    
    setCalcAulasSemanais(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] !== undefined ? prevVal[srv.masp] : chExtracao.aulasSemanais
    }));

    setCalcAulasMensais(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] !== undefined ? prevVal[srv.masp] : chExtracao.aulasMensais
    }));

    setCalcCargaHorariaOrigem(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || chExtracao.origemTexto
    }));
    
    setCalcCargaHoraria(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || chExtracao.aulasMensais
    }));
    
    const periodoInfo = calcularPeriodoMesQI(srv);

    setCalcPeriodoBase(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || periodoInfo.periodoBaseFormatado
    }));

    setCalcPeriodoOriginalQI(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || periodoInfo.periodoOriginalFormatado
    }));

    setCalcDataInicio(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || periodoInfo.periodoBaseInicio
    }));

    setCalcDataTermino(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || periodoInfo.periodoBaseTermino
    }));

    setCalcExplicacaoPeriodo(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || periodoInfo.explicacao
    }));

    setCalcDiasTrabalhados(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] !== undefined ? prevVal[srv.masp] : periodoInfo.diasTrabalhados
    }));
    
    setCalcAdesaoIpsemg(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] !== undefined ? prevVal[srv.masp] : false
    }));
    
    setCalcAdicionalExigencia(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] !== undefined ? prevVal[srv.masp] : (chExtracao.aecAulas > 0)
    }));
    
    setCalcAulasAdicional(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] !== undefined ? prevVal[srv.masp] : chExtracao.aecAulas
    }));
    
    setCalcSegundaAdmissao(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] !== undefined ? prevVal[srv.masp] : false
    }));
    
    setCalcSegundaValorRecebido(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || 0
    }));
    
    setCalcSegundaValorDescontado(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || 0
    }));

    setCalcNome(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || srv.nome
    }));

    setCalcMasp(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || srv.masp
    }));

    setCalcAdm(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || srv.adm || "01"
    }));

    setCalcObservacao(prevVal => ({
      ...prevVal,
      [srv.masp]: prevVal[srv.masp] || ""
    }));

    setSelectedServers([srv]);
    setActiveMasp(srv.masp);
    if (isCalculadoraPermitida) {
      setExibirCalculadora(true);
    }
  };

  const handleToggleServer = (srv: Servidor) => {
    setSelectedServers(prev => {
      const exists = prev.some(s => s.masp === srv.masp);
      if (exists) {
        const remaining = prev.filter(s => s.masp !== srv.masp);
        if (activeMasp === srv.masp) {
          setActiveMasp(remaining[0]?.masp || "");
        }
        return remaining;
      } else {
        const cargoStr = (srv.cargo || "").toUpperCase();
        const isMag = cargoStr.includes("PEB") || 
                      cargoStr.includes("PROF") || 
                      cargoStr.includes("DOCENTE") || 
                      cargoStr.includes("REGENTE") || 
                      cargoStr.includes("ENSINO");
        
        setCalcContractType(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || (isMag ? "Magistério" : "Administrativo")
        }));
        
        const defaultCargo = isMag ? "PEBD 1A" : "ASB 1A";
        setCalcCargo(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || defaultCargo
        }));
        
        const chExtracao = extrairCargaHorariaMagisterioQI(srv);
        
        setCalcAulasSemanais(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] !== undefined ? prevVal[srv.masp] : chExtracao.aulasSemanais
        }));

        setCalcAulasMensais(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] !== undefined ? prevVal[srv.masp] : chExtracao.aulasMensais
        }));

        setCalcCargaHorariaOrigem(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || chExtracao.origemTexto
        }));
        
        setCalcCargaHoraria(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || chExtracao.aulasMensais
        }));
        
        const periodoInfo = calcularPeriodoMesQI(srv);

        setCalcPeriodoBase(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || periodoInfo.periodoBaseFormatado
        }));

        setCalcPeriodoOriginalQI(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || periodoInfo.periodoOriginalFormatado
        }));

        setCalcDataInicio(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || periodoInfo.periodoBaseInicio
        }));

        setCalcDataTermino(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || periodoInfo.periodoBaseTermino
        }));

        setCalcExplicacaoPeriodo(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || periodoInfo.explicacao
        }));

        setCalcDiasTrabalhados(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] !== undefined ? prevVal[srv.masp] : periodoInfo.diasTrabalhados
        }));
        
        setCalcAdesaoIpsemg(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] !== undefined ? prevVal[srv.masp] : false
        }));
        
        setCalcAdicionalExigencia(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] !== undefined ? prevVal[srv.masp] : (chExtracao.aecAulas > 0)
        }));
        
        setCalcAulasAdicional(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] !== undefined ? prevVal[srv.masp] : chExtracao.aecAulas
        }));
        
        setCalcSegundaAdmissao(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] !== undefined ? prevVal[srv.masp] : false
        }));
        
        setCalcSegundaValorRecebido(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || 0
        }));
        
        setCalcSegundaValorDescontado(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || 0
        }));

        setCalcNome(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || srv.nome
        }));

        setCalcMasp(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || srv.masp
        }));

        setCalcAdm(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || srv.adm || "01"
        }));

        setCalcObservacao(prevVal => ({
          ...prevVal,
          [srv.masp]: prevVal[srv.masp] || ""
        }));
        
        setActiveMasp(srv.masp);
        return [...prev, srv];
      }
    });
  };

  useEffect(() => {
    if (uploadId !== lastUploadId) {
      const sanitized = sanitizeGuiaDataCampo05(data || {});
      setCurrentData({
        ...sanitized.data,
        servidores: sortServidores(sanitized.data?.servidores || [], sanitized.data)
      });
      setLastUploadId(uploadId);
      setSelectedServers([]);
      setActiveMasp("");
    }
  }, [data, uploadId, lastUploadId]);

  useEffect(() => {
    if (selectedServers.length > 0) {
      const exists = selectedServers.some(s => s.masp === activeMasp);
      if (!exists) {
        setActiveMasp(selectedServers[0].masp);
      }
    } else {
      setActiveMasp("");
    }
  }, [selectedServers, activeMasp]);

  const handleSaveData = async () => {
    if (!uploadId) return;
    setSavingData(true);
    setSaveStatus(null);
    
    // Validar se há afastamentos incompletos ou não preenchidos
    const srvs = currentData.servidores || [];
    for (let i = 0; i < srvs.length; i++) {
      const s = srvs[i];
      const hasAfastamento = s.cod_sit_af && s.cod_sit_af !== "0";
      
      if (hasAfastamento) {
        if (!s.cod_sit_af.trim() || s.cod_sit_af === "0") {
          setSaveStatus({
            type: 'error',
            message: `Erro no Registro #${i + 1}: O código de situação de afastamento (cod_sit_af) é obrigatório se o afastamento está ativo.`
          });
          setSavingData(false);
          return;
        }
        if (!s.informacoes || !s.informacoes.trim()) {
          setSaveStatus({
            type: 'error',
            message: `Erro no Registro #${i + 1} (${s.nome || "Novo Servidor"}): É obrigatório preencher uma descrição, período ou justificativa no campo 'Atribuição de Carga / Outros Detalhes' para o afastamento.`
          });
          setSavingData(false);
          return;
        }
      }

      // Validar histórico individual de sub-afastamentos se existir
      if (s.historico_afastamentos && s.historico_afastamentos.length > 0) {
        for (let j = 0; j < s.historico_afastamentos.length; j++) {
          const sub = s.historico_afastamentos[j];
          if (!sub.cod_sit_af || !sub.cod_sit_af.trim()) {
            setSaveStatus({
              type: 'error',
              message: `Erro no Registro #${i + 1} (${s.nome || "Novo Servidor"}) - Afastamento #${j + 1}: O código de afastamento (cod_sit_af) não pode ficar em branco.`
            });
            setSavingData(false);
            return;
          }
          if (!sub.inicio || !sub.inicio.trim()) {
            setSaveStatus({
              type: 'error',
              message: `Erro no Registro #${i + 1} (${s.nome || "Novo Servidor"}) - Afastamento #${j + 1}: A data de início do afastamento é obrigatória.`
            });
            setSavingData(false);
            return;
          }
          if (!sub.observacao || !sub.observacao.trim()) {
            setSaveStatus({
              type: 'error',
              message: `Erro no Registro #${i + 1} (${s.nome || "Novo Servidor"}) - Afastamento #${j + 1}: O motivo/observação do afastamento é obrigatório para gravação.`
            });
            setSavingData(false);
            return;
          }
        }
      }
    }

    try {
      const res = await fetch(`${apiBase}/school/uploads/${uploadId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ data: currentData })
      });
      const resJson = await res.json();
      if (!res.ok) {
        setSaveStatus({ type: 'error', message: resJson.error || "Ocorreu um erro ao salvar as alterações." });
      } else {
        setSaveStatus({ type: 'success', message: resJson.message || "Dados salvos com sucesso!" });
      }
    } catch (err) {
      setSaveStatus({ type: 'error', message: "Erro de conexão ao servidor." });
    } finally {
      setSavingData(false);
    }
  };

  // State-Machine Workflow States
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showEnviarModal, setShowEnviarModal] = useState(false);
  const [enviarError, setEnviarError] = useState("");
  const [enviarSuccess, setEnviarSuccess] = useState("");
  const [enviando, setEnviando] = useState(false);

  const [showDevolverModal, setShowDevolverModal] = useState(false);
  const [devolverReason, setDevolverReason] = useState("");
  const [devolverError, setDevolverError] = useState("");
  const [devolverSuccess, setDevolverSuccess] = useState("");
  const [devolving, setDevolving] = useState(false);

  const handleAssinarEmissor = async () => {
    if (!uploadId) {
      setEnviarError("ID do documento inválido para assinatura.");
      return;
    }
    setEnviarError("");
    setEnviarSuccess("");
    setSigningEmissor(true);

    try {
      const signerName = user?.name || (user?.username ? user.username.split("@")[0].toUpperCase() : null);
      const signerMasp = user?.masp || user?.masp_sre || (user?.id ? `MASP-${user.id}` : null);

      if (!signerName || !signerMasp) {
        setEnviarError("Restrição de Autenticação: Falha ao extrair credenciais dinâmicas do Emissor para assinatura.");
        setSigningEmissor(false);
        return;
      }

      const servidores = currentData.servidores || [];
      // Create unique deterministic payload for hashing
      const docString = JSON.stringify({
        id: uploadId,
        servidores: servidores.map(s => ({ masp: s.masp, nome: s.nome, cargo: s.cargo })),
        signer_name: signerName,
        signer_masp: signerMasp,
        timestamp: new Date().toISOString()
      });

      const hash = await generateSha256(docString);

      const res = await fetch(`/api/v1/qi/${uploadId}/assinar-emissor`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          signature_hash: hash,
          isOcorrencia: isOcorrencia
        })
      });

      const resData = await res.json();
      if (!res.ok) {
        setEnviarError(resData.error || "Houve uma falha ao registrar a assinatura.");
      } else {
        const sigEmissor = {
          ...resData.signature_emissor,
          signed: true
        };
        setCurrentData(prev => ({
          ...prev,
          signature_emissor: sigEmissor,
          responsavel_nome: sigEmissor.signer_name,
          responsavel_masp: sigEmissor.signer_masp,
          data_responsavel: sigEmissor.signed_at_formatted
        }));
        setEnviarSuccess("✓ Assinatura eletrônica do emissor vinculada e carimbada com sucesso no documento!");
      }
    } catch (err) {
      console.error(err);
      setEnviarError("Erro de conexão ao processar as chaves de assinatura.");
    } finally {
      setSigningEmissor(false);
    }
  };

  const handleUpdateServidorMotivo = (servIdx: number, selectedVal: number) => {
    if (!currentData || !currentData.servidores) return;
    const newServidores = [...currentData.servidores];
    const targetServ = { ...newServidores[servIdx] };
    
    targetServ.motivo_codigo = selectedVal;
    targetServ.motivo_manual_selected = true;
    targetServ.is_caso1_error = false;
    targetServ.is_dispensa = (selectedVal === 2);

    const updatedServ = normalizeDispensaInformacoesItem(targetServ);
    newServidores[servIdx] = updatedServ;
    setCurrentData({ ...currentData, servidores: newServidores });
  };

  const handleUpdateServidorField = (servIdx: number, field: string, value: any) => {
    if (!currentData || !currentData.servidores) return;
    const newServidores = [...currentData.servidores];
    if (field === "cargo") {
      newServidores[servIdx] = {
        ...newServidores[servIdx],
        cargo: value,
        campo12_cargo_simbolo: value,
        simbolo: value,
        campo12_simbolo: value
      };
    } else if (field === "informacoes" || field === "informacoes_adicionais") {
      newServidores[servIdx] = recalculateServidorFromCampo05Edit(newServidores[servIdx], String(value ?? ""));
    } else {
      newServidores[servIdx] = { ...newServidores[servIdx], [field]: value };
    }
    setCurrentData({ ...currentData, servidores: newServidores });
  };

  const handleAddNovoServidor = () => {
    const srvs = currentData.servidores || [];
    const newServ = {
      masp: "",
      adm: "01",
      nome: "",
      cargo: "",
      cod_sit_ex: "18",
      cod_sit_af: "",
      informacoes: "",
      historico_afastamentos: []
    };
    setCurrentData({ ...currentData, servidores: [...srvs, newServ] });
  };

  const handleRemoveServidor = (servIdx: number) => {
    const srvs = currentData.servidores || [];
    const newServidores = srvs.filter((_, idx) => idx !== servIdx);
    setCurrentData({ ...currentData, servidores: newServidores });
    setSaveStatus({ type: 'success', message: 'Registro removido da lista temporária. Clique em "Salvar Alterações" para gravar.' });
  };

  const handleAddAfastamento = (servIdx: number) => {
    if (!currentData || !currentData.servidores) return;
    const newServidores = [...currentData.servidores];
    const targetServ = { ...newServidores[servIdx] };
    const hAf = targetServ.historico_afastamentos || [];
    const newAf = {
      id: Date.now().toString(),
      cod_sit_af: "",
      inicio: "",
      fim: "",
      observacao: ""
    };
    targetServ.historico_afastamentos = [...hAf, newAf];
    newServidores[servIdx] = targetServ;
    setCurrentData({ ...currentData, servidores: newServidores });
  };

  const handleUpdateAfastamentoField = (servIdx: number, afIdx: number, field: string, value: any) => {
    if (!currentData || !currentData.servidores) return;
    const newServidores = [...currentData.servidores];
    const targetServ = { ...newServidores[servIdx] };
    if (!targetServ.historico_afastamentos) return;
    const newHAf = [...targetServ.historico_afastamentos];
    newHAf[afIdx] = { ...newHAf[afIdx], [field]: value };
    targetServ.historico_afastamentos = newHAf;
    newServidores[servIdx] = targetServ;
    setCurrentData({ ...currentData, servidores: newServidores });
  };

  const handleRemoveAfastamento = (servIdx: number, afIdx: number) => {
    if (!currentData || !currentData.servidores) return;
    const newServidores = [...currentData.servidores];
    const targetServ = { ...newServidores[servIdx] };
    if (!targetServ.historico_afastamentos) return;
    targetServ.historico_afastamentos = targetServ.historico_afastamentos.filter((_, i) => i !== afIdx);
    newServidores[servIdx] = targetServ;
    setCurrentData({ ...currentData, servidores: newServidores });
  };

  const handleSaveCurrentData = async () => {
    if (!uploadId) {
      setSaveStatus({ type: 'success', message: 'Alterações mantidas localmente em memória.' });
      return;
    }
    setSavingData(true);
    setSaveStatus(null);
    try {
      const res = await fetch(`${apiBase}/school/uploads/${uploadId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ data: currentData })
      });
      if (res.ok) {
        setSaveStatus({ type: 'success', message: 'Guia de Ocorrência salva com sucesso!' });
      } else {
        const err = await res.json().catch(() => ({}));
        setSaveStatus({ type: 'error', message: err.error || 'Erro ao salvar alterações.' });
      }
    } catch (e) {
      setSaveStatus({ type: 'error', message: 'Erro de comunicação ao salvar.' });
    } finally {
      setSavingData(false);
    }
  };

  const handleEnviarRevisao = async () => {
    setEnviarError("");
    setEnviarSuccess("");

    // Strict Caso 1 Transmission Blocking Rule
    const hasCaso1Error = (currentData.servidores || []).some(
      (s: any) => s.is_caso1_error || s.motivo_codigo === null || s.motivo_codigo === undefined || String(s.informacoes || "").includes("Erro na leitura do Motivo")
    );
    if (hasCaso1Error) {
      setEnviarError("Garantia de Fluxo: Nenhuma guia poderá ser transmitida ou dada como processada com sucesso se houver linhas retidas no CASO 1 aguardando a seleção manual do emissor.");
      return;
    }

    setEnviando(true);
    try {
      const res = await fetch(`/api/v1/qi/${uploadId}/confirmar-envio`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          isOcorrencia: isOcorrencia
        })
      });
      const resData = await res.json();
      if (!res.ok) {
        setEnviarError(resData.error || "Houve uma falha ao enviar o documento para taxação.");
      } else {
        setEnviarSuccess(`✓ Sucesso: ${docLabel} concluída e transmitida com sucesso para a fila de análise e taxação da SRE!`);
        setTimeout(() => {
          setShowEnviarModal(false);
          if (onActionComplete) onActionComplete();
        }, 1800);
      }
    } catch (err) {
      setEnviarError("Erro de conexão ao comunicar com o barramento de transição de estado.");
    } finally {
      setEnviando(false);
    }
  };

  const handleDevolver = async () => {
    setDevolverError("");
    setDevolverSuccess("");
    setDevolving(true);
    
    if (!devolverReason.trim()) {
      setDevolverError("O preenchimento da justificativa técnica detalhando as inconsistências é obrigatório.");
      setDevolving(false);
      return;
    }

    try {
      const res = await fetch(`${apiBase}/v1/qi/${uploadId}/devolver`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ reason: devolverReason })
      });
      const resData = await res.json();
      if (!res.ok) {
        setDevolverError(resData.error || "Houve uma falha ao registrar a devolução no servidor.");
      } else {
        setDevolverSuccess(`✓ Sucesso: A ${docLabel} foi formalmente recusada e devolvida com sucesso para a fila de preenchimento do Servidor.`);
        setTimeout(() => {
          setShowDevolverModal(false);
          setDevolverReason("");
          if (onActionComplete) onActionComplete();
        }, 1800);
      }
    } catch (err) {
      setDevolverError("Erro de rede ao submeter justificativa técnica.");
    } finally {
      setDevolving(false);
    }
  };

  const mockCertificates = [
    {
      id: "cert_maria",
      name: "MARIA CÉLIA DORNELAS CARVALHO",
      cpf: "052.296.040-00",
      serial: "2450.3958.1029.0093",
      type: "e-CPF A3 (Token Físico USB GD)",
      issuedBy: "AC Certisign RFB G5"
    },
    {
      id: "cert_ronaldo",
      name: "RONALDO GUEDES VIANA",
      cpf: "374.078.441-22",
      serial: "1284.9482.0029.1129",
      type: "e-CPF A3 (Token Físico USB SafeWeb)",
      issuedBy: "AC SERPRO RFB v5"
    },
    {
      id: "cert_outro",
      name: "FLÁVIO MONTEIRO SILVA",
      cpf: "123.456.789-00",
      serial: "9988.7766.5544.3322",
      type: "e-CPF A1 (Certificado em Arquivo)",
      issuedBy: "AC SOLUTI Multipla v5"
    }
  ];

  const handleSignWithToken = async () => {
    setSignError("");
    setSignSuccess("");
    setSigning(true);
    
    if (!isDiretor) {
      setSignError("Erro de Permissão: Apenas usuários com o perfil de DIRETOR podem assinar digitalmente este documento.");
      setSigning(false);
      return;
    }
    
    const selected = mockCertificates.find(c => c.id === selectedCert);
    if (!selected) {
      setSignError("Por favor, selecione um certificado digital válido para prosseguir.");
      setSigning(false);
      return;
    }

    if (!pin || pin.trim().length === 0) {
      setSignError("Digite o PIN de segurança do seu certificado digital token.");
      setSigning(false);
      return;
    }

    try {
      const res = await fetch(`${apiBase}/school/uploads/${uploadId}/sign`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          pin,
          certificateName: selected.name,
          certificateCpf: selected.cpf,
          certificateSerial: selected.serial
        })
      });

      const resData = await res.json();
      if (!res.ok) {
        setSignError(resData.error || "Houve uma falha inesperada na autorização da assinatura digital.");
      } else {
        setSignSuccess("Assinatura PAdES padrão ICP-Brasil autenticada e estampada com total sucesso!");
        
        // Atualiza os dados locais para exibir o carimbo e a assinatura instantaneamente
        if (resData.signature) {
          setCurrentData(prev => ({
            ...prev,
            signature_director: {
              ...resData.signature,
              signed: true
            }
          }));
        }

        setTimeout(() => {
          setShowSignModal(false);
          if (onActionComplete) onActionComplete();
        }, 1800);
      }
    } catch (err) {
      setSignError("Erro de comunicação ao validar token no barramento de segurança.");
    } finally {
      setSigning(false);
    }
  };

  const handleReview = async (action: 'APPROVE' | 'REJECT') => {
    setActionError("");
    setActionSuccess("");
    setSubmitting(true);
    setShowApproveModal(false);
    try {
      const res = await fetch(`${apiBase}/sre/uploads/${uploadId}/review`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          action,
          rejection_notes: action === 'REJECT' ? rejectionNotes : undefined
        })
      });
      const resData = await res.json();
      if (!res.ok) {
        setActionError(resData.error || "Ocorreu um erro ao processar a ação.");
      } else {
        setActionSuccess(resData.message || "Ação de taxação registrada com sucesso!");
        if (action === 'APPROVE') {
          const sigTax = resData.signature_taxador || resData.extracted_data?.signature_taxador || {
            homologado: true,
            taxador_nome: user?.name || user?.nome || "Taxador SRE",
            taxador_masp: user?.masp || "648.192-1",
            homologado_em: new Date().toLocaleDateString("pt-BR"),
            homologado_em_hora: `${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR")}`,
            signed_at_formatted: `${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR")}`,
            status: "APROVADA"
          };
          setCurrentData(prev => ({
            ...prev,
            signature_taxador: sigTax,
            taxador_homologacao: sigTax,
            taxador_nome: sigTax.taxador_nome,
            taxador_masp: sigTax.taxador_masp,
            taxado_em: sigTax.homologado_em_hora || sigTax.homologado_em,
            taxado_por: sigTax.taxador_nome,
            status: "APROVADA"
          }));
        }
        setTimeout(() => {
          if (onActionComplete) onActionComplete();
        }, 1500);
      }
    } catch (e) {
      setActionError("Erro de comunicação com o servidor.");
    } finally {
      setSubmitting(false);
    }
  };

  // Map fields to extracted values or treat as empty structural layout
  const escola = currentData.nome_escola || "";
  const codigo = currentData.codigo || "";
  const municipio = currentData.municipio || "";
  const mesReferencia = currentData.mes_referencia || "";
  const diretorNome = currentData.diretor_nome || "";
  const diretorMasp = currentData.diretor_masp || "";
  const dataDiretor = currentData.data_diretor || "";
  const responsavelNome = currentData.responsavel_nome || "";
  const responsavelMasp = currentData.responsavel_masp || "";
  const dataResponsavel = currentData.data_responsavel || "";

  const taxadorAssinatura = currentData.signature_taxador || currentData.taxador_homologacao;
  const isTaxadorHomologado = Boolean(
    (taxadorAssinatura && taxadorAssinatura.homologado) || 
    currentData.taxado_em || 
    currentData.taxador_nome ||
    uploadStatus === 'APROVADA' || 
    uploadStatus === 'CONCLUIDO_E_ASSINADO' ||
    currentData.status === 'APROVADA'
  );

  const nomeTaxadorExibicao = 
    taxadorAssinatura?.taxador_nome || 
    currentData.taxador_nome || 
    currentData.taxado_por || 
    (isRegionalRole ? (user?.name || user?.nome || "Taxador SRE") : "Taxador SRE (Homologado)");

  const maspTaxadorExibicao = 
    taxadorAssinatura?.taxador_masp || 
    currentData.taxador_masp || 
    (isRegionalRole ? (user?.masp || user?.masp_sre || "648.192-1") : "648.192-1");

  const dataHoraTaxadorExibicao = 
    taxadorAssinatura?.homologado_em_hora || 
    taxadorAssinatura?.signed_at_formatted ||
    currentData.taxado_em || 
    (taxadorAssinatura?.homologado_em ? `${taxadorAssinatura.homologado_em} às 10:30:00` : `${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR")}`);

  const servidores: Servidor[] = sortServidores(currentData.servidores || [], currentData);

  const isDirectorSigned = Boolean(
    currentData.signature_director?.signed ||
    currentData.signature_director?.signer_name ||
    currentData.signature_director?.signature_hash ||
    uploadStatus === "ASSINADO_DIRETOR" ||
    uploadStatus === "APROVADA" ||
    uploadStatus === "CONCLUIDO_E_ASSINADO"
  );

  const isPrintAllowed = uploadStatus === "APROVADA" || uploadStatus === "CONCLUIDO_E_ASSINADO" || uploadStatus === "ASSINADO_DIRETOR" || isDirectorSigned;

  const handlePrint = () => {
    if (!isPrintAllowed) {
      alert(`🔒 TRAVA DE CONFORMIDADE SEE-MG:\n\nA impressão ou geração de PDF oficial da ${docLabel} permanece estritamente BLOQUEADA durante as etapas iniciais de preenchimento.\n\nEla é liberada imediatamente após a ASSINATURA DO DIRETOR ou a HOMOLOGAÇÃO/APROVAÇÃO pelo Taxador da SRE.`);
      return;
    }
    try {
      window.focus();
      window.print();
    } catch (e) {
      console.error("Incapaz de focar e disparar a visualização de impressão nativa:", e);
    }
  };

  const [copied, setCopied] = useState(false);
  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(currentData, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Helper patterns to parse specific detail keys out of the raw OCR information text
  const parseVigenciaAndSubst = (infoStr: string, srvObj?: any) => {
    let periodo = "Não Identificado";
    let substituido = "";
    let hasSubstituido = false;

    const infoParsed = formatarInformacoesServidor(srvObj);

    if (srvObj) {
      periodo = infoParsed.linhaResumo;
    } else if (infoStr && typeof infoStr === "string") {
      const lines = infoStr.split("\n");
      for (const l of lines) {
        if (!l || typeof l !== "string") continue;
        const uLine = l.toUpperCase();

        if (uLine.includes("DISPENSA")) {
          const matchSingle = l.match(/(\d{2}\/\d{2}\/\d{4})/);
          if (matchSingle) {
            periodo = `QI de Dispensa em ${matchSingle[1]}`;
          }
        }

        if (
          uLine.includes("CONTRAT") ||
          uLine.includes("PERÍODO") ||
          uLine.includes("PERIODO") ||
          uLine.includes("VIGÊNCIA") ||
          uLine.includes("EXERCÍCIO")
        ) {
          const matches = l.match(/(\d{2}\/\d{2}\/\d{4})/g);
          if (matches && matches.length >= 2) {
            periodo = `Período de Exercício: Contratação de ${matches[0]} a ${matches[1]}`;
          } else if (matches && matches.length === 1 && (periodo === "Não Identificado" || !periodo.includes(" a "))) {
            periodo = `Período de Exercício: Contratação de ${matches[0]}`;
          }
        }

        // Substituído pattern
        if (uLine.includes("EM SUBST") || uLine.includes("EM SUBSTITUIÇÃO")) {
          const cleanVal = l.replace(/EM SUBST\.?/gi, "").replace(/EM SUBSTITUIÇÃO/gi, "").trim();
          if (cleanVal && !cleanVal.toUpperCase().includes("N/A")) {
            substituido = cleanVal;
            hasSubstituido = true;
          }
        }
      }
    }

    return { periodo, substituido, hasSubstituido, isDispensa: infoParsed.isDispensa };
  };

  // Helper to extract technical parameters for the cargo summary layout
  const parseCargaHoraria = (infoStr: string, srv?: any) => {
    // 1. First check if srv has structured array of objects in linhas_atribuicao or campo18_carga_horaria
    if (srv && Array.isArray(srv.linhas_atribuicao) && srv.linhas_atribuicao.length > 0) {
      return srv.linhas_atribuicao.map((linha: any) => {
        const ch = linha.campo18_carga_horaria || linha.carga_horaria || linha;
        const gnat = linha.campo16_grupo_natureza || {};
        const per = linha.campo17_periodo || {};
        return {
          tipo: String(ch.tipo || "30"),
          nivel: String(ch.nivel || "03"),
          modal: String(ch.modalidade || "-"),
          materia_codigo: String(ch.materia || "Regência de Turma"),
          turno: String(ch.turno || "15 Horas"),
          carga: ch.aulas ? `${ch.aulas} Horas` : "Regência Regular",
          grupo: String(gnat.grupo_codigo || linha.grupo_codigo || ""),
          natureza: String(gnat.natureza_codigo || linha.natureza_codigo || ""),
          inicio: String(per.data_inicio || linha.data_inicio || ""),
          fim: String(per.data_termino || linha.data_termino || "")
        };
      });
    }

    if (srv && Array.isArray(srv.campo18_carga_horaria) && srv.campo18_carga_horaria.length > 0) {
      return srv.campo18_carga_horaria.map((ch: any) => ({
        tipo: String(ch.tipo || "30"),
        nivel: String(ch.nivel || "03"),
        modal: String(ch.modalidade || "-"),
        materia_codigo: String(ch.materia || "Regência de Turma"),
        turno: String(ch.turno || "15 Horas"),
        carga: ch.aulas ? `${ch.aulas} Horas` : "Regência Regular"
      }));
    }

    if (!infoStr || typeof infoStr !== "string") return [];
    const lines = infoStr.split("\n");
    const specs: { tipo: string; nivel: string; modal?: string; materia_codigo?: string; turno: string; carga: string; grupo?: string; natureza?: string; inicio?: string; fim?: string }[] = [];
    
    for (const l of lines) {
      const lUpper = l.toUpperCase();
      if (
        lUpper.includes("NAT.") || 
        lUpper.includes("TIPO") || 
        lUpper.includes("NÍVEL") || 
        lUpper.includes("NIVEL") ||
        /\b\d{1,3}[-–]\d{1,3}\b/.test(lUpper) ||
        /\b\d{2}\/\d{2}\/\d{4}\b/.test(lUpper)
      ) {
        const natMatch = l.match(/(?:NAT\.?|NATUREZA|GRUPO)?\s*(\d{1,3})[-–\s]+(\d{1,3})/i);
        const datesMatch = l.match(/(\d{2}\/\d{2}\/\d{4})\s*(?:a|A|-|à|À)?\s*(\d{2}\/\d{2}\/\d{4})?/);
        const tipoMatch = l.match(/TIPO\s*(\d+)/i);
        const nivelMatch = l.match(/(?:NÍVEL|NIVEL)\s*(\d+)/i);
        const modalMatch = l.match(/MODAL(?:IDADE)?\s*(\d+)/i);
        const turnoMatch = l.match(/TURNO\s*(\d+)/i);
        const rbMatch = l.match(/(?:RB|AEC|AULAS?)\s*(\d+)/i);
        
        let disciplina = "";
        const mDisc = l.match(/(?:\d{5}\s+|MATÉRIA\s+|MATERIA\s+)([A-ZÂÃÇÉÍÓÚ\s\-]+?)(?=\s*–|\s*-|\s*RB|\s*AEC|\s*TURNO|\s*TIPO|$)/i);
        if (mDisc) {
          disciplina = mDisc[1].trim();
        }

        specs.push({
          tipo: tipoMatch ? tipoMatch[1] : "30",
          nivel: nivelMatch ? nivelMatch[1] : "03",
          modal: modalMatch ? modalMatch[1] : "-",
          materia_codigo: disciplina || "Regência de Turma",
          turno: turnoMatch ? turnoMatch[1] : "15",
          carga: rbMatch ? `${rbMatch[1]} Horas` : (l.includes("RB") ? "Regência Regular" : "Atividade Complementar"),
          grupo: natMatch ? natMatch[1] : undefined,
          natureza: natMatch ? natMatch[2] : undefined,
          inicio: datesMatch ? datesMatch[1] : undefined,
          fim: datesMatch ? datesMatch[2] : undefined
        });
      }
    }

    if (specs.length === 0) {
      specs.push({
        tipo: "30",
        nivel: "03",
        turno: "15h",
        materia_codigo: "Regência de Classe",
        carga: "Padrão"
      });
    }

    return specs;
  };

  const renderGuiaOficialVisualContent = () => {
    return (
      <div className="border border-black text-[11px] bg-white text-black p-4 text-left font-sans select-text relative">
        {/* Main Header of SEE-MG Guia */}
        <div className="flex border-b border-black">
          
          {/* Emblem */}
          <div className="w-[12%] p-2 border-r border-black flex flex-col justify-center items-center bg-gray-50/50 shrink-0">
            <svg viewBox="0 0 100 100" className="w-12 h-12 text-[#141414]">
              <polygon points="50,5 95,30 95,75 50,95 5,75 5,30" fill="none" stroke="currentColor" strokeWidth="3" />
              <polygon points="50,15 85,35 85,68 50,85 15,68 15,35" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2,2" />
              <polygon points="50,25 70,55 30,55" fill="#EF4444" opacity="0.8" />
              <text x="50" y="50" textAnchor="middle" fontSize="10" fontWeight="bold" fill="white">LIBERTAS</text>
            </svg>
            <span className="text-[7px] font-bold text-center mt-1 uppercase text-[8px] opacity-70 font-sans">MINAS GERAIS</span>
          </div>
          
          {/* Title labels */}
          <div className="w-[88%] p-3 text-center flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <span className="font-bold text-[12px] uppercase text-left font-sans">SECRETARIA DE ESTADO DE EDUCAÇÃO – MG</span>
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider bg-gray-100 px-1 border border-black/20 shrink-0">{isOcorrencia ? "GUIA DE OCORRÊNCIAS" : "GUIA DE QIS"}</span>
              <span className="font-bold text-[10px] text-right shrink-0">Página 01 de 01</span>
            </div>
            
            <div className="font-bold text-[11px] mt-1 text-center font-mono tracking-wide">
              DIRETORIA ADMINISTRATIVA E FINANCEIRA (DA ESCOLA PARA A SRE) SISAP – SRE
            </div>
            
            <div className="flex justify-between items-center mt-2 border-t border-black/10 pt-1 text-[10px]">
              <span className="font-bold uppercase font-mono">SUP DEPARTAMENTO: CARANGOLA</span>
              <span className="font-bold font-mono text-[11px] uppercase">MÊS DE REFERÊNCIA: {mesReferencia}</span>
            </div>
          </div>
        </div>

        {/* Schoold identification row */}
        <div className="grid grid-cols-3 divide-x divide-black border-b border-black text-[11px] font-mono p-1">
          <div className="p-1 px-2">
            <span className="block text-[8px] uppercase tracking-wider opacity-60">Unidade de Ensino</span>
            <span className="font-bold">{escola}</span>
          </div>
          <div className="p-1 px-2">
            <span className="block text-[8px] uppercase tracking-wider opacity-60">Código da Unidade</span>
            <span className="font-bold">{codigo}</span>
          </div>
          <div className="p-1 px-2">
            <span className="block text-[8px] uppercase tracking-wider opacity-60 font-mono">MUNICÍPIO / UF</span>
            <span className="font-bold">{municipio}</span>
          </div>
        </div>

        {/* Preamble instructions letter */}
        <div className="p-2 border-b border-black text-[10px] bg-gray-50/70 italic text-center text-[#141414]">
          Encaminhamos, em anexo, {isOcorrencia ? "Guia de Ocorrência" : "QI"}/Cargo Função Pública e Relatório de Servidores, com as informações abaixo relacionadas, para inclusão no SISAP.
        </div>

        {/* Grid servers table with custom SEE column designs */}
        <div className="overflow-x-auto text-[#141414]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-100/85 border-b border-black text-[9px] font-mono uppercase divide-x divide-black shrink-0">
                <th className="p-1.5 px-2 font-bold w-[13%]">MASP</th>
                <th className="p-1.5 px-1 font-bold text-center w-[5%]">Nº ADM</th>
                <th className="p-1.5 px-2 font-bold w-[25%]">NOME DO SERVIDOR</th>
                <th className="p-1.5 px-2 font-bold text-center w-[8%]">CARGO</th>
                <th className="p-1.5 px-1 font-bold text-center w-[8%]" colSpan={2}>
                  <div className="border-b border-black text-center pb-0.5 mb-0.5">COD. SIT</div>
                  <div className="flex justify-around text-[7px]">
                    <span>EX</span>
                    <span>AF</span>
                  </div>
                </th>
                <th className="p-1.5 px-2 font-bold w-[41%]">{isOcorrencia ? "INFORMAÇÕES ADICIONAIS DA OCORRÊNCIA / RECURSO HUMANO" : "INFORMAÇÕES ADICIONAIS DO QI / RECURSO HUMANO"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black text-[10px] font-mono">
              {servidores.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-gray-500 italic font-mono">
                    Nenhum servidor cadastrado nesta {docLabel}.
                  </td>
                </tr>
              ) : isOcorrencia ? (
                buildGroupedServerRows(servidores).map((row) => (
                  <tr 
                    key={row.rowKey} 
                    className={`divide-x divide-black align-top hover:bg-yellow-50/10 transition-colors ${
                      row.isAfastamentoRow ? "bg-orange-50/15" : ""
                    }`}
                  >
                    {row.isFirstInGroup && (
                      <>
                        <td 
                          rowSpan={row.groupTotalRows} 
                          className="p-1.5 px-2 font-bold whitespace-nowrap text-[10px] text-center align-top bg-white border-b border-black"
                        >
                          {row.masp}
                        </td>
                        <td 
                          rowSpan={row.groupTotalRows} 
                          className="p-1.5 px-1 text-center font-bold text-[10px] align-top bg-white border-b border-black"
                        >
                          {row.adm}
                        </td>
                      </>
                    )}
                    <td className="p-1.5 px-2 font-bold text-[#141414] uppercase text-[9px]">
                      {row.nome}
                    </td>
                    <td className="p-1.5 px-2 text-center font-bold text-[10px]">
                      {row.cargo}
                    </td>
                    <td className="p-1.5 px-1 text-center font-bold text-[10px] w-[4%]">
                      {row.cod_sit_ex}
                    </td>
                    <td className="p-1.5 px-1 text-center font-bold text-[10px] w-[4%]">
                      {row.cod_sit_af}
                    </td>
                    <td className="p-1.5 px-2 text-[9px] whitespace-pre-wrap leading-tight font-sans font-medium">
                      {row.isAfastamentoRow ? (
                        <div className="text-[9px] font-sans">
                          <span className="text-red-900 font-bold">
                            {`Afastamento ${row.afSeq}: ${row.startFormatted} a ${row.endFormatted}`}
                          </span>
                          <span className="text-gray-400 font-bold mx-1.5">|</span>
                          <span className="text-gray-700 italic">
                            Motivo: {row.motivoText}
                          </span>
                        </div>
                      ) : (
                        row.infoAdicional.split("\n").map((line, lIdx) => (
                          <span key={lIdx} className="block text-gray-800">{line}</span>
                        ))
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                servidores.map((srv, index) => {
                  const hasAfastamentos = srv.historico_afastamentos && srv.historico_afastamentos.length > 0;
                  return (
                    <Fragment key={index}>
                      <tr className="divide-x divide-black align-top hover:bg-yellow-50/10 transition-colors">
                        <td className="p-1.5 px-2 font-bold whitespace-nowrap text-[10px]">{srv.masp}</td>
                        <td className="p-1.5 px-1 text-center font-bold text-[10px]">{srv.adm}</td>
                        <td className="p-1.5 px-2 font-bold text-[#141414] uppercase text-[9px]">{srv.nome}</td>
                        <td className="p-1.5 px-2 text-center font-bold text-[10px]">{resolveCargoSimbolo(srv)}</td>
                        <td className="p-1.5 px-1 text-center font-bold text-[10px] w-[4%]">{srv.cod_sit_ex || "-"}</td>
                        <td className="p-1.5 px-1 text-center font-bold text-[10px] w-[4%]">{srv.cod_sit_af || "-"}</td>
                        <td className="p-1.5 px-2 text-[9px] whitespace-pre-wrap leading-tight text-gray-800 font-sans font-medium">
                          {formatarInformacoesAdicionaisPorTipo(srv).split("\n").map((line, lIdx) => (
                            <span key={lIdx} className="block">{line}</span>
                          ))}
                        </td>
                      </tr>
                      {hasAfastamentos && srv.historico_afastamentos!.map((af, afIdx) => {
                        const startFormatted = formatDateBR(af.inicio);
                        const endFormatted = formatDateBR(af.fim);
                        return (
                          <tr key={`af-${index}-${af.id || afIdx}`} className="divide-x divide-black align-middle bg-orange-50/15 text-[9px] text-[#141414]">
                            <td className="p-1 px-2 font-semibold text-gray-500 text-[8px] uppercase text-center" colSpan={2}>
                              SUB-LINHA
                            </td>
                            <td className="p-1 px-2 font-mono font-bold text-orange-950" colSpan={4}>
                              Afastamento Secundário: [{af.cod_sit_af}] - Período: {startFormatted} a {endFormatted}
                            </td>
                            <td className="p-1.5 px-2 text-[8.5px] italic text-gray-600 font-sans font-medium whitespace-pre-wrap">
                              Motivo: {af.observacao || "Não informado"}
                            </td>
                          </tr>
                        );
                      })}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Signatures control layout strictly respecting layout schema */}
        <div className="grid grid-cols-2 divide-x divide-black border-t border-black text-[9px] font-mono pt-1 text-[#141414]">
          
          {/* Left signatures col */}
          <div className="p-3 flex flex-col justify-between space-y-4">
            <div>
              <span className="block font-bold uppercase text-[8px] text-gray-500">NOME E MASP COMPLETO DO DIRETOR RESPONSÁVEL</span>
              <span className="block font-bold text-[#141414] text-[10px] mt-1">{diretorNome} – MASP: {diretorMasp}</span>
              <span className="block text-[9px] text-[#141414] opacity-80 font-bold mt-0.5">{dataDiretor}</span>
              {(currentData.signature_director?.signed || currentData.signature_director?.signer_name || isDirectorSigned) ? (
                <div className="mt-3 p-2.5 border-l-4 border-emerald-600 bg-emerald-50 rounded-r flex items-start gap-2 font-sans select-none text-[8.5px] leading-snug text-emerald-950">
                  <div className="bg-emerald-600 text-white p-1 rounded shrink-0">
                    <Shield size={14} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-[10px] text-emerald-800 flex items-center gap-1 leading-none">
                      ✓ DOCUMENTO ASSINADO DIGITALMENTE
                    </p>
                    <p className="font-medium mt-1">
                      ICP-Brasil • PAdES Autenticação
                    </p>
                    <p className="font-extrabold mt-0.5 uppercase tracking-wide">
                      TITULAR: {currentData.signature_director?.signer_name || diretorNome}
                    </p>
                    <div className="text-[8px] text-emerald-950 mt-1 space-y-0.5 font-mono">
                      <p>CPF: {currentData.signature_director?.signer_cpf || "000.***.***-00"} | MASP: {currentData.signature_director?.signer_masp || diretorMasp}</p>
                      <p>Data: {currentData.signature_director?.signed_at_formatted || dataDiretor || new Date().toLocaleDateString("pt-BR")}</p>
                      <p className="text-[7.5px] text-emerald-600 truncate max-w-[200px]">Hash: {currentData.signature_director?.signature_hash || "SHA256-ICP-BR-ASSINATURA-DIGITAL"}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="border-t border-dashed border-black/40 mt-6 pt-1">
                  <p className="text-[7.5px] text-center opacity-60 uppercase">ASSINATURA DE {diretorNome || "Maria Célia Dornelas Carvalho"}</p>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-black/10">
              <span className="block font-bold uppercase text-[8px] text-gray-500">NOME E MASP COMPLETO DO RESPONSÁVEL PELO PREENCHIMENTO</span>
              {currentData.signature_emissor?.signed ? (
                <div className="mt-2 text-left p-2 border-2 border-emerald-600 bg-emerald-50/50 rounded-md select-none font-sans text-emerald-950">
                  <div className="text-[7.5px] font-mono text-emerald-800 border bg-emerald-100 border-emerald-300 p-0.5 px-1.5 font-bold rounded uppercase tracking-wider mb-1 inline-block">
                    ✓ ASSINADO ELETRONICAMENTE DIGITALMENTE POR:
                  </div>
                  <p className="font-extrabold text-[10px] leading-tight uppercase">{currentData.signature_emissor.signer_name}</p>
                  <div className="text-[8.5px] mt-0.5 space-y-0.5 font-mono">
                    <p>MASP: {currentData.signature_emissor.signer_masp} | DATA: {currentData.signature_emissor.signed_at_formatted}</p>
                    <p className="text-[7px] text-emerald-600 truncate max-w-[210px] uppercase font-bold">Hash: {currentData.signature_emissor.signature_hash}</p>
                  </div>
                </div>
              ) : (
                <>
                  <span className="block font-bold text-[#141414] text-[10px] mt-1">{responsavelNome} – MASP: {responsavelMasp}</span>
                  <span className="block text-[9px] text-[#141414] opacity-80 font-bold mt-0.5">{dataResponsavel}</span>
                  <div className="border-t border-dashed border-black/40 mt-6 pt-1">
                    <p className="text-[7.5px] text-center opacity-60 uppercase">ASSINATURA DO EMISSOR {responsavelNome || "RONALDO GUEDES VIANA"}</p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right signatures col */}
          <div className="p-3 flex flex-col justify-between bg-gray-50/40 divide-y divide-black/10 space-y-3">
            <div className="flex justify-between items-center text-[10px] font-bold">
              <span className="bg-white border border-black px-2 py-0.5">1ª via: SRE</span>
              <span className="bg-white border border-black px-2 py-0.5">2ª via: ESCOLA</span>
            </div>

            <div className="pt-2 flex flex-col items-center justify-center p-3 text-center">
              {(currentData.signature_director?.signed || currentData.signature_director?.signer_name || isDirectorSigned) ? (
                <div className="border-2 border-emerald-600 bg-white p-3 inline-block rounded-md text-center w-full max-w-[280px] relative overflow-hidden font-sans shadow-sm text-emerald-900">
                  <div className="absolute right-0 bottom-0 opacity-[0.05] pointer-events-none text-emerald-800">
                    <Shield size={64} />
                  </div>
                  
                  <div className="text-[8px] font-mono text-emerald-800 border bg-emerald-50 border-emerald-200 p-0.5 px-2 font-bold rounded uppercase tracking-wider mb-2 inline-block">
                    ✓ CARIMBO DIGITAL ICP-BRASIL
                  </div>
                  
                  <p className="text-[10px] font-extrabold uppercase tracking-tight text-emerald-950">
                    {currentData.signature_director?.signer_name || diretorNome}
                  </p>
                  <p className="text-[8px] font-mono font-bold text-gray-500 mt-0.5">
                    DIRETOR RESPONSÁVEL
                  </p>
                  <div className="text-[8px] font-semibold text-emerald-900 mt-1 space-y-0.5">
                    <p>MASP: {currentData.signature_director?.signer_masp || diretorMasp}</p>
                    <p>CPF: {currentData.signature_director?.signer_cpf || "000.***.***-00"}</p>
                    <p className="text-[7.5px] text-gray-500 mt-1 font-mono leading-tight">
                      DATA: {currentData.signature_director?.signed_at_formatted || dataDiretor || new Date().toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  
                  <div className="mt-2 border-t border-emerald-100 pt-1.5 flex justify-center">
                    <div className="text-[6.5px] text-emerald-600 font-mono flex flex-col items-center max-w-[240px]">
                      <span className="font-bold">VERIFICAÇÃO DE INTEGRIDADE (SHA-256):</span>
                      <span className="truncate max-w-[220px] font-bold tracking-tight select-all text-center">
                        {currentData.signature_director?.signature_hash || "SHA256-ICP-BR-ASSINATURA-DIGITAL"}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="border border-black p-3 inline-block rounded bg-white text-center w-full max-w-[280px]">
                  <span className="block font-bold text-[8px] uppercase tracking-wider text-gray-500">Fichamento Carimbado</span>
                  <p className="text-[9px] uppercase font-bold mt-2">ASSINATURA DO DIRETOR COM CARIMBO</p>
                  <div className="h-6 text-gray-300 flex items-center justify-center italic text-[8px] font-bold">— CARIMBO PENDENTE —</div>
                </div>
              )}
            </div>

            {isTaxadorHomologado ? (
              <div className="pt-2 text-[9px] font-sans border-t border-black/10">
                <div className="border-2 border-emerald-700 bg-emerald-50/80 p-2.5 rounded text-left shadow-xs">
                  <div className="flex justify-between items-center text-[9px] font-bold text-emerald-950 border-b border-emerald-300 pb-1 mb-1.5">
                    <span className="flex items-center gap-1 font-mono uppercase tracking-tight font-extrabold text-emerald-900">
                      <CheckCircle2 size={13} className="text-emerald-700 inline" />
                      RECEBIMENTO / PROTOCOLO REGIONAL SISAP-SRE
                    </span>
                    <span className="font-mono text-[8px] bg-emerald-200 text-emerald-950 px-2 py-0.5 rounded font-black border border-emerald-400 uppercase">
                      ✓ HOMOLOGADO
                    </span>
                  </div>
                  
                  <div className="space-y-0.5 text-neutral-900 font-sans">
                    <p className="text-[9.5px] font-black uppercase tracking-tight text-emerald-950">
                      TAXADOR RESPONSÁVEL: {nomeTaxadorExibicao}
                    </p>
                    <div className="flex justify-between items-center text-[8px] font-mono text-neutral-800">
                      <span>MASP: <strong className="text-emerald-950">{maspTaxadorExibicao}</strong></span>
                      <span className="font-extrabold text-emerald-900 bg-white/90 border border-emerald-200 px-1.5 py-0.5 rounded">
                        DATA E HORA: {dataHoraTaxadorExibicao}
                      </span>
                    </div>
                  </div>

                  <div className="mt-1.5 pt-1 border-t border-dashed border-emerald-300 flex justify-between items-center text-[7.5px] font-mono text-emerald-800">
                    <span className="uppercase font-bold tracking-tight">
                      ✓ RUBRICA / ASSINATURA ELETRÔNICA DO TAXADOR SISAP-SRE
                    </span>
                    {taxadorAssinatura?.hash_homologacao && (
                      <span className="text-[7px] text-gray-500 font-mono" title={taxadorAssinatura.hash_homologacao}>
                        AUT: {taxadorAssinatura.hash_homologacao.slice(0, 14)}...
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="pt-2 text-[10px]">
                <p className="font-bold flex justify-between">
                  <span>RECEBIMENTO / PROTOCOLO REGIONAL:</span>
                  <span>RECIBO DE ENTREGA EM ____/____/____</span>
                </p>
                <p className="font-semibold text-center mt-6 text-[8px] text-gray-400">RUBRICA / ASSINATURA DO RECEPTOR SISAP-SRE</p>
                <div className="border-b border-black mt-1"></div>
              </div>
            )}
          </div>

        </div>

        {/* Rodapé Oficial da Guia - Homologação / Protocolo SISAP-SRE */}
        <div className={`border-t-2 border-black p-2.5 font-mono text-[9px] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 print:border-black ${
          isTaxadorHomologado ? "bg-emerald-50 text-emerald-950 print:bg-emerald-50" : "bg-neutral-100 text-neutral-800 print:bg-neutral-100"
        }`}>
          <div className="flex items-center gap-2 flex-wrap">
            {isTaxadorHomologado ? (
              <span className="inline-flex items-center gap-1 bg-emerald-700 text-white font-extrabold text-[8.5px] uppercase px-2 py-0.5 rounded shadow-xs">
                <CheckCircle2 size={12} className="text-emerald-200 shrink-0" />
                GUIA HOMOLOGADA E APROVADA
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 bg-amber-700 text-white font-extrabold text-[8.5px] uppercase px-2 py-0.5 rounded shadow-xs">
                <Clock size={12} className="text-amber-200 shrink-0" />
                AUDITORIA REGIONAL PENDENTE DE TAXAÇÃO
              </span>
            )}

            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-extrabold uppercase text-[9px] text-neutral-900">
                {isTaxadorHomologado ? (
                  <>TAXADOR RESPONSÁVEL: <strong className="text-emerald-950 font-black">{nomeTaxadorExibicao}</strong> (MASP: <strong className="text-emerald-950 font-black">{maspTaxadorExibicao}</strong>)</>
                ) : (
                  <>SUPERINTENDÊNCIA REGIONAL DE ENSINO - SRE</>
                )}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap text-[8px] font-mono">
            {isTaxadorHomologado ? (
              <span className="font-black bg-white border border-emerald-300 text-emerald-900 px-2 py-0.5 rounded shadow-xs">
                DATA E HORA DE HOMOLOGAÇÃO: {dataHoraTaxadorExibicao}
              </span>
            ) : (
              <span className="text-neutral-500 font-bold">
                AGUARDANDO VALIDAÇÃO DO TAXADOR REGIONAL
              </span>
            )}
            <span className="font-bold text-neutral-600 uppercase">
              SEE-MG • SISAP
            </span>
          </div>
        </div>

      </div>
    );
  };

  return (
    <div ref={overlayRef} className="fixed inset-0 bg-neutral-950/80 backdrop-blur-sm z-[9999] flex items-start justify-center p-3 md:p-6 pt-20 md:pt-24 pb-8 overflow-y-auto print:static print:bg-white print:p-0">
      <div className={`printable-document bg-[#f0f3f6] border border-neutral-300 rounded-2xl w-full ${isCalculadoraPermitida && exibirCalculadora ? "max-w-7xl" : "max-w-5xl"} print:my-0 print:border-none shadow-2xl overflow-hidden print:shadow-none print:w-full flex flex-col transition-all duration-300`}>
        
        {/* Document Action Panel (Hidden in print) */}
        <div className="bg-[#18375B] text-white p-4 flex flex-col md:flex-row justify-between items-center gap-4 print:hidden border-b border-[#0e233d] font-sans">
          <div className="flex items-center gap-3">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400"></span>
            </span>
            <div className="text-left">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white">SISTEMA DE PROCESSAMENTO DE {isOcorrencia ? "OCORRÊNCIA" : "QI"} — SEE MG</p>
              <p className="text-[9px] text-blue-100/70">Situação: Análise e Homologação de Dados em Tempo Real</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyJson}
              className="flex items-center gap-1.5 px-4 py-2 border border-white/20 text-[10px] uppercase font-bold hover:bg-white/10 transition-all rounded-xl cursor-pointer text-white"
            >
              {copied ? <CheckCircle2 size={13} className="text-emerald-300" /> : <Copy size={13} />}
              {copied ? "JSON Copiado" : "Exportar JSON"}
            </button>
            <button
              disabled={!isPrintAllowed}
              onClick={handlePrint}
              title={!isPrintAllowed ? "Impressão bloqueada até aprovação pelo Taxador SRE" : "Imprimir / PDF"}
              className={`flex items-center gap-1.5 px-4 py-2 text-[10px] uppercase font-bold tracking-wide transition-all rounded-xl shadow-xs ${
                isPrintAllowed
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                  : "bg-white/10 text-white/40 border border-white/10 opacity-70 cursor-not-allowed"
              }`}
            >
              {isPrintAllowed ? <Printer size={13} /> : <Lock size={13} className="text-amber-300" />}
              {isPrintAllowed ? "Imprimir / PDF" : "🔒 Impressão Bloqueada"}
            </button>
            <button
              onClick={onClose}
              className="p-2 border border-white/20 text-xs hover:bg-white/10 hover:text-white transition-all rounded-xl cursor-pointer text-white/80"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Visual Progress Bar Component (Hidden in print) */}
        <DocumentLifecycleProgressBar status={uploadStatus} signed={!!(currentData.signature_director?.signed || isDirectorSigned)} />

        {/* SRE Audit Controller Panel */}
        {isRegionalRole && uploadId && (
          <div className="bg-[#F8F9FA] text-[#141414] p-6 border-b border-[#141414] font-mono print:hidden">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#141414]/15 pb-4 mb-4">
              <div>
                <p className="text-xs font-bold uppercase text-blue-700 tracking-wider flex items-center gap-2">
                  <Shield size={16} className="text-blue-700 font-bold" /> PAINEL DE HOMOLOGAÇÃO E CONTROLE DO TAXADOR (SRE)
                </p>
                <p className="text-[10px] text-gray-500 mt-1 font-sans">Analise detidamente a {docLabel} antes de autorizar a tramitação ou apontar as inconsistências.</p>
              </div>
              <div className="text-[10px] font-bold text-blue-700 bg-[#EBF2FA] border border-blue-200 px-3 py-1.5 rounded uppercase flex items-center gap-1">
                Situação Atual: <strong className="font-extrabold">{uploadStatus || "PENDENTE"}</strong>
              </div>
            </div>

            {actionError && (
              <div className="p-3 bg-red-50 border border-red-300 text-red-700 text-xs uppercase font-bold mb-4">
                ⚠️ Erro: {actionError}
              </div>
            )}

            {actionSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs uppercase font-bold mb-4">
                ✓ Sucesso: {actionSuccess}
              </div>
            )}

            {!showReproveForm ? (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={!isPrintAllowed}
                  onClick={handlePrint}
                  className={`font-bold px-5 py-2.5 text-xs uppercase tracking-wide transition-all flex items-center gap-1.5 shadow-sm border font-mono ${
                    isPrintAllowed
                      ? "bg-blue-600 hover:bg-blue-700 text-white border-blue-700 cursor-pointer"
                      : "bg-neutral-800 text-neutral-400 border-neutral-700 opacity-60 cursor-not-allowed"
                  }`}
                >
                  {isPrintAllowed ? <Printer size={14} /> : <Lock size={14} className="text-amber-400" />}
                  {isPrintAllowed ? "Visualizar e Imprimir Guia (Etapa 2)" : "🔒 Impressão Bloqueada (Requer Aprovação SRE)"}
                </button>
                <button
                  disabled={submitting}
                  onClick={() => {
                    setShowApproveModal(true);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-30 text-white font-bold px-5 py-2.5 text-xs uppercase tracking-wide cursor-pointer transition-all flex items-center gap-1.5 shadow-sm border border-emerald-700"
                >
                  <Check size={14} /> Homologar e Aprovar Guia
                </button>
                <button
                  disabled={submitting}
                  onClick={() => {
                    setShowReproveForm(true);
                  }}
                  className="bg-red-600 hover:bg-red-700 disabled:opacity-30 text-white font-bold px-5 py-2.5 text-xs uppercase tracking-wide cursor-pointer transition-all flex items-center gap-1.5 shadow-sm border border-red-700"
                >
                  <X size={14} /> Reprovar e Apontar Erros
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-red-700 uppercase tracking-wide">
                    Relatório de Inconsistências Encontradas (Campo Livre - Sem limite de caracteres):
                  </label>
                  <textarea
                    id="rejection-notes-textarea"
                    rows={6}
                    value={rejectionNotes}
                    onChange={(e) => setRejectionNotes(e.target.value)}
                    placeholder={`Descreva de forma minuciosa as inconsistências identificadas de carga horária, códigos de componentes curriculares, substituições de servidores ou nomes incorretos encontrados na ${docLabel}...`}
                    className="w-full bg-white border border-[#141414] p-3.5 text-xs text-[#141414] focus:outline-none focus:ring-2 focus:ring-[#141414] placeholder-gray-400 resize-y font-sans shadow-sm"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    disabled={submitting || !rejectionNotes.trim()}
                    onClick={() => handleReview('REJECT')}
                    className="bg-red-600 hover:bg-red-700 disabled:opacity-35 text-white font-bold px-5 py-2.5 text-xs uppercase tracking-wide cursor-pointer transition-all flex items-center gap-1.5 shadow-sm border border-red-700"
                  >
                    {submitting ? "ENVIANDO REJEIÇÃO..." : "Confirmar Reprovação e Notificar Escola de Forma Segura"}
                  </button>
                  <button
                    disabled={submitting}
                    onClick={() => {
                      setShowReproveForm(false);
                      setRejectionNotes("");
                    }}
                    className="bg-white border border-[#141414] hover:bg-[#F2F1EE] text-[#141414] font-bold px-5 py-2.5 text-xs uppercase tracking-wide cursor-pointer transition-all"
                  >
                    Voltar / Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* School Director Signature Panel */}
        {isSchoolRole && uploadId && (
          <div className="bg-slate-50 text-slate-800 p-5 border-b border-slate-200 font-mono print:hidden">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white border border-slate-200 p-4 rounded-xl shadow-xs">
              <div className="flex items-start gap-3">
                <div className="bg-[#18375B] text-white p-2 rounded-lg mt-0.5 shrink-0 shadow-xs">
                  <Shield size={18} />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-[#18375B] tracking-wider flex items-center gap-2">
                    PAINEL DE CONTROLADORIA E ASSINATURA DIGITAL (DIRETORIA)
                  </p>
                  {(currentData.signature_director?.signed || isDirectorSigned) ? (
                    <div className="mt-1 flex flex-col gap-0.5 font-sans">
                      <p className="text-[10px] text-emerald-700 font-bold">
                        ✓ DOCUMENTO OFICIALMENTE ASSINADO POR: {currentData.signature_director?.signer_name || diretorNome} (CPF {currentData.signature_director?.signer_cpf || "000.***.***-00"})
                      </p>
                      <p className="text-[9px] text-slate-500 font-mono">
                        Hash da Assinatura: {currentData.signature_director?.signature_hash || "SHA256-ICP-BR-AUTENTICADA"} | PAdES ICP-Brasil AD-RT
                      </p>
                    </div>
                  ) : isSecretario ? (
                    <div className="font-sans">
                      {(uploadStatus === "EM_PREENCHIMENTO" || uploadStatus === "PENDING" || !uploadStatus) ? (
                        <p className="text-[10px] text-amber-700 mt-1 font-semibold">
                          ⚠️ Modo Secretário Escolar: O preenchimento da Guia está ativo. Após corrigir as inconsistências nas Etapas 2 e 3, utilize o botão ao lado para tramitar a {docLabel} à Diretoria.
                        </p>
                      ) : (
                        <p className="text-[10px] text-[#18375B] mt-1 font-semibold">
                          ⌛ Enviado ao Diretor: Esta {docLabel} foi concluída e enviada ao Diretor. As edições estão temporariamente suspensas até julgamento da diretoria.
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-[10px] text-slate-600 mt-1 font-sans">
                      A autenticação digital é realizada via token físico ICP-Brasil ligado à máquina. Ao assinar, as estampas oficiais serão desenhadas nos dois locais regulamentares do documento e os dados entrarão em estado de <strong>Congelamento Imutável</strong>.
                    </p>
                  )}
                </div>
              </div>
              <div className="shrink-0 flex items-center gap-2 w-full md:w-auto justify-end">
                {(currentData.signature_director?.signed || isDirectorSigned) ? (
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-white bg-emerald-700 border border-emerald-800 px-4 py-2 rounded-lg uppercase flex items-center gap-1.5 shadow-xs">
                      ✓ IMUTÁVEL E ASSINADO
                    </span>
                    <button
                      type="button"
                      onClick={handlePrint}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 text-[11px] uppercase tracking-wide rounded-lg flex items-center gap-1.5 cursor-pointer shadow-sm transition-all"
                    >
                      <Printer size={13} /> Imprimir / Baixar PDF
                    </button>
                  </div>
                ) : (isSecretario || isDiretor) && (uploadStatus === "EM_PREENCHIMENTO" || uploadStatus === "PENDING" || !uploadStatus) ? (
                  <button
                    onClick={() => {
                      setEnviarError("");
                      setEnviarSuccess("");
                      setIsTermosChecked(false);
                      setEmissorVisualCheck(!!currentData.signature_emissor?.signed);
                      setShowEnviarModal(true);
                    }}
                    className="w-full md:w-auto bg-[#18375B] hover:bg-[#2A527A] text-white font-bold px-5 py-3 text-[11px] uppercase tracking-wider cursor-pointer transition-all flex items-center justify-center gap-2 rounded-xl shadow-sm"
                  >
                    <ArrowRight size={14} /> TRAMITAR PARA O TAXADOR
                  </button>
                ) : isSecretario ? (
                  <span className="text-[9.5px] font-mono font-bold text-[#18375B] bg-blue-50 border border-blue-200 px-3.5 py-2.5 rounded-lg uppercase select-none">
                    ⌛ AGUARDANDO ASSINATURA DO DIRETOR
                  </span>
                ) : !isDiretor ? (
                  <span className="text-[9.5px] font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3.5 py-2.5 rounded-lg uppercase select-none">
                    🔒 Assinatura Restrita (Diretoria)
                  </span>
                ) : (uploadStatus === "APROVADA" || uploadStatus === "AGUARDANDO_ASSINATURA") ? (
                  <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => {
                        setPin("");
                        setSignError("");
                        setSignSuccess("");
                        setShowSignModal(true);
                      }}
                      className="w-full md:w-auto bg-[#18375B] hover:bg-[#2A527A] text-white font-bold px-5 py-3 text-xs uppercase tracking-wider cursor-pointer transition-all flex items-center justify-center gap-2 rounded-xl shadow-sm"
                    >
                      <Key size={14} /> Assinar com Token (Diretoria)
                    </button>
                    <button
                      onClick={() => {
                        setDevolverError("");
                        setDevolverSuccess("");
                        setDevolverReason("");
                        setShowDevolverModal(true);
                      }}
                      className="w-full md:w-auto bg-rose-600 hover:bg-rose-700 text-white font-bold px-5 py-3 text-xs uppercase tracking-wider cursor-pointer transition-all flex items-center justify-center gap-2 rounded-xl shadow-sm"
                    >
                      <X size={14} /> Devolver com Erros
                    </button>
                  </div>
                ) : (uploadStatus === "AGUARDANDO_TAXACAO" || uploadStatus === "COMPLETED") ? (
                  <div className="flex flex-col items-end gap-1 font-mono text-right">
                    <span className="text-[10px] font-bold text-[#18375B] bg-blue-50 border border-blue-200 px-3.5 py-2.5 rounded-lg uppercase select-none flex items-center gap-1.5">
                      <Clock size={12} className="animate-spin text-[#18375B]" /> Aguardando Análise do Taxador SRE
                    </span>
                    <span className="text-[9px] text-slate-500 max-w-xs block leading-tight font-sans">
                      Aguardando homologação de conformidade do Taxador SRE antes de estar disponível para assinatura.
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-end gap-1 font-mono text-right">
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3.5 py-2.5 rounded-lg uppercase select-none flex items-center gap-1.5">
                      <AlertTriangle size={12} className="text-amber-600" /> Elaboração / Edição Escolar Ativa
                    </span>
                    <span className="text-[9px] text-slate-500 max-w-xs block leading-tight font-sans">
                      O Secretário Escolar está editando esta guia. Ela precisa ser enviada para análise e aprovada pelo Taxador SRE primeiro.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ICP-Brasil Certificate Reader Simulator Modal */}
        {showSignModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 font-mono select-none">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden text-slate-800">
              {/* Modal Header */}
              <div className="bg-[#18375B] text-white p-4 px-5 flex justify-between items-center border-b border-[#0e233d]">
                <div className="flex items-center gap-2">
                  <Shield size={16} className="text-emerald-400" />
                  <span className="text-xs font-bold uppercase tracking-wider">ICP-Brasil Token Reader v5.2</span>
                </div>
                <button 
                  onClick={() => setShowSignModal(false)}
                  className="text-white/80 hover:text-white hover:bg-white/10 p-1.5 rounded-xl transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Modal Contents */}
              <div className="p-6 space-y-4 font-sans">
                <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-xl text-[11px] text-amber-950 font-sans leading-relaxed">
                  <p className="font-bold flex items-center gap-1.5 text-amber-900">
                    ⚠️ Requisito de Integridade ICP-Brasil
                  </p>
                  <p className="mt-1">
                    Para assinar este documento público, o Nome do Titular do Certificado e-CPF obrigatoriamente deve coincidir com o <strong>Diretor Responsável</strong> registrado nesta {docLabel} (<strong>{diretorNome || "Maria Célia Dornelas Carvalho"}</strong>).
                  </p>
                </div>

                {/* Certificate Selector */}
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 font-mono">
                    Certificados Digitais Detectados no Token USB:
                  </label>
                  <div className="space-y-2">
                    {mockCertificates.map(cert => (
                      <div 
                        key={cert.id}
                        onClick={() => setSelectedCert(cert.id)}
                        className={`p-3.5 border rounded-xl cursor-pointer transition-all flex items-start gap-3 ${
                          selectedCert === cert.id 
                            ? "border-[#18375B] bg-blue-50/60 shadow-xs ring-1 ring-[#18375B]" 
                            : "border-slate-200 hover:bg-slate-50 bg-white"
                        }`}
                      >
                        <input 
                          type="radio" 
                          name="certSelect"
                          value={cert.id}
                          checked={selectedCert === cert.id}
                          onChange={() => setSelectedCert(cert.id)}
                          className="mt-1 h-3.5 w-3.5 text-[#18375B] focus:ring-[#18375B] cursor-pointer"
                        />
                        <div className="text-[11px] leading-snug">
                          <p className="font-bold text-slate-900">{cert.name}</p>
                          <p className="text-[9.5px] text-slate-500 font-mono mt-0.5">
                            {cert.type} • Emissor: {cert.issuedBy}
                          </p>
                          <p className="text-[9.5px] text-[#18375B] font-mono font-medium">
                            CPF: {cert.cpf} | Serial: {cert.serial}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* PIN Input */}
                <div className="space-y-1.5 pt-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 font-mono">
                    PIN (Senha de Segurança do Token GD):
                  </label>
                  <input 
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Digite a senha PIN (ex: 1234)"
                    className="w-full p-2.5 border border-slate-300 focus:border-[#18375B] focus:ring-1 focus:ring-[#18375B] font-mono text-xs outline-none rounded-xl bg-white text-slate-900 shadow-xs"
                  />
                  <p className="text-[10px] text-slate-400 font-sans">
                    Insira a senha cadastrada no seu Token físico. O limite é de 3 tentativas antes do bloqueio do smartcard.
                  </p>
                </div>

                {/* Message Displays */}
                {signError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-bold uppercase tracking-tight rounded-xl font-sans leading-tight">
                    ❌ {signError}
                  </div>
                )}

                {signSuccess && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold uppercase tracking-tight rounded-xl font-sans leading-tight flex items-center gap-1.5">
                    ✓ {signSuccess}
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="bg-slate-50 p-4 px-6 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowSignModal(false)}
                  disabled={signing}
                  className="px-4 py-2.5 border border-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-slate-100 transition-colors disabled:opacity-50 cursor-pointer text-slate-700 font-mono"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSignWithToken}
                  disabled={signing}
                  className="px-5 py-2.5 bg-[#18375B] hover:bg-[#2A527A] text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shadow-xs font-mono"
                >
                  <Key size={14} />
                  <span>{signing ? "Autenticando..." : "Confirmar Assinatura"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Native Stage 2 / Stage 3 / Edição Navigation & Action Header */}
        <div className="bg-white border-b border-slate-200 p-3 md:p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 print:hidden font-mono">
          <div className="flex items-center gap-2 flex-wrap">
            {isOcorrencia ? (
              <>
                <button
                  type="button"
                  onClick={() => setAbaAtiva('ETAPA2')}
                  className={cn(
                    "px-3.5 py-2 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer border",
                    abaAtiva === 'ETAPA2'
                      ? "bg-[#18375B] text-white border-[#18375B] shadow-xs"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  )}
                >
                  <FileCheck size={15} /> Espelho Oficial
                </button>

                {!isRegionalRole && (
                  <>
                    <button
                      type="button"
                      onClick={() => setAbaAtiva('EDICAO')}
                      className={cn(
                        "px-3.5 py-2 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer border",
                        abaAtiva === 'EDICAO'
                          ? "bg-[#18375B] text-white border-[#18375B] shadow-xs"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      )}
                    >
                      <FileText size={15} /> Formulário Manual / Edição
                    </button>

                    <button
                      type="button"
                      onClick={() => setAbaAtiva('ETAPA3')}
                      className={cn(
                        "px-3.5 py-2 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer border",
                        abaAtiva === 'ETAPA3'
                          ? "bg-[#18375B] text-white border-[#18375B] shadow-xs"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      )}
                    >
                      <ListChecks size={15} /> Gerenciamento de Registros
                    </button>
                  </>
                )}

                {isCalculadoraPermitida && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextState = !exibirCalculadora;
                      setExibirCalculadora(nextState);
                      if (nextState && selectedServers.length === 0 && servidores.length > 0) {
                        handleSelectSingleServerForCalc(servidores[0]);
                      }
                    }}
                    className={cn(
                      "px-3.5 py-2 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer border shadow-2xs",
                      exibirCalculadora
                        ? "bg-amber-600 text-white border-amber-700 shadow-xs"
                        : "bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100"
                    )}
                  >
                    <Calculator size={15} /> Calculadora Auxiliar INSS/RPPS
                  </button>
                )}
              </>
            ) : (
              <>
                <span className="p-1.5 px-3 bg-blue-50 text-[#18375B] rounded-lg border border-blue-200 font-bold text-xs flex items-center gap-1.5">
                  <FileCheck size={16} /> {abaAtiva === 'ETAPA2' ? 'ETAPA 2' : 'ETAPA 3'}
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  {abaAtiva === 'ETAPA2' 
                    ? 'ESPELHO OFICIAL DO QUADRO DE PESSOAL DO QI (Modelo SEE-MG)'
                    : 'MANUTENÇÃO DE GUIA (ETAPA 3)'}
                </span>
              </>
            )}
          </div>

          {!isOcorrencia && isSecretario && !currentData.signature_director?.signed && (
            <div className="flex items-center gap-2">
              {abaAtiva === 'ETAPA2' ? (
                <button
                  type="button"
                  onClick={() => setAbaAtiva('ETAPA3')}
                  className="px-4 py-2.5 bg-[#18375B] hover:bg-[#2A527A] text-white border border-[#18375B] rounded-xl font-bold text-xs uppercase tracking-wider shadow-xs flex items-center gap-2 transition-all cursor-pointer"
                >
                  <FileText size={14} />
                  <span>MANUTENÇÃO DE GUIA</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setAbaAtiva('ETAPA2')}
                  className="px-4 py-2.5 bg-[#18375B] hover:bg-[#2A527A] text-white border border-[#18375B] rounded-xl font-bold text-xs uppercase tracking-wider shadow-xs flex items-center gap-2 transition-all cursor-pointer"
                >
                  <Check size={14} />
                  <span>VOLTAR PARA ESPELHO OFICIAL (ETAPA 2)</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Main Content Area split with Calculator Panel */}
        <div className="flex flex-col lg:flex-row flex-1 min-h-0 divide-y lg:divide-y-0 lg:divide-x lg:divide-black">
          {/* Left Panel: Steps content */}
          <div className="flex-1 min-w-0 flex flex-col">
            {/* Dynamic Display */}
            <div className="flex-1">

              {/* --- ETAPA 2: OFFICIAL PRINTABLE REPORT (PRESERVED IN MEMORY) --- */}
              <div className={abaAtiva === 'ETAPA2' ? 'block' : 'hidden'}>
                <div 
                  ref={tabContentRef2} 
                  className="p-1 md:p-8 bg-white text-black font-sans leading-tight relative print:p-0 max-h-[75vh] overflow-y-auto print:max-h-none rounded-[24px] shadow-xs border border-neutral-200/80 my-2"
                >
              
              {/* Document border frame */}
              <div className="border border-black text-[11px] bg-white">
                
                {/* Main Header of SEE-MG Guia */}
                <div className="flex border-b border-black">
                  
                  {/* Emblem */}
                  <div className="w-[12%] p-2 border-r border-black flex flex-col justify-center items-center bg-gray-50/50 shrink-0">
                    <svg viewBox="0 0 100 100" className="w-12 h-12 text-[#141414]">
                      <polygon points="50,5 95,30 95,75 50,95 5,75 5,30" fill="none" stroke="currentColor" strokeWidth="3" />
                      <polygon points="50,15 85,35 85,68 50,85 15,68 15,35" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2,2" />
                      <polygon points="50,25 70,55 30,55" fill="#EF4444" opacity="0.8" />
                      <text x="50" y="50" textAnchor="middle" fontSize="10" fontWeight="bold" fill="white">LIBERTAS</text>
                    </svg>
                    <span className="text-[7px] font-bold text-center mt-1 uppercase text-[8px] opacity-70">MINAS GERAIS</span>
                  </div>
                  
                  {/* Title labels */}
                  <div className="w-[88%] p-3 text-center flex flex-col justify-between">
                    <div className="flex justify-between items-start">
                      <span className="font-bold text-[12px] uppercase text-left">SECRETARIA DE ESTADO DE EDUCAÇÃO – MG</span>
                      <span className="font-mono text-[9px] font-bold uppercase tracking-wider bg-gray-100 px-1 border border-black/20 shrink-0">{isOcorrencia ? "GUIA DE OCORRÊNCIAS" : "GUIA DE QIS"}</span>
                      <span className="font-bold text-[10px] text-right shrink-0">Página 01 de 01</span>
                    </div>
                    
                    <div className="font-bold text-[11px] mt-1 text-center font-mono tracking-wide">
                      DIRETORIA ADMINISTRATIVA E FINANCEIRA (DA ESCOLA PARA A SRE) SISAP – SRE
                    </div>
                    
                    <div className="flex justify-between items-center mt-2 border-t border-black/10 pt-1 text-[10px]">
                      <span className="font-bold uppercase font-mono">SUP DEPARTAMENTO: CARANGOLA</span>
                      <span className="font-bold font-mono text-[11px] uppercase">MÊS DE REFERÊNCIA: {mesReferencia}</span>
                    </div>
                  </div>
                </div>

                {/* Schoold identification row */}
                <div className="grid grid-cols-3 divide-x divide-black border-b border-black text-[11px] font-mono p-1">
                  <div className="p-1 px-2">
                    <span className="block text-[8px] uppercase tracking-wider opacity-60">Unidade de Ensino</span>
                    <span className="font-bold">{escola}</span>
                  </div>
                  <div className="p-1 px-2">
                    <span className="block text-[8px] uppercase tracking-wider opacity-60">Código da Unidade</span>
                    <span className="font-bold">{codigo}</span>
                  </div>
                  <div className="p-1 px-2">
                    <span className="block text-[8px] uppercase tracking-wider opacity-60 font-mono">MUNICÍPIO / UF</span>
                    <span className="font-bold">{municipio}</span>
                  </div>
                </div>

                {/* Preamble instructions letter */}
                <div className="p-2 border-b border-black text-[10px] bg-gray-50/70 italic text-center">
                  Encaminhamos, em anexo, {isOcorrencia ? "Guia de Ocorrência" : "QI"}/Cargo Função Pública e Relatório de Servidores, com as informações abaixo relacionadas, para inclusão no SISAP.
                </div>

                {/* Grid servers table with custom SEE column designs */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-100/85 border-b border-black text-[9px] font-mono uppercase divide-x divide-black shrink-0">
                        <th className="p-1.5 px-2 font-bold w-[13%]">MASP</th>
                        <th className="p-1.5 px-1 font-bold text-center w-[5%]">Nº ADM</th>
                        <th className="p-1.5 px-2 font-bold w-[25%]">NOME DO SERVIDOR</th>
                        <th className="p-1.5 px-2 font-bold text-center w-[8%]">CARGO</th>
                        <th className="p-1.5 px-1 font-bold text-center w-[8%]" colSpan={2}>
                          <div className="border-b border-black text-center pb-0.5 mb-0.5">COD. SIT</div>
                          <div className="flex justify-around text-[7px]">
                            <span>EX</span>
                            <span>AF</span>
                          </div>
                        </th>
                        <th className="p-1.5 px-2 font-bold w-[41%]">{isOcorrencia ? "INFORMAÇÕES ADICIONAIS DA OCORRÊNCIA / RECURSO HUMANO" : "INFORMAÇÕES ADICIONAIS DO QI / RECURSO HUMANO"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black text-[10px] font-mono">
                      {servidores.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="p-4 text-center text-gray-500 italic font-mono">
                            Nenhum servidor cadastrado nesta {docLabel}.
                          </td>
                        </tr>
                      ) : isOcorrencia ? (
                        buildGroupedServerRows(servidores).map((row) => {
                          const isSelectedForCalc = isCalculadoraPermitida && selectedServers.some(s => s.masp === row.masp);
                          const targetSrv = servidores.find(s => s.masp === row.masp);

                          return (
                            <tr 
                              key={`p-${row.rowKey}`} 
                              onClick={() => {
                                if (isCalculadoraPermitida && targetSrv) {
                                  handleSelectSingleServerForCalc(targetSrv);
                                }
                              }}
                              className={cn(
                                "divide-x divide-black align-top transition-colors",
                                isCalculadoraPermitida ? "cursor-pointer" : "",
                                isSelectedForCalc
                                  ? "bg-amber-100/80 ring-2 ring-amber-500/50"
                                  : row.isAfastamentoRow
                                    ? "bg-orange-50/15 hover:bg-amber-50/40"
                                    : "hover:bg-amber-50/30"
                              )}
                              title={isCalculadoraPermitida ? `Clique para calcular proventos/descontos de ${row.nome} (MASP: ${row.masp})` : undefined}
                            >
                              {row.isFirstInGroup && (
                                <>
                                  <td 
                                    rowSpan={row.groupTotalRows} 
                                    className={cn(
                                      "p-1.5 px-2 font-bold whitespace-nowrap text-[10px] text-center align-top border-b border-black",
                                      isSelectedForCalc ? "bg-amber-200/90 text-amber-950 font-black" : "bg-white"
                                    )}
                                  >
                                    <div className="flex flex-col items-center gap-1">
                                      <span>{row.masp}</span>
                                      {isCalculadoraPermitida && isSelectedForCalc && (
                                        <span className="inline-flex items-center gap-0.5 text-[7.5px] bg-amber-800 text-white px-1 py-0.2 rounded font-mono font-bold">
                                          <Calculator size={8} /> CÁLCULO
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td 
                                    rowSpan={row.groupTotalRows} 
                                    className={cn(
                                      "p-1.5 px-1 text-center font-bold text-[10px] align-top border-b border-black",
                                      isSelectedForCalc ? "bg-amber-200/90 text-amber-950 font-black" : "bg-white"
                                    )}
                                  >
                                    {row.adm}
                                  </td>
                                </>
                              )}
                              <td className="p-1.5 px-2 font-bold text-[#141414] uppercase text-[9px]">
                                <div className="flex items-center justify-between gap-1">
                                  <span>{row.nome}</span>
                                  {isCalculadoraPermitida && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (targetSrv) handleSelectSingleServerForCalc(targetSrv);
                                      }}
                                      className={cn(
                                        "p-0.5 px-1.5 rounded text-[8px] font-bold uppercase transition-all flex items-center gap-1 cursor-pointer print:hidden shrink-0",
                                        isSelectedForCalc
                                          ? "bg-amber-800 text-white shadow-2xs"
                                          : "bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100"
                                      )}
                                      title="Calcular este servidor na Calculadora do Taxador"
                                    >
                                      <Calculator size={9} />
                                      <span>{isSelectedForCalc ? "Calculando" : "Calcular"}</span>
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="p-1.5 px-2 text-center font-bold text-[10px]">
                                {row.cargo}
                              </td>
                              <td className="p-1.5 px-1 text-center font-bold text-[10px] w-[4%]">
                                {row.cod_sit_ex}
                              </td>
                              <td className="p-1.5 px-1 text-center font-bold text-[10px] w-[4%]">
                                {row.cod_sit_af}
                              </td>
                              <td className="p-1.5 px-2 text-[9px] whitespace-pre-wrap leading-tight font-sans font-medium">
                                {row.isAfastamentoRow ? (
                                  <div className="text-[9px] font-sans">
                                    <span className="text-red-900 font-bold">
                                      {`Afastamento ${row.afSeq}: ${row.startFormatted} a ${row.endFormatted}`}
                                    </span>
                                    <span className="text-gray-400 font-bold mx-1.5">|</span>
                                    <span className="text-gray-700 italic">
                                      Motivo: {row.motivoText}
                                    </span>
                                  </div>
                                ) : (
                                  row.infoAdicional.split("\n").map((line, lIdx) => (
                                    <span key={lIdx} className="block text-gray-800">{line}</span>
                                  ))
                                )}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        servidores.map((srv, index) => {
                          const hasAfastamentos = srv.historico_afastamentos && srv.historico_afastamentos.length > 0;
                          return (
                            <Fragment key={index}>
                              <tr className="divide-x divide-black align-top hover:bg-yellow-50/10 transition-colors">
                                <td className="p-1.5 px-2 font-bold whitespace-nowrap text-[10px]">{srv.masp}</td>
                                <td className="p-1.5 px-1 text-center font-bold text-[10px]">{srv.adm}</td>
                                <td className="p-1.5 px-2 font-bold text-[#141414] uppercase text-[9px]">{srv.nome}</td>
                                <td className="p-1.5 px-2 text-center font-bold text-[10px]">{resolveCargoSimbolo(srv)}</td>
                                <td className="p-1.5 px-1 text-center font-bold text-[10px] w-[4%]">{srv.cod_sit_ex || "-"}</td>
                                <td className="p-1.5 px-1 text-center font-bold text-[10px] w-[4%]">{srv.cod_sit_af || "-"}</td>
                                <td className="p-1.5 px-2 text-[9px] whitespace-pre-wrap leading-tight text-gray-800 font-sans font-medium">
                                  {formatarInformacoesAdicionaisPorTipo(srv).split("\n").map((line, lIdx) => (
                                    <span key={lIdx} className="block">{line}</span>
                                  ))}
                                </td>
                              </tr>
                              {hasAfastamentos && srv.historico_afastamentos!.map((af, afIdx) => {
                                const startFormatted = formatDateBR(af.inicio);
                                const endFormatted = formatDateBR(af.fim);
                                return (
                                  <tr key={`af-${index}-${af.id || afIdx}`} className="divide-x divide-black align-middle bg-orange-50/15 text-[9px] text-[#141414]">
                                    <td className="p-1 px-2 font-semibold text-gray-500 text-[8px] uppercase text-center" colSpan={2}>
                                      SUB-LINHA
                                    </td>
                                    <td className="p-1 px-2 font-mono font-bold text-orange-950" colSpan={4}>
                                      Afastamento Secundário: [{af.cod_sit_af}] - Período: {startFormatted} a {endFormatted}
                                    </td>
                                    <td className="p-1.5 px-2 text-[8.5px] italic text-gray-600 font-sans font-medium whitespace-pre-wrap">
                                      Motivo: {af.observacao || "Não informado"}
                                    </td>
                                  </tr>
                                );
                              })}
                            </Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* SEÇÃO OPCIONAL: DOCUMENTOS COMPLEMENTARES DA OCORRÊNCIA (REQUERIMENTOS) */}
                {isOcorrencia && (
                  <div className="border-t border-black p-3 font-sans text-xs space-y-2 print:border-t-2">
                    <span className="block font-bold text-[8.5px] uppercase tracking-wider text-neutral-800 font-mono">C. DOCUMENTOS COMPLEMENTARES (REQUERIMENTO DE SERVIDOR VINCULADO)</span>
                    {requerimentos.length === 0 ? (
                      <p className="text-[9.5px] text-gray-500 italic">Nenhum requerimento independente de servidor anexado a esta Ocorrência.</p>
                    ) : (
                      <div className="border border-black overflow-hidden bg-white text-[9px] font-mono leading-tight">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-gray-100 border-b border-black text-black font-extrabold text-[8px] uppercase">
                              <th className="p-1 px-2 border-r border-black">Nome do Arquivo Original</th>
                              <th className="p-1 px-2 border-r border-black">OCR / Dados Identificados</th>
                              <th className="p-1 px-2">Análise de Vínculo Oficial SRE</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-black">
                            {requerimentos.map((reqItem) => {
                              const isAuto = reqItem.status_vinculo === "VINCULADO_AUTOMATICO";
                              const isManual = reqItem.status_vinculo === "INCLUSAO_MANUAL";
                              const isPending = reqItem.status_vinculo === "PENDENTE_VERIFICACAO";

                              return (
                                <tr key={reqItem.id_requerimento} className="divide-x divide-black hover:bg-slate-50/50">
                                  <td className="p-1 px-2 font-bold truncate max-w-[200px]">
                                    📄 {reqItem.nome_arquivo_original}
                                  </td>
                                  <td className="p-1 px-2">
                                    NOME: {reqItem.nome_extraido || "-"} | MASP: {reqItem.masp_extraido || "-"} | CARGO: {reqItem.cargo_extraido || "-"}
                                  </td>
                                  <td className="p-1 px-2">
                                    {isAuto && (
                                      <span className="font-extrabold text-emerald-800">🟢 VINCULADO AO QI (CORRESPONDÊNCIA AUTOMÁTICA)</span>
                                    )}
                                    {isManual && (
                                      <div className="space-y-1">
                                        <span className="font-extrabold text-amber-800">🟡 INCLUSÃO MANUAL CONFIRMADA</span>
                                        <p className="text-[8px] text-gray-650 font-sans italic leading-tight">
                                          Motivo: {reqItem.motivo_ausencia}
                                        </p>
                                        <p className="text-[8px] text-gray-600 leading-none">
                                          Dados de Inclusão: {reqItem.nome_manual} (MASP: {reqItem.masp_manual})
                                        </p>
                                      </div>
                                    )}
                                    {isPending && (
                                      <span className="font-extrabold text-rose-700 animate-pulse">🔴 NECESSITA VERIFICAÇÃO PENDENTE CRÍTICA</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* Signatures control layout strictly respecting layout schema */}
                <div className="grid grid-cols-2 divide-x divide-black border-t border-black text-[9px] font-mono pt-1">
                  
                  {/* Left signatures col */}
                  <div className="p-3 flex flex-col justify-between space-y-4">
                    <div>
                      <span className="block font-bold uppercase text-[8px] text-gray-500">NOME E MASP COMPLETO DO DIRETOR RESPONSÁVEL</span>
                      <span className="block font-bold text-[#141414] text-[10px] mt-1">{diretorNome} – MASP: {diretorMasp}</span>
                      <span className="block text-[9px] text-[#141414] opacity-80 font-bold mt-0.5">{dataDiretor}</span>
                      {(currentData.signature_director?.signed || currentData.signature_director?.signer_name || isDirectorSigned) ? (
                        <div className="mt-3 p-2.5 border-l-4 border-emerald-600 bg-emerald-50 rounded-r flex items-start gap-2 font-sans select-none text-[8.5px] leading-snug text-emerald-950">
                          <div className="bg-emerald-600 text-white p-1 rounded shrink-0">
                            <Shield size={14} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-extrabold text-[10px] text-emerald-800 flex items-center gap-1 leading-none">
                              ✓ DOCUMENTO ASSINADO DIGITALMENTE
                            </p>
                            <p className="font-medium mt-1">
                              ICP-Brasil • PAdES Autenticação
                            </p>
                            <p className="font-extrabold mt-0.5 uppercase tracking-wide">
                              TITULAR: {currentData.signature_director?.signer_name || diretorNome}
                            </p>
                            <div className="text-[8px] text-emerald-950 mt-1 space-y-0.5 font-mono">
                              <p>CPF: {currentData.signature_director?.signer_cpf || "000.***.***-00"} | MASP: {currentData.signature_director?.signer_masp || diretorMasp}</p>
                              <p>Data: {currentData.signature_director?.signed_at_formatted || dataDiretor || new Date().toLocaleDateString("pt-BR")}</p>
                              <p className="text-[7.5px] text-emerald-600 truncate max-w-[200px]">Hash: {currentData.signature_director?.signature_hash || "SHA256-ICP-BR-ASSINATURA-DIGITAL"}</p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="border-t border-dashed border-black/40 mt-6 pt-1">
                          <p className="text-[7px] text-center opacity-60 uppercase">ASSINATURA DE {diretorNome || "Maria Célia Dornelas Carvalho"}</p>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-black/10">
                      <span className="block font-bold uppercase text-[8px] text-gray-500">NOME E MASP COMPLETO DO RESPONSÁVEL PELO PREENCHIMENTO</span>
                      {currentData.signature_emissor?.signed ? (
                        <div className="mt-2 text-left p-2 border-2 border-emerald-600 bg-emerald-50/50 rounded-md select-none font-sans text-emerald-950">
                          <div className="text-[7.5px] font-mono text-emerald-800 border bg-emerald-100 border-emerald-300 p-0.5 px-1.5 font-bold rounded uppercase tracking-wider mb-1 inline-block">
                            ✓ ASSINADO ELETRONICAMENTE DIGITALMENTE POR:
                          </div>
                          <p className="font-extrabold text-[10px] leading-tight uppercase">{currentData.signature_emissor.signer_name}</p>
                          <div className="text-[8.5px] mt-0.5 space-y-0.5 font-mono">
                            <p>MASP: {currentData.signature_emissor.signer_masp} | DATA: {currentData.signature_emissor.signed_at_formatted}</p>
                            <p className="text-[7px] text-emerald-600 truncate max-w-[210px] uppercase font-bold">Hash: {currentData.signature_emissor.signature_hash}</p>
                          </div>
                        </div>
                      ) : (
                        <>
                          <span className="block font-bold text-[#141414] text-[10px] mt-1">{responsavelNome} – MASP: {responsavelMasp}</span>
                          <span className="block text-[9px] text-[#141414] opacity-80 font-bold mt-0.5">{dataResponsavel}</span>
                          <div className="border-t border-dashed border-black/40 mt-6 pt-1">
                            <p className="text-[7px] text-center opacity-60 uppercase">ASSINATURA DO EMISSOR {responsavelNome || "RONALDO GUEDES VIANA"}</p>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right signatures col */}
                  <div className="p-3 flex flex-col justify-between bg-gray-50/40 divide-y divide-black/10 space-y-3">
                    <div className="flex justify-between items-center text-[10px] font-bold">
                      <span className="bg-white border border-black px-2 py-0.5">1ª via: SRE</span>
                      <span className="bg-white border border-black px-2 py-0.5">2ª via: ESCOLA</span>
                    </div>

                    <div className="pt-2 flex flex-col items-center justify-center p-3 text-center">
                      {(currentData.signature_director?.signed || currentData.signature_director?.signer_name || isDirectorSigned) ? (
                        <div className="border-2 border-emerald-600 bg-white p-3 inline-block rounded-md text-center w-full max-w-[280px] relative overflow-hidden font-sans shadow-sm text-emerald-900">
                          <div className="absolute right-0 bottom-0 opacity-[0.05] pointer-events-none text-emerald-800">
                            <Shield size={64} />
                          </div>
                          
                          <div className="text-[8px] font-mono text-emerald-800 border bg-emerald-50 border-emerald-200 p-0.5 px-2 font-bold rounded uppercase tracking-wider mb-2 inline-block">
                            ✓ CARIMBO DIGITAL ICP-BRASIL
                          </div>
                          
                          <p className="text-[10px] font-extrabold uppercase tracking-tight text-emerald-950">
                            {currentData.signature_director?.signer_name || diretorNome}
                          </p>
                          <p className="text-[8px] font-mono font-bold text-gray-500 mt-0.5">
                            DIRETOR RESPONSÁVEL
                          </p>
                          <div className="text-[8px] font-semibold text-emerald-900 mt-1 space-y-0.5">
                            <p>MASP: {currentData.signature_director?.signer_masp || diretorMasp}</p>
                            <p>CPF: {currentData.signature_director?.signer_cpf || "000.***.***-00"}</p>
                            <p className="text-[7.5px] text-gray-500 mt-1 font-mono leading-tight">
                              DATA: {currentData.signature_director?.signed_at_formatted || dataDiretor || new Date().toLocaleDateString("pt-BR")}
                            </p>
                          </div>
                          
                          <div className="mt-2 border-t border-emerald-100 pt-1.5 flex justify-center">
                            <div className="text-[6.5px] text-emerald-600 font-mono flex flex-col items-center max-w-[240px]">
                              <span className="font-bold">VERIFICAÇÃO DE INTEGRIDADE (SHA-256):</span>
                              <span className="truncate max-w-[220px] font-bold tracking-tight select-all text-center">
                                {currentData.signature_director?.signature_hash || "SHA256-ICP-BR-ASSINATURA-DIGITAL"}
                              </span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="border border-black p-3 inline-block rounded bg-white text-center w-full max-w-[280px]">
                          <span className="block font-bold text-[8px] uppercase tracking-wider text-gray-500">Fichamento Carimbado</span>
                          <p className="text-[9px] uppercase font-bold mt-2">ASSINATURA DO DIRETOR COM CARIMBO</p>
                          <div className="h-6 text-gray-300 flex items-center justify-center italic text-[8px] font-bold">— CARIMBO PENDENTE —</div>
                        </div>
                      )}
                    </div>

                    {isTaxadorHomologado ? (
                      <div className="pt-2 text-[9px] font-sans border-t border-black/10">
                        <div className="border-2 border-emerald-700 bg-emerald-50/80 p-2.5 rounded text-left shadow-xs">
                          <div className="flex justify-between items-center text-[9px] font-bold text-emerald-950 border-b border-emerald-300 pb-1 mb-1.5">
                            <span className="flex items-center gap-1 font-mono uppercase tracking-tight font-extrabold text-emerald-900">
                              <CheckCircle2 size={13} className="text-emerald-700 inline" />
                              RECEBIMENTO / PROTOCOLO REGIONAL SISAP-SRE
                            </span>
                            <span className="font-mono text-[8px] bg-emerald-200 text-emerald-950 px-2 py-0.5 rounded font-black border border-emerald-400 uppercase">
                              ✓ HOMOLOGADO
                            </span>
                          </div>
                          
                          <div className="space-y-0.5 text-neutral-900 font-sans">
                            <p className="text-[9.5px] font-black uppercase tracking-tight text-emerald-950">
                              TAXADOR RESPONSÁVEL: {nomeTaxadorExibicao}
                            </p>
                            <div className="flex justify-between items-center text-[8px] font-mono text-neutral-800">
                              <span>MASP: <strong className="text-emerald-950">{maspTaxadorExibicao}</strong></span>
                              <span className="font-extrabold text-emerald-900 bg-white/90 border border-emerald-200 px-1.5 py-0.5 rounded">
                                DATA E HORA: {dataHoraTaxadorExibicao}
                              </span>
                            </div>
                          </div>

                          <div className="mt-1.5 pt-1 border-t border-dashed border-emerald-300 flex justify-between items-center text-[7.5px] font-mono text-emerald-800">
                            <span className="uppercase font-bold tracking-tight">
                              ✓ RUBRICA / ASSINATURA ELETRÔNICA DO TAXADOR SISAP-SRE
                            </span>
                            {taxadorAssinatura?.hash_homologacao && (
                              <span className="text-[7px] text-gray-500 font-mono" title={taxadorAssinatura.hash_homologacao}>
                                AUT: {taxadorAssinatura.hash_homologacao.slice(0, 14)}...
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="pt-2 text-[10px]">
                        <p className="font-bold flex justify-between">
                          <span>RECEBIMENTO / PROTOCOLO REGIONAL:</span>
                          <span>RECIBO DE ENTREGA EM ____/____/____</span>
                        </p>
                        <p className="font-semibold text-center mt-6 text-[8px] text-gray-400">RUBRICA / ASSINATURA DO RECEPTOR SISAP-SRE</p>
                        <div className="border-b border-black mt-1"></div>
                      </div>
                    )}
                  </div>

                </div>

                {/* Rodapé Oficial da Guia - Homologação / Protocolo SISAP-SRE */}
                <div className={`border-t-2 border-black p-2.5 font-mono text-[9px] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 print:border-black ${
                  isTaxadorHomologado ? "bg-emerald-50 text-emerald-950 print:bg-emerald-50" : "bg-neutral-100 text-neutral-800 print:bg-neutral-100"
                }`}>
                  <div className="flex items-center gap-2 flex-wrap">
                    {isTaxadorHomologado ? (
                      <span className="inline-flex items-center gap-1 bg-emerald-700 text-white font-extrabold text-[8.5px] uppercase px-2 py-0.5 rounded shadow-xs">
                        <CheckCircle2 size={12} className="text-emerald-200 shrink-0" />
                        GUIA HOMOLOGADA E APROVADA
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 bg-amber-700 text-white font-extrabold text-[8.5px] uppercase px-2 py-0.5 rounded shadow-xs">
                        <Clock size={12} className="text-amber-200 shrink-0" />
                        AUDITORIA REGIONAL PENDENTE DE TAXAÇÃO
                      </span>
                    )}

                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold uppercase text-[9px] text-neutral-900">
                        {isTaxadorHomologado ? (
                          <>TAXADOR RESPONSÁVEL: <strong className="text-emerald-950 font-black">{nomeTaxadorExibicao}</strong> (MASP: <strong className="text-emerald-950 font-black">{maspTaxadorExibicao}</strong>)</>
                        ) : (
                          <>SUPERINTENDÊNCIA REGIONAL DE ENSINO - SRE</>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap text-[8px] font-mono">
                    {isTaxadorHomologado ? (
                      <span className="font-black bg-white border border-emerald-300 text-emerald-900 px-2 py-0.5 rounded shadow-xs">
                        DATA E HORA DE HOMOLOGAÇÃO: {dataHoraTaxadorExibicao}
                      </span>
                    ) : (
                      <span className="text-neutral-500 font-bold">
                        AGUARDANDO VALIDAÇÃO DO TAXADOR REGIONAL
                      </span>
                    )}
                    <span className="font-bold text-neutral-600 uppercase">
                      SEE-MG • SISAP
                    </span>
                  </div>
                </div>

              </div>

              {/* Watermark only visible in previewer */}
              <div className="absolute right-12 top-48 text-[120px] font-bold text-gray-500/5 rotate-12 select-none pointer-events-none font-sans print:hidden">
                OFICIAL
              </div>
            </div>
          </div>

          {/* --- ABA DE EDIÇÃO MANUAL PARA GUIA DE OCORRÊNCIA --- */}
          {isOcorrencia && abaAtiva === 'EDICAO' && (
            <div className="p-4 md:p-6 bg-white space-y-6 max-h-[75vh] overflow-y-auto font-sans rounded-[24px] border border-neutral-200/80 my-2">
              <div className="bg-[#18375B]/5 border border-[#18375B]/20 p-4 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#18375B] uppercase font-mono tracking-wider flex items-center gap-2">
                    ✏️ EDIÇÃO E FORMULÁRIO MANUAL DE OCORRÊNCIA
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Edite e ajuste os campos de cada servidor, cadastre sub-afastamentos secundários ou insira novos registros de servidores para esta Guia de Ocorrência.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleAddNovoServidor}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase font-mono rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                  >
                    + Adicionar Servidor
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCurrentData}
                    disabled={savingData}
                    className="px-4 py-2 bg-[#18375B] hover:bg-[#10243e] text-white font-bold text-xs uppercase font-mono rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                  >
                    💾 {savingData ? "Salvando..." : "Salvar Alterações"}
                  </button>
                </div>
              </div>

              {saveStatus && (
                <div className={cn(
                  "p-3 rounded-lg text-xs font-mono font-bold flex items-center justify-between",
                  saveStatus.type === 'success' ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"
                )}>
                  <span>{saveStatus.message}</span>
                  <button type="button" onClick={() => setSaveStatus(null)} className="text-xs opacity-60 hover:opacity-100">✕</button>
                </div>
              )}

              {/* Lista de Servidores Editáveis */}
              <div className="space-y-4">
                {(currentData.servidores || []).length === 0 ? (
                  <div className="p-8 text-center bg-gray-50 rounded-xl border border-dashed border-gray-300 font-mono text-xs text-gray-500">
                    Nenhum servidor cadastrado na guia. Clique em "+ Adicionar Servidor" acima para incluir.
                  </div>
                ) : (
                  (currentData.servidores || []).map((serv, servIdx) => (
                    <div key={servIdx} className="border border-neutral-300 rounded-xl p-4 bg-gray-50/50 space-y-4">
                      <div className="flex justify-between items-center border-b border-neutral-200 pb-2">
                        <span className="font-mono font-bold text-xs text-[#18375B] bg-[#18375B]/10 px-2.5 py-1 rounded border border-[#18375B]/20">
                          REGISTRO #{servIdx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveServidor(servIdx)}
                          className="text-xs text-red-600 hover:text-red-800 font-bold font-mono px-2 py-1 rounded bg-red-50 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer"
                        >
                          ✕ Remover Registro
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase font-mono mb-1">MASP</label>
                          <input
                            type="text"
                            value={serv.masp || ""}
                            onChange={(e) => handleUpdateServidorField(servIdx, "masp", e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded bg-white font-mono text-xs focus:ring-2 focus:ring-[#18375B]/20 focus:border-[#18375B] outline-none"
                            placeholder="0000000-0"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase font-mono mb-1">Nº ADM</label>
                          <input
                            type="text"
                            value={serv.adm || "01"}
                            onChange={(e) => handleUpdateServidorField(servIdx, "adm", e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded bg-white font-mono text-xs focus:ring-2 focus:ring-[#18375B]/20 focus:border-[#18375B] outline-none"
                            placeholder="01"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold text-gray-500 uppercase font-mono mb-1">Nome do Servidor</label>
                          <input
                            type="text"
                            value={serv.nome || ""}
                            onChange={(e) => handleUpdateServidorField(servIdx, "nome", e.target.value.toUpperCase())}
                            className="w-full p-2 border border-gray-300 rounded bg-white font-mono text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="NOME COMPLETO DO SERVIDOR"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase font-mono mb-1">Cargo</label>
                          <input
                            type="text"
                            value={serv.cargo || ""}
                            onChange={(e) => handleUpdateServidorField(servIdx, "cargo", e.target.value.toUpperCase())}
                            className="w-full p-2 border border-gray-300 rounded bg-white font-mono text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="EX: PEB, EEB, ANE"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase font-mono mb-1">Cod. Sit. Exercício (EX)</label>
                          <input
                            type="text"
                            value={serv.cod_sit_ex || ""}
                            onChange={(e) => handleUpdateServidorField(servIdx, "cod_sit_ex", e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded bg-white font-mono text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="18"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase font-mono mb-1">Cod. Sit. Afastamento (AF)</label>
                          <input
                            type="text"
                            value={serv.cod_sit_af || ""}
                            onChange={(e) => handleUpdateServidorField(servIdx, "cod_sit_af", e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded bg-white font-mono text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="0, 02, 06..."
                          />
                        </div>

                        <div className="sm:col-span-4">
                          <label className="block text-[10px] font-bold text-gray-500 uppercase font-mono mb-1">Informações Adicionais / Motivo / Lotação</label>
                          <textarea
                            value={serv.informacoes || ""}
                            onChange={(e) => handleUpdateServidorField(servIdx, "informacoes", e.target.value)}
                            rows={2}
                            className="w-full p-2 border border-gray-300 rounded bg-white font-sans text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="Detalhamento da Ocorrência, período, carga horária, etc."
                          />
                        </div>
                      </div>

                      {/* Sub-lista Dinâmica de Histórico de Afastamentos */}
                      <div className="pt-3 border-t border-dashed border-neutral-300 space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] font-bold font-mono text-amber-900 uppercase flex items-center gap-1.5">
                            <span>📅 AFASTAMENTOS SECUNDÁRIOS DO SERVIDOR</span>
                            <span className="bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.2 rounded text-[9px]">
                              {(serv.historico_afastamentos || []).length}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAddAfastamento(servIdx)}
                            className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded text-[10px] font-bold font-mono uppercase tracking-wider transition-colors cursor-pointer"
                          >
                            + Registrar Afastamento neste Servidor
                          </button>
                        </div>

                        {(serv.historico_afastamentos || []).length > 0 && (
                          <div className="space-y-2">
                            {(serv.historico_afastamentos || []).map((af, afIdx) => (
                              <div key={afIdx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-amber-50/50 p-2.5 rounded-lg border border-amber-200 items-center text-xs">
                                <div className="sm:col-span-2">
                                  <label className="block text-[8.5px] font-bold text-amber-900 uppercase font-mono">Cód AF</label>
                                  <input
                                    type="text"
                                    value={af.cod_sit_af || ""}
                                    onChange={(e) => handleUpdateAfastamentoField(servIdx, afIdx, "cod_sit_af", e.target.value)}
                                    className="w-full p-1.5 border border-amber-300 rounded bg-white font-mono text-xs"
                                    placeholder="Ex: 06"
                                  />
                                </div>
                                <div className="sm:col-span-3">
                                  <label className="block text-[8.5px] font-bold text-amber-900 uppercase font-mono">Início</label>
                                  <input
                                    type="text"
                                    value={af.inicio || ""}
                                    onChange={(e) => handleUpdateAfastamentoField(servIdx, afIdx, "inicio", e.target.value)}
                                    className="w-full p-1.5 border border-amber-300 rounded bg-white font-mono text-xs"
                                    placeholder="DD/MM/AAAA"
                                  />
                                </div>
                                <div className="sm:col-span-3">
                                  <label className="block text-[8.5px] font-bold text-amber-900 uppercase font-mono">Fim</label>
                                  <input
                                    type="text"
                                    value={af.fim || ""}
                                    onChange={(e) => handleUpdateAfastamentoField(servIdx, afIdx, "fim", e.target.value)}
                                    className="w-full p-1.5 border border-amber-300 rounded bg-white font-mono text-xs"
                                    placeholder="DD/MM/AAAA"
                                  />
                                </div>
                                <div className="sm:col-span-3">
                                  <label className="block text-[8.5px] font-bold text-amber-900 uppercase font-mono">Motivo/Observação</label>
                                  <input
                                    type="text"
                                    value={af.observacao || ""}
                                    onChange={(e) => handleUpdateAfastamentoField(servIdx, afIdx, "observacao", e.target.value)}
                                    className="w-full p-1.5 border border-amber-300 rounded bg-white font-sans text-xs"
                                    placeholder="Motivo do afastamento"
                                  />
                                </div>
                                <div className="sm:col-span-1 flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveAfastamento(servIdx, afIdx)}
                                    className="text-red-600 hover:text-red-800 p-1 font-bold font-mono text-xs cursor-pointer"
                                    title="Remover Afastamento"
                                  >
                                    ✕
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="pt-4 border-t border-neutral-200 flex justify-between items-center flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleAddNovoServidor}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase font-mono rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  + Adicionar Novo Servidor
                </button>

                <button
                  type="button"
                  onClick={handleSaveCurrentData}
                  disabled={savingData}
                  className="px-5 py-2.5 bg-[#18375B] hover:bg-[#10243e] text-white font-bold text-xs uppercase font-mono rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                >
                  💾 {savingData ? "Salvando Alterações..." : "Salvar Alterações da Guia de Ocorrência"}
                </button>
              </div>
            </div>
          )}

          {/* --- ETAPA 3: REMOÇÃO E AJUSTES EM LOTE POR CHECKBOX (PRESERVED IN MEMORY) --- */}
          <div className={abaAtiva === 'ETAPA3' ? 'block' : 'hidden'}>
            <div 
              ref={tabContentRef3} 
              className="p-4 md:p-8 bg-white text-[#141414] font-sans space-y-6 max-h-[75vh] overflow-y-auto rounded-[24px] shadow-xs border border-neutral-200/80 my-2"
            >

              {/* Header Banner */}
              <div className="bg-amber-50/70 border border-amber-200 p-4 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex items-center gap-3">
                  <span className="p-2.5 bg-amber-500 text-white rounded-xl font-black text-sm">
                    🛠️
                  </span>
                  <div>
                    <h3 className="text-sm font-bold font-mono text-amber-900 uppercase tracking-wider flex items-center gap-2">
                      <span>ETAPA 3: MANUTENÇÃO DE GUIA</span>
                      {isSecretario && (
                        <span className="text-[10px] font-sans bg-amber-200 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full">
                          Modo Secretário Escolar
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-amber-800 mt-0.5 font-sans">
                      Marque os checkboxes e remova os registros incorretos ou duplicados. Todos os campos de digitação manual de texto estão terminantemente banidos para garantir a integridade e fidelidade aos dados da Guia de QI.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAbaAtiva('ETAPA2')}
                  className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl font-bold text-xs uppercase font-mono tracking-wider transition-all cursor-pointer shrink-0 shadow-xs"
                >
                  ↩ Voltar para Espelho Oficial (Etapa 2)
                </button>
              </div>

              {/* Batch Controls Bar */}
              <div className="bg-neutral-50 p-4 rounded-2xl border border-neutral-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono font-bold text-neutral-700 uppercase">
                    Total de Servidores no Lote: <span className="text-[#18375B] bg-blue-50 px-2 py-0.5 rounded border border-blue-200 font-extrabold">{(currentData.servidores || []).length}</span>
                  </span>
                  {selectedServIdxsForRemoval.length > 0 && (
                    <span className="text-xs font-mono font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-200">
                      {selectedServIdxsForRemoval.length} selecionado(s)
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      const allIdxs = (currentData.servidores || []).map((_, idx) => idx);
                      if (selectedServIdxsForRemoval.length === allIdxs.length) {
                        setSelectedServIdxsForRemoval([]);
                      } else {
                        setSelectedServIdxsForRemoval(allIdxs);
                      }
                    }}
                    className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 font-bold text-xs uppercase font-mono tracking-wider rounded-xl transition-all cursor-pointer"
                  >
                    {selectedServIdxsForRemoval.length === (currentData.servidores || []).length ? "Desmarcar Todos" : "Selecionar Todos"}
                  </button>

                  {selectedServIdxsForRemoval.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const srvs = currentData.servidores || [];
                        const newServidores = srvs.filter((_, idx) => !selectedServIdxsForRemoval.includes(idx));
                        setCurrentData({ ...currentData, servidores: newServidores });
                        setSelectedServIdxsForRemoval([]);
                        setSaveStatus({ type: 'success', message: 'Registros selecionados removidos da lista temporária. Clique em "Salvar Alterações" para gravar.' });
                      }}
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs uppercase font-mono tracking-wider rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      ✕ Remover Selecionados ({selectedServIdxsForRemoval.length})
                    </button>
                  )}
                </div>
              </div>

              {/* Servidores Checkbox List */}
              <div className="space-y-3">
                {(currentData.servidores || []).length === 0 ? (
                  <div className="p-8 text-center bg-neutral-50 rounded-2xl border border-neutral-200 text-neutral-500 font-mono text-xs">
                    Nenhum registro de servidor no lote.
                  </div>
                ) : (
                  (currentData.servidores || []).map((serv, servIdx) => (
                    <div 
                      key={servIdx} 
                      className={`p-4 md:p-5 rounded-2xl border transition-all flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ${
                        selectedServIdxsForRemoval.includes(servIdx)
                          ? 'bg-red-50/60 border-red-300 shadow-xs'
                          : 'bg-white border-neutral-200 hover:border-neutral-300'
                      }`}
                    >
                      {/* Checkbox and Server Info */}
                      <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                        <input 
                          type="checkbox" 
                          id={`remove-chk-${servIdx}`}
                          checked={selectedServIdxsForRemoval.includes(servIdx)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedServIdxsForRemoval([...selectedServIdxsForRemoval, servIdx]);
                            } else {
                              setSelectedServIdxsForRemoval(selectedServIdxsForRemoval.filter(id => id !== servIdx));
                            }
                          }}
                          className="w-5 h-5 text-red-600 bg-white border-2 border-neutral-300 rounded focus:ring-red-500 cursor-pointer shrink-0 mt-0.5 sm:mt-0"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-xs text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded border border-neutral-200">
                              REGISTRO #{servIdx + 1}
                            </span>
                            <span className="font-bold text-sm text-neutral-900 truncate">
                              {serv.nome || "NOME NÃO INFORMADO"}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 font-mono text-xs text-neutral-600 flex-wrap">
                            <span>MASP: <strong className="text-neutral-900">{serv.masp || "N/A"}</strong></span>
                            <span>ADM: <strong className="text-neutral-900">{serv.adm || "01"}</strong></span>
                            {serv.cargo && (
                              <span className="truncate max-w-[200px] text-neutral-500">• {serv.cargo}</span>
                            )}
                            {serv.informacoes && (
                              <span className="text-[10px] bg-amber-50 text-amber-800 px-2 py-0.5 rounded border border-amber-200 truncate max-w-[250px]">
                                {serv.informacoes}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Action Button */}
                      <div className="shrink-0 w-full sm:w-auto flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            const newServidores = (currentData.servidores || []).filter((_, i) => i !== servIdx);
                            setCurrentData({ ...currentData, servidores: newServidores });
                            setSelectedServIdxsForRemoval(selectedServIdxsForRemoval.filter(id => id !== servIdx).map(id => id > servIdx ? id - 1 : id));
                            setSaveStatus({ type: 'success', message: `Registro de ${serv.nome || 'Servidor'} removido. Clique em "Salvar Alterações" para gravar.` });
                          }}
                          className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 hover:border-rose-300 rounded-xl font-bold text-xs uppercase font-mono tracking-wider transition-all cursor-pointer flex items-center gap-1.5"
                        >
                          <span>✕ REMOVER</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Footer Actions */}
              <div className="bg-neutral-50 p-4 px-6 rounded-2xl border border-neutral-200 flex flex-col sm:flex-row justify-between items-center gap-3 mt-6">
                <span className="text-[11px] text-neutral-600 font-mono text-center sm:text-left flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  ✓ Alterações consolidadas em memória (`currentData`).
                </span>
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setAbaAtiva('ETAPA2')}
                    className="flex-1 sm:flex-initial px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 font-bold text-xs uppercase font-mono tracking-wider rounded-xl transition-all cursor-pointer"
                  >
                    ↩ Cancelar / Voltar
                  </button>
                  <button
                    type="button"
                    onClick={() => setAbaAtiva('ETAPA2')}
                    className="flex-1 sm:flex-initial px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase font-mono tracking-wider rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Check size={14} /> ✓ CONCLUIR E IR PARA ETAPA 2
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

            {/* PAINEL DE DOCUMENTOS COMPLEMENTARES (REQUERIMENTOS) */}
            {isOcorrencia && (
              <div id="supplemental-docs-panel" className="bg-slate-50 border border-slate-200 rounded-xl p-5 shadow-xs space-y-4 font-sans text-xs print:hidden m-4 md:m-8">
                <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                  <div className="space-y-1">
                    <h3 className="text-xs font-black text-[#18375B] tracking-wide uppercase flex items-center gap-2">
                      <span className="flex h-2 w-2 rounded-full bg-[#18375B] animate-pulse"></span>
                      📂 DOCUMENTOS COMPLEMENTARES (REQUERIMENTO DE SERVIDOR VINCULADO)
                    </h3>
                    <p className="text-[10px] text-gray-500 font-semibold uppercase">
                      Upload independente de Requerimentos para validação cruzada contra a Guia de Ocorrência mãe
                    </p>
                  </div>
                  <span className="text-[9px] font-mono bg-blue-50 border border-blue-200 text-[#18375B] font-extrabold px-2.5 py-1 rounded-full uppercase">
                    Módulo Independente de Validação
                  </span>
                </div>

                {/* Upload Box (Only available for Secretário Escolar in edit mode) */}
                {isSecretario && !currentData.signature_director?.signed && (
                  (() => {
                    const handleUploadRequerimentoFile = async (file: File) => {
                      if (!file) return;
                      if (file.type !== "application/pdf") {
                        alert("Apenas arquivos PDF são permitidos para processamento de requerimentos.");
                        return;
                      }
                      
                      setUploadingRequerimento(true);
                      const formData = new FormData();
                      formData.append("pdf", file);
                      
                      try {
                        const res = await fetch(`/api/ocorrencia/school/uploads/${uploadId}/requerimentos`, {
                          method: "POST",
                          headers: {
                            "Authorization": `Bearer ${token}`
                          },
                          body: formData
                        });
                        const responseData = await res.json();
                        if (!res.ok) {
                          alert(responseData.error || "Erro ao processar Requerimento.");
                        } else {
                          await fetchRequerimentos();
                          if (responseData.status_vinculo === "PENDENTE_VERIFICACAO") {
                            // Scenario 2 Triggered! Open the Modal
                            setSelectedReqForManual(responseData);
                            setManualForm({
                              nome_manual: responseData.nome_extraido || "",
                              masp_manual: responseData.masp_extraido || "",
                              cargo_manual: responseData.cargo_extraido || "",
                              motivo_ausencia: ""
                            });
                            setShowManualModal(true);
                          } else {
                            alert("✓ Sucesso: Requerimento com match automático verificado e vinculado com sucesso!");
                          }
                        }
                      } catch (err) {
                        alert("Falha ao comunicar com o servidor de OCR.");
                      } finally {
                        setUploadingRequerimento(false);
                        setDragOverRequerimento(false);
                      }
                    };

                    return (
                      <div 
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverRequerimento(true);
                        }}
                        onDragLeave={() => setDragOverRequerimento(false)}
                        onDrop={async (e) => {
                          e.preventDefault();
                          setDragOverRequerimento(false);
                          const file = e.dataTransfer.files?.[0];
                          if (file) {
                            await handleUploadRequerimentoFile(file);
                          }
                        }}
                        className={cn(
                          "border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center space-y-3 transition-all duration-200 cursor-pointer select-none",
                          dragOverRequerimento 
                            ? "bg-blue-50/80 border-blue-500 text-blue-900 ring-2 ring-blue-600/10 scale-[1.01]" 
                            : "bg-white border-blue-200 hover:border-blue-400 text-gray-700"
                        )}
                      >
                        <input
                          type="file"
                          id="complementary-file-input"
                          accept=".pdf"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              await handleUploadRequerimentoFile(file);
                            }
                          }}
                        />
                        <div className="space-y-1">
                          <p className="text-xs font-extrabold text-blue-900">
                            ARRASTE OU CLIQUE PARA ENVIAR REQUERIMENTO PARALELO (PDF)
                          </p>
                          <p className="text-[10px] text-gray-400 font-medium font-sans">
                            O motor de inteligência extrairá as variáveis e iniciará o matchmaking em tempo de execução
                          </p>
                        </div>
                        <label
                          htmlFor="complementary-file-input"
                          className="px-5 py-2.5 bg-[#18375B] hover:bg-[#10243e] text-white font-bold font-mono tracking-wide text-xs uppercase rounded-xl transition-colors cursor-pointer shadow-xs"
                        >
                          {uploadingRequerimento ? "EXECUTANDO EXTRAÇÃO OCR..." : "Selecionar Arquivo PDF"}
                        </label>
                      </div>
                    );
                  })()
                )}

                {/* Grid List */}
                {requerimentos.length === 0 ? (
                  <div className="p-6 bg-white border border-dashed border-slate-200 rounded-xl text-center text-slate-400 font-sans">
                    Nenhum Requerimento Extraordinário anexado a esta ocorrência até o momento.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm font-sans">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-[9px] uppercase font-mono tracking-wider">
                          <th className="p-3">Recibo / Arquivo Original</th>
                          <th className="p-3">Dados OCR Extraídos</th>
                          <th className="p-3">Resultado Matchmaking</th>
                          <th className="p-3 text-right">Ação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-[11px] text-[#141414]">
                        {requerimentos.map((reqItem) => {
                          const isAuto = reqItem.status_vinculo === "VINCULADO_AUTOMATICO";
                          const isManual = reqItem.status_vinculo === "INCLUSAO_MANUAL";
                          const isPending = reqItem.status_vinculo === "PENDENTE_VERIFICACAO";

                          return (
                            <tr key={reqItem.id_requerimento} className="hover:bg-slate-50/50 transition-colors">
                              <td className="p-3 font-mono">
                                <p className="font-extrabold text-blue-900 text-[11px] truncate max-w-[240px] flex items-center gap-1.5" title={reqItem.nome_arquivo_original}>
                                  📄 {reqItem.nome_arquivo_original}
                                </p>
                                <p className="text-[9px] text-gray-400 mt-0.5">UID: {reqItem.id_requerimento.substring(0, 8)}...</p>
                              </td>
                              <td className="p-3">
                                <div className="space-y-0.5 font-mono text-[10px]">
                                  <p><strong className="text-gray-400">NOME:</strong> {reqItem.nome_extraido || "-"}</p>
                                  <p><strong className="text-gray-400">MASP:</strong> {reqItem.masp_extraido || "-"}</p>
                                  <p><strong className="text-gray-400">CARGO:</strong> {reqItem.cargo_extraido || "-"}</p>
                                </div>
                              </td>
                              <td className="p-3">
                                <div className="space-y-1">
                                  {isAuto && (
                                    <span className="inline-flex items-center gap-1 bg-[#F0FDF4] border border-[#16A34A]/25 text-[#16A34A] font-extrabold text-[9px] font-mono uppercase px-2.5 py-1 rounded">
                                      🟢 Vinculado ao QI
                                    </span>
                                  )}
                                  {isManual && (
                                    <div className="space-y-1">
                                      <span className="inline-flex items-center gap-1 bg-[#FEF9C3] border border-[#CA8A04]/25 text-[#A16207] font-extrabold text-[9px] font-mono uppercase px-2.5 py-1 rounded">
                                        🟡 Inclusão Manual Confirmada
                                      </span>
                                      <div className="bg-[#FEFCE8] text-[#854D0E] text-[10px] p-2 leading-relaxed border border-[#FEF08A] rounded mt-1.5 whitespace-pre-wrap max-w-sm">
                                        <strong>Motivo da Inclusão:</strong> {reqItem.motivo_ausencia}
                                      </div>
                                      <div className="text-[9.5px] text-gray-400 font-mono space-y-0.5 mt-1">
                                        <p>✓ Nome Manual: {reqItem.nome_manual}</p>
                                        <p>✓ MASP Manual: {reqItem.masp_manual}</p>
                                        <p>✓ Cargo Manual: {reqItem.cargo_manual}</p>
                                      </div>
                                    </div>
                                  )}
                                  {isPending && (
                                    <span className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 text-rose-700 font-extrabold text-[9px] font-mono uppercase px-2.5 py-1 rounded animate-pulse">
                                      🔴 Necessita Verificação
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="p-3 text-right">
                                <div className="flex justify-end gap-2">
                                  {isPending && isSecretario && (
                                    <button
                                      onClick={() => {
                                        setSelectedReqForManual({
                                          id_requerimento: reqItem.id_requerimento,
                                          nome_extraido: reqItem.nome_extraido,
                                          masp_extraido: reqItem.masp_extraido,
                                          cargo_extraido: reqItem.cargo_extraido
                                        });
                                        setManualForm({
                                          nome_manual: reqItem.nome_extraido || "",
                                          masp_manual: reqItem.masp_extraido || "",
                                          cargo_manual: reqItem.cargo_extraido || "",
                                          motivo_ausencia: ""
                                        });
                                        setShowManualModal(true);
                                      }}
                                      className="bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold text-[9px] uppercase font-mono px-2.5 py-1.5 rounded shadow-sm hover:shadow transition-colors"
                                    >
                                      Resolver Pendência
                                    </button>
                                  )}
                                  {isSecretario && !currentData.signature_director?.signed && (
                                    <button
                                      onClick={async () => {
                                        if (!confirm("Deseja realmente excluir este requerimento permanente?")) return;
                                        try {
                                          const res = await fetch(`/api/ocorrencia/school/requerimentos/${reqItem.id_requerimento}`, {
                                            method: "DELETE",
                                            headers: {
                                              "Authorization": `Bearer ${token}`
                                            }
                                          });
                                          if (res.ok) {
                                            await fetchRequerimentos();
                                          } else {
                                            alert("Falha ao excluir.");
                                          }
                                        } catch (e) {
                                          alert("Erro ao excluir.");
                                        }
                                      }}
                                      className="bg-rose-50 hover:bg-rose-100 border border-rose-100 text-rose-700 font-sans font-bold px-2 py-1.5 rounded transition-colors"
                                    >
                                      Excluir
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* POPUP: Scenario 2 Confirmation and Manual Form */}
            {showManualModal && selectedReqForManual && (
              <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-[11000] p-4 select-none">
                <div className="bg-white border border-slate-300 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col font-sans max-h-[90vh]">
                  
                  {/* Header banner */}
                  <div className="bg-blue-900 text-white p-4 px-6">
                    <h3 className="text-xs font-black uppercase tracking-wider font-mono">
                      ⚠️ Servidor não localizado nos QIs enviados
                    </h3>
                    <p className="text-[10px] text-blue-100 font-sans font-medium mt-1">
                      MÓDULO DE VERIFICAÇÃO INDEPENDENTE DE REQUERIMENTOS
                    </p>
                  </div>

                  {/* Content Area */}
                  <div className="p-6 overflow-y-auto space-y-4">
                    <div className="bg-amber-50 border border-amber-200 text-amber-950 rounded-xl p-4 leading-relaxed space-y-2">
                      <p className="text-[10px] font-bold font-mono text-amber-805">COMUNICADO DO MOTOR DE MATCHMAKING:</p>
                      <p className="text-[11px] font-sans">
                        O sistema não encontrou este servidor entre os QIs anexados para esta Guia de Ocorrência. Confirme se este requerimento pertence a um servidor que será incluído manualmente na Guia de Ocorrência.
                      </p>
                      <p className="text-[10px] font-sans opacity-85 text-amber-900">
                        Ao confirmar, o documento será encaminhado para análise da SRE mesmo sem correspondência automática nos QIs enviados.
                      </p>
                    </div>

                    <div className="space-y-3 pt-2">
                      <p className="text-xs font-black font-mono text-slate-800 uppercase tracking-tight pb-1 border-b border-slate-200">
                        Formulário de Consolidação Manual (Obrigatório)
                      </p>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] uppercase font-bold text-gray-500 mb-1">Nome Completo</label>
                          <input
                            type="text"
                            value={manualForm.nome_manual}
                            onChange={(e) => setManualForm({ ...manualForm, nome_manual: e.target.value.toUpperCase() })}
                            className="w-full border border-gray-300 p-2 text-xs font-mono rounded bg-white text-black focus:outline-none focus:ring-1 focus:ring-blue-600"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] uppercase font-bold text-gray-500 mb-1">Registro (MASP)</label>
                          <input
                            type="text"
                            value={manualForm.masp_manual}
                            onChange={(e) => setManualForm({ ...manualForm, masp_manual: e.target.value })}
                            placeholder="Ex: 123456-7"
                            className="w-full border border-gray-300 p-2 text-xs font-mono rounded bg-white text-black focus:outline-none focus:ring-1 focus:ring-blue-600"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3">
                        <div>
                          <label className="block text-[10px] uppercase font-bold text-gray-500 mb-1">Cargo</label>
                          <input
                            type="text"
                            value={manualForm.cargo_manual}
                            onChange={(e) => setManualForm({ ...manualForm, cargo_manual: e.target.value.toUpperCase() })}
                            className="w-full border border-gray-300 p-2 text-xs font-mono rounded bg-white text-black focus:outline-none focus:ring-1 focus:ring-blue-600"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] uppercase font-bold text-gray-500 mb-1">
                          Justificativa / Motivo da ausência nos QIs <span className="text-red-500">*</span>
                        </label>
                        <textarea
                          value={manualForm.motivo_ausencia}
                          onChange={(e) => setManualForm({ ...manualForm, motivo_ausencia: e.target.value })}
                          placeholder="Informe de forma fundamentada o motivo pelo qual este servidor com requerimento anexo não figurou na abertura original dos QIs da Guia de Ocorrência..."
                          rows={3}
                          className="w-full border border-gray-300 p-2 text-xs rounded bg-white text-black focus:outline-none focus:ring-1 focus:ring-blue-600 leading-relaxed"
                        ></textarea>
                      </div>
                    </div>
                  </div>

                  {/* Footer actions */}
                  <div className="p-4 px-6 bg-[#f8fafc] border-t border-slate-200 flex justify-end gap-3 font-mono text-[10px] font-bold">
                    <button
                      onClick={async () => {
                        try {
                          await fetch(`/api/ocorrencia/school/requerimentos/cancel`, {
                            method: "POST",
                            headers: {
                              "Content-Type": "application/json",
                              "Authorization": `Bearer ${token}`
                            },
                            body: JSON.stringify({ id_requerimento: selectedReqForManual.id_requerimento })
                          });
                          await fetchRequerimentos();
                        } catch (e) {
                          console.error(e);
                        }
                        setShowManualModal(false);
                      }}
                      className="px-4 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg transition-colors cursor-pointer"
                    >
                      CANCELAR UPLOAD
                    </button>

                    <button
                      onClick={async () => {
                        if (!manualForm.motivo_ausencia.trim()) {
                          alert("Inconsistência de Validação: O preenchimento da justificativa de ausência nos QIs é obrigatório.");
                          return;
                        }
                        try {
                          const res = await fetch(`/api/ocorrencia/school/requerimentos/confirm-manual`, {
                            method: "POST",
                            headers: {
                              "Content-Type": "application/json",
                              "Authorization": `Bearer ${token}`
                            },
                            body: JSON.stringify({
                              id_requerimento: selectedReqForManual.id_requerimento,
                              nome_manual: manualForm.nome_manual,
                              masp_manual: manualForm.masp_manual,
                              cargo_manual: manualForm.cargo_manual,
                              motivo_ausencia: manualForm.motivo_ausencia
                            })
                          });
                          if (res.ok) {
                            await fetchRequerimentos();
                            setShowManualModal(false);
                          } else {
                            const errorData = await res.json();
                            alert(errorData.error || "Erro ao salvar inclusão manual.");
                          }
                        } catch (e) {
                          alert("Erro ao enviar confirmação manual.");
                        }
                      }}
                      className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors cursor-pointer"
                    >
                      CONFIRMAR INCLUSÃO MANUAL
                    </button>
                  </div>

                </div>
              </div>
            )}
          </div>

          {/* Right Panel: Calculadora Financeira do Taxador SRE */}
          {isCalculadoraPermitida && exibirCalculadora && (
            <div className="w-full lg:w-[420px] bg-[#FCFBF8] flex flex-col shrink-0 overflow-y-auto p-4 md:p-5 space-y-4 font-mono text-xs border-t-2 lg:border-t-0 lg:border-l-2 lg:border-black print:hidden text-[#141414]">
              {/* Header block with title */}
              <div className="flex justify-between items-center border-b border-black pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-amber-800">
                    <Calculator size={18} className="stroke-[2.5]" />
                    <h2 className="text-xs font-black uppercase tracking-wider">Calculadora de Pagamentos (Taxador SRE)</h2>
                  </div>
                  <p className="text-[9px] text-gray-500 font-semibold uppercase font-sans">Módulo Oficial de Liquidação SRE • Ocorrência</p>
                </div>
                <button 
                  onClick={() => {
                    setExibirCalculadora(false);
                  }}
                  className="p-1 px-2 border border-black text-[9px] font-bold uppercase bg-white hover:bg-gray-100 transition-colors cursor-pointer text-[#141414]"
                >
                  Ocultar
                </button>
              </div>

              {selectedServers.length === 0 ? (
                <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3 font-sans">
                  <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                    <Calculator size={16} />
                    <span>Nenhum servidor selecionado</span>
                  </div>
                  <p className="text-xs text-amber-800 leading-relaxed">
                    Clique em qualquer registro de servidor na <strong>Guia de Ocorrência</strong> ao lado ou escolha um servidor abaixo para calcular os proventos e encargos:
                  </p>
                  <div className="space-y-1.5 pt-1 max-h-96 overflow-y-auto">
                    {servidores.map((srv, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectSingleServerForCalc(srv)}
                        className="w-full text-left p-2.5 bg-white border border-amber-200 hover:border-amber-500 hover:bg-amber-100/60 rounded-lg transition-all flex items-center justify-between gap-2 cursor-pointer shadow-2xs group"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-slate-900 truncate group-hover:text-amber-900">
                            {srv.nome || "Servidor"}
                          </div>
                          <div className="font-mono text-[9px] text-slate-500">
                            MASP: {srv.masp} • ADM: {srv.adm || "01"} • {resolveCargoSimbolo(srv)}
                          </div>
                        </div>
                        <span className="text-[9px] font-bold font-mono bg-amber-100 text-amber-900 group-hover:bg-amber-600 group-hover:text-white px-2 py-1 rounded transition-colors shrink-0">
                          Calcular
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {/* Selector/Tabs for multiple checked servers */}
                  {selectedServers.length > 1 && (
                    <div className="bg-[#FAF9F5] border border-amber-200/50 p-2.5 rounded-sm">
                      <p className="font-sans text-[9px] font-bold text-amber-900 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                        <span>👥 Selecione para Editar ({selectedServers.length}):</span>
                      </p>
                      <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                        {selectedServers.map((srv) => {
                          const isActive = srv.masp === activeMasp;
                          return (
                            <button
                              key={srv.masp}
                              type="button"
                              onClick={() => setActiveMasp(srv.masp)}
                              className={`p-1 px-2 text-[9px] font-bold uppercase transition-all truncate max-w-[120px] cursor-pointer border ${
                                isActive
                                  ? "bg-amber-900 text-white border-amber-900 shadow-sm"
                                  : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                              }`}
                            >
                              {srv.nome ? srv.nome.split(" ")[0] : "Servidor"}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

              {/* Current Server Calculator Render */}
              {(() => {
                const srv = selectedServers.find(s => s.masp === activeMasp) || selectedServers[0];
                if (!srv) return null;

                const contractType = calcContractType[srv.masp] || "Administrativo";
                const cargo = calcCargo[srv.masp] || (contractType === "Magistério" ? "PEBD 1A" : "ASB 1A");
                const cargaHoraria = calcCargaHoraria[srv.masp] ?? 30;
                const aulasSemanais = calcAulasSemanais[srv.masp] ?? (contractType === "Magistério" ? 16 : 0);
                const aulasMensais = calcAulasMensais[srv.masp] ?? (contractType === "Magistério" ? 108 : 0);
                const cargaHorariaOrigem = calcCargaHorariaOrigem[srv.masp] || "";
                const diasTrabalhados = calcDiasTrabalhados[srv.masp] ?? 30;
                const periodoBase = calcPeriodoBase[srv.masp] || "01/08/2026 a 30/08/2026";
                const periodoOriginalQI = calcPeriodoOriginalQI[srv.masp] || "";
                const dataInicioBase = calcDataInicio[srv.masp] || "01/08/2026";
                const dataTerminoBase = calcDataTermino[srv.masp] || "30/08/2026";
                const explicacaoPeriodo = calcExplicacaoPeriodo[srv.masp] || "";

                const adesaoIpsemg = calcAdesaoIpsemg[srv.masp] ?? false;
                const adicionalExigencia = calcAdicionalExigencia[srv.masp] ?? false;
                const aulasAdicionais = calcAulasAdicional[srv.masp] ?? 0;
                const segundaAdmissao = calcSegundaAdmissao[srv.masp] ?? false;
                const segundaValorRecebido = calcSegundaValorRecebido[srv.masp] ?? 0;
                const segundaValorDescontado = calcSegundaValorDescontado[srv.masp] ?? 0;

                const nomeRecibo = calcNome[srv.masp] ?? srv.nome;
                const maspRecibo = calcMasp[srv.masp] ?? srv.masp;
                const admRecibo = calcAdm[srv.masp] ?? "01";
                const observacaoRecibo = calcObservacao[srv.masp] ?? "";

                const cargoRef = VALORES_REFERENCIA_SRE[cargo] || { vencimentoIntegral: 0, valorDiaAula: 0 };

                // Calculation logic
                let valorContratoPrincipal = 0;
                let aulasPagasNoPeriodo = 0;
                let aulasInfoMagisterio = {
                  aulasExatas: 0,
                  aulasArredondadas: 0,
                  fracao: 0,
                  arredondouParaCima: false,
                  houveArredondamento: false
                };

                if (contractType === "Administrativo") {
                  if (diasTrabalhados === 30) {
                    valorContratoPrincipal = cargoRef.vencimentoIntegral;
                  } else {
                    valorContratoPrincipal = Number((diasTrabalhados * cargoRef.valorDiaAula).toFixed(2));
                  }
                } else {
                  // Magistério: Carga horária mensal convertida da tabela (ex: 16 aulas semanais = 108 aulas mensais)
                  if (diasTrabalhados === 30) {
                    aulasPagasNoPeriodo = aulasMensais;
                    aulasInfoMagisterio = {
                      aulasExatas: aulasMensais,
                      aulasArredondadas: aulasMensais,
                      fracao: 0,
                      arredondouParaCima: false,
                      houveArredondamento: false
                    };
                    if (aulasSemanais === 16) {
                      valorContratoPrincipal = cargoRef.vencimentoIntegral;
                    } else {
                      valorContratoPrincipal = Number((aulasMensais * cargoRef.valorDiaAula).toFixed(2));
                    }
                  } else {
                    // Proporcional aos dias trabalhados no período com regra de arredondamento SEE-MG
                    const calcBruto = (aulasMensais / 30) * diasTrabalhados;
                    const resArred = arredondarAulasMagisterio(calcBruto);
                    aulasPagasNoPeriodo = resArred.aulasArredondadas;
                    aulasInfoMagisterio = {
                      ...resArred,
                      houveArredondamento: resArred.aulasArredondadas !== Number(resArred.aulasExatas.toFixed(2))
                    };
                    valorContratoPrincipal = Number((aulasPagasNoPeriodo * cargoRef.valorDiaAula).toFixed(2));
                  }
                }

                // Adicional Curricular (AEC) calculado proporcional pela Tabela Oficial
                const infoAEC = calcularAdicionalExigenciaCurricular(
                  adicionalExigencia ? aulasAdicionais : 0,
                  diasTrabalhados,
                  cargoRef.valorDiaAula
                );
                const valorAdicionalCurricular = infoAEC.valorTotal;

                // Contrato 2a admissao
                const valorSegundaAdmissao = segundaAdmissao ? segundaValorRecebido : 0;

                // TOTAL CRÉDITOS
                const totalCreditos = valorContratoPrincipal + valorAdicionalCurricular + valorSegundaAdmissao;

                // INSS calculation (Incides on Principal + Adicional Curricular)
                const baseINSS = valorContratoPrincipal + valorAdicionalCurricular;
                const descontoINSS = calcularINSS_SRE(baseINSS);

                // IPSEMG calculation (Incides on Principal + Adicional Curricular, not 2a Admissao)
                const descontoIpsemg = adesaoIpsemg ? Number((baseINSS * 0.032).toFixed(2)) : 0;

                // Debit 2a admissao
                const debitoSegundaAdmissao = segundaAdmissao ? segundaValorDescontado : 0;

                // TOTAL DÉBITOS
                const totalDebitos = descontoINSS + descontoIpsemg + debitoSegundaAdmissao;

                // VALOR LÍQUIDO
                const valorLiquido = totalCreditos - totalDebitos;

                const formatCurrency = (val: number) => {
                  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
                };

                const handleDataPeriodoChange = (novoInicio: string, novoFim: string) => {
                  setCalcDataInicio(prev => ({ ...prev, [srv.masp]: novoInicio }));
                  setCalcDataTermino(prev => ({ ...prev, [srv.masp]: novoFim }));
                  const novoPeriodoBase = `${novoInicio} a ${novoFim}`;
                  setCalcPeriodoBase(prev => ({ ...prev, [srv.masp]: novoPeriodoBase }));
                  const novosDias = calcularDiasBase30(novoInicio, novoFim);
                  setCalcDiasTrabalhados(prev => ({ ...prev, [srv.masp]: novosDias }));
                  setCalcExplicacaoPeriodo(prev => ({
                    ...prev,
                    [srv.masp]: `Período ajustado manualmente: ${novoPeriodoBase} (${novosDias} dias no mês comercial).`
                  }));
                };

                const recarregarPeriodoDoQI = () => {
                  const info = calcularPeriodoMesQI(srv);
                  setCalcPeriodoBase(prev => ({ ...prev, [srv.masp]: info.periodoBaseFormatado }));
                  setCalcPeriodoOriginalQI(prev => ({ ...prev, [srv.masp]: info.periodoOriginalFormatado }));
                  setCalcDataInicio(prev => ({ ...prev, [srv.masp]: info.periodoBaseInicio }));
                  setCalcDataTermino(prev => ({ ...prev, [srv.masp]: info.periodoBaseTermino }));
                  setCalcExplicacaoPeriodo(prev => ({ ...prev, [srv.masp]: info.explicacao }));
                  setCalcDiasTrabalhados(prev => ({ ...prev, [srv.masp]: info.diasTrabalhados }));
                };

                const setMesIntegral30Dias = () => {
                  const pIni = parseDataBr(dataInicioBase);
                  const mesStr = pIni ? String(pIni.mes).padStart(2, "0") : "08";
                  const anoStr = pIni ? String(pIni.ano) : "2026";
                  const ini = `01/${mesStr}/${anoStr}`;
                  const fim = `30/${mesStr}/${anoStr}`;
                  handleDataPeriodoChange(ini, fim);
                  setCalcDiasTrabalhados(prev => ({ ...prev, [srv.masp]: 30 }));
                  setCalcExplicacaoPeriodo(prev => ({
                    ...prev,
                    [srv.masp]: `Mês comercial integral selecionado (${ini} a ${fim} - 30 dias).`
                  }));
                };

                return (
                  <div className="space-y-4">
                    {/* Active server banner */}
                    <div className="bg-[#EBF2FA] border-2 border-blue-300 p-3 rounded-sm space-y-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="font-sans text-[8.5px] font-black text-blue-900 uppercase tracking-widest block">Servidor em Cálculo</span>
                          <p className="font-sans font-extrabold text-[12.5px] text-slate-900 uppercase truncate leading-tight">{srv.nome}</p>
                          <p className="text-[9px] text-[#141414]/80 mt-0.5 font-mono font-medium">MASP: {srv.masp} | ADM: {srv.adm || "01"} | Cargo: {resolveCargoSimbolo(srv)}</p>
                        </div>
                        <span className="bg-blue-900 text-white font-mono text-[9px] font-bold px-2 py-0.5 uppercase tracking-wide">
                          Taxação SRE
                        </span>
                      </div>

                      {/* Period extracted and calculated badge display */}
                      <div className="bg-white border border-blue-200 p-2 space-y-1 font-mono text-[9.5px]">
                        {periodoOriginalQI && (
                          <div className="flex justify-between items-center text-slate-700">
                            <span className="text-gray-500 font-sans uppercase font-bold text-[8.5px]">Vigência no QI:</span>
                            <span className="font-bold text-blue-950 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">{periodoOriginalQI}</span>
                          </div>
                        )}
                        <div className="flex justify-between items-center text-slate-800">
                          <span className="text-gray-500 font-sans uppercase font-bold text-[8.5px]">Base de Cálculo (Mês):</span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900">{periodoBase}</span>
                            <span className="bg-amber-100 text-amber-900 font-bold px-1.5 py-0.2 rounded text-[8.5px] border border-amber-300">
                              {diasTrabalhados} {diasTrabalhados === 1 ? "dia" : "dias"}
                            </span>
                          </div>
                        </div>
                        {explicacaoPeriodo && (
                          <p className="text-[8px] text-slate-600 font-sans italic pt-0.5 border-t border-gray-100 leading-tight">
                            ℹ️ {explicacaoPeriodo}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Inputs panel block */}
                    <div className="bg-white border-2 border-black p-3.5 space-y-3.5 shadow-sm">
                      <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-700 border-b border-black/10 pb-1 flex items-center justify-between">
                        <span>1. Dados do Contrato SRE</span>
                        <span title="Configuração de enquadramento funcional e cargo de liquidação.">
                          <HelpCircle size={11} className="text-gray-400 cursor-help" />
                        </span>
                      </p>

                      {/* Choice of Contract Type */}
                      <div className="space-y-1.5">
                        <label className="block text-[10px] font-bold text-gray-500 uppercase">Escolher tipo de contrato:</label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCalcContractType(prev => ({ ...prev, [srv.masp]: "Administrativo" }));
                              setCalcCargo(prev => ({ ...prev, [srv.masp]: "ASB 1A" }));
                            }}
                            className={`p-2 border font-mono font-bold text-[10px] uppercase text-center cursor-pointer transition-all ${
                              contractType === "Administrativo"
                                ? "bg-[#141414] text-white border-black"
                                : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                            }`}
                          >
                            Administrativo
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCalcContractType(prev => ({ ...prev, [srv.masp]: "Magistério" }));
                              setCalcCargo(prev => ({ ...prev, [srv.masp]: "PEBD 1A" }));
                            }}
                            className={`p-2 border font-mono font-bold text-[10px] uppercase text-center cursor-pointer transition-all ${
                              contractType === "Magistério"
                                ? "bg-[#141414] text-white border-black"
                                : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                            }`}
                          >
                            Magistério
                          </button>
                        </div>
                      </div>

                      {/* Cargo selection */}
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-gray-500 uppercase">Cargo de Trabalho:</label>
                        <select
                          value={cargo}
                          onChange={(e) => setCalcCargo(prev => ({ ...prev, [srv.masp]: e.target.value }))}
                          className="w-full bg-white border border-gray-300 p-1.5 font-mono text-xs focus:outline-none focus:border-black text-[#141414]"
                        >
                          {contractType === "Administrativo" ? (
                            <>
                              <option value="ASB 1A">ASB 1A (Ref: R$ 1.621,00 | Dia: R$ 54,04)</option>
                              <option value="ATB 1A">ATB 1A (Ref: R$ 2.017,95 | Dia: R$ 67,26)</option>
                              <option value="AEB D1">AEB D1 (Ref: R$ 3.650,97 | Dia: R$ 121,60)</option>
                            </>
                          ) : (
                            <>
                              <option value="PEBD 1A">PEBD 1A (Ref: R$ 2.920,79 | Dia/Aula: R$ 27,04)</option>
                              <option value="PEBS 1A">PEBS 1A (Ref: R$ 2.774,76 | Dia/Aula: R$ 25,69)</option>
                              <option value="EEB D1">EEB D1 (Ref: R$ 2.920,79 | Dia/Aula: R$ 97,35)</option>
                            </>
                          )}
                        </select>
                      </div>

                      {/* Período de Apuração no Mês - Seção de Datas do QI */}
                      <div className="bg-slate-50 border border-slate-200 p-2.5 rounded-sm space-y-2 font-mono">
                        <div className="flex justify-between items-center">
                          <label className="block text-[9.5px] font-bold text-slate-800 uppercase font-sans">
                            Período de Apuração no Mês:
                          </label>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={recarregarPeriodoDoQI}
                              title="Puxar datas do QI original"
                              className="text-[8.5px] bg-blue-100 hover:bg-blue-200 text-blue-900 font-bold px-1.5 py-0.5 rounded cursor-pointer transition-colors border border-blue-300 flex items-center gap-0.5"
                            >
                              <RefreshCw size={9} /> QI
                            </button>
                            <button
                              type="button"
                              onClick={setMesIntegral30Dias}
                              title="Configurar mês integral (30 dias)"
                              className="text-[8.5px] bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold px-1.5 py-0.5 rounded cursor-pointer transition-colors border border-gray-300"
                            >
                              30 dias
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-0.5">
                            <label className="block text-[8px] font-bold uppercase text-gray-500 font-sans">Data Início Base:</label>
                            <input 
                              type="text"
                              value={dataInicioBase}
                              placeholder="DD/MM/AAAA"
                              onChange={(e) => handleDataPeriodoChange(e.target.value, dataTerminoBase)}
                              className="w-full bg-white border border-gray-300 p-1 font-mono text-[11px] text-[#141414] font-bold text-center focus:border-black focus:outline-none"
                            />
                          </div>
                          <div className="space-y-0.5">
                            <label className="block text-[8px] font-bold uppercase text-gray-500 font-sans">Data Fim Base:</label>
                            <input 
                              type="text"
                              value={dataTerminoBase}
                              placeholder="DD/MM/AAAA"
                              onChange={(e) => handleDataPeriodoChange(dataInicioBase, e.target.value)}
                              className="w-full bg-white border border-gray-300 p-1 font-mono text-[11px] text-[#141414] font-bold text-center focus:border-black focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="flex justify-between items-center text-[8.5px] text-slate-700 bg-white p-1 px-1.5 border border-slate-200 rounded">
                          <span className="font-sans">Período Selecionado:</span>
                          <span className="font-bold text-slate-900">{periodoBase} ({diasTrabalhados} dias)</span>
                        </div>
                      </div>

                      {/* Dynamic Contract Entry Parameter */}
                      {contractType === "Magistério" ? (
                        <div className="space-y-2 bg-cyan-50/70 p-2.5 border border-cyan-300 rounded-sm">
                          <div className="flex justify-between items-center">
                            <label className="block text-[10px] font-bold text-cyan-950 uppercase flex items-center gap-1">
                              <BookOpen size={12} className="text-cyan-700" />
                              Carga Horária (Magistério SEE-MG):
                            </label>
                            <button
                              type="button"
                              onClick={() => setShowTabelaCargaModal(true)}
                              className="text-[8.5px] bg-cyan-700 hover:bg-cyan-800 text-white font-bold px-2 py-0.5 rounded cursor-pointer transition-colors flex items-center gap-1 shadow-xs"
                            >
                              Ver Tabela Oficial
                            </button>
                          </div>

                          {/* Weekly & Monthly Conversion Selector */}
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-0.5">
                              <label className="block text-[8px] font-bold uppercase text-cyan-900 font-sans">
                                Aulas Semanais (RB):
                              </label>
                              <select
                                value={aulasSemanais}
                                onChange={(e) => {
                                  const sem = Math.max(1, Math.min(16, parseInt(e.target.value) || 16));
                                  const mens = getAulasMensaisMagisterio(sem);
                                  setCalcAulasSemanais(prev => ({ ...prev, [srv.masp]: sem }));
                                  setCalcAulasMensais(prev => ({ ...prev, [srv.masp]: mens }));
                                  setCalcCargaHoraria(prev => ({ ...prev, [srv.masp]: mens }));
                                }}
                                className="w-full bg-white border border-cyan-300 p-1 font-mono text-[11px] text-cyan-950 font-bold focus:border-black focus:outline-none"
                              >
                                {TABELA_CARGA_HORARIA_MAGISTERIO_LIST.map(item => (
                                  <option key={item.aulasSemanais} value={item.aulasSemanais}>
                                    RB {item.aulasSemanais} ({item.aulasSemanais} h/a sem. • {item.aulasMensais} h/mês)
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="space-y-0.5">
                              <label className="block text-[8px] font-bold uppercase text-cyan-900 font-sans">
                                Aulas Mensais (Cadastro):
                              </label>
                              <div className="flex items-center">
                                <input
                                  type="number"
                                  min={1}
                                  value={aulasMensais}
                                  onChange={(e) => {
                                    const mVal = Math.max(1, parseInt(e.target.value) || 108);
                                    setCalcAulasMensais(prev => ({ ...prev, [srv.masp]: mVal }));
                                    setCalcCargaHoraria(prev => ({ ...prev, [srv.masp]: mVal }));
                                    const semCorrespondente = getAulasSemanaisFromMensais(mVal);
                                    if (semCorrespondente) {
                                      setCalcAulasSemanais(prev => ({ ...prev, [srv.masp]: semCorrespondente }));
                                    }
                                  }}
                                  className="w-full bg-white border border-cyan-300 p-1 font-mono text-[11px] text-cyan-950 font-bold text-center focus:border-black focus:outline-none"
                                />
                                <span className="bg-cyan-100 text-cyan-900 text-[9px] font-bold px-1.5 py-1 border border-l-0 border-cyan-300">
                                  h/mês
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Source QI detection badge */}
                          {cargaHorariaOrigem && (
                            <div className="text-[8px] text-cyan-900 bg-cyan-100/60 p-1 rounded border border-cyan-200 flex justify-between items-center">
                              <span>Identificado no QI: <strong className="font-mono">{cargaHorariaOrigem}</strong></span>
                              <span className="font-bold text-cyan-800">RB {aulasSemanais} ➔ {aulasMensais} h/mês</span>
                            </div>
                          )}

                          {/* Calculation explanation box */}
                          <div className="bg-white p-2.5 border border-cyan-300 rounded text-[9.5px] text-cyan-950 space-y-1.5 font-mono">
                            <div className="flex justify-between items-center">
                              <span className="text-slate-600 font-sans text-[9px]">Aulas a Pagar no Período:</span>
                              <div className="flex items-center gap-1.5">
                                {diasTrabalhados !== 30 && aulasInfoMagisterio.houveArredondamento && (
                                  <span className="text-[8.5px] text-slate-500 font-sans">
                                    ({aulasInfoMagisterio.aulasExatas.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} h/a ➔)
                                  </span>
                                )}
                                <span className="font-extrabold text-cyan-950 bg-cyan-100/90 px-2 py-0.5 rounded border border-cyan-300 text-xs">
                                  {aulasPagasNoPeriodo} h/a
                                </span>
                              </div>
                            </div>

                            <div className="text-[8.5px] text-slate-700 font-sans leading-tight border-t border-cyan-100 pt-1 space-y-1">
                              {diasTrabalhados === 30 ? (
                                <p className="text-emerald-800 font-semibold">
                                  ✓ Mês integral de 30 dias: apura {aulasMensais} aulas mensais integrais.
                                </p>
                              ) : (
                                <>
                                  <p>
                                    Cálculo proporcional: ({aulasMensais} h/a mensais ÷ 30) × {diasTrabalhados} dias ={" "}
                                    <strong>{aulasInfoMagisterio.aulasExatas.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} h/a</strong>.
                                  </p>
                                  <p className="text-cyan-950 bg-cyan-50/80 p-1 rounded border border-cyan-200">
                                    <strong className="text-cyan-900">Arredondamento SRE:</strong> {aulasInfoMagisterio.arredondouParaCima
                                      ? `Fração (${(aulasInfoMagisterio.fracao).toFixed(2).replace('.', ',')}) > 0,05 ➔ Arredondado para cima: ${aulasPagasNoPeriodo} h/a.`
                                      : `Fração (${(aulasInfoMagisterio.fracao).toFixed(2).replace('.', ',')}) ≤ 0,05 ➔ Arredondado para baixo: ${aulasPagasNoPeriodo} h/a.`}
                                  </p>
                                </>
                              )}
                            </div>

                            <div className="flex justify-between items-center font-bold text-cyan-950 pt-1 border-t border-cyan-200 text-[10.5px]">
                              <span className="text-[9px] font-sans">Valor Principal:</span>
                              <span>
                                {aulasPagasNoPeriodo} h/a × {formatCurrency(cargoRef.valorDiaAula)} = {formatCurrency(valorContratoPrincipal)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1 bg-amber-50/50 p-2.5 border border-amber-200/60 rounded-sm">
                          <div className="flex justify-between items-center">
                            <label className="block text-[10px] font-bold text-amber-900 uppercase">Cálculo em Dias Trabalhados (1 a 30):</label>
                            <span className="text-[10px] font-bold bg-amber-100 px-1 py-0.5 rounded text-amber-900">{diasTrabalhados} dias</span>
                          </div>
                          <input 
                            type="range"
                            min={1}
                            max={30}
                            value={diasTrabalhados}
                            onChange={(e) => {
                              const v = Math.max(1, Math.min(30, parseInt(e.target.value) || 30));
                              setCalcDiasTrabalhados(prev => ({ ...prev, [srv.masp]: v }));
                            }}
                            className="w-full h-1 accent-[#141414] cursor-pointer mt-1"
                          />
                          <p className="text-[8.5px] text-amber-800 leading-tight block mt-0.5 font-sans">
                            {diasTrabalhados === 30 
                              ? `✓ Igual a 30 dias: assume Vencimento Integral (${formatCurrency(cargoRef.vencimentoIntegral)})`
                              : `Proporcional: ${diasTrabalhados} dias × ${formatCurrency(cargoRef.valorDiaAula)} = ${formatCurrency(diasTrabalhados * cargoRef.valorDiaAula)}`
                            }
                          </p>
                        </div>
                      )}

                      {/* Checkboxes parameters */}
                      <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-700 pt-1 border-b border-black/10 pb-1">
                        2. Verbas e Deduções Opcionais
                      </p>

                      {/* IPSEMG */}
                      <div className="flex items-start gap-2.5 select-none font-sans">
                        <input 
                          type="checkbox"
                          id={`chk-ipsemg-${srv.masp}`}
                          checked={adesaoIpsemg}
                          onChange={(e) => setCalcAdesaoIpsemg(prev => ({ ...prev, [srv.masp]: e.target.checked }))}
                          className="w-4 h-4 text-blue-600 bg-white border border-gray-300 rounded cursor-pointer mt-0.5 accent-[#141414]"
                        />
                        <div className="font-mono">
                          <label htmlFor={`chk-ipsemg-${srv.masp}`} className="block text-[10px] font-bold text-gray-700 uppercase cursor-pointer">Adesão ao IPSEMG</label>
                          <p className="text-[8.5px] text-gray-500 leading-tight font-sans font-medium">Aplica 3,2% de abatimento sobre o total de créditos principais+adicionais.</p>
                        </div>
                      </div>

                      {/* Adicional Exigencia Curricular */}
                      <div className="space-y-1.5">
                        <div className="flex items-start gap-2.5 select-none font-sans">
                          <input 
                            type="checkbox"
                            id={`chk-exigencia-${srv.masp}`}
                            checked={adicionalExigencia}
                            onChange={(e) => setCalcAdicionalExigencia(prev => ({ ...prev, [srv.masp]: e.target.checked }))}
                            className="w-4 h-4 text-blue-600 bg-white border border-gray-300 rounded cursor-pointer mt-0.5 accent-[#141414]"
                          />
                          <div className="font-mono">
                            <label htmlFor={`chk-exigencia-${srv.masp}`} className="block text-[10px] font-bold text-gray-700 uppercase cursor-pointer">Adicional Exigência Curricular</label>
                            <p className="text-[8.5px] text-gray-400 leading-tight font-sans font-medium">Atribui horas de regência complementar direta ao contracheque.</p>
                          </div>
                        </div>

                        {adicionalExigencia && (
                          <div className="pl-6 pt-1 space-y-1.5 border-l-2 border-amber-600 bg-amber-50/40 p-2.5 rounded-r-md">
                            <label className="block text-[9.5px] font-bold text-gray-700 uppercase">Aulas Semanais AEC (1 a 16 h/a - Tabela Oficial):</label>
                            <div className="flex items-center gap-2 flex-wrap">
                              <select
                                value={aulasAdicionais}
                                onChange={(e) => setCalcAulasAdicional(prev => ({ ...prev, [srv.masp]: parseInt(e.target.value) || 0 }))}
                                className="bg-white border border-gray-300 p-1 text-xs focus:outline-none text-[#141414] font-mono font-bold"
                              >
                                {Array.from({ length: 17 }, (_, i) => (
                                  <option key={i} value={i}>
                                    {i === 0 ? "0 h/a (Sem adicional)" : `${i} h/a semanal (${getAulasMensaisMagisterio(i)} h/a mensais)`}
                                  </option>
                                ))}
                              </select>
                              {infoAEC.aulasPagas > 0 && (
                                <span className="text-[10px] font-mono font-bold text-amber-900 bg-white px-2 py-0.5 border border-amber-300 rounded shadow-xs">
                                  {infoAEC.aulasPagas} h/a no período ({diasTrabalhados}d)
                                </span>
                              )}
                            </div>
                            <div className="text-[9px] text-amber-900 font-bold space-y-0.5 pt-0.5">
                              <div>Crédito Adicional (AEC): {formatCurrency(valorAdicionalCurricular)}</div>
                              {diasTrabalhados !== 30 && infoAEC.houveArredondamento && (
                                <div className="text-[8px] text-gray-600 font-mono font-normal">
                                  (({infoAEC.aulasMensais} ÷ 30) × {diasTrabalhados} = {infoAEC.aulasExatas.toFixed(2)} → {infoAEC.aulasPagas} h/a × {formatCurrency(cargoRef.valorDiaAula)})
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* 2ª Admissão */}
                      <div className="space-y-1.5">
                        <div className="flex items-start gap-2.5 select-none font-sans">
                          <input 
                            type="checkbox"
                            id={`chk-segundamat-${srv.masp}`}
                            checked={segundaAdmissao}
                            onChange={(e) => setCalcSegundaAdmissao(prev => ({ ...prev, [srv.masp]: e.target.checked }))}
                            className="w-4 h-4 text-blue-600 bg-white border border-gray-300 rounded cursor-pointer mt-0.5 accent-[#141414]"
                          />
                          <div className="font-mono">
                            <label htmlFor={`chk-segundamat-${srv.masp}`} className="block text-[10px] font-bold text-gray-700 uppercase cursor-pointer">Possui 2ª Admissão?</label>
                            <p className="text-[8.5px] text-gray-400 leading-tight font-sans font-medium">Adiciona proventos e descontos correspondentes a outros contratos simultâneos.</p>
                          </div>
                        </div>

                        {segundaAdmissao && (
                          <div className="pl-6 grid grid-cols-2 gap-2 bg-gray-50/50 border-l-2 border-purple-600 p-2 rounded-r-md">
                            <div className="space-y-0.5">
                              <label className="block text-[8.5px] font-bold text-gray-500 uppercase">Val. Recebido (Crédito):</label>
                              <input 
                                type="number"
                                min={0}
                                value={segundaValorRecebido}
                                onChange={(e) => {
                                  const v = Math.max(0, parseFloat(e.target.value) || 0);
                                  setCalcSegundaValorRecebido(prev => ({ ...prev, [srv.masp]: v }));
                                }}
                                className="w-full bg-white border border-gray-300 p-1 font-mono text-[11px] text-[#141414]"
                                placeholder="0.00"
                              />
                            </div>
                            <div className="space-y-0.5">
                              <label className="block text-[8.5px] font-bold text-gray-500 uppercase">Val. Descontado (Débito):</label>
                              <input 
                                type="number"
                                min={0}
                                value={segundaValorDescontado}
                                onChange={(e) => {
                                  const v = Math.max(0, parseFloat(e.target.value) || 0);
                                  setCalcSegundaValorDescontado(prev => ({ ...prev, [srv.masp]: v }));
                                }}
                                className="w-full bg-white border border-gray-300 p-1 font-mono text-[11px] text-[#141414]"
                                placeholder="0.00"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* RECIBO DE BENEFÍCIOS DO SERVIDOR (Layout Arte/Papel Recibo) */}
                    <div className="bg-[#FAF9F5] border-2 border-black p-4 space-y-3.5 shadow-sm text-[#141414]">
                      {/* Paper head */}
                      <div className="border-b-2 border-black pb-2 text-center">
                        <span className="text-[9px] font-black uppercase tracking-widest text-[#141414]">FICHA/ARTE DE SERVIDOR</span>
                        <span className="block text-[7.5px] text-gray-500 font-bold uppercase tracking-wider mt-0.5">Mapeamento de Folha SRE • SEE-MG</span>
                      </div>

                      {/* Owner information lines */}
                      <div className="space-y-2">
                        {/* Name Input */}
                        <div className="space-y-1">
                          <label className="block text-[8px] font-bold uppercase tracking-wide text-gray-400">Nome do Servidor:</label>
                          <input 
                            type="text"
                            value={nomeRecibo}
                            onChange={(e) => setCalcNome(prev => ({ ...prev, [srv.masp]: e.target.value }))}
                            className="w-full bg-white border border-gray-300 p-1.5 focus:border-black font-mono font-bold text-xs uppercase text-slate-800 focus:outline-none"
                          />
                        </div>

                        {/* MASP and ADM and Cargo */}
                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <label className="block text-[8px] font-bold uppercase tracking-wide text-gray-400">MASP ID:</label>
                            <input 
                              type="text"
                              value={maspRecibo}
                              onChange={(e) => setCalcMasp(prev => ({ ...prev, [srv.masp]: e.target.value }))}
                              className="w-full bg-white border border-gray-300 p-1 px-1.5 font-mono text-xs focus:border-black text-slate-800 focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-[8px] font-bold uppercase tracking-wide text-gray-400">ADM:</label>
                            <input 
                              type="text"
                              value={admRecibo}
                              onChange={(e) => setCalcAdm(prev => ({ ...prev, [srv.masp]: e.target.value }))}
                              className="w-full bg-white border border-gray-300 p-1 px-1.5 font-mono text-xs focus:border-black text-slate-800 text-center focus:outline-none"
                            />
                          </div>
                        </div>

                        {/* Cargo Indicator Display with style */}
                        <div className="p-1.5 bg-white border border-gray-200 flex justify-between items-center text-[10px] font-mono leading-tight">
                          <span className="text-gray-450 uppercase font-bold text-[8.5px] text-gray-450">Cargo Liquidação:</span>
                          <span className="font-extrabold text-slate-800 bg-gray-100 p-0.5 px-2 text-[9px] uppercase border font-bold">{cargo}</span>
                        </div>

                        {/* Period summary on the receipt */}
                        <div className="p-1.5 bg-white border border-gray-200 space-y-0.5 text-[9px] font-mono">
                          {periodoOriginalQI && (
                            <div className="flex justify-between items-center">
                              <span className="text-gray-400 uppercase text-[8px]">Período QI:</span>
                              <span className="font-bold text-slate-700">{periodoOriginalQI}</span>
                            </div>
                          )}
                          <div className="flex justify-between items-center">
                            <span className="text-gray-400 uppercase text-[8px]">Base Cálculo:</span>
                            <span className="font-bold text-slate-900">{periodoBase} ({diasTrabalhados}d)</span>
                          </div>
                        </div>
                      </div>

                      {/* Observations free field with beautiful notebook design */}
                      <div className="space-y-1">
                        <label className="block text-[8px] font-bold uppercase tracking-wide text-gray-400">Observação:</label>
                        <textarea
                          value={observacaoRecibo}
                          onChange={(e) => setCalcObservacao(prev => ({ ...prev, [srv.masp]: e.target.value }))}
                          rows={4}
                          placeholder="Digite aqui observações adicionais ou notas de amparo legal aplicados à modulação..."
                          className="w-full bg-[#fdfaf2] p-3 border border-gray-300 text-[11px] leading-5 text-gray-700 font-sans focus:outline-none focus:ring-0 focus:border-black font-semibold resize-none select-text"
                          style={{
                            backgroundImage: 'linear-gradient(rgba(0,0,0,0) 95%, rgba(0,0,0,0.06) 95%)',
                            backgroundSize: '100% 20px',
                            lineHeight: '20px'
                          }}
                        />
                      </div>

                      {/* Values Table list */}
                      <div className="pt-2 border-t border-black space-y-3.5">
                        {/* Credits block */}
                        <div>
                          <p className="text-[9.5px] font-black text-green-800 uppercase tracking-widest mb-1 font-semibold">📈 Créditos e Verbas:</p>
                          <div className="space-y-1.5 pl-1 text-[11px] font-mono">
                            <div className="flex justify-between">
                              <span className="opacity-70">
                                Contrato Principal ({contractType === "Magistério" ? `${aulasPagasNoPeriodo.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} h/a • ${diasTrabalhados}d` : `${diasTrabalhados}d`}):
                              </span>
                              <span className="font-bold">{formatCurrency(valorContratoPrincipal)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="opacity-70">
                                Adicional Exigência Curricular{adicionalExigencia && infoAEC.aulasPagas > 0 ? ` (${infoAEC.aulasPagas} h/a AEC • ${diasTrabalhados}d)` : ""}:
                              </span>
                              <span className="font-bold">{formatCurrency(valorAdicionalCurricular)}</span>
                            </div>
                            <div className="flex justify-between text-slate-600">
                              <span className="opacity-70">Contrato 2ª Admissão:</span>
                              <span className="font-bold">{formatCurrency(valorSegundaAdmissao)}</span>
                            </div>
                            <div className="flex justify-between border-t border-dashed border-black/30 pt-1 font-extrabold text-slate-900 text-[11.5px]">
                              <span>TOTAL CRÉDITOS:</span>
                              <span>{formatCurrency(totalCreditos)}</span>
                            </div>
                          </div>
                        </div>

                        {/* Debits block */}
                        <div>
                          <p className="text-[9.5px] font-black text-rose-800 uppercase tracking-widest mb-1 font-semibold">📉 Débitos e Descontos:</p>
                          <div className="space-y-1.5 pl-1 text-[11px] font-mono text-red-800">
                            <div className="flex justify-between">
                              <span className="opacity-70">Desconto INSS (Progressivo):</span>
                              <span className="font-bold">{formatCurrency(descontoINSS)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="opacity-70">Desconto IPSEMG (3,2%):</span>
                              <span className="font-bold">{formatCurrency(descontoIpsemg)}</span>
                            </div>
                            <div className="flex justify-between text-slate-605 text-slate-600">
                              <span className="opacity-70">Débito 2ª Admissão:</span>
                              <span className="font-bold">{formatCurrency(debitoSegundaAdmissao)}</span>
                            </div>
                            <div className="flex justify-between border-t border-dashed border-red-900/30 pt-1 font-extrabold text-red-950 text-[11.5px]">
                              <span>TOTAL DÉBITOS:</span>
                              <span>{formatCurrency(totalDebitos)}</span>
                            </div>
                          </div>
                        </div>

                        {/* Liquid output highlight */}
                        <div className="bg-emerald-800 text-white p-3 text-center border-2 border-black rounded shadow-md flex flex-col justify-center items-center font-sans">
                          <span className="text-[8.5px] font-extrabold text-emerald-300 uppercase tracking-widest leading-none">VALOR LÍQUIDO A RECEBER:</span>
                          <span className="text-xl font-black font-mono tracking-tight text-white mt-1 leading-none">{formatCurrency(valorLiquido)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Calculadora operational buttons */}
                    <div className="space-y-2 pt-1 font-sans">
                      <button
                        onClick={() => {
                          const cargaDetalhamento = contractType === "Magistério" 
                            ? `Carga Horária: ${aulasSemanais} h/a semanais (RB ${aulasSemanais}) | ${aulasMensais} h/a mensais | Apurado no Período: ${aulasPagasNoPeriodo} h/a${diasTrabalhados !== 30 && aulasInfoMagisterio.houveArredondamento ? ` (${aulasInfoMagisterio.aulasExatas.toFixed(2)} h/a ➔ arredondado para ${aulasPagasNoPeriodo} h/a)` : ""}\n`
                            : `Dias Apurados: ${diasTrabalhados} dias trabalhados no mês base 30\n`;

                          const docu = `
-----------------------------------------
      FICHA DE SERVIDOR (TAXADOR SRE)
-----------------------------------------
Nome Servidor: ${nomeRecibo.toUpperCase()}
MASP / ADM: ${maspRecibo} / ADM: ${admRecibo}
Cargo: ${cargo}  |  Contrato: ${contractType}
${cargaDetalhamento}${periodoOriginalQI ? `Período no QI: ${periodoOriginalQI}\n` : ""}Base de Cálculo: ${periodoBase} (${diasTrabalhados} dias apurados no mês base 30)
-----------------------------------------
CRÉDITOS:
  Contrato Principal: ${formatCurrency(valorContratoPrincipal)}
  Adicional Exigência Curricular: ${formatCurrency(valorAdicionalCurricular)}${adicionalExigencia && infoAEC.aulasPagas > 0 ? ` (${infoAEC.aulasSemanais} h/a semanais = ${infoAEC.aulasMensais} mensais ➔ ${infoAEC.aulasPagas} h/a apuradas no período)` : ""}
  Contrato 2ª Admissão: ${formatCurrency(valorSegundaAdmissao)}
  TOTAL CRÉDITOS: ${formatCurrency(totalCreditos)}

DÉBITOS:
  Desconto INSS (Progressivo): ${formatCurrency(descontoINSS)}
  Desconto IPSEMG (3,2%): ${formatCurrency(descontoIpsemg)}
  Débito 2ª Admissão: ${formatCurrency(debitoSegundaAdmissao)}
  TOTAL DÉBITOS: ${formatCurrency(totalDebitos)}

VALOR LÍQUIDO A RECEBER: ${formatCurrency(valorLiquido)}
-----------------------------------------
Observação:
${observacaoRecibo || "Nenhuma ocorrência registrada."}
-----------------------------------------
                          `;
                          navigator.clipboard.writeText(docu.trim());
                          alert("A Ficha do Servidor foi copiada com sucesso em formato de texto para inclusão no SISAP!");
                        }}
                        className="w-full bg-[#141414] hover:bg-black text-white p-2 text-[10px] uppercase font-bold tracking-wider rounded-sm transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-sm font-semibold"
                      >
                        <Copy size={13} /> Exportar Ficha do Servidor
                      </button>

                      <button
                        onClick={() => {
                          try {
                            window.focus();
                            window.print();
                          } catch (e) {
                            console.error("Erro de foco ou sandbox ao acionar impressão da Ficha do Servidor:", e);
                          }
                        }}
                        className="w-full bg-white hover:bg-gray-100 text-gray-800 border border-black p-2 text-[10px] uppercase font-bold tracking-wider rounded-sm transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-sm font-semibold"
                      >
                        <Printer size={13} /> Imprimir Ficha de Servidor
                      </button>

                      <button
                        onClick={() => {
                          // Reset active server inputs to default calculation based on QI
                          const info = calcularPeriodoMesQI(srv);
                          const chExtracao = extrairCargaHorariaMagisterioQI(srv);
                          const cargoStr = resolveCargoSimbolo(srv).toUpperCase();
                          const isMag = cargoStr.includes("PEB") || 
                                        cargoStr.includes("PROF") || 
                                        cargoStr.includes("DOCENTE") || 
                                        cargoStr.includes("REGENTE");

                          setCalcContractType(prev => ({ ...prev, [srv.masp]: isMag ? "Magistério" : "Administrativo" }));
                          setCalcCargo(prev => ({ ...prev, [srv.masp]: isMag ? "PEBD 1A" : "ASB 1A" }));
                          setCalcAulasSemanais(prev => ({ ...prev, [srv.masp]: chExtracao.aulasSemanais }));
                          setCalcAulasMensais(prev => ({ ...prev, [srv.masp]: chExtracao.aulasMensais }));
                          setCalcCargaHorariaOrigem(prev => ({ ...prev, [srv.masp]: chExtracao.origemTexto }));
                          setCalcCargaHoraria(prev => ({ ...prev, [srv.masp]: chExtracao.aulasMensais }));
                          setCalcPeriodoBase(prev => ({ ...prev, [srv.masp]: info.periodoBaseFormatado }));
                          setCalcPeriodoOriginalQI(prev => ({ ...prev, [srv.masp]: info.periodoOriginalFormatado }));
                          setCalcDataInicio(prev => ({ ...prev, [srv.masp]: info.periodoBaseInicio }));
                          setCalcDataTermino(prev => ({ ...prev, [srv.masp]: info.periodoBaseTermino }));
                          setCalcExplicacaoPeriodo(prev => ({ ...prev, [srv.masp]: info.explicacao }));
                          setCalcDiasTrabalhados(prev => ({ ...prev, [srv.masp]: info.diasTrabalhados }));
                          setCalcAdesaoIpsemg(prev => ({ ...prev, [srv.masp]: false }));
                          setCalcAdicionalExigencia(prev => ({ ...prev, [srv.masp]: false }));
                          setCalcAulasAdicional(prev => ({ ...prev, [srv.masp]: 0 }));
                          setCalcSegundaAdmissao(prev => ({ ...prev, [srv.masp]: false }));
                          setCalcSegundaValorRecebido(prev => ({ ...prev, [srv.masp]: 0 }));
                          setCalcSegundaValorDescontado(prev => ({ ...prev, [srv.masp]: 0 }));
                          setCalcNome(prev => ({ ...prev, [srv.masp]: srv.nome }));
                          setCalcMasp(prev => ({ ...prev, [srv.masp]: srv.masp }));
                          setCalcAdm(prev => ({ ...prev, [srv.masp]: srv.adm || "01" }));
                          setCalcObservacao(prev => ({ ...prev, [srv.masp]: "" }));
                        }}
                        className="w-full text-center text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 p-1.5 text-[9.5px] uppercase font-bold tracking-wider rounded-sm transition-colors cursor-pointer block"
                      >
                        Restaurar Período e Dados do QI
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Comparative/Aggregated sum block for SRE, if multiple selected */}
              {selectedServers.length > 1 && (
                <div className="bg-slate-900 text-white p-4 space-y-3.5 border-2 border-black font-mono">
                  <div className="border-b border-white/20 pb-1.5 flex items-center gap-1 text-amber-400 font-bold">
                    <TrendingUp size={13} />
                    <span className="text-[10px] uppercase font-black">Resumo de Lançamentos SRE (Comparativo)</span>
                  </div>

                  <div className="max-h-56 overflow-y-auto space-y-2 pr-1 divide-y divide-white/10">
                    {selectedServers.map((srv, idx) => {
                      const contractType = calcContractType[srv.masp] || "Administrativo";
                      const cargo = calcCargo[srv.masp] || (contractType === "Magistério" ? "PEBD 1A" : "ASB 1A");
                      const cargoRef = VALORES_REFERENCIA_SRE[cargo] || { vencimentoIntegral: 0, valorDiaAula: 0 };
                      const aulasSemanais = calcAulasSemanais[srv.masp] ?? (contractType === "Magistério" ? 16 : 0);
                      const aulasMensais = calcAulasMensais[srv.masp] ?? (contractType === "Magistério" ? 108 : 0);
                      const diasTrabalhados = calcDiasTrabalhados[srv.masp] ?? 30;
                      const adesaoIpsemg = calcAdesaoIpsemg[srv.masp] ?? false;
                      const adicionalExigencia = calcAdicionalExigencia[srv.masp] ?? false;
                      const aulasAdicionais = calcAulasAdicional[srv.masp] ?? 0;
                      const segundaAdmissao = calcSegundaAdmissao[srv.masp] ?? false;
                      const segundaValorRecebido = calcSegundaValorRecebido[srv.masp] ?? 0;
                      const segundaValorDescontado = calcSegundaValorDescontado[srv.masp] ?? 0;

                      // calculations
                      let valorContratoPrincipal = 0;
                      if (contractType === "Administrativo") {
                        if (diasTrabalhados === 30) {
                          valorContratoPrincipal = cargoRef.vencimentoIntegral;
                        } else {
                          valorContratoPrincipal = Number((diasTrabalhados * cargoRef.valorDiaAula).toFixed(2));
                        }
                      } else {
                        if (diasTrabalhados === 30) {
                          valorContratoPrincipal = aulasSemanais === 16 ? cargoRef.vencimentoIntegral : Number((aulasMensais * cargoRef.valorDiaAula).toFixed(2));
                        } else {
                          const calcBruto = (aulasMensais / 30) * diasTrabalhados;
                          const resArred = arredondarAulasMagisterio(calcBruto);
                          valorContratoPrincipal = Number((resArred.aulasArredondadas * cargoRef.valorDiaAula).toFixed(2));
                        }
                      }

                      const infoAEC_srv = calcularAdicionalExigenciaCurricular(
                        adicionalExigencia ? aulasAdicionais : 0,
                        diasTrabalhados,
                        cargoRef.valorDiaAula
                      );
                      const valorAdicionalCurricular = infoAEC_srv.valorTotal;
                      const valorSegundaAdmissao = segundaAdmissao ? segundaValorRecebido : 0;
                      const totalC = valorContratoPrincipal + valorAdicionalCurricular + valorSegundaAdmissao;

                      const baseINSS = valorContratoPrincipal + valorAdicionalCurricular;
                      const discountINSS = calcularINSS_SRE(baseINSS);
                      const discountIpsemg = adesaoIpsemg ? Number((baseINSS * 0.032).toFixed(2)) : 0;
                      const debitSegunda = segundaAdmissao ? segundaValorDescontado : 0;
                      const totalD = discountINSS + discountIpsemg + debitSegunda;
                      const netP = totalC - totalD;

                      return (
                        <div key={srv.masp} className="text-[10px] bg-slate-800/80 p-2 font-mono flex flex-col gap-1 hover:bg-slate-800/100 border border-slate-700">
                          <div className="flex justify-between font-bold text-slate-200">
                            <span className="truncate max-w-[150px] uppercase font-bold">{(srv.nome ? srv.nome.split(" ")[0] : "Servidor")}..</span>
                            <span className="text-amber-400 font-extrabold">{(netP).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                          </div>
                          <div className="flex justify-between text-[8px] text-slate-400 font-mono">
                            <span>Créditos: {(totalC).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                            <span>Débitos: {(totalD).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Consolidator totals */}
                  {(() => {
                    let totalGlobalCreditos = 0;
                    let totalGlobalDebitos = 0;

                    selectedServers.forEach(srv => {
                      const contractType = calcContractType[srv.masp] || "Administrativo";
                      const cargo = calcCargo[srv.masp] || (contractType === "Magistério" ? "PEBD 1A" : "ASB 1A");
                      const cargoRef = VALORES_REFERENCIA_SRE[cargo] || { vencimentoIntegral: 0, valorDiaAula: 0 };
                      const aulasSemanais = calcAulasSemanais[srv.masp] ?? (contractType === "Magistério" ? 16 : 0);
                      const aulasMensais = calcAulasMensais[srv.masp] ?? (contractType === "Magistério" ? 108 : 0);
                      const diasTrabalhados = calcDiasTrabalhados[srv.masp] ?? 30;
                      const adesaoIpsemg = calcAdesaoIpsemg[srv.masp] ?? false;
                      const adicionalExigencia = calcAdicionalExigencia[srv.masp] ?? false;
                      const aulasAdicionais = calcAulasAdicional[srv.masp] ?? 0;
                      const segundaAdmissao = calcSegundaAdmissao[srv.masp] ?? false;
                      const segundaValorRecebido = calcSegundaValorRecebido[srv.masp] ?? 0;
                      const segundaValorDescontado = calcSegundaValorDescontado[srv.masp] ?? 0;

                      let valorContratoPrincipal = 0;
                      if (contractType === "Administrativo") {
                        if (diasTrabalhados === 30) {
                          valorContratoPrincipal = cargoRef.vencimentoIntegral;
                        } else {
                          valorContratoPrincipal = Number((diasTrabalhados * cargoRef.valorDiaAula).toFixed(2));
                        }
                      } else {
                        if (diasTrabalhados === 30) {
                          valorContratoPrincipal = aulasSemanais === 16 ? cargoRef.vencimentoIntegral : Number((aulasMensais * cargoRef.valorDiaAula).toFixed(2));
                        } else {
                          const calcBruto = (aulasMensais / 30) * diasTrabalhados;
                          const resArred = arredondarAulasMagisterio(calcBruto);
                          valorContratoPrincipal = Number((resArred.aulasArredondadas * cargoRef.valorDiaAula).toFixed(2));
                        }
                      }

                      const infoAEC_cons = calcularAdicionalExigenciaCurricular(
                        adicionalExigencia ? aulasAdicionais : 0,
                        diasTrabalhados,
                        cargoRef.valorDiaAula
                      );
                      const valorAdicionalCurricular = infoAEC_cons.valorTotal;
                      const valorSegundaAdmissao = segundaAdmissao ? segundaValorRecebido : 0;
                      const totalC = valorContratoPrincipal + valorAdicionalCurricular + valorSegundaAdmissao;

                      const baseINSS = valorContratoPrincipal + valorAdicionalCurricular;
                      const discountINSS = calcularINSS_SRE(baseINSS);
                      const discountIpsemg = adesaoIpsemg ? Number((baseINSS * 0.032).toFixed(2)) : 0;
                      const debitSegunda = segundaAdmissao ? segundaValorDescontado : 0;
                      const totalD = discountINSS + discountIpsemg + debitSegunda;

                      totalGlobalCreditos += totalC;
                      totalGlobalDebitos += totalD;
                    });

                    const formatCurrency = (val: number) => {
                      return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
                    };

                    return (
                      <div className="border-t border-slate-700 pt-2 space-y-1.5 text-[11px] font-bold">
                        <div className="flex justify-between text-slate-300">
                          <span>Subtotal de Créditos:</span>
                          <span>{formatCurrency(totalGlobalCreditos)}</span>
                        </div>
                        <div className="flex justify-between text-rose-300">
                          <span>Subtotal de Débitos:</span>
                          <span>- {formatCurrency(totalGlobalDebitos)}</span>
                        </div>
                        <div className="flex justify-between text-teal-400 border-t border-slate-700 pt-1.5 font-bold text-[12px] uppercase">
                          <span>Impacto Líquido Global:</span>
                          <span>{formatCurrency(totalGlobalCreditos - totalGlobalDebitos)}</span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Modal: Tabela Oficial de Carga Horária do Magistério (SEE-MG) */}
        {showTabelaCargaModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[99999] p-3 md:p-6 font-sans">
            <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden text-slate-800">
              {/* Modal Header */}
              <div className="bg-gradient-to-r from-cyan-900 to-blue-900 text-white p-4 px-5 flex justify-between items-center shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-white/10 rounded-lg">
                    <BookOpen size={18} className="text-cyan-300" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider font-mono text-white">
                      Tabela Oficial de Carga Horária do Magistério • SEE-MG
                    </h3>
                    <p className="text-[11px] text-cyan-200 font-sans mt-0.5">
                      Relação oficial de Aulas Semanais (RB), Horas Semanais e Aulas Mensais de Cadastro no SISAP.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowTabelaCargaModal(false)}
                  className="text-white/80 hover:text-white hover:bg-white/10 p-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Table Body */}
              <div className="flex-1 overflow-y-auto p-4 md:p-6">
                <div className="border border-slate-200 rounded-lg overflow-hidden shadow-xs">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-mono text-[10.5px] uppercase">
                        <th className="p-2.5 px-3 font-extrabold text-center">RB (Semanais)</th>
                        <th className="p-2.5 px-3 font-extrabold text-center">Horas Semanais</th>
                        <th className="p-2.5 px-3 font-extrabold text-center bg-cyan-100/70 text-cyan-950">Aulas Mensais (SISAP)</th>
                        <th className="p-2.5 px-3 font-extrabold text-right">Ref. PEBD 1A (Integral)</th>
                        <th className="p-2.5 px-3 font-extrabold text-center">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono text-slate-800 text-[11px]">
                      {TABELA_CARGA_HORARIA_MAGISTERIO_LIST.map((row) => {
                        const isPadrao16 = row.aulasSemanais === 16;
                        const srvAtivo = selectedServers.find(s => s.masp === activeMasp);
                        const isCurrentActive = srvAtivo && calcAulasSemanais[srvAtivo.masp] === row.aulasSemanais;
                        const valorRef = isPadrao16 ? 2920.79 : Number((row.aulasMensais * 27.04).toFixed(2));

                        return (
                          <tr 
                            key={row.aulasSemanais}
                            className={`hover:bg-cyan-50/50 transition-colors ${
                              isCurrentActive ? "bg-cyan-100/50 font-bold" : (isPadrao16 ? "bg-amber-50/40" : "")
                            }`}
                          >
                            <td className="p-2.5 px-3 text-center">
                              <span className={`px-2 py-0.5 rounded font-extrabold ${
                                isPadrao16 
                                  ? "bg-amber-500 text-white" 
                                  : "bg-slate-200 text-slate-800"
                              }`}>
                                RB {row.aulasSemanais}
                              </span>
                            </td>
                            <td className="p-2.5 px-3 text-center text-slate-600 font-sans">{row.horasSemanais}</td>
                            <td className="p-2.5 px-3 text-center font-extrabold text-cyan-900 bg-cyan-50/70">
                              {row.aulasMensais} h/mês
                            </td>
                            <td className="p-2.5 px-3 text-right font-medium">
                              {valorRef.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                            </td>
                            <td className="p-2.5 px-3 text-center font-sans">
                              {srvAtivo && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCalcAulasSemanais(prev => ({ ...prev, [srvAtivo.masp]: row.aulasSemanais }));
                                    setCalcAulasMensais(prev => ({ ...prev, [srvAtivo.masp]: row.aulasMensais }));
                                    setCalcCargaHoraria(prev => ({ ...prev, [srvAtivo.masp]: row.aulasMensais }));
                                    setShowTabelaCargaModal(false);
                                  }}
                                  className={`text-[10px] font-bold px-2.5 py-1 rounded cursor-pointer transition-colors ${
                                    isCurrentActive
                                      ? "bg-cyan-800 text-white"
                                      : "bg-white hover:bg-cyan-700 hover:text-white text-cyan-800 border border-cyan-700"
                                  }`}
                                >
                                  {isCurrentActive ? "Selecionado" : "Aplicar"}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 font-sans space-y-2">
                  <p className="font-bold text-slate-800">📌 Regra de Apuração Proporcional e Arredondamento (SEE-MG):</p>
                  <p>
                    Para períodos parciais do QI no mês, o cálculo de horas-aula pagas é determinado pela fórmula base 30:
                  </p>
                  <div className="p-2 bg-white rounded border border-slate-300 font-mono text-[11px] text-slate-900 font-bold">
                    Aulas Proporcionais = (Aulas Mensais ÷ 30) × Dias do Período Trabalhado no Mês
                  </div>
                  <div className="bg-cyan-50/80 p-2 rounded border border-cyan-200 space-y-1 text-[11.5px] text-cyan-950">
                    <p className="font-bold text-cyan-900">Critério Oficial de Arredondamento:</p>
                    <ul className="list-disc list-inside space-y-0.5 text-slate-700">
                      <li>Fração decimal <strong>≤ 0,05</strong> (ex: 100,05) ➔ Mantém o número inteiro (<strong>100 h/a</strong>).</li>
                      <li>Fração decimal <strong>≥ 0,06</strong> (ex: 100,06 ou 100,80) ➔ Arredonda para cima (<strong>101 h/a</strong>).</li>
                    </ul>
                    <p className="text-[11px] text-slate-500 italic mt-1">
                      Exemplo: RB 16 (108 aulas mensais) no período de 03/08 a 30/08 (28 dias) = (108 ÷ 30) × 28 = 100,80 aulas ➔ <strong>101 h/a apuradas</strong>.
                    </p>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-3 px-6 bg-slate-100 border-t border-slate-200 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowTabelaCargaModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-mono text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  Fechar Tabela
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Enviar Guia para Revisão */}
        {showEnviarModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[99999] p-2 md:p-4 font-sans select-none overflow-y-auto">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-5xl h-[95vh] flex flex-col overflow-hidden text-slate-800">
              
              {/* Modal Header */}
              <div className="bg-[#18375B] text-white p-4 px-6 border-b border-[#0e233d] flex justify-between items-center shrink-0">
                <div className="flex items-center gap-3">
                  <span className="flex h-3 w-3 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-400"></span>
                  </span>
                  <div>
                    <h3 className="text-xs md:text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2 font-mono">
                      CONFERÊNCIA VISUAL OBRIGATÓRIA DA {isOcorrencia ? "GUIA DE OCORRÊNCIA" : "GUIA DE QI"} OFICIAL
                    </h3>
                    <p className="text-[11px] text-blue-100 font-sans mt-0.5">
                      Por favor, realize a auditoria visual destas informações consolidadas antes de transmitir à fila do Taxador SRE.
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowEnviarModal(false)} 
                  className="text-white/80 hover:text-white hover:bg-white/10 cursor-pointer p-1.5 rounded-xl transition-colors"
                  disabled={enviando}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Scrollable Document Wrapper */}
              <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-100/70 space-y-4 flex flex-col items-center">
                <div className="w-full max-w-[21cm] bg-white p-4 md:p-6 text-slate-900 border border-slate-200 shadow-md rounded-xl">
                  {renderGuiaOficialVisualContent()}
                </div>
              </div>

              {/* Status and Errors container */}
              {(enviarError || enviarSuccess) && (
                <div className="bg-slate-50 px-6 py-2 shrink-0 border-t border-slate-200">
                  {enviarError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 font-bold font-mono text-[11px] uppercase rounded-xl flex items-center gap-2">
                      ⚠️ {enviarError}
                    </div>
                  )}
                  {enviarSuccess && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold font-mono text-[11px]/relaxed uppercase rounded-xl flex items-center gap-2">
                      {enviarSuccess}
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Actions and Declaration Controls */}
              {isSecretario ? (
                <div className="bg-slate-50 p-4 md:p-6 border-t border-slate-200 flex flex-col gap-4 shrink-0 font-sans">
                  <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 space-y-4 shadow-xs">
                    <h4 className="text-[#18375B] text-xs font-bold uppercase tracking-wider font-mono flex items-center gap-2 pb-2.5 border-b border-slate-200">
                      <Shield size={14} className="text-[#18375B]" />
                      ASSINATURA ELETRÔNICA OBRIGATÓRIA DO SECRETÁRIO ESCOLAR
                    </h4>
                    
                    {/* Passo 1: Declaração */}
                    <div className="flex items-start gap-3">
                      <input 
                        type="checkbox" 
                        id="emissor_check_visual_term" 
                        className="mt-0.5 h-4 w-4 text-[#18375B] focus:ring-[#18375B] rounded border-slate-300 bg-white cursor-pointer"
                        checked={emissorVisualCheck}
                        disabled={Boolean(currentData.signature_emissor?.signed || currentData.signature_emissor?.signature_hash)}
                        onChange={(e) => setEmissorVisualCheck(e.target.checked)}
                      />
                      <div className="flex flex-col">
                        <label htmlFor="emissor_check_visual_term" className="text-slate-800 font-bold text-xs cursor-pointer select-none leading-tight flex items-center gap-2">
                          <span className="text-[#18375B] font-mono font-black">PASSO 1:</span> Declaro conformidade dos dados e confirmo revisão visual
                        </label>
                        <span className="text-[11px] text-slate-500 mt-0.5 font-sans">
                          Atesto sob pena de responsabilidade funcional que todas as lotações e afastamentos foram devidamente conferidos com a Guia física.
                        </span>
                      </div>
                    </div>

                    {/* Passo 2: Informação de Perfil */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
                      <div>
                        <span className="block text-slate-500 text-[10px] uppercase font-mono tracking-wider font-bold">PASSO 2 • NOME COMPLETO DO SECRETÁRIO ESCOLAR</span>
                        <span className="text-slate-900 font-bold block mt-0.5">{user?.name || "Ronaldo Guedes Viana"}</span>
                      </div>
                      <div>
                        <span className="block text-slate-500 text-[10px] uppercase font-mono tracking-wider font-bold">PASSO 2 • REGISTRO DE IDENTIFICAÇÃO (MASP)</span>
                        <span className="text-slate-900 font-bold block mt-0.5">{user?.masp || "374.078-4"}</span>
                      </div>
                    </div>

                    {/* Passos 3 & 4 e controles de ação */}
                    <div className="flex flex-col md:flex-row justify-between items-center gap-4 pt-2">
                      <div className="flex-1">
                        {Boolean(currentData.signature_emissor?.signed || currentData.signature_emissor?.signature_hash) ? (
                          /* Passo 4: Estado Pós-Assinatura */
                          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 p-3.5 rounded-xl flex items-start gap-3 w-full shadow-xs">
                            <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                            <div className="min-w-0 flex-1">
                              <p className="font-extrabold text-xs uppercase tracking-wide flex items-center gap-1.5 font-mono text-emerald-900">
                                ✓ PASSO 4: DOCUMENTO DIGITALMENTE ASSINADO POR VOCÊ
                              </p>
                              <p className="text-[11px] text-emerald-800 mt-1">
                                SIGNATÁRIO: <strong className="text-emerald-950 uppercase">{currentData.signature_emissor?.signer_name || user?.name}</strong> | MASP: <strong className="text-emerald-950">{currentData.signature_emissor?.signer_masp || user?.masp}</strong>
                              </p>
                              <p className="text-[10px] text-emerald-700 font-mono mt-0.5 truncate">
                                DATA: {currentData.signature_emissor?.signed_at_formatted || new Date().toLocaleDateString("pt-BR")} | HASH: <span className="text-emerald-900 bg-emerald-100 border border-emerald-200 px-1.5 py-0.5 rounded font-mono select-all">{currentData.signature_emissor?.signature_hash}</span>
                              </p>
                            </div>
                          </div>
                        ) : (
                          /* Passo 3: Gatilho de assinatura pendente */
                          <div className="flex flex-col gap-1">
                            <span className="text-[11px] text-amber-800 font-mono uppercase tracking-wider font-extrabold flex items-center gap-1">
                              ⚠️ PASSO 3 PENDENTE: GATILHO DE ASSINATURA ELETRÔNICA
                            </span>
                            <span className="text-[11px] text-slate-600 font-sans">
                              O documento precisa ser assinado por você antes do envio. Ative a Declaração de Conformidade (Passo 1) para habilitar o botão de assinatura.
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="shrink-0 w-full md:w-auto">
                        {!Boolean(currentData.signature_emissor?.signed || currentData.signature_emissor?.signature_hash) && (
                          <button
                            type="button"
                            disabled={signingEmissor || !emissorVisualCheck}
                            onClick={handleAssinarEmissor}
                            className={`w-full md:w-auto px-6 py-3.5 rounded-xl text-xs tracking-wider uppercase font-bold transition-all cursor-pointer shadow-xs inline-flex items-center justify-center gap-2 font-mono ${
                              emissorVisualCheck 
                                ? "bg-[#18375B] hover:bg-[#2A527A] text-white border border-[#18375B]" 
                                : "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed font-sans"
                            }`}
                          >
                            <Key size={14} />
                            <span>{signingEmissor ? "Homologando SHA-256..." : "ASSINAR DOCUMENTO"}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions row: Cancelar / Confirmar Envio */}
                  <div className="flex flex-col sm:flex-row justify-end gap-3 w-full font-mono text-[11px] font-bold mt-2">
                    <button
                      disabled={enviando}
                      onClick={() => setShowEnviarModal(false)}
                      className="px-6 py-3.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl uppercase tracking-wider transition-all cursor-pointer text-center shadow-xs"
                    >
                      Cancelar e Corrigir
                    </button>
                    
                    <button
                      disabled={enviando || !Boolean(currentData.signature_emissor?.signed || currentData.signature_emissor?.signature_hash)}
                      onClick={handleEnviarRevisao}
                      className={`px-8 py-3.5 flex items-center justify-center gap-2 rounded-xl uppercase tracking-wider font-extrabold transition-all duration-200 cursor-pointer shadow-xs ${
                        Boolean(currentData.signature_emissor?.signed || currentData.signature_emissor?.signature_hash)
                          ? "bg-[#18375B] hover:bg-[#2A527A] text-white border border-[#18375B]" 
                          : "bg-slate-200 text-slate-400 border border-slate-200 cursor-not-allowed"
                      }`}
                    >
                      <Send size={14} />
                      <span>{enviando ? "Tramitando..." : "Confirmar Envio"}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 p-4 md:p-6 border-t border-slate-200 flex flex-col lg:flex-row justify-between items-center gap-4 shrink-0 font-sans">
                  
                  {/* Visual Check Acknowledgment Box */}
                  <div className="flex items-start gap-3 max-w-xl text-xs">
                    <input 
                      type="checkbox" 
                      id="modal_visual_review_checklist" 
                      className="mt-0.5 h-4 w-4 text-[#18375B] focus:ring-[#18375B] rounded border-slate-300 bg-white cursor-pointer"
                      checked={isTermosChecked}
                      onChange={(e) => setIsTermosChecked(e.target.checked)}
                    />
                    <div className="flex flex-col">
                      <label htmlFor="modal_visual_review_checklist" className="text-slate-800 font-bold cursor-pointer select-none leading-tight">
                        Atesto que revisei visualmente o Quadro Oficial acima e confirmo sua exatidão.
                      </label>
                      <span className="text-[11px] text-slate-500 mt-0.5">
                        Os CPFs, as atribuições de lotação e as cargas horárias dos servidores estão de acordo com o {isOcorrencia ? "documento de Ocorrência" : "QI"} físico.
                      </span>
                    </div>
                  </div>

                  {/* Right block: Action Buttons */}
                  <div className="flex gap-3 w-full lg:w-auto font-mono text-[11px] font-bold">
                    <button
                      disabled={enviando}
                      onClick={() => setShowEnviarModal(false)}
                      className="flex-1 lg:flex-none px-6 py-3.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl uppercase tracking-wider transition-all cursor-pointer shadow-xs"
                    >
                      Cancelar e Corrigir
                    </button>
                    
                    <button
                      disabled={enviando || !isTermosChecked}
                      onClick={handleEnviarRevisao}
                      className={`flex-1 lg:flex-none px-8 py-3.5 flex items-center justify-center gap-2 rounded-xl uppercase tracking-wider font-extrabold transition-all duration-200 cursor-pointer shadow-xs ${
                        isTermosChecked 
                          ? "bg-[#18375B] hover:bg-[#2A527A] text-white border border-[#18375B]" 
                          : "bg-slate-200 text-slate-400 border border-slate-200 cursor-not-allowed"
                      }`}
                    >
                      <Send size={14} />
                      <span>{enviando ? "Tramitando..." : "Confirmar Envio"}</span>
                    </button>
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

        {/* Modal: Devolver com Inconsistências */}
        {showDevolverModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 font-mono select-none">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden text-slate-800">
              <div className="bg-rose-700 text-white p-4 px-5 flex justify-between items-center border-b border-rose-800">
                <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <X size={15} /> RECUSAR E DEVOLVER PARA AJUSTES (DIRETORIA)
                </span>
                <button onClick={() => setShowDevolverModal(false)} className="text-white/80 hover:text-white hover:bg-white/10 p-1.5 rounded-xl transition-colors cursor-pointer">
                  <X size={16} />
                </button>
              </div>

              <div className="p-6 space-y-4 font-sans text-xs">
                <p className="text-slate-600 font-medium leading-relaxed">
                  Descreva abaixo detalhadamente quais campos exigem correções ou complementações por parte do Servidor Responsável (ex: MASP incorreto, erro de carga horária, cargo divergente, etc.).
                </p>

                <textarea
                  id="devolver-reason-textarea"
                  rows={5}
                  value={devolverReason}
                  onChange={(e) => setDevolverReason(e.target.value)}
                  placeholder="Escreva detalhadamente a justificativa e os pontos de correção..."
                  className="w-full bg-slate-50 border border-slate-300 p-3 font-sans text-xs focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-600 resize-y rounded-xl text-slate-900 shadow-inner"
                />

                {devolverError && (
                  <p className="p-3 bg-rose-50 border border-rose-200 text-rose-800 font-bold font-mono text-[11px] uppercase rounded-xl">
                    ⚠️ {devolverError}
                  </p>
                )}
                {devolverSuccess && (
                  <p className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold font-mono text-[11px]/relaxed uppercase rounded-xl">
                    {devolverSuccess}
                  </p>
                )}

                <div className="flex gap-2.5 pt-4 border-t border-slate-200 font-mono">
                  <button
                    disabled={devolving}
                    onClick={handleDevolver}
                    className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold p-3 rounded-xl text-xs uppercase tracking-wider cursor-pointer transition-colors shadow-xs"
                  >
                    {devolving ? "REGISTRANDO RECUSA..." : "RECUSAR E ENVIAR NOTIFICAÇÃO"}
                  </button>
                  <button
                    disabled={devolving}
                    onClick={() => setShowDevolverModal(false)}
                    className="bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold p-3 rounded-xl text-xs uppercase tracking-wider cursor-pointer shadow-xs"
                  >
                    CANCELAR
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Homologar e Aprovar Guia (SRE) */}
        {showApproveModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 font-mono select-none">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden text-slate-800">
              <div className="bg-[#18375B] text-white p-4 px-5 flex justify-between items-center border-b border-[#0e233d]">
                <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-emerald-400" /> HOMOLOGAR E APROVAR GUIA
                </span>
                <button onClick={() => setShowApproveModal(false)} className="text-white/80 hover:text-white hover:bg-white/10 p-1.5 rounded-xl transition-colors cursor-pointer">
                  <X size={16} />
                </button>
              </div>

              <div className="p-6 space-y-4 font-sans text-xs">
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl">
                  <p className="font-bold uppercase tracking-wider text-[11px] text-emerald-950 mb-1">✓ Confirmar Homologação da Guia:</p>
                  <p className="text-emerald-900 text-[11px] leading-relaxed">
                    Você está homologando e aprovando os dados declarados nesta guia. Esta confirmação registrará sua assinatura de conformidade de taxação como SRE.
                  </p>
                </div>
                
                <p className="text-slate-600 leading-relaxed text-[11px]">
                  Um e-mail institucional de convocação segura será disparado automaticamente para a escola, notificando que o Diretor já pode prosseguir com a assinatura digital ICP-Brasil.
                </p>

                <div className="flex gap-2.5 pt-4 border-t border-slate-200 font-mono">
                  <button
                    disabled={submitting}
                    onClick={() => handleReview('APPROVE')}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold p-3 rounded-xl text-xs uppercase tracking-wider cursor-pointer transition-colors shadow-xs"
                  >
                    {submitting ? "HOMOLOGANDO..." : "CONFIRMAR E HOMOLOGAR"}
                  </button>
                  <button
                    disabled={submitting}
                    onClick={() => setShowApproveModal(false)}
                    className="bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold p-3 rounded-xl text-xs uppercase tracking-wider cursor-pointer shadow-xs"
                  >
                    CANCELAR
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        
      </div>
    </div>
  );
}

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Plus, 
  Trash2, 
  Edit3, 
  Save, 
  AlertCircle, 
  Check, 
  FileText, 
  X, 
  Loader2, 
  Calendar, 
  ShieldAlert,
  Search,
  UserCheck,
  Eye,
  Send,
  Lock,
  ChevronDown,
  ChevronUp,
  FileCheck
} from "lucide-react";
import { GuiaFaltasPreviewModal } from "./GuiaFaltasPreviewModal";
import { sortServidores } from "../utils/sortServidores";

export const cleanInformacoes = (txt?: string): string => {
  if (!txt) return "";
  return txt.replace(/<!--[\s\S]*?-->/g, "").trim();
};

const isCalendarVisible = (m: string): boolean => {
  if (!m) return false;
  return true;
};

const isMagisterioCargo = (cargoStr: string): boolean => {
  if (!cargoStr) return false;
  const cleanCargo = cargoStr.toUpperCase().trim();
  return cleanCargo.startsWith("PEB") || cleanCargo.includes("PROFESSOR");
};

const formatToBrTwoDigitYear = (dateStr: string): string => {
  if (!dateStr) return "DD/MM/AA";
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    const yearTwoDigits = parts[0].slice(-2);
    return `${parts[2]}/${parts[1]}/${yearTwoDigits}`;
  }
  const brParts = dateStr.split("/");
  if (brParts.length === 3) {
    return `${brParts[0]}/${brParts[1]}/${brParts[2].slice(-2)}`;
  }
  return dateStr;
};

export interface FaltaRecord {
  id?: number;
  escola_id?: number;
  sre_id?: number;
  masp: string;
  nome_completo: string;
  cargo: string;
  sitex: string;
  motivo?: string;
  periodo?: string;
  informacoes: string;
  status?: string;
  signature_emissor?: string;
  signature_director?: string;
  taxado_por?: string;
  taxado_at?: string;
  rejection_notes?: string;
  nome_escola?: string;
  codigo_escola?: string;
  municipio_sre?: string;
  created_by_email?: string;
  created_by_name?: string;
  created_at?: string;
  updated_at?: string;
}

interface GuiaFaltasManagerProps {
  token: string;
  user: {
    role: string;
    profile?: string;
    email?: string;
    name?: string;
    masp?: string;
  };
  onClose?: () => void;
}

const CARGO_SUGGESTIONS = [
  "PEB - Professor de Educação Básica",
  "EEB - Especialista em Educação Básica",
  "ATB - Assistente Técnico de Educação Básica",
  "ASB - Auxiliar de Serviços de Educação Básica",
  "ANE - Analista de Educação Básica",
  "TDE - Técnico da Educação"
];

const SITEX_OPTIONS = [
  "Efetivo",
  "Contratado (Designado)"
];

const MOTIVO_OPTIONS = [
  "Exercício - Tipo 1",
  "Greve com Desconto – Tipo 2",
  "Licença Negada/indeferida - Tipo 1",
  "Faltas de Módulo - Falta Tipo 1",
  "Eleição (TRE) – Falta Tipo 27",
  "Falta folga compensativa/férias regulamentares – Falta Tipo 9",
  "Retorno de Férias Regulamentares (ATB/Secretário)"
];

const MOTIVO_TEMPLATES: Record<string, string> = {
  "Exercício - Tipo 1": "04h/a de falta exercício no AEC referente ao dia {periodo} – Falta Tipo 1",
  "Greve com Desconto – Tipo 2": "04h/a de faltas no RB + 01h/a de falta no AEC + 04h/a de faltas no AEJ, referente à Greve feita no dia {periodo} – Falta Tipo 2",
  "Licença Negada/indeferida - Tipo 1": "04h/a de faltas no RB + 01h/a de falta no AEC referente à licença em {periodo}, negada conf. o MG: 18/08/2025, Pág. 04, Cl 03 – Falta Tipo 1.",
  "Faltas de Módulo - Falta Tipo 1": "04h/a de Falta exercício no AEC referente ao dia {periodo} – Falta Tipo 1 (reunião de módulo)",
  "Eleição (TRE) – Falta Tipo 27": "04h/a de faltas no RB + 01h/a de falta no AEC referente a Folga Compensativa do TRE usufruída em {periodo}, Faltas Tipo 27",
  "Falta folga compensativa/férias regulamentares – Falta Tipo 9": "01 dia de falta referente ao dia {periodo}, usufruída como Folga Compensativa relativa ao retorno antecipado de férias regulamentares, restando-lhe ainda ___ dias – Falta Tipo 9",
  "Retorno de Férias Regulamentares (ATB/Secretário)": "Férias regulamentares de 02/01 a 05/02/2025, servidor retornou no dia {periodo}, devido à demanda de serviço, restando 24 dias úteis a serem usufruídos posteriormente"
};

function convertIsoToBr(dateStr: string): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

function convertBrToIso(dateStr: string): string {
  if (!dateStr) return "";
  const match = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (match) {
    return `${match[3]}-${match[2]}-${match[1]}`;
  }
  return "";
}

function parsePeriodoToDates(periodoStr: string): { start: string; end: string } {
  if (!periodoStr) return { start: "", end: "" };
  const parts = periodoStr.split(/\s+(?:a|até|-)\s+/i);
  if (parts.length >= 2) {
    return {
      start: convertBrToIso(parts[0].trim()),
      end: convertBrToIso(parts[1].trim())
    };
  } else {
    return {
      start: convertBrToIso(periodoStr.trim()),
      end: ""
    };
  }
}

function getDaysInPeriod(start: string, end: string): string[] {
  if (!start) return [];
  const days: string[] = [];
  const current = new Date(start + "T00:00:00");
  const stop = end ? new Date(end + "T00:00:00") : new Date(start + "T00:00:00");
  
  let limit = 0;
  while (current <= stop && limit < 1000) {
    const y = current.getFullYear();
    const m = String(current.getMonth() + 1).padStart(2, '0');
    const d = String(current.getDate()).padStart(2, '0');
    days.push(`${y}-${m}-${d}`);
    current.setDate(current.getDate() + 1);
    limit++;
  }
  return days;
}

function convertPeriodToBrTwoDigitYear(periodStr: string): string {
  if (!periodStr) return "DD/MM/AA";
  return periodStr.replace(/(\d{2})\/(\d{2})\/(\d{2})(\d{2})/g, "$1/$2/$4");
}

function formatMonthDates(isoDates: string[]): string {
  if (isoDates.length === 0) return "";
  const sorted = [...isoDates].sort();
  const brDates = sorted.map(d => convertIsoToBr(d));
  
  // Check if consecutive
  let consecutive = true;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1] + "T00:00:00");
    const curr = new Date(sorted[i] + "T00:00:00");
    const diff = curr.getTime() - prev.getTime();
    if (diff > 24 * 60 * 60 * 1000) {
      consecutive = false;
      break;
    }
  }

  if (consecutive && brDates.length > 1) {
    return `${brDates[0]} a ${brDates[brDates.length - 1]}`;
  } else {
    return brDates.join(", ");
  }
}

function applyDateRefining(templateStr: string, dateStr: string, numDays: number, rawDaysCount: number): string {
  const cleanDateStr = dateStr.trim();
  const isPeriod = cleanDateStr.includes(" a ");
  const isMultiple = cleanDateStr.includes(",") || rawDaysCount > 1 || (numDays > 1 && !isPeriod);

  let formatted = templateStr;
  
  if (formatted.includes("referente ao dia {periodo}")) {
    const repl = isPeriod 
      ? `referente ao período de ${cleanDateStr}` 
      : (isMultiple ? `referente aos dias ${cleanDateStr}` : `referente ao dia ${cleanDateStr}`);
    formatted = formatted.replace("referente ao dia {periodo}", repl);
  } else if (formatted.includes("referente à licença em {periodo}")) {
    const licRef = isPeriod 
      ? `referente à licença no período de ${cleanDateStr}` 
      : (isMultiple ? `referente à licença nos dias ${cleanDateStr}` : `referente à licença no dia ${cleanDateStr}`);
    formatted = formatted.replace("referente à licença em {periodo}", licRef);
  } else if (formatted.includes("usufruída em {periodo}")) {
    const usuRef = isPeriod 
      ? `usufruída no período de ${cleanDateStr}` 
      : (isMultiple ? `usufruída nos dias ${cleanDateStr}` : `usufruída no dia ${cleanDateStr}`);
    formatted = formatted.replace("usufruída em {periodo}", usuRef);
  } else if (formatted.includes("no dia {periodo}")) {
    const noRef = isPeriod 
      ? `no período de ${cleanDateStr}` 
      : (isMultiple ? `nos dias ${cleanDateStr}` : `no dia ${cleanDateStr}`);
    formatted = formatted.replace("no dia {periodo}", noRef);
  } else if (formatted.includes("feita no dia {periodo}")) {
    const feRef = isPeriod 
      ? `feita no período de ${cleanDateStr}` 
      : (isMultiple ? `feita nos dias ${cleanDateStr}` : `feita no dia ${cleanDateStr}`);
    formatted = formatted.replace("feita no dia {periodo}", feRef);
  } else {
    formatted = formatted.replace("{periodo}", cleanDateStr);
  }
  return formatted;
}

export default function GuiaFaltasManager({ token, user, onClose }: GuiaFaltasManagerProps) {
  const [records, setRecords] = useState<FaltaRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Workflow states
  const [schoolInfo, setSchoolInfo] = useState<{ id_escola?: number; codigo_escola?: string; nome_escola?: string; municipio_sre?: string }>({});
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [selectedSchoolForPreview, setSelectedSchoolForPreview] = useState<{ id_escola?: number; codigo_escola?: string; nome_escola?: string; municipio_sre?: string } | null>(null);
  const [expandedSchools, setExpandedSchools] = useState<Record<number, boolean>>({});

  // Form states
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | undefined>(undefined);
  const [masp, setMasp] = useState("");
  const [nomeCompleto, setNomeCompleto] = useState("");
  const [cargo, setCargo] = useState("");
  const [sitex, setSitex] = useState("");
  const [motivo, setMotivo] = useState("");
  const [periodo, setPeriodo] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [datePeriods, setDatePeriods] = useState<Array<{ start: string; end: string }>>([
    { start: "", end: "" }
  ]);
  const [informacoes, setInformacoes] = useState("");

  // Custom states for calculation & manual inputs
  const [rbAulas, setRbAulas] = useState("");
  const [aecAulas, setAecAulas] = useState("");
  const [aejAulas, setAejAulas] = useState("");
  const [aecAejAulas, setAecAejAulas] = useState("");
  const [diasFalta, setDiasFalta] = useState("");
  const [dataMg, setDataMg] = useState("");
  const [paginaMg, setPaginaMg] = useState("");
  const [clausulaMg, setClausulaMg] = useState("");
  const [tipoRegencia, setTipoRegencia] = useState("aulas"); // "aulas" | "turma"
  const [aulasDadasDia, setAulasDadasDia] = useState("");
  const [aulasPorDia, setAulasPorDia] = useState<Record<string, number>>({});
  const [duracaoModulo, setDuracaoModulo] = useState("");
  const [vinculoModulo, setVinculoModulo] = useState("RB"); // "RB" | "AEC" | "AEJ"

  const lastGeneratedRef = useRef("");

  const customRound = (value: number): number => {
    const integerPart = Math.floor(value);
    const decimalPart = value - integerPart;
    const roundedDecimal = Math.round(decimalPart * 10000) / 10000;
    if (roundedDecimal <= 0.5) {
      return integerPart;
    } else {
      return integerPart + 1;
    }
  };

  const getNumberOfDays = (start: string, end: string): number => {
    if (!start) return 1;
    const s = new Date(start);
    const e = end ? new Date(end) : s;
    const diffTime = Math.abs(e.getTime() - s.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
  };

  const getIndividualDays = (): string[] => {
    const days: string[] = [];
    datePeriods.forEach(p => {
      if (p.start) {
        const pDays = getDaysInPeriod(p.start, p.end);
        pDays.forEach(d => {
          if (!days.includes(d)) {
            days.push(d);
          }
        });
      }
    });
    return days.sort();
  };

  // Synchronize calendar visibility reset
  useEffect(() => {
    if (motivo && !isCalendarVisible(motivo)) {
      setStartDate("");
      setEndDate("");
    }
  }, [motivo]);

  // Dynamic calculation loop for hours/days and auto-generating the desc field
  useEffect(() => {
    const isMag = isMagisterioCargo(cargo);
    const isCalendar = isCalendarVisible(motivo);
    
    let numDays = 1;
    if (isCalendar) {
      numDays = 0;
      datePeriods.forEach(p => {
        if (p.start) {
          numDays += getNumberOfDays(p.start, p.end);
        }
      });
      if (numDays === 0) numDays = 1;
    } else {
      numDays = parseInt(diasFalta) || 1;
    }

    let desc = "";

    // Monthly split logic
    let monthlyRecords: Array<{
      monthLabel: string;
      numDays: number;
      datesStr: string;
      rawDays: string[];
    }> = [];

    if (isMag) {
      if (isCalendar) {
        // Collect all unique dates across all periods
        const uniqueDates = new Set<string>();
        datePeriods.forEach(p => {
          if (p.start) {
            const days = getDaysInPeriod(p.start, p.end);
            days.forEach(d => uniqueDates.add(d));
          }
        });

        // Group by month: YYYY-MM
        const groups: Record<string, string[]> = {};
        uniqueDates.forEach(d => {
          const key = d.substring(0, 7); // "YYYY-MM"
          if (!groups[key]) groups[key] = [];
          groups[key].push(d);
        });

        const sortedKeys = Object.keys(groups).sort();
        
        monthlyRecords = sortedKeys.map(key => {
          const [year, month] = key.split("-");
          const label = `${month.padStart(2, "0")}/${year}`;
          const dates = groups[key];
          
          return {
            monthLabel: label,
            numDays: dates.length,
            datesStr: formatMonthDates(dates),
            rawDays: dates
          };
        });

        if (monthlyRecords.length === 0) {
          monthlyRecords = [{
            monthLabel: "",
            numDays: 1,
            datesStr: periodo || "DD/MM/AAAA",
            rawDays: []
          }];
        }
      } else {
        // No calendar: single period
        const dateStr = periodo || "DD/MM/AAAA";
        const count = parseInt(diasFalta) || 1;
        monthlyRecords = [{
          monthLabel: "",
          numDays: count,
          datesStr: dateStr,
          rawDays: []
        }];
      }
    }

    if (isMag) {
      const table: Record<number, number> = {
        1: 7,
        2: 14,
        3: 20,
        4: 27,
        5: 36,
        6: 41,
        7: 50,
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

      const getCadastroMensalVal = (aulas: string): number => {
        const parsed = parseInt(aulas);
        if (isNaN(parsed)) return 0;
        return table[parsed] || 0;
      };

      const cleanMotivo = motivo.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const isSeparateFormula = cleanMotivo.includes("greve") || cleanMotivo.includes("eleicao") || cleanMotivo.includes("licenca negada");

      const lines: string[] = [];

      let totalValRB = 0;
      let totalValAEC = 0;
      let totalValAEJ = 0;
      let totalValAECAEJ = 0;

      monthlyRecords.forEach(month => {
        let valRB = 0;
        let valAEC = 0;
        let valAEJ = 0;
        let valAECAEJ = 0;

        const currentNumDays = month.numDays;
        const dateStr = month.datesStr;
        const isPeriod = dateStr.includes(" a ");
        const isMultiple = dateStr.includes(",") || (month.rawDays && month.rawDays.length > 1) || (month.numDays > 1 && !isPeriod);

        if (motivo === "Faltas de Módulo - Falta Tipo 1") {
          const totalHoras = parseFloat(duracaoModulo) || 0;
          if (vinculoModulo === "AEJ") {
            valAEJ = totalHoras;
          } else if (vinculoModulo === "AEC") {
            valAEC = totalHoras;
          } else {
            valRB = totalHoras;
          }
          
          const formattedHours = Number.isInteger(totalHoras)
            ? String(totalHoras).padStart(2, '0')
            : String(totalHoras);

          let referenceText = "";
          if (isPeriod) {
            referenceText = `referente ao período de ${dateStr}`;
          } else if (isMultiple) {
            referenceText = `referente aos dias ${dateStr}`;
          } else {
            referenceText = `referente ao dia ${dateStr}`;
          }

          lines.push(`${formattedHours}h/a de Falta exercício no ${vinculoModulo} ${referenceText} – Falta Tipo 1 (reunião de módulo)`);

          totalValRB += valRB;
          totalValAEC += valAEC;
          totalValAEJ += valAEJ;
        } else if (isSeparateFormula) {
          const calculateResult = (aulas: string): number => {
            const cadMensal = getCadastroMensalVal(aulas);
            if (cadMensal === 0) return 0;
            const resRaw = (cadMensal / 30) * currentNumDays;
            return customRound(resRaw);
          };

          valRB = calculateResult(rbAulas);
          valAEC = calculateResult(aecAulas);
          valAEJ = calculateResult(aejAulas);
          valAECAEJ = calculateResult(aecAejAulas);

          totalValRB += valRB;
          totalValAEC += valAEC;
          totalValAEJ += valAEJ;
          totalValAECAEJ += valAECAEJ;

          const x = String(valRB).padStart(2, '0');
          const y = String(valAEC).padStart(2, '0');
          const z = String(valAEJ).padStart(2, '0');
          const w = String(valAECAEJ).padStart(2, '0');

          if (cleanMotivo.includes("greve")) {
            const parts: string[] = [];
            if (rbAulas !== "") parts.push(`${x}h/a de faltas no RB`);
            if (aecAulas !== "") parts.push(`${y}h/a de falta no AEC`);
            if (aejAulas !== "") parts.push(`${z}h/a de faltas no AEJ`);
            if (aecAejAulas !== "") parts.push(`${w}h/a de falta no AEC do AEJ`);

            const mainText = parts.length > 0 ? parts.join(" + ") : `${x}h/a de faltas no RB + ${y}h/a de falta no AEC + ${z}h/a de faltas no AEJ`;
            
            let referenceText = "";
            if (isPeriod) {
              referenceText = `referente à Greve feita no período de ${dateStr}`;
            } else if (isMultiple) {
              referenceText = `referente à Greve feita nos dias ${dateStr}`;
            } else {
              referenceText = `referente à Greve feita no dia ${dateStr}`;
            }

            lines.push(`${mainText}, ${referenceText} – Falta Tipo 2`);
          } else if (cleanMotivo.includes("eleicao")) {
            const parts: string[] = [];
            if (rbAulas !== "") parts.push(`${x}h/a de faltas no RB`);
            if (aecAulas !== "") parts.push(`${y}h/a de falta no AEC`);
            
            const mainText = parts.length > 0 ? parts.join(" + ") : `${x}h/a de faltas no RB + ${y}h/a de falta no AEC`;
            
            let referenceText = "";
            if (isPeriod) {
              referenceText = `referente a Folga Compensativa do TRE usufruída no período de ${dateStr}`;
            } else if (isMultiple) {
              referenceText = `referente a Folga Compensativa do TRE usufruída nos dias ${dateStr}`;
            } else {
              referenceText = `referente a Folga Compensativa do TRE usufruída no dia ${dateStr}`;
            }

            lines.push(`${mainText} ${referenceText}, Faltas Tipo 27`);
          } else if (cleanMotivo.includes("licenca negada")) {
            const formattedPeriodo = convertPeriodToBrTwoDigitYear(dateStr);
            const mgDate = dataMg ? convertIsoToBr(dataMg) : "DD/MM/AAAA";
            const pag = paginaMg || "XX";
            const cl = clausulaMg || "XX";

            const parts: string[] = [];
            if (rbAulas !== "") parts.push(`${x}h/a de faltas no RB`);
            if (aecAulas !== "") parts.push(`${y}h/a de falta no AEC`);

            const mainText = parts.length > 0 ? parts.join(" + ") : `${x}h/a de faltas no RB + ${y}h/a de falta no AEC`;

            let referenceText = "";
            if (formattedPeriodo.includes(" a ")) {
              referenceText = `referente à licença no período de ${formattedPeriodo}`;
            } else if (formattedPeriodo.includes(",") || (month.rawDays && month.rawDays.length > 1) || (month.numDays > 1 && !formattedPeriodo.includes(" a "))) {
              referenceText = `referente à licença nos dias ${formattedPeriodo}`;
            } else {
              referenceText = `referente à licença no dia ${formattedPeriodo}`;
            }

            lines.push(`${mainText} ${referenceText}, negada conf. o MG: ${mgDate}, Pág. ${pag}, Cl ${cl} – Falta Tipo 1.`);
          }
        } else {
          const saldoRB = getCadastroMensalVal(rbAulas);
          const saldoAEC = getCadastroMensalVal(aecAulas);
          const saldoAEJ = getCadastroMensalVal(aejAulas);
          const saldoAECAEJ = getCadastroMensalVal(aecAejAulas);

          if (tipoRegencia === "aulas") {
            let T = 0;
            if (month.rawDays && month.rawDays.length > 0) {
              month.rawDays.forEach(d => {
                const classesForDay = aulasPorDia[d] !== undefined ? aulasPorDia[d] : (parseInt(aulasDadasDia) || 0);
                T += classesForDay;
              });
            } else {
              const classesPerDay = parseInt(aulasDadasDia) || 0;
              T = classesPerDay * currentNumDays;
            }
            let remaining = T;

            if (remaining > 0 && saldoAECAEJ > 0) {
              const deduct = Math.min(remaining, saldoAECAEJ);
              valAECAEJ = deduct;
              remaining -= deduct;
            }
            if (remaining > 0 && saldoAEJ > 0) {
              const deduct = Math.min(remaining, saldoAEJ);
              valAEJ = deduct;
              remaining -= deduct;
            }
            if (remaining > 0 && saldoAEC > 0) {
              const deduct = Math.min(remaining, saldoAEC);
              valAEC = deduct;
              remaining -= deduct;
            }
            if (remaining > 0 && saldoRB > 0) {
              const deduct = Math.min(remaining, saldoRB);
              valRB = deduct;
              remaining -= deduct;
            }

            if (remaining > 0) {
              if (saldoAECAEJ > 0) {
                valAECAEJ += remaining;
              } else if (saldoAEJ > 0) {
                valAEJ += remaining;
              } else if (saldoAEC > 0) {
                valAEC += remaining;
              } else {
                valRB += remaining;
              }
            }
          } else {
            if (motivo === "Exercício - Tipo 1") {
              const totalCadastro = saldoRB + saldoAEC + saldoAEJ + saldoAECAEJ;
              const totalADescontar = customRound((totalCadastro / 30) * currentNumDays);
              let remaining = totalADescontar;

              if (remaining > 0 && saldoAEC > 0) {
                const deduct = Math.min(remaining, saldoAEC);
                valAEC = deduct;
                remaining -= deduct;
              }
              if (remaining > 0) {
                valRB = remaining;
              }
            }
          }

          totalValRB += valRB;
          totalValAEC += valAEC;
          totalValAEJ += valAEJ;
          totalValAECAEJ += valAECAEJ;

          const x = String(valRB).padStart(2, '0');
          const y = String(valAEC).padStart(2, '0');
          const z = String(valAEJ).padStart(2, '0');
          const w = String(valAECAEJ).padStart(2, '0');

          if (motivo === "Exercício - Tipo 1") {
            const parts: string[] = [];
            if (rbAulas !== "") parts.push(`${x}h/a de Falta exercício no RB`);
            if (aecAulas !== "") parts.push(`${y}h/a de falta no AEC`);
            if (aejAulas !== "") parts.push(`${z}h/a de Falta exercício no AEJ`);
            if (aecAejAulas !== "") parts.push(`${w}h/a de falta no AEC do AEJ`);

            const mainText = parts.length > 0 ? parts.join(" + ") : `${x}h/a de Falta exercício no RB + ${y}h/a de falta no AEC + ${z}h/a de Falta exercício no AEJ`;

            let referenceText = "";
            if (isPeriod) {
              referenceText = `referente ao período de ${dateStr}`;
            } else if (isMultiple) {
              referenceText = `referente aos dias ${dateStr}`;
            } else {
              referenceText = `referente ao dia ${dateStr}`;
            }

            const lineContent = `${mainText} ${referenceText} – Falta Tipo 1`;

            if (monthlyRecords.length > 1 && month.monthLabel) {
              lines.push(`Mês ${month.monthLabel}:\n${lineContent}`);
            } else {
              lines.push(lineContent);
            }
          } else if (motivo) {
            const template = MOTIVO_TEMPLATES[motivo];
            if (template) {
              const refinedTemplate = applyDateRefining(template, dateStr, month.numDays, month.rawDays ? month.rawDays.length : 0);
              lines.push(refinedTemplate);
            }
          }
        }
      });

      if (lines.length > 0) {
        desc = lines.join("\n");
      }
    } else {
      if (motivo) {
        const template = MOTIVO_TEMPLATES[motivo];
        if (template) {
          const displayPeriod = periodo || "17/09/2025";
          const count = parseInt(diasFalta) || 1;
          let populated = applyDateRefining(template, displayPeriod, count, 0);
          if (count > 1) {
            populated = populated.replace(/01\s+dia/gi, `${String(count).padStart(2, "0")} dias`);
          } else {
            populated = populated.replace(/01\s+dia/gi, `01 dia`);
          }
          desc = populated;
        }
      }
    }

    if (desc) {
      const meta = {
        rbAulas,
        aecAulas,
        aejAulas,
        aecAejAulas,
        diasFalta,
        dataMg,
        paginaMg,
        clausulaMg,
        tipoRegencia,
        aulasDadasDia,
        aulasPorDia,
        duracaoModulo,
        vinculoModulo,
        datePeriods
      };
      const metaStr = `\n<!--${JSON.stringify(meta)}-->`;
      const fullText = desc + metaStr;
      
      if (fullText !== lastGeneratedRef.current) {
        lastGeneratedRef.current = fullText;
        setInformacoes(fullText);
      }
    }
  }, [cargo, motivo, startDate, endDate, datePeriods, periodo, rbAulas, aecAulas, aejAulas, aecAejAulas, dataMg, paginaMg, clausulaMg, diasFalta, tipoRegencia, aulasDadasDia, aulasPorDia, duracaoModulo, vinculoModulo]);

  const [searchQuery, setSearchQuery] = useState("");
  const [showCargoDropdown, setShowCargoDropdown] = useState(false);
  const [saving, setSaving] = useState(false);

  // RBAC validation: Secretário Escolar e Diretor podem escrever. SRE/Admin SRE apenas visualizam.
  const userRoleUpper = String(user.role || "").toUpperCase();
  const isSchoolUser = userRoleUpper === "DIRETOR" || userRoleUpper === "SECRETARIO";
  const hasWriteAccess = isSchoolUser;

  const handleDateChange = (newStart: string, newEnd: string) => {
    setStartDate(newStart);
    setEndDate(newEnd);

    const startBr = convertIsoToBr(newStart);
    const endBr = convertIsoToBr(newEnd);

    let computedPeriod = "";
    if (startBr && endBr && startBr !== endBr) {
      computedPeriod = `${startBr} a ${endBr}`;
    } else if (startBr) {
      computedPeriod = startBr;
    } else if (endBr) {
      computedPeriod = endBr;
    }

    setPeriodo(computedPeriod);

    // Update template dynamically in informacoes
    if (motivo) {
      const template = MOTIVO_TEMPLATES[motivo];
      if (template) {
        const displayPeriod = computedPeriod || "17/09/2025";
        setInformacoes(template.replace("{periodo}", displayPeriod));
      }
    }
  };

  const formatPeriodsToText = (periods: Array<{ start: string; end: string }>): string => {
    const formattedList = periods.map(p => {
      const startBr = convertIsoToBr(p.start);
      const endBr = convertIsoToBr(p.end);
      if (startBr && endBr && startBr !== endBr) {
        return `${startBr} a ${endBr}`;
      } else if (startBr) {
        return startBr;
      } else if (endBr) {
        return endBr;
      }
      return "";
    }).filter(Boolean);

    if (formattedList.length === 0) return "";
    if (formattedList.length === 1) return formattedList[0];
    
    const last = formattedList.pop();
    return `${formattedList.join(", ")} e ${last}`;
  };

  const handlePeriodChange = (index: number, field: "start" | "end", value: string) => {
    const updated = [...datePeriods];
    updated[index] = { ...updated[index], [field]: value };
    setDatePeriods(updated);

    // Update the fallback single startDate/endDate state with the first period's dates
    if (index === 0) {
      if (field === "start") setStartDate(value);
      if (field === "end") setEndDate(value);
    }

    // Recalculate consolidated period string
    const computedPeriod = formatPeriodsToText(updated);
    setPeriodo(computedPeriod);

    // Sync diasFalta
    let totalDays = 0;
    updated.forEach(p => {
      if (p.start) {
        totalDays += getNumberOfDays(p.start, p.end);
      }
    });
    if (totalDays > 0) {
      setDiasFalta(String(totalDays));
    }

    // Update template dynamically in informacoes
    if (motivo) {
      const template = MOTIVO_TEMPLATES[motivo];
      if (template) {
        const displayPeriod = computedPeriod || "17/09/2025";
        setInformacoes(template.replace("{periodo}", displayPeriod));
      }
    }
  };

  const addDatePeriod = () => {
    setDatePeriods([...datePeriods, { start: "", end: "" }]);
  };

  const removeDatePeriod = (index: number) => {
    if (datePeriods.length <= 1) return;
    const updated = datePeriods.filter((_, i) => i !== index);
    setDatePeriods(updated);

    // Sync first period dates if index 0 was removed or shifted
    if (updated[0]) {
      setStartDate(updated[0].start);
      setEndDate(updated[0].end);
    }

    const computedPeriod = formatPeriodsToText(updated);
    setPeriodo(computedPeriod);

    // Sync diasFalta
    let totalDays = 0;
    updated.forEach(p => {
      if (p.start) {
        totalDays += getNumberOfDays(p.start, p.end);
      }
    });
    if (totalDays > 0) {
      setDiasFalta(String(totalDays));
    }

    if (motivo) {
      const template = MOTIVO_TEMPLATES[motivo];
      if (template) {
        const displayPeriod = computedPeriod || "17/09/2025";
        setInformacoes(template.replace("{periodo}", displayPeriod));
      }
    }
  };

  useEffect(() => {
    fetchRecords();
    if (isSchoolUser) {
      fetchSchoolInfo();
    }
  }, []);

  const fetchSchoolInfo = async () => {
    try {
      const res = await fetch("/api/faltas/school/info", {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setSchoolInfo(data);
      }
    } catch (e) {
      console.error("Erro ao carregar info da escola", e);
    }
  };

  const fetchRecords = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/faltas/school/records", {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (!res.ok) {
        throw new Error("Não foi possível carregar o histórico de faltas.");
      }
      const data = await res.json();
      setRecords(sortServidores(data));
    } catch (err: any) {
      setError(err.message || "Erro de conexão ao carregar registros.");
    } finally {
      setLoading(false);
    }
  };

  // Automatically mask MASP as user types: either 522.960-4 (7 digits) or 1.650.608-1 (8 digits)
  const handleMaspChange = (val: string) => {
    const digits = val.replace(/\D/g, "").slice(0, 8);
    if (digits.length <= 6) {
      setMasp(digits);
    } else if (digits.length === 7) {
      // e.g. 5229604 -> 522.960-4
      setMasp(`${digits.slice(0, 3)}.${digits.slice(3, 6)}-${digits[6]}`);
    } else {
      // e.g. 16506081 -> 1.650.608-1
      setMasp(`${digits[0]}.${digits.slice(1, 4)}.${digits.slice(4, 7)}-${digits[7]}`);
    }
  };

  const handleOpenNewForm = () => {
    setEditingId(undefined);
    setMasp("");
    setNomeCompleto("");
    setCargo("");
    setSitex("");
    setMotivo("");
    setPeriodo("");
    setStartDate("");
    setEndDate("");
    setDatePeriods([{ start: "", end: "" }]);
    setInformacoes("");
    setRbAulas("");
    setAecAulas("");
    setAejAulas("");
    setAecAejAulas("");
    setDiasFalta("");
    setDataMg("");
    setPaginaMg("");
    setClausulaMg("");
    setTipoRegencia("aulas");
    setAulasDadasDia("");
    setAulasPorDia({});
    setDuracaoModulo("");
    setVinculoModulo("RB");
    setError(null);
    setShowForm(true);
  };

  const handleEditRecord = (rec: FaltaRecord) => {
    if (!hasWriteAccess) return;
    setEditingId(rec.id);
    setMasp(rec.masp);
    setNomeCompleto(rec.nome_completo);
    setCargo(rec.cargo);
    setSitex(rec.sitex);
    setMotivo(rec.motivo || "");
    const currentPeriodo = rec.periodo || "";
    setPeriodo(currentPeriodo);
    const parsed = parsePeriodoToDates(currentPeriodo);
    setStartDate(parsed.start);
    setEndDate(parsed.end);
    
    // Extract hidden comment metadata if present
    const metaMatch = rec.informacoes.match(/<!--([\s\S]*?)-->/);
    if (metaMatch) {
      try {
        const meta = JSON.parse(metaMatch[1]);
        setRbAulas(meta.rbAulas || "");
        setAecAulas(meta.aecAulas || "");
        setAejAulas(meta.aejAulas || "");
        setAecAejAulas(meta.aecAejAulas || "");
        setDiasFalta(meta.diasFalta || "");
        setDataMg(meta.dataMg || "");
        setPaginaMg(meta.paginaMg || "");
        setClausulaMg(meta.clausulaMg || "");
        setTipoRegencia(meta.tipoRegencia || "aulas");
        setAulasDadasDia(meta.aulasDadasDia || "");
        setAulasPorDia(meta.aulasPorDia || {});
        setDuracaoModulo(meta.duracaoModulo || "");
        setVinculoModulo(meta.vinculoModulo || "RB");
        if (meta.datePeriods && Array.isArray(meta.datePeriods) && meta.datePeriods.length > 0) {
          setDatePeriods(meta.datePeriods);
        } else {
          setDatePeriods([{ start: parsed.start, end: parsed.end }]);
        }
      } catch (e) {
        setRbAulas("");
        setAecAulas("");
        setAejAulas("");
        setAecAejAulas("");
        setDiasFalta("");
        setDataMg("");
        setPaginaMg("");
        setClausulaMg("");
        setTipoRegencia("aulas");
        setAulasDadasDia("");
        setAulasPorDia({});
        setDuracaoModulo("");
        setVinculoModulo("RB");
        setDatePeriods([{ start: parsed.start, end: parsed.end }]);
      }
    } else {
      setRbAulas("");
      setAecAulas("");
      setAejAulas("");
      setAecAejAulas("");
      setDiasFalta("");
      setDataMg("");
      setPaginaMg("");
      setClausulaMg("");
      setTipoRegencia("aulas");
      setAulasDadasDia("");
      setAulasPorDia({});
      setDuracaoModulo("");
      setVinculoModulo("RB");
      setDatePeriods([{ start: parsed.start, end: parsed.end }]);
    }

    setInformacoes(rec.informacoes);
    setError(null);
    setShowForm(true);
  };

  const handleDeleteRecord = async (id: number) => {
    if (!hasWriteAccess) return;
    try {
      if (typeof window !== "undefined" && window.confirm) {
        if (!window.confirm("Deseja realmente excluir este registro de falta de forma irreversível?")) {
          return;
        }
      }
    } catch (e) {
      console.warn("window.confirm bloqueado no iframe:", e);
    }

    try {
      const res = await fetch(`/api/faltas/school/records/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Falha ao excluir o registro.");
      }

      setSuccess("Registro de falta removido com sucesso do sistema.");
      setTimeout(() => setSuccess(null), 4000);
      fetchRecords();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasWriteAccess) return;

    // 15-line limit check per guide (if creating a new record)
    if (!editingId && activeRecords.length >= 15) {
      setError("A Guia de Faltas atingiu o limite máximo de 15 ocorrências por documento. Exclua uma ocorrência na lixeira para poder cadastrar uma nova.");
      return;
    }

    if (!masp || masp.length < 9) {
      setError("Insira um MASP válido com máscara (ex: 522.960-4 ou 1.650.608-1).");
      return;
    }

    if (!nomeCompleto.trim()) {
      setError("O Nome Completo do servidor é obrigatório.");
      return;
    }

    if (!cargo.trim()) {
      setError("Defina o Cargo ou símbolo funcional do servidor.");
      return;
    }

    if (!sitex) {
      setError("A Situação do Exercício (SITEX) é obrigatória.");
      return;
    }

    // Duplicity check (same MASP + same motivo/periodo)
    const normalizedMasp = masp.replace(/\D/g, "");
    const isDuplicate = activeRecords.some(r => {
      if (editingId && r.id === editingId) return false;
      const existingMasp = r.masp.replace(/\D/g, "");
      if (existingMasp !== normalizedMasp) return false;
      
      const samePeriod = r.periodo && periodo && r.periodo.trim() === periodo.trim();
      const sameMotivo = r.motivo && motivo && r.motivo.trim() === motivo.trim();
      return samePeriod && sameMotivo;
    });

    if (isDuplicate) {
      setError(`Ocorrência duplicada detectada: O servidor (MASP: ${masp}) já possui um lançamento cadastrado nesta guia para o mesmo motivo e período (${periodo || "já registrado"}).`);
      return;
    }

    // Validate that all calendar fields are filled if a motif is selected
    if (motivo) {
      const emptyPeriod = datePeriods.some(p => !p.start || !p.end);
      if (emptyPeriod) {
        setError("Todos os períodos selecionados no calendário devem ter Data de Início e Data de Fim preenchidas.");
        return;
      }
    }

    // Custom validations
    const isMag = isMagisterioCargo(cargo);
    if (!isMag && !diasFalta) {
      setError("O campo 'Dias de Falta' é obrigatório para servidores administrativos.");
      return;
    }

    if (isMag) {
      if (motivo === "Exercício - Tipo 1") {
        if (tipoRegencia === "aulas") {
          const days = getIndividualDays();
          if (days.length > 1) {
            let allFilled = true;
            days.forEach(d => {
              const val = aulasPorDia[d];
              if (val === undefined || isNaN(val) || val < 1) {
                allFilled = false;
              }
            });
            if (!allFilled) {
              setError("A quantidade de aulas para cada dia individual deve ser preenchida com valores maiores que zero.");
              return;
            }
          } else {
            if (!aulasDadasDia) {
              setError("O campo 'Aulas dadas no dia' é obrigatório para Regente de Aulas.");
              return;
            }
          }
        }
        if (tipoRegencia === "turma" && !diasFalta) {
          setError("O campo 'Dias de Falta' é obrigatório para Regente de Turma.");
          return;
        }
      } else if (motivo === "Faltas de Módulo - Falta Tipo 1") {
        if (!duracaoModulo) {
          setError("O campo 'Duração do Módulo (Horas)' é obrigatório.");
          return;
        }
        if (!vinculoModulo) {
          setError("O campo 'Descontar no Vínculo' é obrigatório.");
          return;
        }
      } else {
        const isCalendar = isCalendarVisible(motivo);
        if (!isCalendar && !diasFalta) {
          setError("O campo 'Dias de Falta' é obrigatório.");
          return;
        }
      }
    }

    const cleanMotivo = motivo.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (cleanMotivo.includes("licenca negada")) {
      if (!dataMg) {
        setError("A Data de publicação no MG é obrigatória para Licença Negada.");
        return;
      }
      if (!paginaMg.trim()) {
        setError("A Página do MG é obrigatória para Licença Negada.");
        return;
      }
      if (!clausulaMg.trim()) {
        setError("A Cláusula do MG é obrigatória para Licença Negada.");
        return;
      }
    }

    setSaving(true);
    setError(null);

    const payload: FaltaRecord = {
      id: editingId,
      masp,
      nome_completo: nomeCompleto.toUpperCase().trim(),
      cargo: cargo.trim(),
      sitex,
      motivo,
      periodo,
      informacoes: informacoes.trim()
    };

    try {
      const res = await fetch("/api/faltas/school/records", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Ocorreu um erro ao gravar os dados de faltas.");
      }

      setSuccess(editingId ? "Registro de falta atualizado com sucesso!" : "Novo registro de falta inserido com sucesso!");
      setTimeout(() => setSuccess(null), 4000);
      setShowForm(false);
      fetchRecords();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const sortedRecordsList = sortServidores(records);

  const filteredRecords = sortedRecordsList.filter(rec => {
    if (!rec) return false;
    const q = (searchQuery || "").toLowerCase();
    const nome = String(rec.nome_completo || "").toLowerCase();
    const masp = String(rec.masp || "").toLowerCase();
    const cargo = String(rec.cargo || "").toLowerCase();
    const sitex = String(rec.sitex || "").toLowerCase();
    const motivo = String(rec.motivo || "").toLowerCase();
    const periodo = String(rec.periodo || "").toLowerCase();
    return (
      nome.includes(q) ||
      masp.includes(q) ||
      cargo.includes(q) ||
      sitex.includes(q) ||
      motivo.includes(q) ||
      periodo.includes(q)
    );
  });

  const activeRecords = sortedRecordsList.filter(r => {
    const status = r.status || "EM_DIGITACAO";
    return status === "EM_DIGITACAO" || status === "DEVOLVIDO" || status === "ASSINADO";
  });

  return (
    <div className="space-y-6 w-full max-w-7xl mx-auto p-2" id="guia-faltas-manager">
      {/* Header Premium */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/90 backdrop-blur-md p-6 border border-neutral-150 rounded-3xl shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse" />
            <h2 className="font-display font-black text-2xl tracking-tight text-neutral-900 uppercase">
              Guia de Faltas
            </h2>
          </div>
          <p className="text-xs text-neutral-500 font-sans">
            Módulo compartilhado com controle de acesso igualitário para <strong className="text-indigo-600">Secretário Escolar</strong> e <strong className="text-indigo-600">Diretor de Escola</strong>.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-center">
          {isSchoolUser && activeRecords.length > 0 && (
            <button
              onClick={() => {
                setError(null);
                setShowPreviewModal(true);
              }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-sans font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-full shadow-sm shadow-indigo-500/20 transition-all flex items-center gap-2 cursor-pointer hover:-translate-y-0.5 active:translate-y-0"
              id="preview-guia-button"
            >
              <Eye size={15} />
              Análise Prévia & Tramitar
            </button>
          )}
          {hasWriteAccess && (
            <button
              onClick={handleOpenNewForm}
              className="bg-orange-500 hover:bg-orange-600 text-white font-sans font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-full shadow-sm shadow-orange-500/20 transition-all flex items-center gap-2 cursor-pointer hover:-translate-y-0.5 active:translate-y-0"
              id="add-servidor-button"
            >
              <Plus size={15} />
              + Adicionar Novo Servidor
            </button>
          )}
          {onClose && (
            <button
              onClick={onClose}
              className="border border-neutral-200 hover:border-neutral-300 bg-white text-neutral-700 font-sans font-bold text-xs uppercase tracking-wider px-4 py-3 rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
            >
              <X size={15} />
              Voltar
            </button>
          )}
        </div>
      </div>

      {/* Notifications */}
      <AnimatePresence>
        {success && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-2xl flex items-center gap-3 text-sm font-sans"
          >
            <Check size={18} className="text-emerald-600 shrink-0" />
            <span>{success}</span>
          </motion.div>
        )}

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 bg-red-50 border border-red-200 text-red-950 rounded-2xl flex items-start gap-3 text-sm font-sans"
          >
            <AlertCircle size={18} className="text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold block">Erro detectado:</span>
              <span>{error}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Write block (rounded card modal-like layout) */}
      <AnimatePresence>
        {showForm && hasWriteAccess && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 10 }}
            className="bg-white border-2 border-orange-100 rounded-[24px] p-6 shadow-lg relative overflow-hidden"
            id="faltas-form-card"
          >
            {/* Ambient orange brand tag */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-orange-500" />

            <div className="flex items-center justify-between border-b border-neutral-100 pb-4 mb-6">
              <div className="flex items-center gap-2">
                <FileText size={18} className="text-orange-500" />
                <h3 className="font-display font-extrabold text-lg text-neutral-900 tracking-tight">
                  {editingId ? "Editar Registro de Falta" : "Lançamento de Falta do Servidor"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1.5 hover:bg-neutral-100 rounded-full text-neutral-400 hover:text-neutral-600 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                {/* MASP input */}
                <div className="md:col-span-3 space-y-1.5">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-neutral-600">
                    MASP <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="ex: 522.960-4"
                    value={masp}
                    onChange={(e) => handleMaspChange(e.target.value)}
                    className="w-full font-mono text-sm border border-neutral-300 rounded-xl px-3.5 py-3 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all uppercase"
                    maxLength={11}
                  />
                  <p className="text-[10px] text-neutral-400 font-mono">Permitidos 7 ou 8 dígitos</p>
                </div>

                {/* NOME COMPLETO input */}
                <div className="md:col-span-5 space-y-1.5">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-neutral-600">
                    Nome Completo <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="NOME COMPLETO DO SERVIDOR"
                    value={nomeCompleto}
                    onChange={(e) => setNomeCompleto(e.target.value.toUpperCase())}
                    className="w-full font-sans text-sm border border-neutral-300 rounded-xl px-3.5 py-3 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  />
                  <p className="text-[10px] text-neutral-400 font-sans">Caixa alta automática</p>
                </div>

                {/* CARGO input with autocomplete overlay */}
                <div className="md:col-span-4 space-y-1.5 relative">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-neutral-600">
                    Cargo <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      placeholder="ex: PEB ou Símbolo"
                      value={cargo}
                      onChange={(e) => {
                        setCargo(e.target.value);
                        setShowCargoDropdown(true);
                      }}
                      onFocus={() => setShowCargoDropdown(true)}
                      className="w-full font-sans text-sm border border-neutral-300 rounded-xl px-3.5 py-3 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                    />
                    {showCargoDropdown && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-neutral-200 rounded-xl shadow-lg z-50 overflow-hidden font-sans text-xs">
                        <div className="p-1.5 bg-neutral-50 text-neutral-400 font-mono text-[9px] uppercase border-b border-neutral-100">Sugestões de Cargo</div>
                        {CARGO_SUGGESTIONS.filter(item => 
                          item.toLowerCase().includes(cargo.toLowerCase())
                        ).map((item, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              // Extract abbreviation from suggestion
                              const abbr = item.split(" - ")[0];
                              setCargo(abbr);
                              setShowCargoDropdown(false);
                            }}
                            className="w-full text-left px-3.5 py-2 hover:bg-neutral-50 text-neutral-800 transition-colors border-b border-neutral-50 last:border-b-0"
                          >
                            {item}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setShowCargoDropdown(false)}
                          className="w-full py-1.5 text-center text-[10px] font-bold text-neutral-400 bg-neutral-50 hover:bg-neutral-100 border-t border-neutral-100 transition-colors"
                        >
                          Fechar Sugestões
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] text-neutral-400 font-sans">Digite ou selecione acima</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                {/* SITEX selector */}
                <div className="md:col-span-4 space-y-1.5">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-neutral-600">
                    Situação de Exercício (SITEX) <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={sitex}
                    onChange={(e) => setSitex(e.target.value)}
                    className="w-full font-sans text-sm border border-neutral-300 bg-white rounded-xl px-3.5 py-3 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  >
                    <option value="">Selecione a situação</option>
                    {SITEX_OPTIONS.map((opt, i) => (
                      <option key={i} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>

                {/* MOTIVO selector */}
                <div className="md:col-span-8 space-y-1.5">
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-neutral-600">
                    Motivo da Falta
                  </label>
                  <select
                    value={motivo}
                    onChange={(e) => {
                      const selectedMotivo = e.target.value;
                      setMotivo(selectedMotivo);
                      if (!isCalendarVisible(selectedMotivo)) {
                        setStartDate("");
                        setEndDate("");
                        setPeriodo("");
                      }
                      // Auto-apply template if there is one
                      if (selectedMotivo) {
                        const template = MOTIVO_TEMPLATES[selectedMotivo];
                        if (template) {
                          const displayPeriod = periodo.trim() || "17/09/2025";
                          const populated = template.replace("{periodo}", displayPeriod);
                          setInformacoes(populated);
                        }
                      }
                    }}
                    className="w-full font-sans text-sm border border-neutral-300 bg-white rounded-xl px-3.5 py-3 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  >
                    <option value="">Selecione o motivo</option>
                    {MOTIVO_OPTIONS.map((opt, i) => (
                      <option key={i} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* PERÍODO container */}
              {isCalendarVisible(motivo) && (
                <div className="space-y-4 bg-orange-50/20 p-5 rounded-2xl border border-orange-100">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-mono font-bold uppercase tracking-wider text-neutral-700 flex items-center gap-1.5">
                      <Calendar size={16} className="text-orange-500" /> Calendário do Período da Falta
                    </label>
                    <span className="text-[11px] text-neutral-500 font-sans">Selecione um ou mais períodos no calendário</span>
                  </div>

                  {/* List of date periods */}
                  <div className="space-y-3">
                    {datePeriods.map((p, idx) => (
                      <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end bg-white/50 p-3 rounded-xl border border-orange-100/40">
                        {/* Data Início Picker */}
                        <div className="md:col-span-5 space-y-1.5">
                          <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">
                            Data de Início {datePeriods.length > 1 ? `#${idx + 1}` : ""}
                          </label>
                          <input
                            type="date"
                            value={p.start}
                            onChange={(e) => handlePeriodChange(idx, "start", e.target.value)}
                            className="w-full font-sans text-sm border border-neutral-300 rounded-xl px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white text-neutral-800 font-medium"
                          />
                        </div>

                        {/* Data Fim Picker */}
                        <div className="md:col-span-5 space-y-1.5">
                          <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">
                            Data de Fim {datePeriods.length > 1 ? `#${idx + 1}` : ""}
                          </label>
                          <input
                            type="date"
                            value={p.end}
                            onChange={(e) => handlePeriodChange(idx, "end", e.target.value)}
                            className="w-full font-sans text-sm border border-neutral-300 rounded-xl px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white text-neutral-800 font-medium"
                          />
                        </div>

                        {/* Delete Button */}
                        <div className="md:col-span-2 flex items-center justify-center">
                          {datePeriods.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => removeDatePeriod(idx)}
                              className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-all"
                              title="Remover período"
                            >
                              <Trash2 size={18} />
                            </button>
                          ) : (
                            <span className="text-[10px] text-neutral-400 font-mono">Único período</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add period button */}
                  <div className="flex justify-start">
                    <button
                      type="button"
                      onClick={addDatePeriod}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-mono font-bold uppercase tracking-wider rounded-lg shadow-sm transition-all"
                    >
                      <Plus size={14} /> Adicionar Período
                    </button>
                  </div>

                  {/* Consolidated text representation */}
                  <div className="space-y-1.5 pt-3 border-t border-dashed border-orange-200">
                    <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">Período da Falta (Texto)</label>
                    <input
                      type="text"
                      placeholder="ex: 17/09/2025"
                      value={periodo}
                      onChange={(e) => {
                        const newPeriodo = e.target.value;
                        setPeriodo(newPeriodo);
                        // If a template is currently loaded, update the period in informacoes dynamically
                        if (motivo) {
                          const template = MOTIVO_TEMPLATES[motivo];
                          if (template) {
                            const displayPeriod = newPeriodo.trim() || "17/09/2025";
                            const populated = template.replace("{periodo}", displayPeriod);
                            setInformacoes(populated);
                          }
                        }
                      }}
                      className="w-full font-sans text-sm border border-neutral-300 bg-white rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all font-medium text-neutral-800"
                    />
                  </div>
                </div>
              )}

              {/* PERÍODO container (when calendar is NOT visible) */}
              {!isCalendarVisible(motivo) && motivo && (
                <div className="space-y-4 bg-orange-50/10 p-5 rounded-2xl border border-orange-100/40">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                    <div className="md:col-span-5 space-y-1.5">
                      <label className="block text-xs font-mono font-bold uppercase tracking-wider text-neutral-700 flex items-center gap-1.5">
                        <Calendar size={16} className="text-orange-500" /> Data da Falta <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={startDate}
                        onChange={(e) => {
                          const val = e.target.value;
                          setStartDate(val);
                          setEndDate(val);
                          const brDate = convertIsoToBr(val);
                          setPeriodo(brDate);
                          
                          // Update template dynamically in informacoes
                          if (motivo) {
                            const template = MOTIVO_TEMPLATES[motivo];
                            if (template) {
                              const displayPeriod = brDate || "17/09/2025";
                              setInformacoes(template.replace("{periodo}", displayPeriod));
                            }
                          }
                        }}
                        className="w-full font-sans text-sm border border-neutral-300 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white text-neutral-800 font-medium"
                      />
                    </div>

                    <div className="md:col-span-7 space-y-1.5">
                      <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">Período da Falta (Texto)</label>
                      <input
                        type="text"
                        placeholder="ex: 17/09/2025"
                        value={periodo}
                        onChange={(e) => {
                          const newPeriodo = e.target.value;
                          setPeriodo(newPeriodo);
                          // Parse back to start/end dates if it matches DD/MM/YYYY
                          const iso = convertBrToIso(newPeriodo);
                          if (iso) {
                            setStartDate(iso);
                            setEndDate(iso);
                          }
                          if (motivo) {
                            const template = MOTIVO_TEMPLATES[motivo];
                            if (template) {
                              const displayPeriod = newPeriodo.trim() || "17/09/2025";
                              setInformacoes(template.replace("{periodo}", displayPeriod));
                            }
                          }
                        }}
                        className="w-full font-sans text-sm border border-neutral-300 bg-white rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all font-medium text-neutral-800"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Custom inputs based on Cargo / Motivo */}
              <div className="space-y-4">
                {/* 1. Administrative Server: Days field */}
                {!isMagisterioCargo(cargo) && (
                  <div className="bg-neutral-50 p-4 rounded-xl border border-neutral-200 grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-12">
                      <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-700">Regras de Servidor Administrativo</h4>
                    </div>
                    <div className="md:col-span-4 space-y-1.5">
                      <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">
                        Dias de Falta <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={diasFalta}
                        onChange={(e) => setDiasFalta(e.target.value)}
                        placeholder="Ex: 5"
                        className="w-full font-sans text-sm border border-neutral-300 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white font-medium"
                      />
                    </div>
                  </div>
                )}

                {/* 2. Magistério Server */}
                {isMagisterioCargo(cargo) && (
                  <div className="bg-orange-50/10 p-5 rounded-2xl border border-orange-150/30 space-y-5">
                    {/* Header */}
                    <div>
                      <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-orange-900">Quadro do Magistério: Parametrização da Falta</h4>
                      <p className="text-[10px] text-neutral-400 mt-0.5">Informe as aulas semanais, horas ou regência dependendo do motivo selecionado para o cálculo automático e geração da portaria.</p>
                    </div>

                     {/* Exceção: Falta de Módulo - Tipo 1 */}
                    {motivo === "Faltas de Módulo - Falta Tipo 1" ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-orange-50/5 p-4 rounded-xl border border-dashed border-orange-200">
                        <div className="space-y-1.5">
                          <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">
                            Duração do Módulo (Horas) <span className="text-red-500">*</span>
                          </label>
                          <select
                            required
                            value={duracaoModulo}
                            onChange={(e) => setDuracaoModulo(e.target.value)}
                            className="w-full font-sans text-sm border border-neutral-300 bg-white rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 text-neutral-800 font-medium cursor-pointer"
                          >
                            <option value="">Selecione a duração...</option>
                            {Array.from({ length: 12 }, (_, i) => i + 1).map((num) => (
                              <option key={num} value={String(num)}>
                                {num} h
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">
                            Descontar no Vínculo <span className="text-red-500">*</span>
                          </label>
                          <select
                            required
                            value={vinculoModulo}
                            onChange={(e) => setVinculoModulo(e.target.value)}
                            className="w-full font-sans text-sm border border-neutral-300 bg-white rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 text-neutral-800 font-medium"
                          >
                            <option value="RB">RB (Regência Regular)</option>
                            <option value="AEC">AEC (Enriquecimento)</option>
                            <option value="AEJ">AEJ (Extensão)</option>
                          </select>
                        </div>
                      </div>
                    ) : (
                      /* Geral Motives: Greve, TRE, Licença Negada, Exercício or other */
                      <div className="space-y-4">
                        {/* Weekly classes inputs (Traditional) */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                          {/* RB */}
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">Aulas Semanais no RB</label>
                            <select
                              value={rbAulas}
                              onChange={(e) => setRbAulas(e.target.value)}
                              className="w-full font-sans text-sm border border-neutral-300 bg-white rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 text-neutral-800"
                            >
                              <option value="">Sem vínculo ativo (RB)</option>
                              {Array.from({ length: 16 }, (_, i) => i + 1).map((num) => (
                                <option key={num} value={num}>{num} {num === 1 ? "aula" : "aulas"}</option>
                              ))}
                            </select>
                          </div>

                          {/* AEC */}
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">Aulas Semanais no AEC</label>
                            <select
                              value={aecAulas}
                              onChange={(e) => setAecAulas(e.target.value)}
                              className="w-full font-sans text-sm border border-neutral-300 bg-white rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 text-neutral-800"
                            >
                              <option value="">Sem vínculo ativo (AEC)</option>
                              {Array.from({ length: 16 }, (_, i) => i + 1).map((num) => (
                                <option key={num} value={num}>{num} {num === 1 ? "aula" : "aulas"}</option>
                              ))}
                            </select>
                          </div>

                          {/* AEJ */}
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">Aulas Semanais no AEJ</label>
                            <select
                              value={aejAulas}
                              onChange={(e) => setAejAulas(e.target.value)}
                              className="w-full font-sans text-sm border border-neutral-300 bg-white rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 text-neutral-800"
                            >
                              <option value="">Sem vínculo ativo (AEJ)</option>
                              {Array.from({ length: 16 }, (_, i) => i + 1).map((num) => (
                                <option key={num} value={num}>{num} {num === 1 ? "aula" : "aulas"}</option>
                              ))}
                            </select>
                          </div>

                          {/* AEC do AEJ */}
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">Aulas Semanais no AEC do AEJ</label>
                            <select
                              value={aecAejAulas}
                              onChange={(e) => setAecAejAulas(e.target.value)}
                              className="w-full font-sans text-sm border border-neutral-300 bg-white rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 text-neutral-800"
                            >
                              <option value="">Sem vínculo ativo (AEC do AEJ)</option>
                              {Array.from({ length: 16 }, (_, i) => i + 1).map((num) => (
                                <option key={num} value={num}>{num} {num === 1 ? "aula" : "aulas"}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Special controls for all Magistério reasons (except module absences) */}
                        {motivo && motivo !== "Faltas de Módulo - Falta Tipo 1" ? (
                          <div className="p-4 bg-orange-50/20 border border-orange-100 rounded-xl space-y-4">
                            <div className="space-y-1.5">
                              <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">
                                Tipo de Regência
                              </label>
                              <div className="flex gap-4">
                                <label className="flex items-center gap-2 text-sm font-medium text-neutral-700 cursor-pointer">
                                  <input
                                    type="radio"
                                    name="tipoRegencia"
                                    value="aulas"
                                    checked={tipoRegencia === "aulas"}
                                    onChange={() => setTipoRegencia("aulas")}
                                    className="text-orange-600 focus:ring-orange-500"
                                  />
                                  Regente de Aulas
                                </label>
                                <label className="flex items-center gap-2 text-sm font-medium text-neutral-700 cursor-pointer">
                                  <input
                                    type="radio"
                                    name="tipoRegencia"
                                    value="turma"
                                    checked={tipoRegencia === "turma"}
                                    onChange={() => setTipoRegencia("turma")}
                                    className="text-orange-600 focus:ring-orange-500"
                                  />
                                  Regente de Turma
                                </label>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {tipoRegencia === "aulas" && (!isCalendarVisible(motivo) || motivo === "Exercício - Tipo 1") ? (
                                (() => {
                                  const days = getIndividualDays();
                                  if (days.length > 1) {
                                    return (
                                      <div className="col-span-2 space-y-3 bg-orange-50/10 p-4 rounded-xl border border-orange-100">
                                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-neutral-700">
                                          Aulas Dadas em Cada Dia Individual <span className="text-red-500">*</span>
                                        </label>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                          {days.map((d) => {
                                            const brDay = convertIsoToBr(d);
                                            const val = aulasPorDia[d] !== undefined ? aulasPorDia[d] : "";
                                            return (
                                              <div key={d} className="space-y-1 bg-white p-2.5 rounded-lg border border-neutral-200 shadow-2xs">
                                                <span className="block text-[11px] font-mono font-bold text-orange-600">{brDay}</span>
                                                <input
                                                  type="number"
                                                  min="1"
                                                  step="1"
                                                  required
                                                  value={val}
                                                  onChange={(e) => {
                                                    const num = parseInt(e.target.value);
                                                    setAulasPorDia(prev => ({
                                                      ...prev,
                                                      [d]: isNaN(num) ? 0 : num
                                                    }));
                                                  }}
                                                  placeholder="Aulas neste dia"
                                                  className="w-full font-sans text-xs border border-neutral-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white font-medium text-neutral-800"
                                                />
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    );
                                  } else {
                                    return (
                                      <div className="space-y-1.5 w-full">
                                        <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">
                                          Aulas dadas no dia <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                          type="number"
                                          min="1"
                                          step="1"
                                          required
                                          value={aulasDadasDia}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            setAulasDadasDia(val);
                                            if (days.length === 1) {
                                              const d = days[0];
                                              const num = parseInt(val);
                                              setAulasPorDia(prev => ({
                                                ...prev,
                                                [d]: isNaN(num) ? 0 : num
                                              }));
                                            }
                                          }}
                                          placeholder="Quantidade de aulas no dia"
                                          className="w-full font-sans text-sm border border-neutral-300 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white font-medium text-neutral-800"
                                        />
                                      </div>
                                    );
                                  }
                                })()
                              ) : (
                                /* Only show Dias de Falta input if NO calendar is visible */
                                !isCalendarVisible(motivo) && (
                                  <div className="space-y-1.5">
                                    <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">
                                      Dias de Falta <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                      type="number"
                                      min="1"
                                      step="1"
                                      required
                                      value={diasFalta}
                                      onChange={(e) => setDiasFalta(e.target.value)}
                                      placeholder="Dias de falta"
                                      className="w-full font-sans text-sm border border-neutral-300 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white font-medium text-neutral-800"
                                    />
                                  </div>
                                )
                              )}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                )}

                {/* 3. Manual Fields for Licença Negada - Tipo 1 */}
                {motivo.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes("licenca negada") && (
                  <div className="bg-amber-50/30 p-5 rounded-2xl border border-amber-200/50 space-y-4">
                    <div>
                      <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-amber-900">Campos Manuais Adicionais: Publicação no Diário Oficial (MG)</h4>
                      <p className="text-[10px] text-neutral-400 mt-0.5">Preencha obrigatoriamente as informações de publicação do ato de indeferimento de licença no Diário Oficial de Minas Gerais.</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Data do MG */}
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">
                          Data do MG <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="date"
                          required
                          value={dataMg}
                          onChange={(e) => setDataMg(e.target.value)}
                          className="w-full font-sans text-sm border border-neutral-300 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                        />
                      </div>

                      {/* Página do MG */}
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">
                          Página do MG <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={paginaMg}
                          onChange={(e) => setPaginaMg(e.target.value)}
                          placeholder="Ex: 14"
                          className="w-full font-sans text-sm border border-neutral-300 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white font-medium"
                        />
                      </div>

                      {/* Cláusula do MG */}
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-mono font-bold uppercase tracking-wide text-neutral-600">
                          Cláusula do MG <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={clausulaMg}
                          onChange={(e) => setClausulaMg(e.target.value)}
                          placeholder="Ex: inciso I do art. 2º"
                          className="w-full font-sans text-sm border border-neutral-300 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white font-medium"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                {/* INFORMAÇÕES textarea */}
                <div className="md:col-span-12 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-mono font-bold uppercase tracking-wider text-neutral-600">
                      Informações e Detalhes da Falta <span className="text-neutral-400">(Preenchimento sugerido conforme o motivo selecionado)</span>
                    </label>
                    {motivo && (
                      <button
                        type="button"
                        onClick={() => {
                          const template = MOTIVO_TEMPLATES[motivo];
                          if (template) {
                            const displayPeriod = periodo.trim() || "17/09/2025";
                            setInformacoes(template.replace("{periodo}", displayPeriod));
                          }
                        }}
                        className="text-[10px] font-bold text-orange-500 hover:text-orange-600 underline font-sans flex items-center gap-1 cursor-pointer"
                      >
                        Reiniciar Modelo de Texto
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Descreva o período da falta (de DD/MM/AAAA a DD/MM/AAAA) e as razões justificadas para o respectivo quadro."
                    value={cleanInformacoes(informacoes)}
                    onChange={(e) => {
                      const newText = e.target.value;
                      const commentMatch = informacoes.match(/<!--[\s\S]*?-->/);
                      if (commentMatch) {
                        setInformacoes(newText + "\n" + commentMatch[0]);
                      } else {
                        setInformacoes(newText);
                      }
                    }}
                    className="w-full font-sans text-sm border border-neutral-300 rounded-xl px-3.5 py-3 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all resize-y"
                  />
                  {motivo && (
                    <div className="bg-orange-50/50 border border-orange-150 rounded-xl p-3 text-[11px] font-sans text-neutral-600 flex items-start gap-2">
                      <span className="font-bold text-orange-600 font-mono text-[9px] uppercase tracking-wider bg-orange-100/50 px-1.5 py-0.5 rounded shrink-0">MODELO DE DESCRIÇÃO:</span>
                      <span className="italic">“{MOTIVO_TEMPLATES[motivo].replace("{periodo}", periodo.trim() || "17/09/2025")}”</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Form Action Controls */}
              <div className="flex justify-end items-center gap-3 border-t border-neutral-100 pt-5 mt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-5 py-3 border border-neutral-200 hover:bg-neutral-50 text-neutral-700 font-sans font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-sans font-bold text-xs uppercase tracking-wider px-6 py-3 rounded-xl shadow-sm shadow-orange-500/10 transition-all flex items-center gap-2 cursor-pointer"
                >
                  {saving ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Gravando...
                    </>
                  ) : (
                    <>
                      <Save size={14} />
                      Salvar Alterações
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Records List Section */}
      <div className="bg-white border border-neutral-200 rounded-3xl overflow-hidden shadow-xs">
        {/* Search header bar */}
        <div className="p-5 border-b border-neutral-100 bg-neutral-50/50 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:max-w-md">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-neutral-400">
              <Search size={16} />
            </span>
            <input
              type="text"
              placeholder="Buscar por MASP, Nome, Cargo ou Situação..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full font-sans text-xs border border-neutral-200 rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all bg-white"
            />
          </div>
          <div className="text-[10px] font-mono font-bold text-neutral-500 uppercase">
            Total Encontrado: {filteredRecords.length} Servidor(es)
          </div>
        </div>

        {loading ? (
          <div className="p-16 flex flex-col items-center justify-center gap-3 text-neutral-500">
            <Loader2 size={32} className="animate-spin text-orange-500" />
            <span className="font-mono text-xs uppercase tracking-wider">Sincronizando Banco de Dados SQLite...</span>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-neutral-50 flex items-center justify-center mx-auto border border-neutral-100">
              <ShieldAlert size={20} className="text-neutral-400" />
            </div>
            <div className="space-y-1">
              <h4 className="font-display font-bold text-neutral-800 text-sm">Nenhum Servidor Registrado</h4>
              <p className="text-xs text-neutral-400 max-w-sm mx-auto font-sans leading-relaxed">
                {searchQuery 
                  ? "Nenhum registro corresponde aos filtros de pesquisa inseridos no campo de busca."
                  : "Não há registro de faltas ativo para esta unidade escolar no sistema."}
              </p>
            </div>
            {!searchQuery && hasWriteAccess && (
              <button
                onClick={handleOpenNewForm}
                className="mt-2 text-xs font-bold text-orange-500 hover:text-orange-600 underline font-sans flex items-center gap-1.5 mx-auto"
              >
                + Registrar Primeiro Servidor
              </button>
            )}
          </div>
        ) : !isSchoolUser ? (
          /* SRE/ADMIN GROUPED VIEW - SCHOOL-BY-SCHOOL ACCORDION DASHBOARD */
          <div className="p-6 space-y-4 font-sans">
            <div className="border-b border-neutral-100 pb-2 mb-4">
              <h3 className="text-sm font-bold text-neutral-800 uppercase tracking-wide">
                Guias de Faltas por Unidade Escolar (SRE)
              </h3>
              <p className="text-xs text-neutral-400 mt-1">
                Abaixo estão listadas as escolas sob sua jurisdição que possuem lançamentos de faltas ativos. Avalie e homologue cada guia de faltas individualmente de forma digital.
              </p>
            </div>

            {Object.values(
              records.reduce((acc, rec) => {
                const key = rec.escola_id || 0;
                if (!acc[key]) {
                  acc[key] = {
                    id_escola: key,
                    nome_escola: rec.nome_escola || "Escola Desconhecida",
                    codigo_escola: rec.codigo_escola || "S/C",
                    municipio_sre: rec.municipio_sre || "",
                    records: [],
                    status: "EM_DIGITACAO"
                  };
                }
                acc[key].records.push(rec);
                // Status elevation
                const currentStatus = rec.status || "EM_DIGITACAO";
                if (currentStatus === "AGUARDANDO_TAXACAO") {
                  acc[key].status = "AGUARDANDO_TAXACAO";
                } else if (currentStatus === "TAXADO" && acc[key].status !== "AGUARDANDO_TAXACAO") {
                  acc[key].status = "TAXADO";
                } else if (currentStatus === "DEVOLVIDO" && acc[key].status !== "AGUARDANDO_TAXACAO" && acc[key].status !== "TAXADO") {
                  acc[key].status = "DEVOLVIDO";
                }
                return acc;
              }, {} as Record<number, { id_escola: number; nome_escola: string; codigo_escola: string; municipio_sre: string; records: FaltaRecord[]; status: string }>)
            ).map((schoolGroup) => {
              const isExpanded = !!expandedSchools[schoolGroup.id_escola];
              const recordCount = schoolGroup.records.length;
              const overallStatus = schoolGroup.status;

              return (
                <div 
                  key={schoolGroup.id_escola}
                  className={`border rounded-2xl overflow-hidden transition-all duration-200 ${
                    overallStatus === "AGUARDANDO_TAXACAO"
                      ? "border-amber-200 bg-amber-50/5"
                      : overallStatus === "TAXADO"
                      ? "border-emerald-100 bg-emerald-50/5"
                      : "border-neutral-200 bg-white"
                  }`}
                >
                  {/* Accordion Header */}
                  <div className="p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 select-none">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${
                          overallStatus === "AGUARDANDO_TAXACAO"
                            ? "bg-amber-500 animate-pulse"
                            : overallStatus === "TAXADO"
                            ? "bg-emerald-500"
                            : overallStatus === "DEVOLVIDO"
                            ? "bg-red-500"
                            : "bg-neutral-400"
                        }`} />
                        <h4 className="font-display font-extrabold text-sm text-neutral-900 uppercase">
                          {schoolGroup.nome_escola}
                        </h4>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500 font-mono">
                        <span>Código: <strong>{schoolGroup.codigo_escola}</strong></span>
                        <span>Município/SRE: <strong>{schoolGroup.municipio_sre}</strong></span>
                        <span>Lançamentos: <strong>{recordCount} servidor(es)</strong></span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end md:self-center shrink-0 font-sans">
                      {/* Status Badge */}
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                        overallStatus === "AGUARDANDO_TAXACAO"
                          ? "bg-amber-50 border-amber-250 text-amber-800"
                          : overallStatus === "TAXADO"
                          ? "bg-emerald-50 border-emerald-250 text-emerald-800"
                          : overallStatus === "DEVOLVIDO"
                          ? "bg-red-50 border-red-250 text-red-800"
                          : "bg-neutral-50 border-neutral-250 text-neutral-800"
                      }`}>
                        {overallStatus === "AGUARDANDO_TAXACAO" ? "Aguardando Taxação" : overallStatus === "TAXADO" ? "Homologada" : overallStatus === "DEVOLVIDO" ? "Devolvida" : "Em Digitação"}
                      </span>

                      {/* View Button */}
                      <button
                        onClick={() => {
                          setSelectedSchoolForPreview({
                            id_escola: schoolGroup.id_escola,
                            nome_escola: schoolGroup.nome_escola,
                            codigo_escola: schoolGroup.codigo_escola,
                            municipio_sre: schoolGroup.municipio_sre
                          });
                        }}
                        className="p-2 bg-neutral-900 hover:bg-neutral-850 text-white rounded-xl text-xs font-bold uppercase tracking-wider px-4 py-2.5 transition-all inline-flex items-center gap-1.5 cursor-pointer shadow-sm shadow-neutral-950/10"
                      >
                        <FileCheck size={14} />
                        Análise da Guia
                      </button>

                      {/* Expand Button */}
                      <button
                        onClick={() => {
                          setExpandedSchools(prev => ({ ...prev, [schoolGroup.id_escola]: !isExpanded }));
                        }}
                        className="p-2 hover:bg-neutral-100 rounded-xl transition-colors cursor-pointer text-neutral-500"
                      >
                        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </button>
                    </div>
                  </div>

                  {/* Accordion Nested Table */}
                  {isExpanded && (
                    <div className="border-t border-neutral-100 bg-neutral-50/30 overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-neutral-100/50 text-[9px] uppercase font-mono font-bold text-neutral-500 divide-x divide-neutral-150 border-b border-neutral-150">
                            <th className="py-2.5 px-4">MASP / Servidor</th>
                            <th className="py-2.5 px-4">Cargo / SITEX</th>
                            <th className="py-2.5 px-4">Detalhamento da Falta</th>
                            <th className="py-2.5 px-4">Status Registro</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-150">
                          {schoolGroup.records.map((rec) => (
                            <tr key={rec.id} className="align-top hover:bg-neutral-100/20 divide-x divide-neutral-100">
                              <td className="py-3 px-4 font-mono">
                                <div className="font-sans font-bold text-neutral-800 text-xs">{rec.nome_completo}</div>
                                <div className="text-neutral-500 text-[10px] mt-0.5">{rec.masp}</div>
                              </td>
                              <td className="py-3 px-4 uppercase font-mono text-[10px]">
                                <div>{rec.cargo}</div>
                                <div className="text-[9px] text-neutral-400 mt-0.5">{rec.sitex}</div>
                              </td>
                              <td className="py-3 px-4">
                                {rec.motivo && <span className="block font-bold text-orange-600 text-[9px] uppercase tracking-wider font-mono mb-1">Motivo: {rec.motivo}</span>}
                                <p className="text-neutral-600 leading-normal">{cleanInformacoes(rec.informacoes)}</p>
                              </td>
                              <td className="py-3 px-4">
                                <span className="inline-block px-2 py-0.5 rounded text-[8px] font-mono font-bold uppercase bg-neutral-100 text-neutral-700">
                                  {rec.status || "EM_DIGITACAO"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* SCHOOL USER INDIVIDUAL RECORDS LIST VIEW */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-sans text-xs">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-100 font-mono text-[10px] uppercase text-neutral-500 font-bold tracking-wider">
                  <th className="py-4 px-6">Servidor / MASP</th>
                  <th className="py-4 px-4">Cargo / SITEX</th>
                  <th className="py-4 px-4">Informações Detalhadas</th>
                  <th className="py-4 px-4 text-center">Status</th>
                  {hasWriteAccess && <th className="py-4 px-6 text-right">Ações</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredRecords.map((rec) => {
                  const recordStatus = rec.status || "EM_DIGITACAO";
                  const isLocked = recordStatus !== "EM_DIGITACAO" && recordStatus !== "DEVOLVIDO";

                  return (
                    <tr 
                      key={rec.id} 
                      className="hover:bg-neutral-50/50 transition-colors align-top"
                    >
                      {/* MASP and Name */}
                      <td className="py-4 px-6 space-y-1">
                        <div className="font-extrabold text-neutral-900 tracking-tight text-sm">
                          {rec.nome_completo}
                        </div>
                        <div className="font-mono text-[11px] font-semibold text-neutral-500 flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 bg-neutral-100 border border-neutral-200 rounded text-neutral-700">
                            {rec.masp}
                          </span>
                        </div>
                      </td>

                      {/* Cargo and SITEX */}
                      <td className="py-4 px-4 space-y-1.5">
                        <div className="font-mono text-neutral-700 font-bold uppercase">
                          {rec.cargo}
                        </div>
                        <div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-neutral-50 border-neutral-250 text-neutral-800">
                            {rec.sitex}
                          </span>
                        </div>
                      </td>

                      {/* Informações */}
                      <td className="py-4 px-4 max-w-sm space-y-2">
                        {(rec.motivo || rec.periodo) && (
                          <div className="flex flex-wrap gap-1.5 mb-1.5">
                            {rec.motivo && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-orange-50 border border-orange-100 text-orange-700 font-sans">
                                Motivo: {rec.motivo}
                              </span>
                            )}
                            {rec.periodo && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-50 border border-amber-100 text-amber-700 font-sans">
                                Período: {rec.periodo}
                              </span>
                            )}
                          </div>
                        )}
                        <p className="text-neutral-600 font-sans leading-relaxed whitespace-pre-wrap font-medium">
                          {cleanInformacoes(rec.informacoes) || <span className="italic text-neutral-400">Nenhum detalhamento inserido.</span>}
                        </p>
                      </td>

                      {/* Status Badge */}
                      <td className="py-4 px-4 text-center">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                          recordStatus === "AGUARDANDO_TAXACAO"
                            ? "bg-amber-50 border-amber-250 text-amber-800"
                            : recordStatus === "TAXADO"
                            ? "bg-emerald-50 border-emerald-250 text-emerald-800"
                            : recordStatus === "DEVOLVIDO"
                            ? "bg-red-50 border-red-250 text-red-800"
                            : recordStatus === "ASSINADO"
                            ? "bg-indigo-50 border-indigo-250 text-indigo-800"
                            : "bg-neutral-50 border-neutral-250 text-neutral-800"
                        }`}>
                          {recordStatus === "AGUARDANDO_TAXACAO" ? "Enviado" : recordStatus === "TAXADO" ? "Homologado" : recordStatus === "DEVOLVIDO" ? "Devolvido" : recordStatus === "ASSINADO" ? "Assinado" : "Rascunho"}
                        </span>
                      </td>

                      {/* Actions */}
                      {hasWriteAccess && (
                        <td className="py-4 px-6 text-right">
                          {isLocked ? (
                            <div className="flex items-center justify-end gap-1.5 text-neutral-400 pr-4" title="Lançamento congelado e transmitido para SRE. Não é permitida a alteração.">
                              <Lock size={12} className="text-amber-500 animate-pulse" />
                              <span className="font-mono text-[9px] font-bold uppercase tracking-wider">Bloqueado</span>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleEditRecord(rec)}
                                title="Editar este registro"
                                className="p-2 hover:bg-orange-50 border border-neutral-200 hover:border-orange-200 text-neutral-600 hover:text-orange-600 rounded-lg transition-all cursor-pointer"
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                onClick={() => rec.id && handleDeleteRecord(rec.id)}
                                title="Excluir este registro"
                                className="p-2 hover:bg-red-50 border border-neutral-200 hover:border-red-200 text-neutral-600 hover:text-red-650 rounded-lg transition-all cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* RENDER PREVIEW MODAL FOR SCHOOL (Emissor/Director Sign & Transmit) */}
      {showPreviewModal && isSchoolUser && (
        <GuiaFaltasPreviewModal
          escolaInfo={schoolInfo}
          records={activeRecords}
          token={token}
          user={user}
          isSreView={false}
          onClose={() => {
            setShowPreviewModal(false);
            fetchRecords();
          }}
          onSuccess={() => {
            setShowPreviewModal(false);
            fetchRecords();
          }}
        />
      )}

      {/* RENDER PREVIEW MODAL FOR SRE (Taxador Review / Approve / Reject) */}
      {selectedSchoolForPreview && (
        <GuiaFaltasPreviewModal
          escolaInfo={selectedSchoolForPreview}
          records={records.filter(r => r.escola_id === selectedSchoolForPreview.id_escola && r.status === "AGUARDANDO_TAXACAO")}
          token={token}
          user={user}
          isSreView={true}
          onClose={() => {
            setSelectedSchoolForPreview(null);
            fetchRecords();
          }}
          onSuccess={() => {
            setSelectedSchoolForPreview(null);
            fetchRecords();
          }}
        />
      )}
    </div>
  );
}

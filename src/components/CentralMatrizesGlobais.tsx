import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  X,
  AlertCircle,
  Loader2,
  Sparkles,
  Calculator,
  ShieldCheck,
  Clock,
  ArrowRight,
  Database,
  Layers,
  Building2,
  Coins,
  Zap,
  Trash2,
  Plus,
  Files,
  FileText
} from "lucide-react";
import * as XLSX from "xlsx";

interface CentralMatrizesGlobaisProps {
  token: string;
  isAdminSre: boolean;
  apiBase?: string;
}

interface MatrizMetadata {
  tipo_matriz: string;
  ultimo_upload: string;
  total_registros: number;
  nome_arquivo: string;
}

type TipoMatriz = "componentes" | "inss" | "rpps";

export const parseMoedaOuPct = (val: any): number => {
  if (val === null || val === undefined || val === "") return 0;
  if (typeof val === "number") return isNaN(val) ? 0 : val;
  let s = String(val).replace(/R\$/gi, "").replace(/%/g, "").trim();
  if (!s || s === "-" || s.toLowerCase() === "isento") return 0;
  if (s.includes(".") && s.includes(",")) {
    if (s.indexOf(".") < s.indexOf(",")) {
      s = s.replace(/\./g, "").replace(",", ".");
    } else {
      s = s.replace(/,/g, "");
    }
  } else if (s.includes(",")) {
    s = s.replace(",", ".");
  }
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
};

export const normalizeKey = (str: string): string => {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
};

export const extrairFaixasDeWorkbook = (workbook: XLSX.WorkBook): any[] => {
  const faixas: any[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    // PASS 1: 2D Array Row Extraction
    const rows2D: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

    for (const rowCells of rows2D) {
      if (!Array.isArray(rowCells) || rowCells.length === 0) continue;

      let min = 0, max = 0, aliq = 0, ded = 0;
      let rangeText = "";
      const rowNumbers: { val: number; raw: any; isPct: boolean }[] = [];

      rowCells.forEach((cell) => {
        if (cell === null || cell === undefined || cell === "") return;
        const sCell = String(cell).trim();
        const kn = normalizeKey(sCell);

        if (
          kn.includes("ate") ||
          kn.includes("até") ||
          kn.includes("de ") ||
          kn.includes("acima") ||
          kn.includes("superior") ||
          kn.includes("a partir") ||
          kn.includes("maior")
        ) {
          rangeText = sCell;
        }

        const isPct = sCell.includes("%");
        const val = parseMoedaOuPct(sCell);
        if (val !== 0 || sCell === "0" || sCell === "0,00" || sCell === "0.00") {
          rowNumbers.push({ val, raw: sCell, isPct });
        }
      });

      // Se a linha for cabeçalho puro sem números, ignora
      if (rowNumbers.length === 0 && !rangeText) continue;

      // Extract Rate / Aliquot
      const pctObj = rowNumbers.find((rn) => rn.isPct || (rn.val > 0 && rn.val <= 30) || (rn.val > 0 && rn.val <= 0.3));
      if (pctObj) {
        aliq = pctObj.val;
        if (aliq > 0 && aliq <= 1) aliq = aliq * 100;
      }

      if (aliq <= 0) continue; // Precisa de alíquota válida

      // Extract Salary Range (min / max)
      if (rangeText) {
        const kn = normalizeKey(rangeText);
        const nums = rangeText.match(/([0-9]{1,3}(?:\.[0-9]{3})*(?:,[0-9]+)?|[0-9]+(?:[\.,][0-9]+)?)/g) || [];
        if (kn.includes("acima") || kn.includes("superior") || kn.includes("a partir") || kn.includes("maior")) {
          if (nums.length >= 1) min = parseMoedaOuPct(nums[0]);
          max = 999999.99;
        } else if (kn.includes("ate") || kn.includes("até")) {
          if (nums.length >= 2) {
            min = parseMoedaOuPct(nums[0]);
            max = parseMoedaOuPct(nums[1]);
          } else if (nums.length === 1) {
            min = 0;
            max = parseMoedaOuPct(nums[0]);
          }
        } else if (nums.length >= 2) {
          min = parseMoedaOuPct(nums[0]);
          max = parseMoedaOuPct(nums[1]);
        }
      }

      // Se min/max não foram resolvidos via texto, pega dos números da linha
      if (min === 0 && max === 0) {
        const salarios = rowNumbers
          .map((rn) => rn.val)
          .filter((v) => v > 30)
          .sort((a, b) => a - b);

        if (salarios.length >= 2) {
          min = salarios[0];
          max = salarios[1];
        } else if (salarios.length === 1) {
          max = salarios[0];
        }
      }

      // Extract Deduction (ded)
      const dedObj = rowNumbers.find((rn) => rn.val !== aliq && rn.val !== min && rn.val !== max && rn.val >= 0 && rn.val < min);
      if (dedObj) {
        ded = dedObj.val;
      }

      if (aliq > 0) {
        faixas.push({
          faixa_ordem: faixas.length + 1,
          valor_min: min,
          valor_max: max || 999999.99,
          aliquota: Number(aliq.toFixed(4)),
          deducao: Number(ded.toFixed(2)),
        });
      }
    }

    if (faixas.length > 0) break;

    // PASS 2: Object-based fallback
    const jsonRows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: "" });

    jsonRows.forEach((row) => {
      const keys = Object.keys(row);
      let min = 0, max = 0, aliq = 0, ded = 0;

      keys.forEach((k) => {
        const kn = normalizeKey(k);
        const rawVal = row[k];
        const val = parseMoedaOuPct(rawVal);

        const isSalarioCol = kn.includes("salario") || kn.includes("faixa") || kn.includes("piso") || kn.includes("teto") || kn.includes("limite") || kn.includes("de") || kn.includes("ate") || kn.includes("até");
        const isAliqCol = !isSalarioCol && (kn.includes("aliq") || kn.includes("taxa") || kn.includes("pct") || kn.includes("percent") || kn.includes("%"));
        const isDedCol = kn.includes("deduc") || kn.includes("parcela") || kn.includes("desconto") || kn.includes("abat");

        if (isAliqCol) {
          aliq = val > 0 && val <= 1 ? val * 100 : val;
        } else if (isDedCol) {
          ded = val;
        } else if (isSalarioCol) {
          if (typeof rawVal === "string" && (rawVal.includes("a") || rawVal.includes("ate") || rawVal.includes("até") || rawVal.includes("acima"))) {
            const knVal = normalizeKey(rawVal);
            const nums = rawVal.match(/([0-9]{1,3}(?:\.[0-9]{3})*(?:,[0-9]+)?|[0-9]+(?:[\.,][0-9]+)?)/g) || [];
            if (knVal.includes("acima") || knVal.includes("superior")) {
              if (nums.length >= 1) min = parseMoedaOuPct(nums[0]);
              max = 999999.99;
            } else if (nums.length >= 2) {
              min = parseMoedaOuPct(nums[0]);
              max = parseMoedaOuPct(nums[1]);
            } else if (nums.length === 1) {
              max = parseMoedaOuPct(nums[0]);
            }
          } else {
            if (max === 0 || val > max) max = val;
          }
        }
      });

      if (aliq > 0) {
        faixas.push({
          faixa_ordem: faixas.length + 1,
          valor_min: min,
          valor_max: max || 999999.99,
          aliquota: Number(aliq.toFixed(4)),
          deducao: Number(ded.toFixed(2)),
        });
      }
    });

    if (faixas.length > 0) break;
  }

  return faixas;
};

export const CentralMatrizesGlobais: React.FC<CentralMatrizesGlobaisProps> = ({
  token,
  isAdminSre,
  apiBase = "/api",
}) => {
  const [statusMap, setStatusMap] = useState<Record<string, MatrizMetadata>>({});
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [selectedMatrizModal, setSelectedMatrizModal] = useState<TipoMatriz | null>(null);

  // Modal Upload states - suporte a múltiplos arquivos/planilhas simultâneas
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stats, setStats] = useState<{ inseridos: number; total: number } | null>(null);

  // Simulação Interativa Previdenciária
  const [salarioSimulado, setSalarioSimulado] = useState<number>(3500.00);
  const [regimeSimulado, setRegimeSimulado] = useState<"INSS" | "RPPS">("INSS");
  const [resultadoSimulacao, setResultadoSimulacao] = useState<any | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Trava rígida no front-end: Oculto para quem não é Administrador Regional SRE
  if (!isAdminSre) {
    return null;
  }

  const fetchStatusMatrizes = async () => {
    setIsLoadingStatus(true);
    try {
      const res = await fetch(`${apiBase}/v1/admin/matrizes/status`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setStatusMap(data || {});
      }
    } catch (e) {
      console.error("Erro ao carregar status das matrizes:", e);
    } finally {
      setIsLoadingStatus(false);
    }
  };

  useEffect(() => {
    fetchStatusMatrizes();
  }, [token]);

  const handleOpenModal = (tipo: TipoMatriz) => {
    setSelectedMatrizModal(tipo);
    setSelectedFiles([]);
    setIsUploading(false);
    setProgress(0);
    setSuccessMsg(null);
    setErrorMsg(null);
    setStats(null);
  };

  const handleCloseModal = () => {
    setSelectedMatrizModal(null);
    setSelectedFiles([]);
    setIsUploading(false);
    setProgress(0);
    setSuccessMsg(null);
    setErrorMsg(null);
    setStats(null);
    fetchStatusMatrizes();
  };

  const handleAddFiles = (filesList: FileList | File[]) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const incoming = Array.from(filesList);
    const invalidFiles = incoming.filter(
      (f) => !f.name.toLowerCase().endsWith(".xlsx") && !f.name.toLowerCase().endsWith(".xls")
    );

    if (invalidFiles.length > 0) {
      setErrorMsg("Alguns arquivos foram ignorados. Selecione apenas planilhas no formato .xlsx ou .xls.");
    }

    const validFiles = incoming.filter(
      (f) => f.name.toLowerCase().endsWith(".xlsx") || f.name.toLowerCase().endsWith(".xls")
    );

    if (validFiles.length > 0) {
      setSelectedFiles((prev) => {
        const existingNames = new Set(prev.map((f) => f.name));
        const newUnique = validFiles.filter((f) => !existingNames.has(f.name));
        return [...prev, ...newUnique];
      });
    }
  };

  const handleRemoveFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleClearFiles = () => {
    setSelectedFiles([]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleAddFiles(e.dataTransfer.files);
    }
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0 || !selectedMatrizModal) return;

    setIsUploading(true);
    setProgress(10);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const endpoint = `${apiBase}/v1/admin/matriz/ingestao-rapida/${selectedMatrizModal}`;

      const fileNames = selectedFiles.map((f) => f.name);
      const nomeArquivoFinal =
        selectedFiles.length === 1
          ? selectedFiles[0].name
          : `${selectedFiles.length} planilhas (${fileNames.slice(0, 3).join(", ")}${selectedFiles.length > 3 ? "..." : ""})`;

      let payload: any = {};

      if (selectedMatrizModal === "componentes") {
        // Leitura unificada de TODAS as planilhas e TODAS as abas (SheetNames)
        const entriesMap = new Map<string, string>();

        const colunasCodigo = ["codigo", "código", "cod", "cd_componente", "cod_componente", "codigo_materia", "cd_materia", "id"];
        const colunasDescricao = ["descricao", "descrição", "componente", "materia", "matéria", "nome", "ds_componente", "disciplina"];

        for (let i = 0; i < selectedFiles.length; i++) {
          const file = selectedFiles[i];
          const buffer = await file.arrayBuffer();
          const workbook = XLSX.read(buffer, { type: "array" });

          for (const sheetName of workbook.SheetNames) {
            const sheet = workbook.Sheets[sheetName];
            if (!sheet) continue;

            const jsonRows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: "" });

            for (const r of jsonRows) {
              const keys = Object.keys(r);
              let valCod = "";
              let valDesc = "";

              for (const k of keys) {
                const kNorm = normalizeKey(k);
                if (!valCod && colunasCodigo.some((c) => kNorm.includes(c))) {
                  valCod = String(r[k]).trim();
                }
                if (!valDesc && colunasDescricao.some((c) => kNorm.includes(c))) {
                  valDesc = String(r[k]).trim();
                }
              }

              if (!valCod && keys.length >= 1) valCod = String(r[keys[0]]).trim();
              if (!valDesc && keys.length >= 2) valDesc = String(r[keys[1]]).trim();

              const codLower = valCod.toLowerCase();
              if (
                valCod &&
                valDesc &&
                !codLower.includes("código") &&
                !codLower.includes("codigo") &&
                !codLower.includes("cd_componente") &&
                codLower !== "cod"
              ) {
                entriesMap.set(valCod.toUpperCase(), valDesc);
              }
            }
          }

          const fileProgress = Math.round(10 + ((i + 1) / selectedFiles.length) * 65);
          setProgress(fileProgress);
        }

        const entries: [string, string][] = Array.from(entriesMap.entries());
        payload = { entries, nomeArquivo: nomeArquivoFinal };
      } else {
        // INSS ou RPPS - Leitura unificada de faixas de todas as planilhas
        const faixasAcumuladas: any[] = [];
        for (let i = 0; i < selectedFiles.length; i++) {
          const file = selectedFiles[i];
          const buffer = await file.arrayBuffer();
          const workbook = XLSX.read(buffer, { type: "array" });
          const faixas = extrairFaixasDeWorkbook(workbook);
          faixasAcumuladas.push(...faixas);

          const fileProgress = Math.round(10 + ((i + 1) / selectedFiles.length) * 65);
          setProgress(fileProgress);
        }
        payload = { faixas: faixasAcumuladas, nomeArquivo: nomeArquivoFinal };
      }

      setProgress(85);

      let res: Response;
      if (
        (selectedMatrizModal === "componentes" && (!payload.entries || payload.entries.length === 0)) ||
        ((selectedMatrizModal === "inss" || selectedMatrizModal === "rpps") && (!payload.faixas || payload.faixas.length === 0))
      ) {
        const formData = new FormData();
        selectedFiles.forEach((f) => formData.append("excel", f));
        formData.append("nomeArquivo", nomeArquivoFinal);

        res = await fetch(endpoint, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
      } else {
        res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Erro no processamento das planilhas pelo servidor.");
      }

      setProgress(100);
      setSuccessMsg(
        data.mensagem || `✓ Sincronização concluída: ${selectedFiles.length} planilha(s) processada(s) com sucesso.`
      );
      setStats({
        inseridos: data.inseridos || 0,
        total: data.total || 0,
      });
      fetchStatusMatrizes();
    } catch (err: any) {
      setErrorMsg(err.message || "Erro de conexão ao sincronizar as planilhas com o banco SQLite.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSimularCalculo = async () => {
    setIsSimulating(true);
    try {
      const res = await fetch(`${apiBase}/v1/sre/calculadora/previdencia`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          salarioBruto: salarioSimulado,
          regime: regimeSimulado,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setResultadoSimulacao(data.calculo || null);
      }
    } catch (e) {
      console.error("Erro na simulação:", e);
    } finally {
      setIsSimulating(false);
    }
  };

  const getMatrizCardConfig = (tipo: TipoMatriz) => {
    switch (tipo) {
      case "componentes":
        return {
          title: "Componentes Curriculares",
          sub: "Matriz de Códigos e Nomes de Disciplinas",
          desc: "Traduz automaticamente os códigos brutos de matérias para os seus nomes oficiais por extenso (RB/AEC) na emissão de Guias de QI e relatórios estaduais.",
          icon: Layers,
          accentBg: "bg-blue-50 text-blue-600 border-blue-100",
          buttonColor: "bg-blue-600 hover:bg-blue-700 text-white",
          fileNamePlaceholder: "componentes curriculares.xlsx",
        };
      case "inss":
        return {
          title: "Faixas de Contribuição INSS",
          sub: "Regime Geral de Previdência Social (RGPS)",
          desc: "Define as faixas salariais progressivas, alíquotas e deduções oficiais para cálculo do desconto de INSS no acerto de contas de temporários e designados.",
          icon: Coins,
          accentBg: "bg-amber-50 text-amber-600 border-amber-100",
          buttonColor: "bg-amber-600 hover:bg-amber-700 text-white",
          fileNamePlaceholder: "faixas_contribuicao_inss.xlsx",
        };
      case "rpps":
        return {
          title: "Faixas de Contribuição RPPS",
          sub: "Regime Próprio dos Servidores do Estado (MG)",
          desc: "Parâmetros e alíquotas progressivas da Previdência Estadual (LC 156/2020) para simulação e homologação financeira de servidores efetivos estaduais.",
          icon: Building2,
          accentBg: "bg-purple-50 text-purple-600 border-purple-100",
          buttonColor: "bg-purple-600 hover:bg-purple-700 text-white",
          fileNamePlaceholder: "faixas_contribuicao_rpps_mg.xlsx",
        };
    }
  };

  const formatDate = (isoString?: string) => {
    if (!isoString) return "Nenhum upload registrado";
    try {
      const d = new Date(isoString);
      return d.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="w-full space-y-8 my-8 font-sans">
      {/* Header da Central de Matrizes */}
      <div className="bg-gradient-to-r from-[#131314] via-[#1E1E20] to-[#2B2B2E] p-6 sm:p-8 rounded-[28px] text-white shadow-xl relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 opacity-10 pointer-events-none">
          <Database size={240} />
        </div>
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30 text-[11px] font-mono font-semibold tracking-wider uppercase">
              <ShieldCheck size={14} className="text-blue-400" />
              Governança Regional • Acesso Exclusivo Administrador SRE (ADMIN_SRE)
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Central de Ingestão de Matrizes Globais
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed">
              Ambiente mestre para carga e sincronização das tabelas de referência do Estado de Minas Gerais. Atualize arquivos oficiais .xlsx para atualizar regras de matérias e parâmetros previdenciários no banco SQLite central em tempo real.
            </p>
          </div>

          <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md p-4 rounded-[20px] border border-white/10 text-xs">
            <Clock size={20} className="text-blue-400 shrink-0" />
            <div>
              <span className="block font-bold text-gray-200 uppercase text-[10px] tracking-wider">
                Motor SQLite Ativo
              </span>
              <span className="text-emerald-400 font-mono font-semibold">
                PRAGMA journal_mode = WAL
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Grid de 3 Cards de Matrizes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {(["componentes", "inss", "rpps"] as TipoMatriz[]).map((tipo) => {
          const cfg = getMatrizCardConfig(tipo);
          const meta = statusMap[tipo];
          const IconComp = cfg.icon;

          return (
            <div
              key={tipo}
              className="bg-white border border-[#E0E4EC] rounded-[24px] p-6 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between group relative overflow-hidden"
            >
              <div className="space-y-4">
                {/* Header do Card */}
                <div className="flex items-start justify-between">
                  <div className={`p-3.5 rounded-[20px] border ${cfg.accentBg}`}>
                    <IconComp size={26} />
                  </div>
                  <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 border border-gray-200">
                    Sincronização SQLite
                  </span>
                </div>

                {/* Título & Descrição */}
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-[#131314] group-hover:text-blue-600 transition-colors">
                    {cfg.title}
                  </h3>
                  <span className="text-[11px] font-semibold text-blue-600 block uppercase tracking-wider">
                    {cfg.sub}
                  </span>
                  <p className="text-xs text-[#5F6368] leading-relaxed pt-2">
                    {cfg.desc}
                  </p>
                </div>
              </div>

                {/* Status do Último Upload & Indicador de Ingestão Rápida */}
                <div className="pt-5 mt-5 border-t border-[#F1F3F4] space-y-3">
                  {/* Badge de Ingestão Rápida Unificada */}
                  <div className="bg-[#F8F9FA] border border-gray-200 rounded-xl p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Zap size={16} className="text-amber-500 fill-amber-500 animate-pulse shrink-0" />
                      <div>
                        <span className="block text-[9px] font-mono font-bold text-gray-500 uppercase tracking-wider">[ Processamento ]</span>
                        <span className="text-xs font-black text-gray-800 flex items-center gap-1">⚡ Ingestão Rápida</span>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                      Modo Lote
                    </span>
                  </div>

                  <div className="space-y-1 text-xs pt-1">
                    <div className="flex justify-between items-center text-[#70757A] font-mono text-[11px]">
                      <span>Última Sincronização:</span>
                      <strong className="text-[#131314]">
                        {isLoadingStatus ? "Carregando..." : formatDate(meta?.ultimo_upload)}
                      </strong>
                    </div>
                    {meta && (
                      <div className="flex justify-between items-center text-[11px] font-mono text-gray-500">
                        <span>Registros Mapeados:</span>
                        <span className="font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                          {meta.total_registros} itens
                        </span>
                      </div>
                    )}
                    {meta?.nome_arquivo && (
                      <div className="text-[10px] font-mono text-gray-400 truncate pt-0.5">
                        Arquivo: {meta.nome_arquivo}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenModal(tipo)}
                    className={`w-full py-3 px-4 rounded-full font-semibold text-xs flex items-center justify-center gap-2 shadow-xs transition-all duration-200 cursor-pointer active:scale-95 ${cfg.buttonColor}`}
                  >
                    <Upload size={16} />
                    <span>[📥 Atualizar .xlsx]</span>
                  </button>
                </div>
            </div>
          );
        })}
      </div>

      {/* Seção Interativa de Teste do Motor de Cálculo Previdenciário */}
      <div className="bg-white border border-[#E0E4EC] rounded-[28px] p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-[#F1F3F4] pb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-100">
              <Calculator size={22} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#131314]">
                Simulador de Desconto Previdenciário (Lookup de Faixas)
              </h3>
              <p className="text-xs text-[#5F6368]">
                Consumo contextual das tabelas <code className="bg-gray-100 px-1 py-0.5 rounded font-mono text-[11px]">calculadora_faixas_inss</code> e <code className="bg-gray-100 px-1 py-0.5 rounded font-mono text-[11px]">calculadora_faixas_rpps</code> atualizadas.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSimularCalculo}
            disabled={isSimulating}
            className="px-5 py-2.5 rounded-full bg-[#1A73E8] hover:bg-[#1557B0] text-white font-semibold text-xs flex items-center gap-2 cursor-pointer shadow-xs active:scale-95 transition-all"
          >
            {isSimulating ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            <span>Testar Cálculo no Banco SQLite</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#3C4043] uppercase tracking-wider block">
              Salário Base / Bruto (R$):
            </label>
            <input
              type="number"
              step="0.01"
              value={salarioSimulado}
              onChange={(e) => setSalarioSimulado(Number(e.target.value))}
              className="w-full bg-[#F8F9FA] border border-[#DADCE0] rounded-xl p-3 text-sm font-mono font-bold text-[#131314] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#3C4043] uppercase tracking-wider block">
              Regime Previdenciário:
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#F8F9FA] border border-[#DADCE0] rounded-xl">
              <button
                type="button"
                onClick={() => setRegimeSimulado("INSS")}
                className={`py-2 text-xs font-bold rounded-lg transition-all ${
                  regimeSimulado === "INSS" ? "bg-amber-600 text-white shadow-xs" : "text-gray-600 hover:bg-gray-200"
                }`}
              >
                INSS (RGPS)
              </button>
              <button
                type="button"
                onClick={() => setRegimeSimulado("RPPS")}
                className={`py-2 text-xs font-bold rounded-lg transition-all ${
                  regimeSimulado === "RPPS" ? "bg-purple-600 text-white shadow-xs" : "text-gray-600 hover:bg-gray-200"
                }`}
              >
                RPPS (MG)
              </button>
            </div>
          </div>

          <div className="bg-[#F8F9FA] p-3.5 rounded-2xl border border-[#DADCE0] space-y-1">
            <span className="text-[10px] uppercase font-bold text-gray-500 block">
              Alíquota Efetiva do Servidor:
            </span>
            <span className="text-xl font-mono font-extrabold text-[#1A73E8]">
              {resultadoSimulacao ? `${resultadoSimulacao.aliquotaEfetiva}%` : "—"}
            </span>
          </div>
        </div>

        {/* Detalhamento das Faixas Aplicadas */}
        {resultadoSimulacao && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-5 bg-gradient-to-br from-[#F8F9FA] to-[#E8F0FE]/40 border border-[#DADCE0] rounded-2xl space-y-4"
          >
            <div className="flex justify-between items-center border-b border-gray-200 pb-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#131314]">
                <CheckCircle2 size={18} className="text-emerald-600" />
                <span>Resultado do Desconto Calculado via SQLite ({resultadoSimulacao.regime}):</span>
              </div>
              <span className="text-lg font-mono font-black text-emerald-700 bg-emerald-100/80 px-3 py-1 rounded-full border border-emerald-200">
                Desconto Total: R$ {resultadoSimulacao.descontoTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {resultadoSimulacao.detalhamentoPorFaixa?.map((item: any, idx: number) => (
                <div key={idx} className="bg-white p-3 rounded-xl border border-gray-200 shadow-2xs space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    Faixa {item.faixa} ({item.aliquota}%)
                  </span>
                  <div className="text-xs font-mono font-semibold text-gray-700">
                    Base: R$ {item.baseCalculoFaixa.toFixed(2)}
                  </div>
                  <div className="text-xs font-mono font-bold text-[#1A73E8]">
                    Parcial: R$ {item.valorFaixa.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>

      {/* Modal de Upload de Matriz (.xlsx) */}
      {selectedMatrizModal && (
        <AnimatePresence>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="relative w-full max-w-xl bg-white border border-[#E0E4EC] shadow-2xl rounded-[28px] overflow-hidden text-[#131314]"
            >
              {/* Header do Modal */}
              <div className="flex items-center justify-between p-6 border-b border-[#F1F3F4] bg-[#F8F9FA]/60">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-[#E8F0FE] text-[#1A73E8] rounded-2xl">
                    <FileSpreadsheet size={24} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#70757A] flex items-center gap-1">
                        <Sparkles size={12} className="text-amber-500" />
                        Administrador Regional da SRE (ADMIN_SRE)
                      </span>
                      <span className="text-[9px] font-mono font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                        ⚡ Ingestão Rápida
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-[#131314]">
                      Atualizar {getMatrizCardConfig(selectedMatrizModal).title}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="p-2 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Conteúdo */}
              <div className="p-6 space-y-6">
                <p className="text-xs text-[#5F6368] leading-relaxed">
                  Selecione ou solte uma ou <strong className="text-[#131314]">várias planilhas (.xlsx / .xls)</strong> com os componentes curriculares de 2026. O sistema lerá todas as abas e consolidará os registros automaticamente no banco SQLite central.
                </p>

                {/* Hidden input for multi-file selection */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls"
                  multiple
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      handleAddFiles(e.target.files);
                      e.target.value = "";
                    }
                  }}
                  className="hidden"
                />

                {/* Dropzone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`relative border-2 border-dashed rounded-[24px] p-6 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-2 ${
                    isDragging
                      ? "border-[#1A73E8] bg-[#E8F0FE]/40 scale-[0.99]"
                      : selectedFiles.length > 0
                      ? "border-emerald-500 bg-emerald-50/20"
                      : "border-[#DADCE0] hover:border-[#1A73E8] bg-[#F8F9FA]/40 hover:bg-[#F0F4F9]"
                  }`}
                >
                  <div className="p-3 bg-[#E8F0FE] text-[#1A73E8] rounded-full">
                    <Upload size={24} />
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-[#131314] block">
                      Arraste e solte uma ou várias planilhas (.xlsx) aqui
                    </span>
                    <span className="text-[11px] text-[#70757A] block">
                      ou clique para selecionar vários arquivos do computador
                    </span>
                  </div>
                </div>

                {/* Lista de Arquivos Selecionados */}
                {selectedFiles.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-xs px-1">
                      <span className="font-bold text-gray-700 flex items-center gap-1.5">
                        <Files size={15} className="text-[#1A73E8]" />
                        <span>Planilhas Anexadas ({selectedFiles.length}):</span>
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="text-[#1A73E8] hover:underline font-semibold flex items-center gap-1 text-[11px]"
                        >
                          <Plus size={13} />
                          Adicionar Mais Planilhas
                        </button>
                        <button
                          type="button"
                          onClick={handleClearFiles}
                          className="text-red-600 hover:underline font-medium text-[11px]"
                        >
                          Limpar Todas
                        </button>
                      </div>
                    </div>

                    <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                      {selectedFiles.map((f, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2.5 bg-[#F8F9FA] border border-[#DADCE0] rounded-xl text-xs hover:border-[#1A73E8] transition-all"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 pr-2">
                            <div className="p-1.5 bg-emerald-100 text-emerald-800 rounded-lg shrink-0">
                              <FileSpreadsheet size={16} />
                            </div>
                            <div className="truncate">
                              <span className="font-semibold text-gray-800 block truncate">{f.name}</span>
                              <span className="text-[10px] text-gray-500 font-mono">
                                {(f.size / 1024).toFixed(1)} KB
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveFile(idx)}
                            className="p-1 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                            title="Remover este arquivo"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="text-[11px] text-gray-500 font-mono text-right px-1">
                      Tamanho total: {(selectedFiles.reduce((acc, f) => acc + f.size, 0) / 1024).toFixed(1)} KB
                    </div>
                  </div>
                )}

                {/* Progress bar */}
                {isUploading && (
                  <div className="space-y-2 animate-fadeIn">
                    <div className="flex justify-between items-center text-xs font-medium text-[#3C4043]">
                      <span className="flex items-center gap-1.5">
                        <Loader2 size={14} className="animate-spin text-[#1A73E8]" />
                        Processando {selectedFiles.length} planilha(s) e abas no SQLite...
                      </span>
                      <span className="font-mono text-[#1A73E8] font-bold">{progress}%</span>
                    </div>
                    <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-[#1A73E8] h-full transition-all duration-300 ease-out rounded-full"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Mensagem de Sucesso */}
                {successMsg && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 bg-emerald-50 border border-emerald-200 rounded-[20px] text-emerald-900 flex items-start gap-3 shadow-xs"
                  >
                    <CheckCircle2 size={22} className="text-emerald-600 shrink-0 mt-0.5" />
                    <div className="space-y-1 text-xs">
                      <span className="font-bold text-sm text-emerald-800 block">
                        {successMsg}
                      </span>
                      {stats && (
                        <p className="text-emerald-700">
                          Total de registros/componentes cadastrados no banco SQLite: <strong className="font-bold">{stats.total}</strong> itens.
                        </p>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* Mensagem de Erro */}
                {errorMsg && (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-[20px] text-red-800 flex items-start gap-3 text-xs">
                    <AlertCircle size={20} className="text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">Erro na Ingestão:</span>
                      <span>{errorMsg}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Rodapé */}
              <div className="p-6 border-t border-[#F1F3F4] bg-[#F8F9FA]/40 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-5 py-2.5 rounded-full text-xs font-semibold text-[#5F6368] hover:bg-gray-100 transition-colors"
                >
                  {successMsg ? "Concluir" : "Cancelar"}
                </button>

                {!successMsg && (
                  <button
                    type="button"
                    onClick={handleUpload}
                    disabled={selectedFiles.length === 0 || isUploading}
                    className={`px-6 py-2.5 rounded-full text-xs font-semibold flex items-center gap-2 transition-all shadow-xs ${
                      selectedFiles.length === 0 || isUploading
                        ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                        : "bg-[#1A73E8] hover:bg-[#1557B0] text-white cursor-pointer active:scale-95"
                    }`}
                  >
                    {isUploading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Sincronizando {selectedFiles.length} Planilhas...
                      </>
                    ) : (
                      <>
                        <Upload size={16} />
                        Sincronizar {selectedFiles.length > 1 ? `${selectedFiles.length} Planilhas` : "Planilha"}
                      </>
                    )}
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        </AnimatePresence>
      )}
    </div>
  );
};

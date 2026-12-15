import React, { useState, useEffect } from "react";
import Markdown from "react-markdown";
import { HelpCenter } from "./HelpCenter.js";
import { 
  X, 
  BookOpen, 
  Search, 
  Printer, 
  FileText, 
  Shield, 
  Building, 
  UserCheck, 
  Layers, 
  ChevronRight, 
  Download,
  ArrowLeft,
  Users,
  CheckCircle2,
  Lock,
  ShieldAlert,
  Sparkles,
  Award,
  HelpCircle
} from "lucide-react";

export interface ManualsModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultDoc?: string;
  user?: any;
  token?: string;
}

export interface ManualDocItem {
  id: string;
  filename: string;
  title: string;
  subtitle: string;
  targetAudience: string;
  profileLevel: "ESCOLA" | "REGIONAL" | "CENTRAL";
  profileLabel: string;
  profileBadgeColor: string;
  requiredMinLevel: "ESCOLA" | "TAXADOR" | "ADMIN_SRE";
  iconEmoji: string;
  category: "manuais" | "tecnico";
  featured?: boolean;
}

// Matriz Hierárquica Mestra de Manuais do Sistema SEE-MG
export const ALL_MANUALS: ManualDocItem[] = [
  {
    id: "manual-emissor-diretor-local",
    filename: "manual-emissor-diretor-local.md",
    title: "Manual do Usuário: Escola (Secretário e Diretor)",
    subtitle: "Orientações completas para Unidades Escolares da Rede Estadual de Ensino",
    targetAudience: "Diretores de Escola e Secretários Escolares",
    profileLevel: "ESCOLA",
    profileLabel: "Nível 3 • Unidade Escolar (Secretário e Diretor)",
    profileBadgeColor: "bg-emerald-100 text-emerald-800 border-emerald-300",
    requiredMinLevel: "ESCOLA",
    iconEmoji: "🏫",
    category: "manuais",
    featured: true
  },
  {
    id: "manual-taxador-regional-sre",
    filename: "manual-taxador-regional-sre.md",
    title: "Manual do Usuário: Taxador SRE (Auditoria e Homologação)",
    subtitle: "Guia operacional de auditoria, cálculo previdenciário e chancela regional",
    targetAudience: "Taxadores Regionais e Analistas de RH Previdenciário das SREs",
    profileLevel: "REGIONAL",
    profileLabel: "Nível 2 • Superintendência Regional (Taxador SRE)",
    profileBadgeColor: "bg-amber-100 text-amber-800 border-amber-300",
    requiredMinLevel: "TAXADOR",
    iconEmoji: "🏢",
    category: "manuais",
    featured: true
  },
  {
    id: "manual-admin-central-sre",
    filename: "manual-admin-central-sre.md",
    title: "Manual do Usuário: Administrador Regional SRE (Cockpit em Cascata e Matrizes Globais)",
    subtitle: "Gestão regional em cascata, liberação de prazos temporais e governança SEE-MG",
    targetAudience: "Administradores Regionais das SREs",
    profileLevel: "CENTRAL",
    profileLabel: "Nível 1 • Administrador Regional SRE (ADMIN_SRE)",
    profileBadgeColor: "bg-indigo-100 text-indigo-800 border-indigo-300",
    requiredMinLevel: "ADMIN_SRE",
    iconEmoji: "🛡️",
    category: "manuais",
    featured: true
  },
  {
    id: "manual-passo-a-passo-operacional",
    filename: "manual-passo-a-passo-operacional.md",
    title: "Passo a Passo Operacional Geral",
    subtitle: "Fluxo unificado de conferência, tramitação e auditoria de pendências entre Escola e SRE",
    targetAudience: "Equipes Técnicas das SREs",
    profileLevel: "REGIONAL",
    profileLabel: "Nível 2 • Taxador SRE / Admin SRE",
    profileBadgeColor: "bg-purple-100 text-purple-800 border-purple-300",
    requiredMinLevel: "TAXADOR",
    iconEmoji: "📋",
    category: "manuais"
  },
  {
    id: "manual-do-sistema",
    filename: "manual-do-sistema.md",
    title: "Manual Oficial do Sistema Unificado",
    subtitle: "Visão geral do ecossistema de guias de previdência e módulos operacionais",
    targetAudience: "Taxadores Regionais e Administradores SRE",
    profileLevel: "REGIONAL",
    profileLabel: "Nível 2 • Superintendência Regional SRE",
    profileBadgeColor: "bg-blue-100 text-blue-800 border-blue-300",
    requiredMinLevel: "TAXADOR",
    iconEmoji: "📖",
    category: "manuais"
  },
  {
    id: "perfis-e-permissoes",
    filename: "perfis-e-permissoes.md",
    title: "Matriz de Perfis e Permissões (RBAC)",
    subtitle: "Detalhamento de controle de acesso, 4 perfis oficiais e isolamento Multi-Tenant",
    targetAudience: "Auditores de Segurança da Informação e Administradores SRE",
    profileLevel: "CENTRAL",
    profileLabel: "Nível 1 • Governança e Segurança",
    profileBadgeColor: "bg-rose-100 text-rose-800 border-rose-300",
    requiredMinLevel: "ADMIN_SRE",
    iconEmoji: "🔒",
    category: "tecnico"
  },
  {
    id: "arquitetura",
    filename: "arquitetura.md",
    title: "Arquitetura e Segurança de Dados",
    subtitle: "Especificações técnicas de infraestrutura SQLite WAL, Criptografia e Tokens JWT",
    targetAudience: "Engenheiros de Sistemas e Administradores SRE",
    profileLevel: "CENTRAL",
    profileLabel: "Nível 1 • Infraestrutura Técnica",
    profileBadgeColor: "bg-slate-100 text-slate-800 border-slate-300",
    requiredMinLevel: "ADMIN_SRE",
    iconEmoji: "⚙️",
    category: "tecnico"
  }
];

export const ManualsModal: React.FC<ManualsModalProps> = ({
  isOpen,
  onClose,
  defaultDoc = "",
  user,
  token
}) => {
  const [viewMode, setViewMode] = useState<"HELP_CENTER" | "GRID" | "READER">("HELP_CENTER");
  const [selectedDocFilename, setSelectedDocFilename] = useState<string>("");
  const [docContent, setDocContent] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [searchGridTerm, setSearchGridTerm] = useState<string>("");
  const [searchSidebarTerm, setSearchSidebarTerm] = useState<string>("");
  const [accessDeniedError, setAccessDeniedError] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState<string | null>(null);

  // Determinar dinamicamente a role ativa no JWT/User
  const rawRole = String(user?.role || "SECRETARIO").toUpperCase();

  const isAdminSre = !!(
    user?.is_super_admin ||
    rawRole === "ADMIN_SRE" ||
    user?.perfil === "ADMIN_SRE"
  );

  const isTaxador = isAdminSre || (
    rawRole === "TAXADOR" ||
    user?.perfil === "TAXADOR"
  );

  // Aplicar a Matriz de Visibilidade RBAC Estrita
  const manuaisFiltrados = ALL_MANUALS.filter(manual => {
    // 1. ADMIN_SRE: Passe Livre (Todos os manuais)
    if (isAdminSre) {
      return true;
    }

    // 2. TAXADOR: Escola + Taxador SRE (Oculta Admin SRE)
    if (isTaxador) {
      return manual.requiredMinLevel === "ESCOLA" || manual.requiredMinLevel === "TAXADOR";
    }

    // 3. SECRETARIO ou DIRETOR (Nível Unidade Escolar): Estritamente Manual do Usuário Escola
    return manual.requiredMinLevel === "ESCOLA";
  });

  useEffect(() => {
    if (isOpen) {
      if (defaultDoc && defaultDoc.endsWith(".md")) {
        const found = ALL_MANUALS.find(m => m.filename === defaultDoc || m.id === defaultDoc);
        if (found) {
          // Verificar se o usuário possui permissão para abrir o defaultDoc direto
          const isAllowed = manuaisFiltrados.some(m => m.filename === found.filename);
          if (isAllowed) {
            setSelectedDocFilename(found.filename);
            setViewMode("READER");
          } else {
            setViewMode("HELP_CENTER");
          }
        } else {
          setViewMode("HELP_CENTER");
        }
      } else {
        setViewMode("HELP_CENTER");
      }
    } else {
      setAccessDeniedError(null);
    }
  }, [isOpen, defaultDoc]);

  useEffect(() => {
    if (!isOpen || !selectedDocFilename || viewMode !== "READER") return;

    const fetchDoc = async () => {
      setLoading(true);
      setAccessDeniedError(null);
      try {
        const authToken = token || user?.token || localStorage.getItem("token") || "";
        const res = await fetch(`/api/docs/${selectedDocFilename}`, {
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
        });

        if (res.ok) {
          const text = await res.text();
          setDocContent(text);
        } else if (res.status === 403) {
          const errData = await res.json().catch(() => ({}));
          setAccessDeniedError(errData.error || "Acesso Negado (HTTP 403): Seu perfil não possui autorização para visualizar este manual.");
          setDocContent("");
        } else {
          setDocContent("# Erro de Carregamento\n\nNão foi possível carregar o documento solicitado.");
        }
      } catch (err) {
        setDocContent("# Erro de Conexão\n\nOcorreu uma falha ao comunicar com o servidor para buscar o manual.");
      } finally {
        setLoading(false);
      }
    };

    fetchDoc();
  }, [selectedDocFilename, isOpen, viewMode, token, user]);

  if (!isOpen) return null;

  const handleOpenManual = (filename: string) => {
    setSelectedDocFilename(filename);
    setViewMode("READER");
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    if (!docContent) return;
    const blob = new Blob([docContent], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = selectedDocFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const formatInline = (text: string) => {
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code style="background: #f1f5f9; color: #1e40af; padding: 1px 4px; border-radius: 3px; font-family: monospace; font-size: 10px;">$1</code>');
  };

  const formatMarkdownToHtml = (md: string) => {
    if (!md) return "";
    let lines = md.split("\n");
    let htmlOutput = "";
    let inList = false;
    let inTable = false;

    for (let line of lines) {
      let trimmed = line.trim();

      if (inList && !trimmed.startsWith("- ")) {
        htmlOutput += "</ul>";
        inList = false;
      }

      if (trimmed.startsWith("# ")) {
        htmlOutput += `<h1 style="font-size: 18px; font-weight: 800; color: #0f172a; margin-top: 20px; margin-bottom: 10px; border-bottom: 2px solid #2563eb; padding-bottom: 6px;">${formatInline(trimmed.substring(2))}</h1>`;
      } else if (trimmed.startsWith("## ")) {
        htmlOutput += `<h2 style="font-size: 15px; font-weight: 700; color: #1e3a8a; margin-top: 16px; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">${formatInline(trimmed.substring(3))}</h2>`;
      } else if (trimmed.startsWith("### ")) {
        htmlOutput += `<h3 style="font-size: 13px; font-weight: 700; color: #1e293b; margin-top: 12px; margin-bottom: 6px;">${formatInline(trimmed.substring(4))}</h3>`;
      } else if (trimmed.startsWith("- ")) {
        if (!inList) {
          htmlOutput += '<ul style="margin: 8px 0; padding-left: 20px;">';
          inList = true;
        }
        htmlOutput += `<li style="margin-bottom: 4px; font-size: 11px; color: #334155;">${formatInline(trimmed.substring(2))}</li>`;
      } else if (trimmed.startsWith("|")) {
        if (!inTable) {
          htmlOutput += '<table style="width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 10px; border: 1px solid #cbd5e1;">';
          inTable = true;
        }
        if (trimmed.includes("---")) continue;

        let cells = trimmed.split("|").filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
        let isHeader = !htmlOutput.includes("</td>");
        let cellTag = isHeader ? "th" : "td";
        let style = isHeader
          ? "background: #f1f5f9; font-weight: bold; padding: 6px 8px; border: 1px solid #cbd5e1; text-align: left; color: #0f172a;"
          : "padding: 6px 8px; border: 1px solid #cbd5e1; color: #334155;";

        htmlOutput += "<tr>";
        for (let cell of cells) {
          htmlOutput += `<${cellTag} style="${style}">${formatInline(cell.trim())}</${cellTag}>`;
        }
        htmlOutput += "</tr>";
      } else if (trimmed === "") {
        if (inTable) {
          htmlOutput += "</table>";
          inTable = false;
        }
        htmlOutput += '<div style="height: 6px;"></div>';
      } else {
        if (inTable) {
          htmlOutput += "</table>";
          inTable = false;
        }
        htmlOutput += `<p style="margin: 4px 0 8px 0; font-size: 11px; line-height: 1.5; color: #334155;">${formatInline(trimmed)}</p>`;
      }
    }

    if (inList) htmlOutput += "</ul>";
    if (inTable) htmlOutput += "</table>";

    return htmlOutput;
  };

  const handleDownloadPdf = async (filenameTarget?: string) => {
    const targetFilename = filenameTarget || selectedDocFilename;
    if (!targetFilename) return;

    setDownloadingPdf(targetFilename);
    try {
      const manualInfo = ALL_MANUALS.find(m => m.filename === targetFilename) || ALL_MANUALS[0];
      const authToken = token || user?.token || localStorage.getItem("token") || "";

      let textContent = targetFilename === selectedDocFilename ? docContent : "";
      if (!textContent) {
        const res = await fetch(`/api/docs/${targetFilename}`, {
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
        });
        if (!res.ok) {
          alert("Não foi possível carregar o manual para conversão em PDF (Permissão negada ou arquivo ausente).");
          setDownloadingPdf(null);
          return;
        }
        textContent = await res.text();
      }

      const container = document.createElement("div");
      container.style.position = "absolute";
      container.style.left = "-9999px";
      container.style.top = "-9999px";
      container.style.width = "780px";
      container.style.padding = "32px";
      container.style.backgroundColor = "#ffffff";
      container.style.fontFamily = "'Helvetica Neue', Arial, sans-serif";
      container.style.color = "#0f172a";

      const formattedBody = formatMarkdownToHtml(textContent);

      container.innerHTML = `
        <div style="border-bottom: 3px solid #1e3a8a; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end;">
          <div>
            <div style="font-size: 10px; font-weight: 800; color: #1e3a8a; text-transform: uppercase; letter-spacing: 1px;">
              GOVERNO DO ESTADO DE MINAS GERAIS
            </div>
            <div style="font-size: 15px; font-weight: 900; color: #0f172a; margin-top: 2px;">
              SECRETARIA DE ESTADO DE EDUCAÇÃO - SEE/MG
            </div>
            <div style="font-size: 10px; color: #64748b; margin-top: 2px;">
              Sistema Unificado de Guias de Previdência • Documentação Oficial de Operação
            </div>
          </div>
          <div style="text-align: right;">
            <span style="display: inline-block; background-color: #dbeafe; color: #1e40af; border: 1px solid #bfdbfe; font-size: 9px; font-weight: bold; padding: 3px 8px; border-radius: 9999px;">
              HOMOLOGADO SEE-MG
            </span>
            <div style="font-size: 8px; color: #94a3b8; margin-top: 4px;">
              Emissão: ${new Date().toLocaleDateString('pt-BR')} ${new Date().toLocaleTimeString('pt-BR')}
            </div>
          </div>
        </div>

        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin-bottom: 20px;">
          <h1 style="font-size: 18px; font-weight: 900; color: #0f172a; margin: 0 0 6px 0;">
            ${manualInfo.title}
          </h1>
          <p style="font-size: 11px; color: #475569; margin: 0 0 10px 0;">
            ${manualInfo.subtitle}
          </p>
          <div style="display: flex; gap: 16px; font-size: 10px; color: #334155; border-top: 1px solid #cbd5e1; padding-top: 8px;">
            <div><strong>Público-Alvo:</strong> ${manualInfo.targetAudience}</div>
            <div><strong>Matriz RBAC:</strong> ${manualInfo.profileLabel}</div>
          </div>
        </div>

        <div style="font-size: 11px; line-height: 1.6; color: #1e293b;">
          ${formattedBody}
        </div>

        <div style="margin-top: 36px; border-top: 1px solid #e2e8f0; padding-top: 10px; display: flex; justify-content: space-between; font-size: 8px; color: #94a3b8;">
          <div>GOVERNO DE MINAS GERAIS — Secretaria de Estado de Educação</div>
          <div>Documento Oficial Autêntico • Baixado por Servidor Autenticado</div>
        </div>
      `;

      document.body.appendChild(container);

      const html2pdfModule = await import("html2pdf.js");
      const html2pdfFunc = (html2pdfModule.default || html2pdfModule) as any;

      const opt = {
        margin: [10, 10, 10, 10],
        filename: `${targetFilename.replace('.md', '')}_SEE-MG.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

      await html2pdfFunc().set(opt).from(container).save();
      document.body.removeChild(container);
    } catch (err) {
      console.error("[PDF_CONVERT_ERROR]", err);
      alert("Erro ao converter e baixar o manual em PDF. Tente novamente.");
    } finally {
      setDownloadingPdf(null);
    }
  };

  const activeDocInfo = ALL_MANUALS.find(d => d.filename === selectedDocFilename) || ALL_MANUALS[0];

  const filteredGridDocs = manuaisFiltrados.filter(d =>
    d.title.toLowerCase().includes(searchGridTerm.toLowerCase()) ||
    d.subtitle.toLowerCase().includes(searchGridTerm.toLowerCase()) ||
    d.targetAudience.toLowerCase().includes(searchGridTerm.toLowerCase())
  );

  const filteredSidebarDocs = manuaisFiltrados.filter(d =>
    d.title.toLowerCase().includes(searchSidebarTerm.toLowerCase()) ||
    d.subtitle.toLowerCase().includes(searchSidebarTerm.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-900/75 backdrop-blur-xs p-3 md:p-6 font-sans animate-fadeIn">
      <div className="bg-white rounded-[28px] shadow-2xl w-full max-w-7xl h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        
        {/* Top Header Bar */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-600/30 text-blue-400 rounded-2xl border border-blue-500/30 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold tracking-tight text-white">
                  Módulo Central de Manuais do Usuário
                </h3>
                <span className="text-[10px] font-mono bg-blue-500/20 text-blue-300 border border-blue-400/30 px-2.5 py-0.5 rounded-full uppercase font-bold">
                  SEE-MG
                </span>
              </div>
              <p className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                <span>Controle de Acesso por Matriz RBAC</span>
                <span className="text-slate-600">•</span>
                <span className="text-emerald-400 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Perfil Ativo: {
                    isAdminSre ? "ADMINISTRADOR SRE (Passe Livre)" :
                    isTaxador ? "TAXADOR SRE" :
                    "SECRETÁRIO / DIRETOR (Escola)"
                  }
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {viewMode !== "READER" && (
              <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded-xl border border-slate-700/80 mr-2">
                <button
                  onClick={() => setViewMode("HELP_CENTER")}
                  type="button"
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    viewMode === "HELP_CENTER"
                      ? "bg-[#18375B] text-white shadow-xs"
                      : "text-slate-300 hover:text-white hover:bg-slate-700/50"
                  }`}
                >
                  <Sparkles size={14} className="text-amber-400" />
                  <span>Central de Ajuda & Busca</span>
                </button>

                <button
                  onClick={() => setViewMode("GRID")}
                  type="button"
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    viewMode === "GRID"
                      ? "bg-[#18375B] text-white shadow-xs"
                      : "text-slate-300 hover:text-white hover:bg-slate-700/50"
                  }`}
                >
                  <BookOpen size={14} />
                  <span>Catálogo de Manuais</span>
                </button>
              </div>
            )}

            {viewMode === "READER" && (
              <>
                <button
                  onClick={() => setViewMode("HELP_CENTER")}
                  type="button"
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#18375B] hover:bg-[#10243e] text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer mr-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Voltar à Central de Ajuda</span>
                </button>

                <button
                  onClick={() => handleDownloadPdf(selectedDocFilename)}
                  disabled={!!downloadingPdf}
                  type="button"
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer mr-1 disabled:opacity-50"
                  title="Baixar Manual em PDF com Formatação Institucional SEE-MG"
                >
                  {downloadingPdf === selectedDocFilename ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Gerando PDF...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5 text-white" />
                      <span>Baixar PDF</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handlePrint}
                  type="button"
                  className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-semibold transition-colors border border-slate-700 cursor-pointer"
                  title="Imprimir Manual"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir</span>
                </button>

                <button
                  onClick={handleDownload}
                  type="button"
                  className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-semibold transition-colors border border-slate-700 cursor-pointer"
                  title="Baixar Texto Original (.md)"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>(.md)</span>
                </button>
              </>
            )}

            <button
              onClick={onClose}
              type="button"
              className="p-2 bg-slate-800 hover:bg-red-600 text-slate-300 hover:text-white rounded-xl transition-colors cursor-pointer ml-2"
              title="Fechar Central de Manuais"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Main Content Container */}
        {viewMode === "HELP_CENTER" ? (
          <div className="flex-1 overflow-y-auto bg-[#F0F4F9] p-4 md:p-6">
            <HelpCenter
              user={user}
              token={token}
              onOpenManual={handleOpenManual}
            />
          </div>
        ) : viewMode === "GRID" ? (
          /* ======================================================== */
          /* MODE 1: GRID DE CARTÕES (MÓDULO CENTRAL DE MANUAIS UI)  */
          /* ======================================================== */
          <div className="flex-1 overflow-y-auto bg-[#F0F4F9] p-6 md:p-8">
            
            {/* Header Banner */}
            <div className="max-w-7xl mx-auto mb-8 bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-[24px] p-6 text-white shadow-md relative overflow-hidden border border-blue-800/50">
              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-semibold mb-3">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Matriz Estrita de Visibilidade de Documentação</span>
                  </div>
                  <h2 className="text-xl md:text-2xl font-black tracking-tight text-white">
                    Central Oficial de Documentação Técnica
                  </h2>
                  <p className="text-xs md:text-sm text-blue-100/80 mt-1 max-w-3xl leading-relaxed">
                    Exibição personalizada conforme o perfil hierárquico ativo. Selecione um manual abaixo para consultar o guia oficial completo, orientações operacionais e regras de homologação.
                  </p>
                </div>

                <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15 shrink-0 text-right md:text-left">
                  <div className="text-[11px] font-mono text-blue-200 uppercase tracking-wider">
                    Manuais Autorizados
                  </div>
                  <div className="text-2xl font-extrabold text-white mt-0.5">
                    {manuaisFiltrados.length} <span className="text-xs font-normal text-blue-200">/ {ALL_MANUALS.length} disponíveis</span>
                  </div>
                  <div className="text-[10px] text-emerald-300 font-semibold mt-1">
                    ✓ Filtragem RBAC em Tempo Real
                  </div>
                </div>
              </div>
            </div>

            {/* Filter Search Input Bar */}
            <div className="max-w-7xl mx-auto mb-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="relative w-full sm:w-96">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Pesquisar manual por título ou público-alvo..."
                  value={searchGridTerm}
                  onChange={(e) => setSearchGridTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-full text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 shadow-xs transition-all"
                />
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500 bg-white px-4 py-2 rounded-full border border-slate-200 shadow-xs">
                <Shield className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Nível de Acesso:</span>
                <strong className="text-slate-800">
                  {isAdminSre ? "Nível 1 (Administrador Regional SRE)" : isTaxador ? "Nível 2 (Taxador SRE)" : "Nível 3 (Unidade Escolar)"}
                </strong>
              </div>
            </div>

            {/* CARDS GRID CONTAINER */}
            <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredGridDocs.map((manual) => (
                <div
                  key={manual.id}
                  className="bg-white rounded-[24px] border border-slate-200/90 shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between p-6 group relative overflow-hidden"
                >
                  {/* Top Header Card */}
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform">
                        {manual.iconEmoji}
                      </div>

                      <span className={`text-[10px] font-bold px-3 py-1 rounded-full border ${manual.profileBadgeColor} shadow-2xs`}>
                        {manual.profileLabel}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-700 transition-colors leading-snug mb-2">
                      {manual.title}
                    </h3>

                    <p className="text-xs text-slate-600 leading-relaxed mb-4">
                      {manual.subtitle}
                    </p>

                    {/* Público-Alvo Box */}
                    <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100 mb-5">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 mb-1">
                        <Users className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>Público-Alvo Competente:</span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-tight">
                        {manual.targetAudience}
                      </p>
                    </div>
                  </div>

                  {/* Card Action Footer */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between mt-2 gap-2">
                    <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full font-semibold border border-emerald-200/60 shrink-0">
                      Homologado SEE-MG
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleDownloadPdf(manual.filename)}
                        disabled={downloadingPdf === manual.filename}
                        type="button"
                        className="rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs px-3 py-2 border border-emerald-300 transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title="Baixar Manual Direto em PDF"
                      >
                        {downloadingPdf === manual.filename ? (
                          <div className="w-3.5 h-3.5 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5 text-emerald-700" />
                        )}
                        <span>PDF</span>
                      </button>

                      <button
                        onClick={() => handleOpenManual(manual.filename)}
                        type="button"
                        className="rounded-full bg-[#18375B] hover:bg-[#10243e] text-white font-bold text-xs px-4 py-2 shadow-xs hover:shadow-sm active:scale-95 flex items-center gap-1.5 cursor-pointer transition-all"
                      >
                        <span>📖 Abrir</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {filteredGridDocs.length === 0 && (
              <div className="max-w-md mx-auto text-center py-16 bg-white rounded-[24px] p-8 border border-slate-200 mt-6 shadow-xs">
                <HelpCircle className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                <h4 className="text-base font-bold text-slate-800">Nenhum manual encontrado</h4>
                <p className="text-xs text-slate-500 mt-1">
                  Nenhum manual corresponde ao termo pesquisado para o seu nível de acesso.
                </p>
              </div>
            )}

          </div>
        ) : (
          /* ======================================================== */
          /* MODE 2: READER MODE (LEITURA DO MANUAL EM MARKDOWN)      */
          /* ======================================================== */
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden bg-slate-50">
            
            {/* Sidebar Navigation */}
            <div className="w-full md:w-80 bg-white border-r border-slate-200 flex flex-col shrink-0 overflow-hidden">
              <div className="p-3.5 border-b border-slate-100 bg-slate-50/50">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Filtrar manuais autorizados..."
                    value={searchSidebarTerm}
                    onChange={(e) => setSearchSidebarTerm(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                <div className="px-2 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                  Manuais Autorizados ({manuaisFiltrados.length})
                </div>

                {filteredSidebarDocs.map((doc) => {
                  const isActive = doc.filename === selectedDocFilename;
                  return (
                    <button
                      key={doc.id}
                      onClick={() => setSelectedDocFilename(doc.filename)}
                      type="button"
                      className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer flex items-start gap-2.5 ${
                        isActive
                          ? "bg-blue-50 border border-blue-200 shadow-xs"
                          : "hover:bg-slate-100/80 border border-transparent"
                      }`}
                    >
                      <div className="text-xl shrink-0 mt-0.5">
                        {doc.iconEmoji}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className={`text-xs font-bold leading-snug truncate ${
                          isActive ? "text-blue-900 font-extrabold" : "text-slate-700"
                        }`}>
                          {doc.title}
                        </h4>
                        <p className="text-[10.5px] text-slate-500 line-clamp-2 mt-0.5 leading-tight">
                          {doc.subtitle}
                        </p>
                      </div>
                      {isActive && (
                        <ChevronRight className="w-4 h-4 text-blue-600 shrink-0 self-center" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Markdown Reader Body */}
            <div className="flex-1 flex flex-col bg-white overflow-hidden">
              
              {/* Active Document Top Subheader */}
              <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">{activeDocInfo?.iconEmoji || "📖"}</span>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 leading-tight">
                      {activeDocInfo?.title || selectedDocFilename}
                    </h4>
                    <p className="text-[10px] text-slate-500">
                      Arquivo: <code className="text-blue-600 font-mono">{selectedDocFilename}</code>
                    </p>
                  </div>
                </div>

                <span className="text-[10px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full font-bold">
                  ✓ Nível {activeDocInfo?.profileLabel || "Autorizado"}
                </span>
              </div>

              {/* Document Text Body */}
              <div className="flex-1 overflow-y-auto p-6 md:p-10 text-slate-800 leading-relaxed max-w-none">
                {loading ? (
                  <div className="flex flex-col items-center justify-center py-20 text-slate-400 space-y-3">
                    <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
                    <p className="text-xs font-semibold">Carregando documentação com validação de token...</p>
                  </div>
                ) : accessDeniedError ? (
                  /* HTTP 403 Bypass Protection Card */
                  <div className="max-w-2xl mx-auto my-12 bg-red-50 border border-red-200 rounded-[24px] p-8 text-center shadow-sm">
                    <div className="w-14 h-14 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <ShieldAlert className="w-8 h-8" />
                    </div>
                    <h3 className="text-lg font-bold text-red-900 mb-2">
                      Bloqueio de Segurança Back-End (Bypass Protection)
                    </h3>
                    <p className="text-xs text-red-700 leading-relaxed mb-6">
                      {accessDeniedError}
                    </p>
                    <button
                      onClick={() => setViewMode("GRID")}
                      type="button"
                      className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer"
                    >
                      Voltar ao Módulo Central
                    </button>
                  </div>
                ) : (
                  <div className="prose prose-slate max-w-none prose-headings:font-bold prose-h1:text-2xl prose-h1:text-slate-900 prose-h1:border-b prose-h1:border-slate-200 prose-h1:pb-3 prose-h2:text-xl prose-h2:text-slate-800 prose-h2:mt-8 prose-h3:text-lg prose-table:border prose-table:border-slate-200 prose-th:bg-slate-100 prose-th:p-2.5 prose-th:text-xs prose-td:p-2.5 prose-td:border-t prose-td:text-xs prose-code:bg-slate-100 prose-code:text-blue-700 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:before:content-none prose-code:after:content-none font-sans">
                    <Markdown>{docContent}</Markdown>
                  </div>
                )}
              </div>

            </div>

          </div>
        )}

      </div>
    </div>
  );
};

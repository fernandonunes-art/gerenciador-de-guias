import React, { useState, useEffect } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { 
  ArrowLeft, 
  ShieldCheck, 
  Lock, 
  Printer, 
  CheckSquare, 
  Square, 
  UserCheck, 
  Building2, 
  Calendar, 
  RefreshCw, 
  FileCheck2,
  AlertTriangle,
  Clock,
  ShieldAlert
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { GuiaDeQiDocument } from "../components/GuiaDeQiDocument";
import { sanitizeGuiaDataCampo05 } from "../utils/campo05Sanitizer";

export function GuiaConferenciaPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const flowTypeParam = searchParams.get("flowType") || searchParams.get("tipo");
  const navigate = useNavigate();
  const authContext = useAuth();

  // Load user data dynamically from active authentication context or localStorage (JWT)
  const savedUserStr = localStorage.getItem("user");
  const parsedSavedUser = savedUserStr ? JSON.parse(savedUserStr) : null;
  const token = parsedSavedUser?.token || localStorage.getItem("token") || "";

  const currentUser = {
    name: authContext?.usuarioLogado?.nome || parsedSavedUser?.name || parsedSavedUser?.nome || "Secretário Escolar",
    masp: parsedSavedUser?.masp || parsedSavedUser?.masp_sre || "374.078-4",
    email: authContext?.usuarioLogado?.email || parsedSavedUser?.email || "",
    role: parsedSavedUser?.role || "SECRETARIO",
    profile: parsedSavedUser?.profile || parsedSavedUser?.role || "SECRETARIO"
  };

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadItem, setUploadItem] = useState<any | null>(null);
  const [guiaData, setGuiaData] = useState<any | null>(null);

  // Form & Workflow States
  const [isConformityChecked, setIsConformityChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Fetch document data on mount
  useEffect(() => {
    let isMounted = true;
    async function fetchGuia() {
      if (!id) {
        setError("ID da Guia de QI não fornecido.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const queryParams = new URLSearchParams();
        if (token) queryParams.set("token", token);
        if (flowTypeParam) queryParams.set("flowType", flowTypeParam);
        
        const isOcorrReq = flowTypeParam === "OCORRENCIA";
        const endpoint = isOcorrReq ? `/api/ocorrencia/upload-status/${id}` : `/api/upload-status/${id}`;
        const url = `${endpoint}?${queryParams.toString()}`;
        const res = await fetch(url, {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(flowTypeParam ? { "x-flow-type": flowTypeParam } : {})
          }
        });

        const contentType = res.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) {
          throw new Error("Resposta inválida do servidor (esperado JSON). Verifique se você está autenticado.");
        }

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Não foi possível carregar os dados do servidor.");
        }

        if (isMounted) {
          setUploadItem(data);
          if (data.extracted_data) {
            try {
              const parsed = typeof data.extracted_data === "string" 
                ? JSON.parse(data.extracted_data) 
                : data.extracted_data;
              const sanitizedResult = sanitizeGuiaDataCampo05(parsed);
              setGuiaData(sanitizedResult.data);
              if (sanitizedResult.complianceIssues.length > 0) {
                setActionError(
                  `Atenção (Campo 05): ${sanitizedResult.complianceIssues.length} registro(s) requerem conferência de motivo ou vigência antes da tramitação.`
                );
              }
              if (sanitizedResult.data?.signature_emissor?.signed) {
                setIsConformityChecked(true);
              }
            } catch (e) {
              setError("Erro ao analisar a estrutura do documento extraído.");
            }
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err.message || "Erro de conexão ao buscar Guia de QI.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchGuia();
    return () => { isMounted = false; };
  }, [id, token]);

  // Detect guide type (QI or Ocorrência)
  const isOcorrenciaGuia = flowTypeParam === "OCORRENCIA" || uploadItem?.tipo_guia === "OCORRENCIA" || uploadItem?.tipo === "OCORRENCIA" || guiaData?.tipo_guia === "OCORRENCIA" || guiaData?.tipo === "OCORRENCIA" || guiaData?.modulo === "OCORRENCIA";
  const docLabel = isOcorrenciaGuia ? "Guia de Ocorrência" : "Guia de QI";

  // Lock status calculation: Print is allowed when signed by Director or Approved/Concluded by SRE
  const currentStatus = uploadItem?.status || "EM_PREENCHIMENTO";
  const isDirectorSigned = Boolean(
    guiaData?.signature_director?.signed ||
    guiaData?.signature_director?.signer_name ||
    uploadItem?.status === "ASSINADO_DIRETOR" ||
    currentStatus === "ASSINADO_DIRETOR" ||
    currentStatus === "APROVADA" ||
    currentStatus === "CONCLUIDO_E_ASSINADO"
  );
  const isPrintAllowed = currentStatus === "APROVADA" || currentStatus === "CONCLUIDO_E_ASSINADO" || currentStatus === "ASSINADO_DIRETOR" || isDirectorSigned;

  // Unified Signature and Transmission Action
  const handleAssinarETramitar = async () => {
    if (!isConformityChecked) {
      setActionError("Você precisa declarar conformidade e confirmar a revisão visual antes de assinar.");
      return;
    }

    const sanitizedCheck = sanitizeGuiaDataCampo05(guiaData);
    if (sanitizedCheck.complianceIssues.length > 0) {
      const firstIssue = sanitizedCheck.complianceIssues[0];
      setActionError(
        `Bloqueio de Conformidade (Campo 05 - ${firstIssue.nome}): ${firstIssue.issues[0]}`
      );
      return;
    }

    setSubmitting(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      // 1. Generate SHA-256 Hash of document + signer details
      const docPayload = JSON.stringify({
        uploadId: id,
        servidores: guiaData?.servidores || [],
        signerName: currentUser.name,
        signerMasp: currentUser.masp,
        timestamp: new Date().toISOString()
      });

      const msgBuffer = new TextEncoder().encode(docPayload);
      const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const sha256Hash = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");

      // 2. Post Emissor signature
      const sigRes = await fetch(`/api/v1/qi/${id}/assinar-emissor`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          signature_hash: sha256Hash,
          isOcorrencia: isOcorrenciaGuia
        })
      });

      if (!sigRes.ok) {
        const sigErr = await sigRes.json();
        throw new Error(sigErr.error || "Erro ao registrar a assinatura digital do Secretário Escolar.");
      }

      // 3. Confirm transmit to SRE (updates status to AGUARDANDO_TAXACAO & logs permanent audit)
      const transmitRes = await fetch(`/api/v1/qi/${id}/confirmar-envio`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          isOcorrencia: isOcorrenciaGuia
        })
      });

      if (!transmitRes.ok) {
        const transErr = await transmitRes.json();
        throw new Error(transErr.error || "Erro ao tramitar o documento para a SRE.");
      }

      setActionSuccess(`✓ ${docLabel} assinada e tramitada com sucesso para a SRE! Redirecionando...`);
      
      // 4. Redirect to initial queue
      setTimeout(() => {
        navigate("/");
      }, 1200);

    } catch (err: any) {
      setActionError(err.message || "Falha ao processar assinatura e envio.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintTrigger = () => {
    if (!isPrintAllowed) {
      alert("🔒 TRAVA DE CONFORMIDADE SEE-MG:\n\nA impressão ou geração de PDF oficial da Guia de QI permanece estritamente BLOQUEADA durante as etapas de preenchimento da Escola e do Diretor.\n\nEla só se tornará ativa após a análise e HOMOLOGAÇÃO/APROVAÇÃO pelo Taxador da SRE.");
      return;
    }
    window.print();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0d0e12] text-white flex flex-col items-center justify-center p-6 font-mono">
        <RefreshCw size={32} className="animate-spin text-emerald-500 mb-4" />
        <p className="text-sm font-bold uppercase tracking-wider">Carregando Guia de QI em Rota Isolada...</p>
        <p className="text-xs text-neutral-500 mt-2">Validação JWT de autenticação e integridade do lote</p>
      </div>
    );
  }

  if (error || !uploadItem || !guiaData) {
    return (
      <div className="min-h-screen bg-[#0d0e12] text-white flex flex-col items-center justify-center p-6 font-mono">
        <div className="max-w-md w-full bg-[#16181f] border border-red-900/50 rounded-2xl p-6 text-center space-y-4">
          <AlertTriangle size={40} className="text-red-500 mx-auto" />
          <h2 className="text-lg font-bold uppercase text-red-400">Falha ao Abrir Guia</h2>
          <p className="text-xs text-neutral-300">{error || "Documento não encontrado ou sem dados formatados."}</p>
          <button 
            onClick={() => navigate("/")}
            className="w-full py-3 bg-neutral-800 hover:bg-neutral-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer"
          >
            ← Voltar para a Fila Inicial
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0c0d10] text-slate-100 font-sans flex flex-col">
      {/* Top Bar for Conference Page (Hidden during window.print()) */}
      <header className="bg-[#14161d] border-b border-[#252834] sticky top-0 z-50 px-4 py-3 print:hidden">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/")}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#202330] hover:bg-[#2b2f40] text-slate-300 hover:text-white rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition-all border border-[#2d3142] cursor-pointer"
            >
              <ArrowLeft size={14} /> Fila Inicial
            </button>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase text-amber-400 font-mono tracking-wide">
                  CONFERÊNCIA DE {docLabel.toUpperCase()}
                </span>
                <span className="text-[10px] bg-emerald-950/80 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded font-mono font-bold uppercase">
                  URL Isolada: /guia/{id}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 flex items-center gap-3 font-mono mt-0.5">
                <span className="flex items-center gap-1"><Building2 size={12} /> {guiaData.nome_escola || "Escola Estadual"}</span>
                <span>•</span>
                <span className="flex items-center gap-1"><Calendar size={12} /> Mês: {guiaData.mes_referencia || "-"}</span>
              </p>
            </div>
          </div>

          {/* Top Actions: Lock Indicator & Print */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handlePrintTrigger}
              disabled={!isPrintAllowed}
              title={!isPrintAllowed ? "Impressão bloqueada até aprovação pelo Taxador SRE" : "Imprimir Guia Oficial"}
              className={`px-4 py-2 text-xs font-bold font-mono uppercase tracking-wider rounded-xl border transition-all flex items-center gap-2 ${
                isPrintAllowed
                  ? "bg-blue-600 hover:bg-blue-700 text-white border-blue-500 cursor-pointer shadow-md"
                  : "bg-[#1d202b] text-slate-500 border-[#2d3142] cursor-not-allowed opacity-60"
              }`}
            >
              {isPrintAllowed ? (
                <>
                  <Printer size={14} /> Imprimir / PDF Oficial
                </>
              ) : (
                <>
                  <Lock size={14} className="text-amber-500" /> 🔒 Impressão Bloqueada (Requer Aprov. Taxador SRE)
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area - Formatted Guia Document */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-2 sm:p-6">
        <GuiaDeQiDocument 
          data={guiaData ? { ...guiaData, tipo_guia: isOcorrenciaGuia ? "OCORRENCIA" : "QI" } : null}
          onClose={() => navigate("/")}
          uploadId={Number(id)}
          uploadStatus={currentStatus}
          role={currentUser.role}
          profile={currentUser.profile}
          token={token}
          user={currentUser}
          onActionComplete={() => {
            navigate("/");
          }}
          flowType={isOcorrenciaGuia ? "OCORRENCIA" : "QI"}
        />
      </main>

      {/* Footer Section: Mandatory Emissor Responsibility Linear Workflow */}
      <footer className="bg-[#11131a] border-t-2 border-[#1e2230] p-4 sm:p-6 mt-8 print:hidden">
        <div className="max-w-5xl mx-auto space-y-5">
          
          {/* Section Header */}
          <div className="flex items-center gap-2.5 pb-2 border-b border-[#222636]">
            <ShieldCheck size={20} className="text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold uppercase font-mono tracking-wider text-slate-100">
                FLUXO DE RESPONSABILIZAÇÃO E ASSINATURA ELETRÔNICA DO SECRETÁRIO ESCOLAR
              </h3>
              <p className="text-xs text-slate-400">
                Conferência linear de dados e chancela criptográfica prévia para tramitação à SRE.
              </p>
            </div>
          </div>

          {actionError && (
            <div className="p-3 bg-red-950/80 border border-red-700 text-red-200 text-xs font-mono rounded-lg flex items-center gap-2">
              <ShieldAlert size={16} className="text-red-400 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {actionSuccess && (
            <div className="p-3 bg-emerald-950/80 border border-emerald-700 text-emerald-200 text-xs font-mono rounded-lg flex items-center gap-2">
              <FileCheck2 size={16} className="text-emerald-400 shrink-0" />
              <span>{actionSuccess}</span>
            </div>
          )}

          {/* Step 1: Validation Checkbox */}
          <div className="bg-[#181a24] p-4 rounded-xl border border-[#2b2f42] space-y-2">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="check_conformidade_pagina"
                checked={isConformityChecked}
                onChange={(e) => setIsConformityChecked(e.target.checked)}
                disabled={currentStatus !== "EM_PREENCHIMENTO" || submitting}
                className="mt-0.5 h-5 w-5 rounded border-[#3d435c] bg-[#11131a] text-emerald-500 focus:ring-emerald-500 cursor-pointer"
              />
              <label 
                htmlFor="check_conformidade_pagina" 
                className="text-xs sm:text-sm font-bold text-slate-100 cursor-pointer select-none leading-relaxed"
              >
                ☑ Declaro conformidade dos dados e confirmo revisão visual.
              </label>
            </div>
            <p className="text-[11px] text-slate-400 pl-8 font-sans">
              Atesto sob pena de responsabilidade funcional que conferi integralmente as lotações, datas e cargos da {docLabel} com os registros oficiais.
            </p>
          </div>

          {/* Step 2: Dynamic User Identity (Extracted in real-time from JWT / Auth context) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#14161f] p-4 rounded-xl border border-[#222636] font-mono text-xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                PASSO 2 • NOME COMPLETO DO SECRETÁRIO ESCOLAR AUTENTICADO
              </span>
              <span className="text-slate-200 font-extrabold text-sm block mt-1">
                {currentUser.name}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                PASSO 2 • REGISTRO DE IDENTIFICAÇÃO (MASP)
              </span>
              <span className="text-slate-200 font-extrabold text-sm block mt-1">
                {currentUser.masp}
              </span>
            </div>
          </div>

          {/* Step 3 & Action: Unified Action Button */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
            <div className="text-xs text-slate-400 font-mono">
              {currentStatus === "EM_PREENCHIMENTO" ? (
                <span>Status Atual: <strong className="text-amber-400">EM PREENCHIMENTO (Aguardando Assinatura do Secretário Escolar)</strong></span>
              ) : (
                <span>Status Atual: <strong className="text-blue-400">{currentStatus}</strong></span>
              )}
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              {/* Print button disabled lock notice */}
              {!isPrintAllowed && (
                <span className="text-[11px] font-mono text-amber-400 bg-amber-950/40 border border-amber-800/60 px-3 py-2 rounded-lg flex items-center gap-1.5">
                  <Lock size={12} /> Impressão Bloqueada
                </span>
              )}

              <button
                type="button"
                disabled={!isConformityChecked || submitting || currentStatus !== "EM_PREENCHIMENTO"}
                onClick={handleAssinarETramitar}
                className={`w-full sm:w-auto px-6 py-3.5 rounded-xl font-mono text-xs font-extrabold uppercase tracking-wider transition-all flex items-center justify-center gap-2.5 shadow-lg border ${
                  isConformityChecked && currentStatus === "EM_PREENCHIMENTO" && !submitting
                    ? "bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400 cursor-pointer shadow-emerald-950/50 active:scale-98"
                    : "bg-[#1b1e2a] text-slate-500 border-[#2a2e40] cursor-not-allowed opacity-50"
                }`}
              >
                {submitting ? (
                  <>
                    <RefreshCw size={15} className="animate-spin text-emerald-400" />
                    <span>PROCESSANDO SHA-256 E TRAMITANDO...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={16} />
                    <span>[ASSINAR E TRAMITAR À SRE]</span>
                  </>
                )}
              </button>
            </div>
          </div>

        </div>
      </footer>
    </div>
  );
}

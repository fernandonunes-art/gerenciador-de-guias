import { X, Shield, CheckCircle2, Clock, Check, Send, AlertTriangle, UserCheck } from "lucide-react";
import { useState, useEffect } from "react";
import { motion } from "motion/react";
import { sortServidores } from "../utils/sortServidores";

interface FaltaRecord {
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
  created_by_email?: string;
  created_by_name?: string;
  created_at?: string;
  updated_at?: string;
}

interface SignatureBlock {
  signed: boolean;
  signer_name: string;
  signer_masp: string;
  signed_at: string;
  signed_at_formatted: string;
  signature_hash: string;
}

const cleanInformacoes = (txt?: string): string => {
  if (!txt) return "";
  return txt.replace(/<!--[\s\S]*?-->/g, "").trim();
};

interface GuiaFaltasPreviewModalProps {
  escolaInfo: {
    id_escola?: number;
    codigo_escola?: string;
    nome_escola?: string;
    municipio_sre?: string;
  };
  records: FaltaRecord[];
  token: string;
  user: {
    role: string;
    profile?: string;
    email?: string;
    name?: string;
    masp?: string;
  };
  isSreView?: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

// SHA-256 Utility for Electronic Signatures
async function generateSha256(dataString: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(dataString);
  const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

export function GuiaFaltasPreviewModal({
  escolaInfo,
  records,
  token,
  user,
  isSreView = false,
  onClose,
  onSuccess
}: GuiaFaltasPreviewModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [visualCheck, setVisualCheck] = useState(false);
  const [rejectionNotes, setRejectionNotes] = useState("");
  const [showRejectForm, setShowRejectForm] = useState(false);

  const [modalRecords, setModalRecords] = useState<FaltaRecord[]>(() => sortServidores(records));

  const parseSignature = (sigStr?: string): SignatureBlock | null => {
    if (!sigStr) return null;
    try {
      return JSON.parse(sigStr);
    } catch (_) {
      return null;
    }
  };

  // Signatures parsed from the first record (since they apply to the entire active block)
  const firstRecord: FaltaRecord = modalRecords[0] || { masp: "", nome_completo: "", cargo: "", sitex: "", informacoes: "" };

  const sigEmissor = parseSignature(firstRecord.signature_emissor);
  const sigDirector = parseSignature(firstRecord.signature_director);

  const [isSignedEmissor, setIsSignedEmissor] = useState(!!sigEmissor);
  const [isSignedDirector, setIsSignedDirector] = useState(!!sigDirector);
  const [currentSigEmissor, setCurrentSigEmissor] = useState<SignatureBlock | null>(sigEmissor);
  const [currentSigDirector, setCurrentSigDirector] = useState<SignatureBlock | null>(sigDirector);

  useEffect(() => {
    const sorted = sortServidores(records);
    setModalRecords(sorted);
    const first = sorted[0] || { masp: "", nome_completo: "", cargo: "", sitex: "", informacoes: "" };
    const sEmissor = parseSignature(first.signature_emissor);
    const sDirector = parseSignature(first.signature_director);
    setIsSignedEmissor(!!sEmissor);
    setIsSignedDirector(!!sDirector);
    setCurrentSigEmissor(sEmissor);
    setCurrentSigDirector(sDirector);
  }, [records]);

  // Month reference (current month/year)
  const formatRefMonth = () => {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${mm}/${yyyy}`;
  };

  const handleAssinarEmissor = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    setSubmitting(true);

    try {
      const signerName = user.name || "EMISSOR AUTORIZADO";
      const signerMasp = user.masp || "MASP-999999-9";

      const docString = JSON.stringify({
        escola_id: escolaInfo.id_escola,
        recordsCount: modalRecords.length,
        signer_name: signerName,
        signer_masp: signerMasp,
        timestamp: new Date().toISOString()
      });

      const hash = await generateSha256(docString);
      const formattedDate = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });

      const res = await fetch("/api/faltas/school/sign-emissor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          signature_hash: hash,
          signer_name: signerName,
          signer_masp: signerMasp,
          signed_at: new Date().toISOString(),
          signed_at_formatted: formattedDate
        })
      });

      const resData = await res.json();
      if (!res.ok) {
        setErrorMsg(resData.error || "Erro ao registrar assinatura eletrônica.");
      } else {
        const updated = modalRecords.map(rec => {
          const status = rec.status || "EM_DIGITACAO";
          if (status === "EM_DIGITACAO" || status === "DEVOLVIDO" || status === "") {
            return {
              ...rec,
              status: "ASSINADO",
              signature_emissor: JSON.stringify(resData.signature_emissor)
            };
          }
          return rec;
        });
        setModalRecords(updated);
        setIsSignedEmissor(true);
        setCurrentSigEmissor(resData.signature_emissor);
        setSuccessMsg("✓ Guia assinada eletronicamente pelo Emissor com sucesso!");
      }
    } catch (err) {
      setErrorMsg("Erro de conexão ao processar chaves de assinatura.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssinarDiretor = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    setSubmitting(true);

    try {
      const signerName = user.name || "DIRETOR ESCOLAR";
      const signerMasp = user.masp || "MASP-888888-8";

      const docString = JSON.stringify({
        escola_id: escolaInfo.id_escola,
        recordsCount: modalRecords.length,
        signer_name: signerName,
        signer_masp: signerMasp,
        timestamp: new Date().toISOString()
      });

      const hash = await generateSha256(docString);
      const formattedDate = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });

      const res = await fetch("/api/faltas/school/sign-director", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          signature_hash: hash,
          signer_name: signerName,
          signer_masp: signerMasp,
          signed_at: new Date().toISOString(),
          signed_at_formatted: formattedDate
        })
      });

      const resData = await res.json();
      if (!res.ok) {
        setErrorMsg(resData.error || "Erro ao registrar assinatura do Diretor.");
      } else {
        const updated = modalRecords.map(rec => {
          const status = rec.status || "EM_DIGITACAO";
          if (status === "ASSINADO" || status === "AGUARDANDO_TAXACAO" || status === "EM_DIGITACAO" || status === "DEVOLVIDO" || status === "") {
            return {
              ...rec,
              signature_director: JSON.stringify(resData.signature_director)
            };
          }
          return rec;
        });
        setModalRecords(updated);
        setIsSignedDirector(true);
        setCurrentSigDirector(resData.signature_director);
        setSuccessMsg("✓ Guia assinada eletronicamente pelo Diretor com sucesso!");
      }
    } catch (err) {
      setErrorMsg("Erro de conexão ao processar chaves de assinatura.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransmitirGuia = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/faltas/school/transmit", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });

      const resData = await res.json();
      if (!res.ok) {
        setErrorMsg(resData.error || "Erro ao transmitir a guia.");
      } else {
        setSuccessMsg("✓ Guia de Faltas transmitida com sucesso! O status foi atualizado para AGUARDANDO_TAXACAO.");
        setTimeout(() => {
          onSuccess();
        }, 1500);
      }
    } catch (err) {
      setErrorMsg("Erro de conexão ao transmitir os dados.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSreReview = async (action: "APPROVE" | "REJECT") => {
    setErrorMsg("");
    setSuccessMsg("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/faltas/sre/review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          escola_id: escolaInfo.id_escola,
          action,
          rejection_notes: action === "REJECT" ? rejectionNotes : null
        })
      });

      const resData = await res.json();
      if (!res.ok) {
        setErrorMsg(resData.error || "Erro ao salvar análise.");
      } else {
        setSuccessMsg(action === "APPROVE" ? "✓ Guia de Faltas homologada (Taxada) com sucesso!" : "✓ Guia de Faltas devolvida para a escola realizar ajustes.");
        setTimeout(() => {
          onSuccess();
        }, 1500);
      }
    } catch (err) {
      setErrorMsg("Erro de comunicação com o servidor.");
    } finally {
      setSubmitting(false);
    }
  };

  const activeStatus = firstRecord.status || "EM_DIGITACAO";

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-[99999] flex items-center justify-center p-2 md:p-4 font-sans overflow-y-auto">
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl w-full max-w-5xl h-[92vh] flex flex-col overflow-hidden text-neutral-100 animate-in fade-in zoom-in duration-150">
        
        {/* Header */}
        <div className="bg-neutral-950 p-4 px-6 border-b border-neutral-800 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-orange-500"></span>
            </span>
            <div>
              <h3 className="text-xs md:text-sm font-display font-bold uppercase tracking-wider text-white flex items-center gap-2">
                GUIA DE FALTAS - ANÁLISE PRÉVIA E TRAMITAÇÃO
              </h3>
              <p className="text-[10px] text-neutral-400 font-sans mt-1 font-semibold">
                Revise os dados abaixo. Ao confirmar a transmissão, os lançamentos de faltas serão congelados no status <strong className="text-orange-400">AGUARDANDO_TAXACAO</strong>.
              </p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="text-neutral-400 hover:text-red-500 cursor-pointer p-2 rounded-xl transition-all hover:bg-white/5"
            disabled={submitting}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Document Area */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-[#0f1013] space-y-4 flex flex-col items-center">
          
          {/* Rejection Alert if applicable */}
          {activeStatus === "DEVOLVIDO" && firstRecord.rejection_notes && (
            <div className="w-full max-w-[21cm] bg-red-950/40 border-2 border-red-900 rounded-2xl p-4 text-red-200 text-xs flex gap-3 items-start animate-pulse">
              <AlertTriangle className="text-red-500 shrink-0 mt-0.5" size={18} />
              <div className="space-y-1">
                <span className="font-bold block uppercase tracking-wide">⚠️ GUIA DEVOLVIDA PARA CORREÇÃO PELA SRE:</span>
                <p className="italic font-medium">"{firstRecord.rejection_notes}"</p>
                <p className="text-[10px] text-red-300">Faça os ajustes necessários nos registros de faltas e submeta novamente para análise.</p>
              </div>
            </div>
          )}

          {activeStatus === "TAXADO" && (
            <div className="w-full max-w-[21cm] bg-emerald-950/40 border-2 border-emerald-900 rounded-2xl p-4 text-emerald-200 text-xs flex gap-3 items-start">
              <CheckCircle2 className="text-emerald-500 shrink-0 mt-0.5" size={18} />
              <div className="space-y-1">
                <span className="font-bold block uppercase tracking-wide">✓ GUIA HOMOLOGADA (TAXADA):</span>
                <p className="font-medium">Esta guia foi analisada e aprovada pelo analista SRE. Os lançamentos estão consolidados e integrados.</p>
                {firstRecord.taxado_por && (
                  <p className="text-[10px] text-emerald-300 font-mono">Taxado por: {firstRecord.taxado_por} em {firstRecord.taxado_at ? new Date(firstRecord.taxado_at).toLocaleString("pt-BR") : ""}</p>
                )}
              </div>
            </div>
          )}

          <div className="w-full max-w-[21cm] bg-white text-black border border-slate-700 shadow-xl rounded p-4 md:p-6 text-left font-sans text-[11px] select-text relative">
            
            {/* Main Header of SEE-MG Guia */}
            <div className="flex border border-black mb-4">
              {/* Emblem */}
              <div className="w-[12%] p-2 border-r border-black flex flex-col justify-center items-center bg-gray-50/50 shrink-0">
                <svg viewBox="0 0 100 100" className="w-12 h-12 text-[#141414]">
                  <polygon points="50,5 95,30 95,75 50,95 5,75 5,30" fill="none" stroke="currentColor" strokeWidth="3" />
                  <polygon points="50,15 85,35 85,68 50,85 15,68 15,35" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2,2" />
                  <polygon points="50,25 70,55 30,55" fill="#EF4444" opacity="0.8" />
                  <text x="50" y="50" textAnchor="middle" fontSize="10" fontWeight="bold" fill="white">LIBERTAS</text>
                </svg>
                <span className="text-[7px] font-bold text-center mt-1 uppercase opacity-70 font-sans">MINAS GERAIS</span>
              </div>
              
              {/* Title labels */}
              <div className="w-[88%] p-3 text-center flex flex-col justify-between">
                <div className="flex justify-between items-start">
                  <span className="font-bold text-[12px] uppercase text-left font-sans">SECRETARIA DE ESTADO DE EDUCAÇÃO – MG</span>
                  <span className="font-mono text-[9px] font-bold uppercase tracking-wider bg-orange-100 text-orange-850 px-1.5 py-0.5 border border-orange-200 shrink-0">GUIA DE FALTAS</span>
                  <span className="font-bold text-[10px] text-right shrink-0">Página 01 de 01</span>
                </div>
                
                <div className="font-bold text-[11px] mt-1 text-center font-mono tracking-wide">
                  DIRETORIA ADMINISTRATIVA E FINANCEIRA (DA ESCOLA PARA A SRE) SISAP – SRE
                </div>
                
                <div className="flex justify-between items-center mt-2 border-t border-black/10 pt-1 text-[10px]">
                  <span className="font-bold uppercase font-mono">SUP DEPARTAMENTO: SRE RESPONSÁVEL</span>
                  <span className="font-bold font-mono text-[11px] uppercase">MÊS DE REFERÊNCIA: {formatRefMonth()}</span>
                </div>
              </div>
            </div>

            {/* School Identification */}
            <div className="grid grid-cols-3 divide-x divide-black border border-black border-b-0 text-[11px] font-mono p-1 bg-slate-50">
              <div className="p-1 px-2">
                <span className="block text-[8px] uppercase tracking-wider opacity-60">Unidade de Ensino</span>
                <span className="font-bold">{escolaInfo.nome_escola || "E.E. de Minas Gerais"}</span>
              </div>
              <div className="p-1 px-2">
                <span className="block text-[8px] uppercase tracking-wider opacity-60">Código da Unidade</span>
                <span className="font-bold">{escolaInfo.codigo_escola || "5000000"}</span>
              </div>
              <div className="p-1 px-2">
                <span className="block text-[8px] uppercase tracking-wider opacity-60">MUNICÍPIO / UF</span>
                <span className="font-bold">{escolaInfo.municipio_sre || "Belo Horizonte - MG"}</span>
              </div>
            </div>

            {/* Preamble instructions letter */}
            <div className="p-2 border border-black text-[10px] bg-gray-50/70 italic text-center text-[#141414] mb-4">
              Encaminhamos, em anexo, o Relatório Geral e Fichas de Lançamento de Faltas dos servidores desta unidade para conferência técnica e respectiva homologação no SISAP-SRE.
            </div>

            {/* Servers Faltas Table */}
            <div className="overflow-x-auto text-[#141414] border border-black mb-4">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-100 border-b border-black text-[9px] font-mono uppercase divide-x divide-black">
                    <th className="p-2 font-bold w-[15%]">MASP</th>
                    <th className="p-2 font-bold w-[30%]">NOME DO SERVIDOR</th>
                    <th className="p-2 font-bold text-center w-[12%]">CARGO</th>
                    <th className="p-2 font-bold text-center w-[10%]">SITEX</th>
                    <th className="p-2 font-bold text-center w-[15%]">PERÍODO</th>
                    <th className="p-2 font-bold w-[18%]">MOTIVO / INFORMAÇÕES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black text-[10px] font-mono">
                  {modalRecords.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-4 text-center text-gray-500 italic">
                        Nenhum registro de falta cadastrado nesta Guia.
                      </td>
                    </tr>
                  ) : (
                    modalRecords.map((srv, idx) => (
                      <tr key={idx} className="divide-x divide-black align-top hover:bg-orange-50/10 transition-colors">
                        <td className="p-1.5 px-2 font-bold whitespace-nowrap">{srv.masp}</td>
                        <td className="p-1.5 px-2 font-bold uppercase text-[9.5px]">{srv.nome_completo}</td>
                        <td className="p-1.5 px-2 text-center font-bold uppercase">{srv.cargo ? srv.cargo.split(" - ")[0] : "-"}</td>
                        <td className="p-1.5 px-1 text-center font-bold text-[9px]">{srv.sitex}</td>
                        <td className="p-1.5 px-1.5 text-center font-bold text-[9.5px] text-orange-950 bg-orange-50/20">{srv.periodo || "-"}</td>
                        <td className="p-1.5 px-2 text-[9px] leading-tight text-gray-800 font-sans">
                          {srv.motivo && <span className="font-bold text-orange-700 block text-[8px] font-mono uppercase">Motivo: {srv.motivo}</span>}
                          {cleanInformacoes(srv.informacoes)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Signature Block Preview */}
            <div className="grid grid-cols-2 divide-x divide-black border border-black text-[9px] font-mono">
              
              {/* Emissor signature box */}
              <div className="p-3 flex flex-col justify-between space-y-4">
                <div>
                  <span className="block font-bold uppercase text-[8px] text-neutral-500 mb-1">Responsável / Emissor</span>
                  {currentSigEmissor ? (
                    <div className="bg-emerald-50 border border-emerald-300 p-2 rounded text-emerald-950 font-mono text-[8.5px] leading-tight space-y-0.5">
                      <span className="font-extrabold text-emerald-800 uppercase block tracking-wider">ASSINADO DIGITALMENTE POR VIA ELETRÔNICA:</span>
                      <span className="font-black text-[9.5px] block">{currentSigEmissor.signer_name}</span>
                      <span>MASP: {currentSigEmissor.signer_masp} | DATA: {currentSigEmissor.signed_at_formatted}</span>
                      <span className="block text-[7.5px] text-emerald-600 truncate max-w-[200px]">Hash: {currentSigEmissor.signature_hash}</span>
                    </div>
                  ) : (
                    <div className="p-3 border border-dashed border-neutral-300 text-neutral-400 rounded bg-neutral-50/50 flex flex-col items-center justify-center py-5 text-center">
                      <Clock size={14} className="text-neutral-400 mb-1" />
                      <span>ASSINATURA DO EMISSOR PENDENTE</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Director signature box */}
              <div className="p-3 flex flex-col justify-between space-y-4">
                <div>
                  <span className="block font-bold uppercase text-[8px] text-neutral-500 mb-1">Diretor de Escola</span>
                  {currentSigDirector ? (
                    <div className="bg-emerald-50 border border-emerald-300 p-2 rounded text-emerald-950 font-mono text-[8.5px] leading-tight space-y-0.5">
                      <span className="font-extrabold text-emerald-800 uppercase block tracking-wider">ASSINADO DIGITALMENTE POR VIA ELETRÔNICA:</span>
                      <span className="font-black text-[9.5px] block">{currentSigDirector.signer_name}</span>
                      <span>MASP: {currentSigDirector.signer_masp} | DATA: {currentSigDirector.signed_at_formatted}</span>
                      <span className="block text-[7.5px] text-emerald-600 truncate max-w-[200px]">Hash: {currentSigDirector.signature_hash}</span>
                    </div>
                  ) : (
                    <div className="p-3 border border-dashed border-neutral-300 text-neutral-400 rounded bg-neutral-50/50 flex flex-col items-center justify-center py-5 text-center">
                      <Clock size={14} className="text-neutral-400 mb-1" />
                      <span>ASSINATURA DO DIRETOR PENDENTE</span>
                    </div>
                  )}
                </div>
              </div>

            </div>

            {/* Document Protocol Footer */}
            <div className="grid grid-cols-2 divide-x divide-black border border-black border-t-0 text-[8.5px] font-mono bg-gray-50 p-2 leading-tight">
              <div>
                <span className="font-extrabold text-neutral-700 uppercase block">1ª Via: SRE / SISAP</span>
                <span>Transmissão em lote e integração direta após revisão regulamentar.</span>
              </div>
              <div className="pl-2">
                <span className="font-extrabold text-neutral-700 uppercase block">PROTOCOLO SEGURO:</span>
                <span>Hash carimbado garante a integridade funcional de todos os lançamentos de faltas.</span>
              </div>
            </div>

          </div>
        </div>

        {/* Dynamic status / success logs */}
        {(errorMsg || successMsg) && (
          <div className="bg-[#14151a] px-6 py-2 border-t border-[#2d313d] shrink-0">
            {errorMsg && (
              <div className="p-3 bg-red-950/50 border border-red-800 text-red-200 font-bold font-mono text-[10px] uppercase rounded flex items-center gap-2 animate-bounce">
                ⚠️ Erro: {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="p-3 bg-emerald-950/50 border border-emerald-800 text-emerald-200 font-bold font-mono text-[10px]/relaxed uppercase rounded flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-400 shrink-0" /> {successMsg}
              </div>
            )}
          </div>
        )}

        {/* Signature Action Section for Schools */}
        {!isSreView && (user.role === "DIRETOR" || user.role === "SECRETARIO") && (
          <div className="bg-[#14151a] p-4 border-t border-[#2d313d] shrink-0 font-sans">
            <div className="bg-[#1a1c23] border border-[#2d313d] rounded p-4 space-y-4">
              <h4 className="text-white text-xs font-bold uppercase tracking-wider font-mono flex items-center gap-2 pb-2 border-b border-[#2d313d]">
                <Shield size={14} className="text-orange-500" />
                DECLARAÇÃO DE CONFORMIDADE E ASSINATURA ELETRÔNICA DO SECRETÁRIO ESCOLAR
              </h4>
              
              <div className="flex items-start gap-3">
                <input 
                  type="checkbox" 
                  id="confirmar_check_visual_term" 
                  className="mt-0.5 h-4 w-4 text-orange-600 focus:ring-orange-500 rounded border-slate-600 bg-[#252833] cursor-pointer"
                  checked={visualCheck}
                  disabled={isSignedEmissor && (user.role === "SECRETARIO" || user.profile === "SECRETARIO")}
                  onChange={(e) => setVisualCheck(e.target.checked)}
                />
                <div className="flex flex-col">
                  <label htmlFor="confirmar_check_visual_term" className="text-slate-200 font-bold text-xs cursor-pointer select-none leading-tight flex items-center gap-2">
                    <span className="text-orange-500 font-mono font-black">PASSO 1:</span> Declaro a conformidade de todos os lançamentos com a pasta funcional física do servidor.
                  </label>
                  <span className="text-[10px] text-slate-500 mt-0.5">
                    Atesto sob responsabilidade de cargo que as faltas, motivos e períodos foram devidamente cadastrados.
                  </span>
                </div>
              </div>

              <div className="flex flex-col md:flex-row justify-between items-center gap-4 pt-2">
                <div className="flex-1">
                  <div className="text-xs space-y-1.5 text-neutral-300">
                    <div className="flex gap-4">
                      <span>Signatário Ativo: <strong className="text-white">{user.name}</strong></span>
                      <span>Perfil: <strong className="text-white font-mono uppercase">{user.profile || user.role}</strong></span>
                    </div>
                    {isSignedEmissor && (
                      <p className="text-[10px] text-emerald-400 font-mono">
                        ✓ Secretário assinou em: {currentSigEmissor?.signed_at_formatted}
                      </p>
                    )}
                    {isSignedDirector && (
                      <p className="text-[10px] text-emerald-400 font-mono">
                        ✓ Diretor assinou em: {currentSigDirector?.signed_at_formatted}
                      </p>
                    )}
                  </div>
                </div>

                <div className="shrink-0 flex gap-2">
                  {/* Secretário Escolar signature trigger */}
                  {(user.role === "SECRETARIO" || user.profile === "SECRETARIO") && !isSignedEmissor && (
                    <button
                      type="button"
                      disabled={submitting || !visualCheck}
                      onClick={handleAssinarEmissor}
                      className={`px-5 py-3 rounded-xl text-xs tracking-wider uppercase font-bold transition-all cursor-pointer shadow-md inline-flex items-center gap-2 ${
                        visualCheck 
                          ? "bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-750" 
                          : "bg-neutral-800 text-neutral-500 border border-transparent cursor-not-allowed opacity-50 font-sans"
                      }`}
                    >
                      Assinar como Secretário
                    </button>
                  )}

                  {/* Diretor signature trigger */}
                  {(user.role === "DIRETOR" || user.profile === "DIRETOR") && !isSignedDirector && (
                    <button
                      type="button"
                      disabled={submitting || !visualCheck}
                      onClick={handleAssinarDiretor}
                      className={`px-5 py-3 rounded-xl text-xs tracking-wider uppercase font-bold transition-all cursor-pointer shadow-md inline-flex items-center gap-2 ${
                        visualCheck 
                          ? "bg-indigo-600 hover:bg-indigo-700 text-white border border-indigo-750" 
                          : "bg-neutral-800 text-neutral-500 border border-transparent cursor-not-allowed opacity-50 font-sans"
                      }`}
                    >
                      Assinar como Diretor
                    </button>
                  )}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* SRE Review Actions Section */}
        {isSreView && activeStatus === "AGUARDANDO_TAXACAO" && (
          <div className="bg-[#14151a] p-4 border-t border-[#2d313d] shrink-0 font-sans">
            <div className="bg-[#1a1c23] border border-[#2d313d] rounded p-4 space-y-4">
              <h4 className="text-white text-xs font-bold uppercase tracking-wider font-mono flex items-center gap-2 pb-2 border-b border-[#2d313d]">
                <Shield size={14} className="text-indigo-500" />
                PAINEL DE ANÁLISE DO TAXADOR (SRE)
              </h4>

              {showRejectForm ? (
                <div className="space-y-3 animate-in fade-in duration-150">
                  <label className="block text-xs font-bold text-neutral-400">Descreva detalhadamente os motivos da devolução:</label>
                  <textarea
                    rows={2}
                    className="w-full bg-[#0f1013] border border-neutral-750 text-white text-xs rounded-xl p-3 focus:outline-none focus:ring-1 focus:ring-red-500"
                    placeholder="ex: MASP do servidor Ronaldo está incorreto. Ajustar período."
                    value={rejectionNotes}
                    onChange={(e) => setRejectionNotes(e.target.value)}
                  />
                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setShowRejectForm(false)}
                      className="px-4 py-2 border border-neutral-700 rounded-lg text-xs hover:bg-neutral-850"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSreReview("REJECT")}
                      disabled={submitting || !rejectionNotes.trim()}
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg disabled:opacity-50"
                    >
                      Confirmar Devolução
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="text-xs text-neutral-300">
                    <p>Avalie os lançamentos de faltas e assinaturas digitais. Se estiver em conformidade, homologue a guia.</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRejectForm(true)}
                      className="px-5 py-3 bg-red-950 hover:bg-red-900 text-red-200 border border-red-800 font-bold uppercase text-xs tracking-wider rounded-xl transition-all cursor-pointer"
                    >
                      Devolver Guia
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSreReview("APPROVE")}
                      className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold uppercase text-xs tracking-wider rounded-xl transition-all cursor-pointer"
                    >
                      Homologar Guia (Taxar)
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="bg-neutral-950 p-4 md:p-6 border-t border-neutral-800 flex justify-between items-center gap-4 shrink-0 font-sans text-xs">
          <div>
            <span className="text-neutral-500 text-[10px] uppercase font-mono block">CANAL DE TRAMITAÇÃO</span>
            <span className="text-neutral-400 block font-normal mt-0.5">Módulo de Controle e Registro de Faltas • SEE-MG</span>
          </div>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-6 py-3 rounded-xl bg-neutral-800 hover:bg-neutral-750 border border-neutral-700 text-neutral-300 uppercase tracking-wider transition-all cursor-pointer font-bold"
            >
              Voltar
            </button>
            
            {(user.role === "DIRETOR" || user.role === "SECRETARIO") && activeStatus === "ASSINADO" && (
              <button
                onClick={handleTransmitirGuia}
                disabled={submitting || !isSignedEmissor}
                className={`px-8 py-3 rounded-xl uppercase tracking-wider font-bold transition-all cursor-pointer shadow-md flex items-center gap-2 ${
                  isSignedEmissor
                    ? "bg-orange-500 hover:bg-orange-600 text-white border border-orange-600 hover:shadow-orange-900/30" 
                    : "bg-neutral-800 text-neutral-500 border border-transparent cursor-not-allowed opacity-50"
                }`}
              >
                <Send size={14} />
                Transmitir para o SRE (Taxador)
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

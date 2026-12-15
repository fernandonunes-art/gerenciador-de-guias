import { X, Shield, CheckCircle2, Clock, Check, Cloud, Mail, Send, ExternalLink, RefreshCw } from "lucide-react";
import { useState, Fragment, useEffect } from "react";
import { sortServidores } from "../utils/sortServidores";
import { formatarInformacoesAdicionaisPorTipo, buildGroupedServerRows, formatDateBR, resolveCargoSimbolo } from "./GuiaDeQiDocument";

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
  cod_sit_ex: string;
  cod_sit_af: string;
  informacoes: string;
  historico_afastamentos?: HistoricoAfastamento[];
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
  taxado_em?: string;
  taxado_por?: string;
  status?: string;
}

interface GuiaPreviewModalProps {
  selectedGuia: GuiaDeQiData;
  uploadItem?: {
    id: number;
    status: string;
    filename: string;
  };
  token?: string;
  user?: any;
  onClose: () => void;
  onSuccess: () => void;
  flowType?: "QI" | "OCORRENCIA";
}

// SHA-256 Utility for Electronic Signatures
async function generateSha256(dataString: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(dataString);
  const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

const cleanInformacoes = (txt?: string): string => {
  if (!txt) return "";
  return txt
    .replace("[DADO NÃO VALIDADO PELO LLM - CAMADA DE CONTINGÊNCIA ATIVA]\n", "")
    .replace("[DADO NÃO VALIDADO PELO LLM - CAMADA DE CONTINGÊNCIA ATIVA]", "")
    .replace(/\bTURNO\s*(\d+)\s*(?:horas?|h)\b/gi, "TURNO $1")
    .replace(/\bTURNO\s*(\d+)\s*Horas\b/g, "TURNO $1")
    .trim();
};

export function GuiaPreviewModal({
  selectedGuia,
  uploadItem,
  token,
  user,
  onClose,
  onSuccess,
  flowType = "QI"
}: GuiaPreviewModalProps) {
  const isOcorrencia = flowType === "OCORRENCIA" || (selectedGuia as any)?.tipo_guia === "OCORRENCIA" || (selectedGuia as any)?.tipo === "OCORRENCIA" || (selectedGuia as any)?.modulo === "OCORRENCIA" || (selectedGuia as any)?.tipo_guia === "OCORRENCIAS";
  const apiBase = isOcorrencia ? "/api/ocorrencia" : "/api";
  const docLabel = isOcorrencia ? "Guia de Ocorrência" : "Guia de QI";

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [visualCheck, setVisualCheck] = useState(false);

  // Google integration states
  const [googleConnected, setGoogleConnected] = useState(false);
  const [googleStatusData, setGoogleStatusData] = useState<any>(null);
  const [exportingDrive, setExportingDrive] = useState(false);
  const [driveResultLink, setDriveResultLink] = useState("");
  
  const [sendingGmail, setSendingGmail] = useState(false);
  const [showGmailInline, setShowGmailInline] = useState(false);
  const [gmailTo, setGmailTo] = useState("");
  const [gmailSubject, setGmailSubject] = useState("");
  const [gmailMessage, setGmailMessage] = useState("");

  const checkGoogleStatus = async () => {
    if (!token) return;
    try {
      const res = await fetch("/api/google/status", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setGoogleConnected(data.connected);
        setGoogleStatusData(data);
      }
    } catch (_) {}
  };

  useEffect(() => {
    checkGoogleStatus();
  }, [token]);

  // Dynamic state for real-time visual signature preview
  const [currentGuiaData, setCurrentGuiaData] = useState<GuiaDeQiData>(selectedGuia);
  const [isSigned, setIsSigned] = useState(!!(selectedGuia.signature_emissor?.signed || selectedGuia.signature_emissor?.signature_hash));
  const [signingEmissor, setSigningEmissor] = useState(false);

  // Fallbacks for display
  const escola = currentGuiaData.nome_escola || "";
  const codigo = currentGuiaData.codigo || "";
  const municipio = currentGuiaData.municipio || "";
  const mesReferencia = currentGuiaData.mes_referencia || "";
  const diretorNome = currentGuiaData.diretor_nome || "";
  const diretorMasp = currentGuiaData.diretor_masp || "";
  const dataDiretor = currentGuiaData.data_diretor || "";
  const responsavelNome = currentGuiaData.responsavel_nome || "";
  const responsavelMasp = currentGuiaData.responsavel_masp || "";

  // Pre-fill email data once connected
  useEffect(() => {
    if (googleConnected && uploadItem) {
      setGmailTo("suporte.estimulo@educacao.mg.gov.br");
      setGmailSubject(`ENVIO ELETRÔNICO: ${docLabel} - Unidade Escolar ${escola || ""}`);
      setGmailMessage(`Prezada regional de ensino (SRE),\n\nSegue em anexo a guia ${docLabel} (${uploadItem.filename}) devidamente preenchida e assinada por via eletrônica de segurança.\n\nAtenciosamente,\nDiretoria Escolar da ${escola || "Unidade SEE-MG"}.`);
    }
  }, [googleConnected, uploadItem, escola]);

  const handleExportDrive = async () => {
    if (!uploadItem) return;
    setExportingDrive(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const res = await fetch("/api/google/drive/export", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          documentId: uploadItem.id,
          tableName: isOcorrencia ? "uploads_ocorrencia" : "uploads",
          localFilename: uploadItem.filename
        })
      });

      const data = await res.json();
      if (res.ok) {
        setDriveResultLink(data.link);
        setSuccessMsg(`✓ Arquivo exportado com sucesso ao Google Drive!`);
      } else {
        setErrorMsg(data.error || "Erro ao salvar cópia no Google Drive.");
      }
    } catch (e) {
      setErrorMsg("Erro de rede ao exportar para o Drive.");
    } finally {
      setExportingDrive(false);
    }
  };

  const handleSendGmailFromModal = async () => {
    if (!uploadItem) return;
    setSendingGmail(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const res = await fetch("/api/google/gmail/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          to: gmailTo,
          subject: gmailSubject,
          messageText: gmailMessage,
          documentId: uploadItem.id,
          localFilename: uploadItem.filename
        })
      });

      const data = await res.json();
      if (res.ok) {
        setSuccessMsg("✓ E-mail enviado com sucesso via Gmail API!");
        setShowGmailInline(false);
      } else {
        setErrorMsg(data.error || "Falha técnica ao disparar Gmail.");
      }
    } catch (e) {
      setErrorMsg("Erro de rede ao enviar e-mail via Gmail.");
    } finally {
      setSendingGmail(false);
    }
  };
  const dataResponsavel = currentGuiaData.data_responsavel || "";
  const servidores = sortServidores(currentGuiaData.servidores || [], currentGuiaData);

  // SHA-256 process mapping to regulatory requirements
  const handleAssinarEmissor = async () => {
    if (!uploadItem?.id) {
      setErrorMsg("ID do documento inválido para assinatura.");
      return;
    }
    setErrorMsg("");
    setSuccessMsg("");
    setSigningEmissor(true);

    try {
      const signerName = user?.name || (user?.username ? user.username.split("@")[0].toUpperCase() : null);
      const signerMasp = user?.masp || user?.masp_sre || (user?.id ? `MASP-${user.id}` : null);

      if (!signerName || !signerMasp) {
        setErrorMsg("Restrição de Autenticação: Falha ao extrair credenciais dinâmicas do Emissor para assinatura.");
        setSigningEmissor(false);
        return;
      }

      // Create unique deterministic payload for hashing
      const docString = JSON.stringify({
        id: uploadItem.id,
        filename: uploadItem.filename,
        servidores: servidores.map(s => ({ masp: s.masp, nome: s.nome, cargo: s.cargo })),
        signer_name: signerName,
        signer_masp: signerMasp,
        timestamp: new Date().toISOString()
      });

      const hash = await generateSha256(docString);

      const res = await fetch(`/api/v1/qi/${uploadItem.id}/assinar-emissor`, {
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
        setErrorMsg(resData.error || "Houve uma falha ao registrar a assinatura.");
      } else {
        setIsSigned(true);
        setCurrentGuiaData(prev => ({
          ...prev,
          signature_emissor: resData.signature_emissor,
          responsavel_nome: resData.signature_emissor.signer_name,
          responsavel_masp: resData.signature_emissor.signer_masp,
          data_responsavel: resData.signature_emissor.signed_at_formatted
        }));
        setSuccessMsg("✓ Assinatura eletrônica do emissor vinculada e carimbada com sucesso no documento!");
      }
    } catch (err) {
      console.error(err);
      setErrorMsg("Erro de conexão ao processar as chaves de assinatura.");
    } finally {
      setSigningEmissor(false);
    }
  };

  const handleConfirmarEnvio = async () => {
    if (!uploadItem?.id) {
      setErrorMsg("ID do documento não identificado para fins de tramitação.");
      return;
    }
    if (!isSigned) {
      setErrorMsg("Restrição de Fluxo: É obrigatório assinar eletronicamente o documento antes de confirmar o envio.");
      return;
    }
    setErrorMsg("");
    setSuccessMsg("");
    setSubmitting(true);

    try {
      const res = await fetch(`/api/v1/qi/${uploadItem.id}/confirmar-envio`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          isOcorrencia: isOcorrencia
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Houve um erro técnico ao confirmar o envio da Guia.");
      } else {
        setSuccessMsg("✓ Guia enviada com sucesso! O status foi atualizado para AGUARDANDO_TAXACAO.");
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

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[99999] flex items-center justify-center p-2 md:p-4 font-sans overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-5xl h-[92vh] flex flex-col overflow-hidden text-slate-800">
        
        {/* Header */}
        <div className="bg-[#18375B] p-4 px-6 border-b border-[#0e233d] flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-400"></span>
            </span>
            <div>
              <h3 className="text-xs md:text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2 font-mono">
                PRÉVIA ESTRUTURADA DA {isOcorrencia ? "GUIA DE OCORRÊNCIA" : "GUIA DE QI"} DO ESTADO
              </h3>
              <p className="text-[11px] text-blue-100 font-sans mt-0.5">
                Revise os dados abaixo. Ao confirmar o envio, o documento será colocado no status <strong className="text-amber-300 font-mono">AGUARDANDO_TAXACAO</strong>.
              </p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="text-white/80 hover:text-white hover:bg-white/10 cursor-pointer p-1.5 rounded-xl transition-colors"
            disabled={submitting}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Document Area */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-100/70 space-y-4 flex flex-col items-center">
          <div className="w-full max-w-[21cm] bg-white text-slate-900 border border-slate-200 shadow-md rounded-xl p-4 md:p-6 text-left font-sans text-[11px] select-text relative">
            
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

            {/* School Identification */}
            <div className="grid grid-cols-3 divide-x divide-black border border-black border-b-0 text-[11px] font-mono p-1 bg-slate-50">
              <div className="p-1 px-2">
                <span className="block text-[8px] uppercase tracking-wider opacity-60">Unidade de Ensino</span>
                <span className="font-bold">{escola}</span>
              </div>
              <div className="p-1 px-2">
                <span className="block text-[8px] uppercase tracking-wider opacity-60">Código da Unidade</span>
                <span className="font-bold">{codigo}</span>
              </div>
              <div className="p-1 px-2">
                <span className="block text-[8px] uppercase tracking-wider opacity-60">MUNICÍPIO / UF</span>
                <span className="font-bold">{municipio}</span>
              </div>
            </div>

            {/* Preamble instructions letter */}
            <div className="p-2 border border-black text-[10px] bg-gray-50/70 italic text-center text-[#141414] mb-4">
              Encaminhamos, em anexo, {isOcorrencia ? "Guia de Ocorrência" : "QI"}/Cargo Função Pública e Relatório de Servidores, com as informações abaixo relacionadas, para inclusão no SISAP.
            </div>

            {/* Servers Table */}
            <div className="overflow-x-auto text-[#141414] border border-black mb-4">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-100 border-b border-black text-[9px] font-mono uppercase divide-x divide-black">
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
                      <td colSpan={7} className="p-4 text-center text-gray-500 italic">
                        Nenhum servidor cadastrado ou identificado nesta {docLabel}.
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
                    servidores.map((srv, idx) => {
                      const hasAfastamentos = srv.historico_afastamentos && srv.historico_afastamentos.length > 0;
                      return (
                        <Fragment key={idx}>
                          <tr className="divide-x divide-black align-top hover:bg-yellow-50/20 transition-colors">
                            <td className="p-1.5 px-2 font-bold whitespace-nowrap">{srv.masp}</td>
                            <td className="p-1.5 px-1 text-center font-bold">{srv.adm}</td>
                            <td className="p-1.5 px-2 font-bold uppercase text-[9.5px]">{srv.nome}</td>
                            <td className="p-1.5 px-2 text-center font-bold">{resolveCargoSimbolo(srv)}</td>
                            <td className="p-1.5 px-1 text-center font-bold" colSpan={2}>
                              {srv.cod_sit_ex || "-"}
                              {srv.cod_sit_af ? ` / ${srv.cod_sit_af}` : ""}
                            </td>
                            <td className="p-1.5 px-2 text-[9px] whitespace-pre-wrap leading-tight text-gray-800 font-sans">
                              {formatarInformacoesAdicionaisPorTipo(srv).split("\n").map((line, lIdx) => (
                                <span key={lIdx} className="block">{line}</span>
                              ))}
                            </td>
                          </tr>
                          {hasAfastamentos && srv.historico_afastamentos!.map((af, afIdx) => (
                            <tr key={`af-${idx}-${afIdx}`} className="divide-x divide-black bg-orange-50/15 text-[8.5px] text-[#141414]">
                              <td className="p-1 px-2 font-semibold text-gray-400 uppercase text-center" colSpan={2}>
                                afastamento
                              </td>
                              <td className="p-1 px-2 text-orange-950 font-bold" colSpan={3}>
                                cod: {af.cod_sit_af} • período: {formatDateBR(af.inicio)} a {formatDateBR(af.fim)}
                              </td>
                              <td className="p-1 px-2 italic text-gray-500 font-sans">
                                {af.observacao || "Não detalhado"}
                              </td>
                            </tr>
                          ))}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Signature Block Preview */}
            <div className="grid grid-cols-2 divide-x divide-black border border-black text-[9px] font-mono">
              <div className="p-3 flex flex-col justify-between space-y-4">
                <div>
                  <span className="block font-bold uppercase text-[8px] text-gray-500 mb-1">Diretor Responsável</span>
                  {(currentGuiaData.signature_director?.signed || currentGuiaData.signature_director?.signer_name || uploadItem?.status === 'ASSINADO_DIRETOR') ? (
                    <div className="bg-emerald-50 border border-emerald-300 p-2 rounded text-emerald-950 font-mono text-[8.5px] leading-tight space-y-0.5">
                      <span className="font-extrabold text-emerald-800 uppercase block tracking-wider">✓ ASSINADO DIGITALMENTE (DIRETOR):</span>
                      <span className="font-black text-[9.5px] block">{currentGuiaData.signature_director?.signer_name || diretorNome}</span>
                      <span>MASP: {currentGuiaData.signature_director?.signer_masp || diretorMasp} | DATA: {currentGuiaData.signature_director?.signed_at_formatted || dataDiretor || new Date().toLocaleDateString("pt-BR")}</span>
                      <span className="block text-[7.5px] text-emerald-600 truncate max-w-[200px]">Hash: {currentGuiaData.signature_director?.signature_hash || "SHA256-ICP-BR-ASSINATURA-DIGITAL"}</span>
                    </div>
                  ) : (
                    <>
                      <span className="block font-bold text-black text-[10px]">{diretorNome || "Aguardando definição"}</span>
                      <span className="block text-[8px] text-gray-500 mt-0.5">MASP: {diretorMasp || "Não identificado"}</span>
                      <span className="block text-[8.5px] font-sans text-gray-600 mt-1">{dataDiretor ? `Data: ${dataDiretor}` : "Aguardando assinatura oficial"}</span>
                    </>
                  )}
                </div>
                <div className="pt-2 border-t border-dashed border-gray-300">
                  <span className="block font-bold uppercase text-[8px] text-gray-500 mb-1">Responsável / Emissor</span>
                  {currentGuiaData.signature_emissor?.signed ? (
                    <div className="bg-emerald-50 border border-emerald-350 p-2 rounded text-emerald-950 font-mono text-[8.5px] leading-tight space-y-0.5">
                      <span className="font-extrabold text-emerald-800 uppercase block tracking-wider">ASSINADO ELETRONICAMENTE DIGITALMENTE POR:</span>
                      <span className="font-black text-[9.5px] block">{currentGuiaData.signature_emissor.signer_name}</span>
                      <span>MASP: {currentGuiaData.signature_emissor.signer_masp} | DATA: {currentGuiaData.signature_emissor.signed_at_formatted}</span>
                      <span className="block text-[7.5px] text-emerald-600 truncate max-w-[200px]">Hash: {currentGuiaData.signature_emissor.signature_hash}</span>
                    </div>
                  ) : (
                    <>
                      <span className="block font-bold text-black text-[10px]">{responsavelNome || "Não detalhado"}</span>
                      <span className="block text-[8px] text-gray-500 mt-0.5">MASP: {responsavelMasp || "Não detalhado"}</span>
                      <span className="block text-[8.5px] font-sans text-gray-600 mt-1">{dataResponsavel ? `Data: ${dataResponsavel}` : "Aguardando assinatura do emissor"}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="p-3 flex flex-col justify-between bg-gray-50 space-y-3">
                <div className="flex justify-between items-center text-[9px] font-bold">
                  <span className="bg-white border border-black px-2 py-0.5">1ª via: SRE</span>
                  <span className="bg-white border border-black px-2 py-0.5">2ª via: ESCOLA</span>
                </div>
                
                {(currentGuiaData.signature_taxador?.homologado || currentGuiaData.taxado_em || uploadItem?.status === 'APROVADA') ? (
                  <div className="border-2 border-emerald-600 bg-emerald-50 p-2.5 rounded text-left font-sans text-emerald-950 space-y-1">
                    <div className="flex justify-between items-center text-[8.5px] font-bold border-b border-emerald-300 pb-1">
                      <span className="font-mono uppercase font-black text-emerald-900 flex items-center gap-1">
                        <CheckCircle2 size={12} className="text-emerald-700" /> HOMOLOGADO SRE
                      </span>
                      <span className="text-[7.5px] bg-emerald-200 text-emerald-950 px-1.5 py-0.5 rounded font-black">
                        ✓ APROVADA
                      </span>
                    </div>
                    <div className="text-[8.5px] font-bold">
                      <p className="uppercase">TAXADOR: {currentGuiaData.signature_taxador?.taxador_nome || currentGuiaData.taxador_nome || currentGuiaData.taxado_por || "Taxador SRE"}</p>
                      <p className="text-[7.5px] font-mono text-emerald-800">
                        MASP: {currentGuiaData.signature_taxador?.taxador_masp || currentGuiaData.taxador_masp || "648.192-1"} | {currentGuiaData.signature_taxador?.homologado_em_hora || currentGuiaData.taxado_em || "Data de Aprovação"}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="border border-dashed border-gray-400 p-3 italic text-center rounded bg-white font-sans text-[9px] py-6 text-gray-500 flex flex-col items-center justify-center gap-1">
                    <Shield size={16} className="text-gray-400" />
                    <span>ASSINATURAS E CARIMBOS DIGITAIS</span>
                    <span className="text-[7.5px] uppercase">Pendentes de verificação de conformidade SRE</span>
                  </div>
                )}

                <div className="pt-2 border-t border-gray-300 text-[8.5px] text-gray-500 font-sans leading-tight">
                  <span className="font-extrabold block text-gray-700">PROTOCOLO SRE:</span>
                  {(currentGuiaData.signature_taxador?.homologado || currentGuiaData.taxado_em || uploadItem?.status === 'APROVADA')
                    ? `Homologada e taxada pelo SISAP-SRE em ${currentGuiaData.signature_taxador?.homologado_em_hora || currentGuiaData.taxado_em || new Date().toLocaleDateString("pt-BR")}.`
                    : "Disponível para homologação e taxação do SISAP-SRE após transmissão."}
                </div>
              </div>
            </div>

            {/* Rodapé Oficial da Guia - Homologação / Protocolo SISAP-SRE */}
            <div className={`border-t-2 border-black p-2.5 font-mono text-[9px] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 ${
              (currentGuiaData.signature_taxador?.homologado || currentGuiaData.taxado_em || uploadItem?.status === 'APROVADA') ? "bg-emerald-50 text-emerald-950" : "bg-neutral-100 text-neutral-800"
            }`}>
              <div className="flex items-center gap-2 flex-wrap">
                {(currentGuiaData.signature_taxador?.homologado || currentGuiaData.taxado_em || uploadItem?.status === 'APROVADA') ? (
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
                    {(currentGuiaData.signature_taxador?.homologado || currentGuiaData.taxado_em || uploadItem?.status === 'APROVADA') ? (
                      <>TAXADOR RESPONSÁVEL: <strong className="text-emerald-950 font-black">{currentGuiaData.signature_taxador?.taxador_nome || currentGuiaData.taxador_nome || currentGuiaData.taxado_por || "Taxador SRE"}</strong> (MASP: <strong className="text-emerald-950 font-black">{currentGuiaData.signature_taxador?.taxador_masp || currentGuiaData.taxador_masp || "648.192-1"}</strong>)</>
                    ) : (
                      <>SUPERINTENDÊNCIA REGIONAL DE ENSINO - SRE</>
                    )}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap text-[8px] font-mono">
                {(currentGuiaData.signature_taxador?.homologado || currentGuiaData.taxado_em || uploadItem?.status === 'APROVADA') ? (
                  <span className="font-black bg-white border border-emerald-300 text-emerald-900 px-2 py-0.5 rounded shadow-xs">
                    DATA E HORA DE HOMOLOGAÇÃO: {currentGuiaData.signature_taxador?.homologado_em_hora || currentGuiaData.taxado_em || new Date().toLocaleDateString("pt-BR")}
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
        </div>

        {/* Status and Feedback panel */}
        {(errorMsg || successMsg) && (
          <div className="bg-slate-50 px-6 py-2 border-t border-slate-200 shrink-0">
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 font-bold font-mono text-[11px] uppercase rounded-xl flex items-center gap-2">
                ⚠️ Erro: {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold font-mono text-[11px]/relaxed uppercase rounded-xl flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-600 shrink-0" /> {successMsg}
              </div>
            )}
          </div>
        )}

        {/* Painel de Assinatura Eletrônica Obrigatória do Secretário Escolar */}
        {(user?.role === "DIRETOR" || user?.role === "SECRETARIO") && (
          <div className="bg-slate-50 p-4 md:p-6 border-t border-slate-200 shrink-0 font-sans">
            <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 space-y-4 shadow-xs">
              <h4 className="text-[#18375B] text-xs font-bold uppercase tracking-wider font-mono flex items-center gap-2 pb-2.5 border-b border-slate-200">
                <Shield size={14} className="text-[#18375B]" />
                IMPLEMENTAÇÃO OBRIGATÓRIA DE ASSINATURA ELETRÔNICA DO SECRETÁRIO ESCOLAR
              </h4>
              
              {/* Passo 1: Declaração */}
              <div className="flex items-start gap-3">
                <input 
                  type="checkbox" 
                  id="confirmar_check_visual_term" 
                  className="mt-0.5 h-4 w-4 text-[#18375B] focus:ring-[#18375B] rounded border-slate-300 bg-white cursor-pointer"
                  checked={visualCheck}
                  disabled={isSigned} // Locked once signed
                  onChange={(e) => setVisualCheck(e.target.checked)}
                />
                <div className="flex flex-col">
                  <label htmlFor="confirmar_check_visual_term" className="text-slate-800 font-bold text-xs cursor-pointer select-none leading-tight flex items-center gap-2">
                    <span className="text-[#18375B] font-mono font-black">PASSO 1:</span> Declaro conformidade dos dados e confirmo revisão visual
                  </label>
                  <span className="text-[11px] text-slate-500 mt-0.5">
                    Atesto sob pena de responsabilidade funcional que todas as lotações e afastamentos foram devidamente conferidos com a Guia física.
                  </span>
                </div>
              </div>

              {/* Passo 2: Informação de Perfil */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="block text-slate-500 text-[10px] uppercase font-mono tracking-wider font-bold">PASSO 2 • NOME COMPLETO DO SECRETÁRIO ESCOLAR (MODO LEITURA)</span>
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
                  {isSigned ? (
                    /* Passo 4: Estado Pós-Assinatura */
                    <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 p-3.5 rounded-xl flex items-start gap-3 shadow-xs">
                      <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-extrabold text-xs uppercase tracking-wide flex items-center gap-1.5 font-mono text-emerald-900">
                          ✓ PASSO 4: DOCUMENTO DIGITALMENTE ASSINADO
                        </p>
                        <p className="text-[11px] text-emerald-800 mt-1">
                          SIGNATÁRIO: <strong className="text-emerald-950 uppercase">{currentGuiaData.signature_emissor?.signer_name}</strong> | MASP: <strong className="text-emerald-950">{currentGuiaData.signature_emissor?.signer_masp}</strong>
                        </p>
                        <p className="text-[10px] text-emerald-700 font-mono mt-0.5">
                          DATA DE ENTRADA: {currentGuiaData.signature_emissor?.signed_at_formatted} | HASH ASSINADO: <span className="text-emerald-900 bg-emerald-100 border border-emerald-200 px-1.5 py-0.5 rounded font-mono select-all break-all">{currentGuiaData.signature_emissor?.signature_hash}</span>
                        </p>
                      </div>
                    </div>
                  ) : (
                    /* Passo 3: Gatilho de assinatura pendente */
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] text-amber-800 font-mono uppercase tracking-wider font-extrabold flex items-center gap-1">
                        ⚠️ PASSO 3 PENDENTE: GATILHO DE ASSINATURA ELETRÔNICA
                      </span>
                      <span className="text-[11px] text-slate-600">
                        O documento precisa ser assinado pelo Secretário Escolar para habilitar o envio. Ative a Declaração de Conformidade (Passo 1) para habilitar o botão de assinatura.
                      </span>
                    </div>
                  )}
                </div>

                <div className="shrink-0">
                  {!isSigned && (
                    <button
                      type="button"
                      disabled={signingEmissor || !visualCheck}
                      onClick={handleAssinarEmissor}
                      className={`px-6 py-3.5 rounded-xl text-xs tracking-wider uppercase font-bold transition-all cursor-pointer shadow-xs inline-flex items-center gap-2 font-mono ${
                        visualCheck 
                          ? "bg-[#18375B] hover:bg-[#2A527A] text-white border border-[#18375B]" 
                          : "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed font-sans"
                      }`}
                    >
                      {signingEmissor ? "Homologando SHA-256..." : "ASSINAR DOCUMENTO"}
                    </button>
                  )}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* Bottom Actions Footer */}
        <div className="bg-slate-50 p-4 md:p-6 border-t border-slate-200 flex justify-between items-center gap-4 shrink-0 font-sans text-xs">
          <div>
            <span className="text-slate-500 text-[10px] uppercase font-mono block font-bold">CANAL DE TRAMITAÇÃO</span>
            <span className="text-slate-700 block font-medium mt-0.5">Diretoria de Gestão de Lotação • SEE-MG</span>
          </div>

          <div className="flex gap-3 w-full lg:w-auto font-mono text-[11px] font-bold">
            <button
              disabled={submitting}
              onClick={onClose}
              className="flex-1 lg:flex-none px-6 py-3.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl uppercase tracking-wider transition-all cursor-pointer shadow-xs"
            >
              Voltar
            </button>
            {(user?.role === "DIRETOR" || user?.role === "SECRETARIO") && (
              <button
                disabled={submitting || !visualCheck || !isSigned}
                onClick={handleConfirmarEnvio}
                className={`flex-1 lg:flex-none px-8 py-3.5 flex items-center justify-center gap-2 rounded-xl uppercase tracking-wider font-extrabold transition-all cursor-pointer shadow-xs ${
                  (visualCheck && isSigned)
                    ? "bg-[#18375B] hover:bg-[#2A527A] text-white border border-[#18375B]" 
                    : "bg-slate-200 text-slate-400 border border-slate-200 cursor-not-allowed"
                }`}
              >
                <Send size={14} />
                <span>{submitting ? "Tramitando..." : "Confirmar Envio"}</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

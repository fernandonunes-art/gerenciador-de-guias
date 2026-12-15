import { useState, useEffect } from "react";
import { 
  Cloud, Mail, ArrowLeftRight, Download, Search, LogOut, RefreshCw, 
  CheckCircle2, AlertCircle, FileText, Send, Clock, Eye, ExternalLink, HelpCircle 
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface GoogleFile {
  id: string;
  name: string;
  size?: string;
  createdTime: string;
}

interface GmailLog {
  id: number;
  timestamp: string;
  status: string;
  info: string;
}

interface GoogleWorkspaceControlProps {
  token: string | null;
}

export function GoogleWorkspaceControl({ token }: GoogleWorkspaceControlProps) {
  const [googleStatus, setGoogleStatus] = useState<{
    connected: boolean;
    email: string | null;
    connectedAt: string | null;
    isMock: boolean;
  } | null>(null);

  const [driveFiles, setDriveFiles] = useState<GoogleFile[]>([]);
  const [gmailHistory, setGmailHistory] = useState<GmailLog[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [loadingGmail, setLoadingGmail] = useState(false);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);
  
  // Gmail Sender State
  const [mailTo, setMailTo] = useState("");
  const [mailSubject, setMailSubject] = useState("");
  const [mailBody, setMailBody] = useState("");
  const [showMailConfirmModal, setShowMailConfirmModal] = useState(false);
  const [mailFeedback, setMailFeedback] = useState<{ success: boolean; msg: string } | null>(null);

  // Dest type for Drive import
  const [importType, setImportType] = useState<"qi" | "ocorrencia">("qi");

  // Fetch Connection Status
  const checkConnectionStatus = async () => {
    try {
      const res = await fetch("/api/google/status", {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setGoogleStatus(data);
        if (data.connected) {
          fetchDriveFiles();
          fetchGmailHistory();
        }
      }
    } catch (_) {
      // Ignored
    } finally {
      setLoadingStatus(false);
    }
  };

  // Fetch files in Google Drive
  const fetchDriveFiles = async () => {
    setLoadingDrive(true);
    try {
      const res = await fetch("/api/google/drive/files", {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setDriveFiles(data.files || []);
      }
    } catch (_) {
      // Ignored
    } finally {
      setLoadingDrive(false);
    }
  };

  // Fetch Gmail history logs
  const fetchGmailHistory = async () => {
    setLoadingGmail(true);
    try {
      const res = await fetch("/api/google/gmail/history", {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setGmailHistory(data.history || []);
      }
    } catch (_) {
      // Ignored
    } finally {
      setLoadingGmail(false);
    }
  };

  useEffect(() => {
    if (token) {
      checkConnectionStatus();
    }
  }, [token]);

  // OAuth Setup window popup
  const handleConnect = async () => {
    setActionInProgress("oauth_connect");
    try {
      const res = await fetch(`/api/auth/google/url?token=${token}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (res.ok) {
        const { url } = await res.json();
        const width = 600;
        const height = 650;
        const left = window.screen.width / 2 - width / 2;
        const top = window.screen.height / 2 - height / 2;
        
        const popup = window.open(
          url,
          "google_auth_popup",
          `width=${width},height=${height},left=${left},top=${top},scrollbars=yes`
        );

        if (!popup) {
          alert("O Bloqueador de Pop-ups do seu navegador impediu a inicialização. Habilite pop-ups para esta plataforma.");
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setActionInProgress(null);
    }
  };

  // Listen for login completion
  useEffect(() => {
    const handleGoogleMessage = (event: MessageEvent) => {
      if (event.data?.type === "GOOGLE_AUTH_SUCCESS") {
        checkConnectionStatus();
      }
    };
    window.addEventListener("message", handleGoogleMessage);
    return () => window.removeEventListener("message", handleGoogleMessage);
  }, []);

  const handleDisconnect = async () => {
    try {
      if (typeof window !== "undefined" && window.confirm) {
        const confirmDisconnect = window.confirm(
          "Deseja realmente desconectar a plataforma local do Google Workspace? Todas as ações integradas serão pausadas."
        );
        if (!confirmDisconnect) return;
      }
    } catch (e) {
      console.warn("window.confirm bloqueado:", e);
    }

    setActionInProgress("disconnecting");
    try {
      const res = await fetch("/api/google/disconnect", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (res.ok) {
        setGoogleStatus({
          connected: false,
          email: null,
          connectedAt: null,
          isMock: true
        });
        setDriveFiles([]);
        setGmailHistory([]);
      }
    } catch (_) {
      // Ignored
    } finally {
      setActionInProgress(null);
    }
  };

  const handleImportDriveFile = async (file: GoogleFile) => {
    try {
      if (typeof window !== "undefined" && window.confirm) {
        const confirmImport = window.confirm(
          `Deseja importar o arquivo "${file.name}" para análise de taxação local? Isso iniciará o OCR adaptativo e o extrator do LLM.`
        );
        if (!confirmImport) return;
      }
    } catch (e) {
      console.warn("window.confirm bloqueado:", e);
    }

    setActionInProgress(`importing_${file.id}`);
    try {
      const res = await fetch("/api/google/drive/import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          fileId: file.id,
          filename: file.name,
          destinationType: importType
        })
      });

      if (res.ok) {
        const data = await res.json();
        alert(data.message || "Documento importado com sucesso do Google Drive!");
        fetchDriveFiles();
      } else {
        const err = await res.json();
        alert(`Falha ao importar: ${err.error || "Tente novamente."}`);
      }
    } catch (_) {
      alert("Erro ao conectar com a API de importação.");
    } finally {
      setActionInProgress(null);
    }
  };

  const handleGmailSendSubmit = async () => {
    setActionInProgress("sending_email");
    setMailFeedback(null);
    try {
      const res = await fetch("/api/google/gmail/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          to: mailTo,
          subject: mailSubject,
          messageText: mailBody
        })
      });

      const data = await res.json();
      if (res.ok) {
        setMailFeedback({
          success: true,
          msg: data.message || "Email enviado com sucesso via Gmail!"
        });
        setMailTo("");
        setMailSubject("");
        setMailBody("");
        fetchGmailHistory();
      } else {
        setMailFeedback({
          success: false,
          msg: data.error || "Ocorreu um erro ao emitir o e-mail."
        });
      }
    } catch (err: any) {
      setMailFeedback({
        success: false,
        msg: "Falha interna de comunicação com a API."
      });
    } finally {
      setActionInProgress(null);
      setShowMailConfirmModal(false);
    }
  };

  const formatBytes = (bytesStr?: string) => {
    if (!bytesStr) return "N/A";
    return bytesStr;
  };

  const filteredFiles = driveFiles.filter(f => 
    f.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="bg-white border border-[#141414] shadow-sm rounded-none overflow-hidden font-mono">
      {/* Tab Area Header */}
      <div className="bg-[#141414] text-white p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Cloud className="text-emerald-400" size={24} />
          <div>
            <h2 className="text-sm font-bold tracking-widest uppercase">Integração Google Workspace</h2>
            <p className="text-[10px] text-gray-400 tracking-wider">BROWSE GOOGLE DRIVE & SEND VIA GMAIL API</p>
          </div>
        </div>
        <div className="flex gap-2">
          {googleStatus?.connected && (
            <button 
              onClick={checkConnectionStatus}
              className="p-1.5 hover:bg-[#262626] text-white transition-all rounded-xs border border-transparent hover:border-gray-700"
              title="Recarregar Integração"
            >
              <RefreshCw size={15} />
            </button>
          )}
        </div>
      </div>

      {loadingStatus ? (
        <div className="p-16 flex flex-col items-center justify-center gap-3 text-gray-500">
          <RefreshCw className="animate-spin" size={24} />
          <p className="text-[11px] tracking-wider uppercase font-bold">Verificando Credenciais do Google Workspace...</p>
        </div>
      ) : (
        <div className="p-6 space-y-8">
          {/* Status Panel Card */}
          <div className="p-5 border border-[#141414] bg-[#FAFAFA] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className={`p-3 border border-[#141414] ${googleStatus?.connected ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>
                {googleStatus?.connected ? <CheckCircle2 size={24} /> : <AlertCircle size={24} />}
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider">Sincronizador de Contas</span>
                  <span className={`text-[9px] px-2 py-0.5 border text-xs font-bold font-mono tracking-wider ${googleStatus?.connected ? "bg-emerald-600 text-white border-emerald-700" : "bg-red-600 text-white border-red-700"}`}>
                    {googleStatus?.connected ? "CONECTADO" : "NÃO ATIVADO"}
                  </span>
                  {googleStatus?.connected && googleStatus.isMock && (
                    <span className="text-[9px] px-2 py-0.5 border border-amber-500 bg-amber-50 text-amber-700 font-bold">
                      DEMONSTRAÇÃO (API MOCK)
                    </span>
                  )}
                </div>
                {googleStatus?.connected ? (
                  <div className="text-[11px] text-gray-600 space-y-0.5">
                    <p className="font-bold">Conta: <span className="text-[#141414] font-mono select-all">{googleStatus.email}</span></p>
                    <p>Sincronizado em: {new Date(googleStatus.connectedAt || "").toLocaleString("pt-BR")}</p>
                    <p className="text-[10px] text-emerald-600 mt-1 font-bold">✓ Acesso ativo para listagem, importação de cópias do Drive e faturamento de e-mails via Gmail.</p>
                  </div>
                ) : (
                  <p className="text-[11px] text-gray-500 max-w-xl">
                    Conecte a conta do Google da sua instituição de ensino (SRE ou Escola) para importar planilhas ou PDFs e tramitar informações da Guia do Quadro Informativo.
                  </p>
                )}
              </div>
            </div>

            <div className="w-full md:w-auto">
              {googleStatus?.connected ? (
                <button
                  onClick={handleDisconnect}
                  disabled={actionInProgress !== null}
                  className="w-full md:w-auto bg-white border border-[#141414] hover:bg-red-50 hover:text-red-600 text-[#141414] px-4 py-2 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                >
                  <LogOut size={14} /> Desconectar Google
                </button>
              ) : (
                <button
                  onClick={handleConnect}
                  disabled={actionInProgress !== null}
                  className="w-full md:w-auto bg-[#141414] hover:bg-[#262626] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md active:scale-98 disabled:opacity-50"
                >
                  <Cloud size={14} className="animate-pulse" /> Sincronizar Google Workspace
                </button>
              )}
            </div>
          </div>

          <AnimatePresence>
            {!googleStatus?.connected && (
              <motion.div 
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="p-4 border border-amber-300 bg-amber-50/50 text-[11px] text-amber-800 space-y-2 leading-relaxed"
              >
                <div className="flex items-center gap-2 font-bold">
                  <HelpCircle size={15} />
                  <span>COMO CONFIGURAR O GOOGLE WORKSPACE REAL NA INSTÂNCIA PRODUÇÃO</span>
                </div>
                <p>
                  Para associar seu próprio projeto oficial do Google, certifique-se de que os campos <strong className="font-mono">GOOGLE_CLIENT_ID</strong> e <strong className="font-mono">GOOGLE_CLIENT_SECRET</strong> estejam habilitados nos segredos da plataforma AI Studio. Por padrão, se não informados, o sistema iniciará um excelente motor de simulação mock para testar exaustivamente todos os recursos antes de publicar oficialmente.
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Sincronizado - Workspace Features */}
          {googleStatus?.connected && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Google Drive Explorador */}
              <div className="border border-[#141414] p-5 flex flex-col space-y-4">
                <div className="flex items-center justify-between border-b border-gray-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Cloud className="text-blue-500" size={18} />
                    <h3 className="text-xs font-bold tracking-wider uppercase text-gray-800">Localizador de Arquivos Google Drive</h3>
                  </div>
                  <span className="text-[10px] text-gray-500 font-bold bg-gray-100 px-2 py-0.5 uppercase border border-gray-200">EXPO-DRIVE API</span>
                </div>

                <p className="text-[11px] text-gray-600 leading-relaxed">
                  Consulte arquivos digitados no seu Google Drive pessoal corporativo e faça o upload automático local das Guias.
                </p>

                {/* Filter and settings */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <input 
                      type="text" 
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar PDF no Drive..."
                      className="w-full text-xs p-2 border border-gray-300 focus:border-[#141414] focus:outline-none pr-8 bg-gray-50/50"
                    />
                    <Search className="absolute right-2.5 top-2.5 text-gray-400" size={14} />
                  </div>
                  <div className="flex items-center border border-gray-300 bg-gray-50/50 p-1">
                    <span className="text-[10px] text-gray-500 font-bold px-2">Destino:</span>
                    <select
                      value={importType}
                      onChange={(e: any) => setImportType(e.target.value)}
                      className="text-xs border-0 bg-transparent focus:outline-none font-bold"
                    >
                      <option value="qi">Quadro (QI)</option>
                      <option value="ocorrencia">Ocorrência</option>
                    </select>
                  </div>
                </div>

                {/* Files List */}
                <div className="border border-[#141414] max-h-[300px] overflow-y-auto divide-y divide-gray-100 bg-white min-h-[180px]">
                  {loadingDrive ? (
                    <div className="h-[180px] flex flex-col items-center justify-center gap-2 text-gray-500 text-xs">
                      <RefreshCw className="animate-spin" size={16} />
                      <p className="font-bold tracking-widest uppercase text-[10px]">Lendo Arquivos do Drive...</p>
                    </div>
                  ) : filteredFiles.length === 0 ? (
                    <div className="h-[180px] flex flex-col items-center justify-center text-gray-400 text-xs text-center p-4">
                      <FileText size={24} className="mb-2 text-gray-300" />
                      <p className="font-bold">Nenhum PDF localizado</p>
                      <p className="text-[10px] mt-1 text-gray-400">Verifique se o seu Drive contém documentos em formato PDF.</p>
                    </div>
                  ) : (
                    filteredFiles.map((file) => (
                      <div key={file.id} className="p-3.5 flex items-center justify-between hover:bg-gray-50 transition-colors">
                        <div className="flex items-start gap-3 min-w-0 pr-2">
                          <FileText className="text-red-500 shrink-0 mt-0.5" size={16} />
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-gray-900 truncate" title={file.name}>
                              {file.name}
                            </p>
                            <p className="text-[9px] text-gray-500 mt-1 uppercase tracking-wider font-mono">
                              Criado em: {new Date(file.createdTime).toLocaleDateString("pt-BR")} | Tamanho: {file.size || "N/A"}
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={() => handleImportDriveFile(file)}
                          disabled={actionInProgress !== null}
                          className="shrink-0 text-[10px] font-bold border border-[#141414] px-2.5 py-1.5 uppercase tracking-wider bg-white hover:bg-[#141414] hover:text-white transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Download size={11} /> Importar
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Gmail API Delegation */}
              <div className="border border-[#141414] p-5 flex flex-col space-y-4">
                <div className="flex items-center justify-between border-b border-gray-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Mail className="text-emerald-600" size={18} />
                    <h3 className="text-xs font-bold tracking-wider uppercase text-gray-800">Emissão de E-mails via Gmail API</h3>
                  </div>
                  <span className="text-[10px] text-gray-500 font-bold bg-gray-100 px-2 py-0.5 uppercase border border-gray-200">GMAIL.SEND</span>
                </div>

                <p className="text-[11px] text-gray-600 leading-relaxed">
                  Tramite as guias homologadas e assinadas diretamente para a Diretoria Regional da SRE usando os servidores de e-mail integrados do Google Workspace.
                </p>

                {/* Email Creator Form */}
                <div className="space-y-3 bg-gray-50 p-4 border border-gray-200">
                  <div className="grid grid-cols-1 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-gray-700 uppercase">Destinatário SRE ou Escola</label>
                      <input 
                        type="email" 
                        value={mailTo}
                        onChange={(e) => setMailTo(e.target.value)}
                        placeholder="sre.carangola@educacao.mg.gov.br"
                        className="w-full text-xs p-2 border border-gray-300 focus:border-[#141414] focus:outline-none bg-white font-bold mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-gray-700 uppercase">Assunto</label>
                      <input 
                        type="text" 
                        value={mailSubject}
                        onChange={(e) => setMailSubject(e.target.value)}
                        placeholder="Envio de Quadro Informativo - EE Emília Mascarenhas"
                        className="w-full text-xs p-2 border border-gray-300 focus:border-[#141414] focus:outline-none bg-white font-bold mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-gray-700 uppercase">Mensagem de Tramitação</label>
                      <textarea
                        rows={3}
                        value={mailBody}
                        onChange={(e) => setMailBody(e.target.value)}
                        placeholder="Segue em anexo para validação do cargo e homologação pela Superintendência Regional de Ensino..."
                        className="w-full text-xs p-2 border border-gray-300 focus:border-[#141414] focus:outline-none bg-white font-bold mt-1 resize-none"
                      />
                    </div>
                  </div>

                  {/* Mail feedback indicator */}
                  {mailFeedback && (
                    <div className={`p-3 border text-[10px] uppercase font-bold flex items-center gap-2 ${mailFeedback.success ? "bg-emerald-50 text-emerald-800 border-emerald-300" : "bg-red-50 text-red-800 border-red-300"}`}>
                      {mailFeedback.success ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                      <span>{mailFeedback.msg}</span>
                    </div>
                  )}

                  {/* Mail trigger */}
                  <button
                    onClick={() => {
                      if (!mailTo || !mailSubject || !mailBody) {
                        alert("Preencha todos os campos do e-mail antes de preparar o envio.");
                        return;
                      }
                      setShowMailConfirmModal(true);
                    }}
                    disabled={actionInProgress !== null}
                    className="w-full bg-[#141414] hover:bg-emerald-700 text-white p-2 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-99 disabled:opacity-50"
                  >
                    <Send size={12} /> Disparar Mensagem de Envio
                  </button>
                </div>

                {/* History list */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-gray-400 uppercase tracking-widest border-b border-gray-100 pb-1.5">
                    <Clock size={12} />
                    <span>Últimas Transmissões Sincronizadas</span>
                  </div>

                  <div className="max-h-[140px] overflow-y-auto divide-y divide-gray-100 border border-gray-200">
                    {loadingGmail ? (
                      <div className="p-4 text-center text-gray-400 text-[10px]">
                        Buscando histórico de transmissões...
                      </div>
                    ) : gmailHistory.length === 0 ? (
                      <div className="p-4 text-center text-gray-400 text-[10px]">
                        Nenhum envio registrado via plataforma integrado.
                      </div>
                    ) : (
                      gmailHistory.map((log) => (
                        <div key={log.id} className="p-2.5 flex items-center justify-between text-[10px] bg-white">
                          <div className="flex flex-col space-y-0.5 min-w-0 pr-2">
                            <span className="font-bold text-gray-800 truncate">{log.info}</span>
                            <span className="text-gray-400">{new Date(log.timestamp).toLocaleString("pt-BR")}</span>
                          </div>
                          <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 px-1.5 py-0.5 font-bold uppercase shrink-0">
                            {log.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CUSTOM MODAL FOR DESTRUCTIVE / SENSITIVE ACTIONS - VERIFY MANDATORY USER INTENT */}
      <AnimatePresence>
        {showMailConfirmModal && (
          <div className="fixed inset-0 bg-[#141414]/80 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border-2 border-[#141414] shadow-2xl p-6 max-w-md w-full font-mono space-y-4"
            >
              <div className="border-b border-[#141414] pb-3 text-red-600 flex items-center gap-2">
                <AlertCircle size={20} />
                <h4 className="text-xs font-bold uppercase tracking-widest">Confirmação de Tramitação de E-mail</h4>
              </div>
              
              <div className="text-[11px] space-y-3 text-gray-700 leading-relaxed">
                <p>
                  Você está prestes a disparar um e-mail formal pela sua conta integrado no Google Workspace.
                </p>
                <div className="p-3 bg-gray-50 border border-gray-300 rounded-none text-[10px] space-y-1">
                  <p><strong>Destinatário:</strong> {mailTo}</p>
                  <p><strong>Assunto:</strong> {mailSubject}</p>
                  <p className="truncate"><strong>Mensagem:</strong> {mailBody}</p>
                </div>
                <p className="font-bold text-[#141414]">
                  ⚠️ Esta ação é irreversível e enviará uma mensagem de e-mail real para o destinatário citado. Confirma o faturamento da tramitação?
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowMailConfirmModal(false)}
                  className="bg-gray-100 hover:bg-gray-200 text-[#141414] p-2.5 text-xs font-bold uppercase tracking-wider border border-gray-300 cursor-pointer text-center"
                >
                  Cancelar Envio
                </button>
                <button
                  type="button"
                  onClick={handleGmailSendSubmit}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white p-2.5 text-xs font-bold uppercase tracking-widest cursor-pointer text-center"
                >
                  ✓ CONFIRMAR E DISPARAR
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

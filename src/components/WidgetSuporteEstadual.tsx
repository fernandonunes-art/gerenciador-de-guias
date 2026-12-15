import React, { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  MessageSquare,
  X,
  Search,
  Sparkles,
  Send,
  HelpCircle,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Clock,
  UserCheck,
  ChevronRight,
  BookOpen,
  RefreshCw,
  ShieldAlert,
  Inbox,
  ArrowRight,
  Building2,
  Mail,
  User,
  Users,
  AtSign,
  ShieldCheck,
  Flame,
  BellRing,
  Zap,
  Eye,
  CheckCheck,
  FileText,
  AlertCircle
} from "lucide-react";

export interface FAQItem {
  id: string;
  question: string;
  category: string;
  summary: string;
  steps: string[];
  manualTitle: string;
  badgeLabel: string;
}

export interface TaxadorDisponivel {
  id: number;
  nome: string;
  email: string;
  cargo: string;
  perfil: string;
  sre_id: string;
  masp?: string;
}

export interface ChamadoSuporte {
  id: number;
  escola_id?: number;
  sre_id: string;
  emissor_nome: string;
  emissor_email: string;
  mensagem_duvida: string;
  topico_relacionado: string;
  taxador_destino_email?: string;
  status: "ABERTO" | "EM_ATENDIMENTO" | "RESPONDIDO" | "RESOLVIDO" | "CANCELADO";
  resposta_taxador?: string;
  taxador_nome?: string;
  taxador_email?: string;
  criado_em_utc: string;
  respondido_em_utc?: string;
}

export interface NotificacaoUrgente {
  id: number;
  sre_id: string;
  escola_id?: number;
  escola_nome: string;
  tipo_guia: string;
  referencia_id?: number;
  motivo_urgencia: string;
  prazo_fatal?: string;
  criado_em_utc: string;
  status: "PENDENTE" | "LIDO" | "AUDITADO" | "DISPENSADO";
  lido_por_taxador?: string;
  lido_em_utc?: string;
}

export interface WidgetSuporteProps {
  user: any;
  token?: string;
  onOpenManualModal?: (filename?: string) => void;
  onNavigateAudit?: (guiaType: string, refId?: number) => void;
}

const FAQS_RAPIDOS: FAQItem[] = [
  {
    id: "faq-1",
    question: "Por que o botão de impressão está travado com cadeado 🔒?",
    category: "Impressão",
    badgeLabel: "Escola",
    summary: "O botão de impressão fica bloqueado enquanto a guia está em análise na SRE (AGUARDANDO_TAXACAO). A liberação é automática após a homologação do Taxador.",
    steps: [
      "Verifique se o lote foi enviado e o status é 'AGUARDANDO_TAXACAO'.",
      "Aguarde a conferência e cálculo previdenciário do Taxador na SRE.",
      "Assim que homologado, o status muda para 'APROVADA' e o botão destrava."
    ],
    manualTitle: "Manual da Escola (Secretário/Diretor)"
  },
  {
    id: "faq-2",
    question: "Como resolver o erro 'Arquivo rejeitado: Envio pendente'?",
    category: "Upload QI",
    badgeLabel: "Escola",
    summary: "O leitor recusa PDFs que ainda estão em modo rascunho no portal gerador de origem.",
    steps: [
      "Retorne ao sistema gerador oficial da SEE-MG.",
      "Conclua a emissão oficial e faça o download do PDF final.",
      "Envie novamente o novo PDF final no Gerenciador de Guias."
    ],
    manualTitle: "Passo a Passo Operacional"
  },
  {
    id: "faq-3",
    question: "Como funciona a identificação de disciplinas AEC e RB?",
    category: "Upload QI",
    badgeLabel: "Escola & SRE",
    summary: "Códigos de Atividade de Enriquecimento Curricular (11-378, 11-379, 11-380) recebem a sigla AEC. Demais recebem RB.",
    steps: [
      "O sistema lê e traduz os códigos numéricos no Espelho do QI.",
      "Códigos 11-378, 11-379 e 11-380 viram 'AEC' com texto por extenso.",
      "Matérias de Regência de Bloco recebem a sigla 'RB'."
    ],
    manualTitle: "Manual do Usuário"
  },
  {
    id: "faq-4",
    question: "Como apurar faltas e gerar a Guia de Ausências?",
    category: "Faltas",
    badgeLabel: "Escola",
    summary: "O Módulo de Faltas calcula a equivalência entre dias e horas de débito funcional automaticamente.",
    steps: [
      "Acesse o menu 'Guia de Faltas' e clique em '+ Lançar Falta'.",
      "Preencha MASP, Nome, SITEX e quantidade de horas/dias.",
      "Emita a guia com selo de autenticidade Hash SHA-256."
    ],
    manualTitle: "Manual da Escola"
  }
];

export const WidgetSuporteEstadual: React.FC<WidgetSuporteProps> = ({
  user,
  token,
  onOpenManualModal,
  onNavigateAudit
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<"FAQ" | "NOVO_CHAMADO" | "MEUS_CHAMADOS" | "ALERTAS_URGENTES">("FAQ");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedFaq, setSelectedFaq] = useState<FAQItem | null>(null);

  // Form de Chamado
  const [mensagemDuvida, setMensagemDuvida] = useState<string>("");
  const [topicoRelacionado, setTopicoRelacionado] = useState<string>("Upload & Leitura de QI");
  const [selectedTaxadorEmail, setSelectedTaxadorEmail] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Taxadores da Regional
  const [taxadores, setTaxadores] = useState<TaxadorDisponivel[]>([]);
  const [loadingTaxadores, setLoadingTaxadores] = useState<boolean>(false);
  const [sreRegionalNome, setSreRegionalNome] = useState<string>("");

  // Lista de Chamados
  const [chamados, setChamados] = useState<ChamadoSuporte[]>([]);
  const [loadingChamados, setLoadingChamados] = useState<boolean>(false);
  const [respostaTaxadorInput, setRespostaTaxadorInput] = useState<{ [id: number]: string }>({});
  const [respondingId, setRespondingId] = useState<number | null>(null);

  // ==========================================
  // SISTEMA DE TOAST NOTIFICATIONS PARA TAXADORES SRE
  // ==========================================
  const [notificacoesUrgentes, setNotificacoesUrgentes] = useState<NotificacaoUrgente[]>([]);
  const [activeToast, setActiveToast] = useState<NotificacaoUrgente | null>(null);
  const [dismissedToastIds, setDismissedToastIds] = useState<number[]>([]);
  const [isSimulatingAlert, setIsSimulatingAlert] = useState<boolean>(false);
  const [loadingNotificacoes, setLoadingNotificacoes] = useState<boolean>(false);
  const seenNotifIdsRef = useRef<Set<number>>(new Set());

  const userRole = String(user?.role || user?.perfil || "").toUpperCase();
  const isSreOrTaxador = 
    userRole === "ADMIN_SRE" || 
    userRole === "TAXADOR";

  // Sintetizador de Chime Suave via Web Audio API (Sem arquivos externos)
  const playUrgentChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        ctx.resume();
      }
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(587.33, now); // D5
      osc1.frequency.setValueAtTime(880.00, now + 0.12); // A5

      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(1174.66, now + 0.22); // D6

      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.6);
      osc2.start(now + 0.22);
      osc2.stop(now + 0.6);
    } catch (e) {
      // Audio context may be restricted by autoplay policy
    }
  };

  // Buscar Notificações Urgentes do Backend
  const fetchNotificacoesUrgentes = async () => {
    if (!isSreOrTaxador) return;
    try {
      const authToken = token || user?.token || localStorage.getItem("token") || "";
      const res = await fetch("/api/v1/taxador/notificacoes-urgentes", {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        if (data.notificacoes && Array.isArray(data.notificacoes)) {
          setNotificacoesUrgentes(data.notificacoes);

          // Verificar se há novo alerta urgente que ainda não foi exibido como Toast
          const pendentes = data.notificacoes.filter(
            (n: NotificacaoUrgente) => n.status === "PENDENTE" && !dismissedToastIds.includes(n.id)
          );

          if (pendentes.length > 0) {
            const newest = pendentes[0];
            if (!seenNotifIdsRef.current.has(newest.id)) {
              seenNotifIdsRef.current.add(newest.id);
              setActiveToast(newest);
              playUrgentChime();
            }
          }
        }
      }
    } catch (err) {
      console.error("[WIDGET] Erro ao buscar notificações urgentes:", err);
    }
  };

  // Polling em tempo real (a cada 12 segundos) para Taxadores
  useEffect(() => {
    if (isSreOrTaxador) {
      fetchNotificacoesUrgentes();
      const interval = setInterval(fetchNotificacoesUrgentes, 12000);
      return () => clearInterval(interval);
    }
  }, [isSreOrTaxador, token, user]);

  // Carregar Taxadores da Regional
  const fetchTaxadoresDisponiveis = async () => {
    setLoadingTaxadores(true);
    try {
      const authToken = token || user?.token || localStorage.getItem("token") || "";
      const res = await fetch("/api/v1/suporte/taxadores-disponiveis", {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        if (data.taxadores) {
          setTaxadores(data.taxadores);
        }
        if (data.sre_id) {
          setSreRegionalNome(data.sre_id);
        }
      }
    } catch (err) {
      console.error("[WIDGET SUPORTE] Erro ao carregar taxadores da SRE:", err);
    } finally {
      setLoadingTaxadores(false);
    }
  };

  // Carregar chamados
  const fetchChamados = async () => {
    setLoadingChamados(true);
    try {
      const authToken = token || user?.token || localStorage.getItem("token") || "";
      const res = await fetch("/api/v1/suporte/chamados", {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        if (data.chamados) {
          setChamados(data.chamados);
        }
      }
    } catch (err) {
      console.error("[WIDGET SUPORTE] Erro ao carregar chamados:", err);
    } finally {
      setLoadingChamados(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchChamados();
      fetchTaxadoresDisponiveis();
      if (isSreOrTaxador) {
        fetchNotificacoesUrgentes();
      }
    }
  }, [isOpen]);

  useEffect(() => {
    if (activeTab === "NOVO_CHAMADO") {
      fetchTaxadoresDisponiveis();
    }
  }, [activeTab]);

  // Quantidade de chamados abertos e notificações pendentes
  const openCount = useMemo(() => {
    return chamados.filter(c => c.status === "ABERTO" || c.status === "EM_ATENDIMENTO").length;
  }, [chamados]);

  const urgentCount = useMemo(() => {
    return notificacoesUrgentes.filter(n => n.status === "PENDENTE").length;
  }, [notificacoesUrgentes]);

  // Filtragem de FAQs
  const filteredFaqs = useMemo(() => {
    if (!searchTerm.trim()) return FAQS_RAPIDOS;
    const term = searchTerm.toLowerCase();
    return FAQS_RAPIDOS.filter(
      f =>
        f.question.toLowerCase().includes(term) ||
        f.summary.toLowerCase().includes(term) ||
        f.category.toLowerCase().includes(term)
    );
  }, [searchTerm]);

  // Enviar Chamado com Transbordo para Taxador Específico ou Fila da SRE
  const handleCreateChamado = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mensagemDuvida.trim() || mensagemDuvida.trim().length < 5) {
      setErrorMessage("Descreva detalhadamente sua dúvida (mínimo de 5 caracteres).");
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setSubmitSuccess(null);

    try {
      const authToken = token || user?.token || localStorage.getItem("token") || "";
      const res = await fetch("/api/v1/suporte/chamados", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
        },
        body: JSON.stringify({
          mensagem_duvida: mensagemDuvida,
          topico_relacionado: topicoRelacionado,
          taxador_destino_email: selectedTaxadorEmail || null
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        const destMsg = selectedTaxadorEmail 
          ? ` com responsabilidade principal atribuída a ${selectedTaxadorEmail}` 
          : "";
        setSubmitSuccess(
          `Chamado #${data.chamado_id} despachado com sucesso para a Fila da SRE ${data.sre_id || ""}${destMsg}!`
        );
        setMensagemDuvida("");
        setSelectedTaxadorEmail("");
        fetchChamados();
        setTimeout(() => {
          setActiveTab("MEUS_CHAMADOS");
          setSubmitSuccess(null);
        }, 2500);
      } else {
        setErrorMessage(data.error || "Erro ao registrar o chamado.");
      }
    } catch (err) {
      setErrorMessage("Falha de conexão ao enviar chamado.");
    } finally {
      setSubmitting(false);
    }
  };

  // Taxador responder chamado
  const handleResponderChamado = async (chamadoId: number) => {
    const texto = respostaTaxadorInput[chamadoId];
    if (!texto || texto.trim().length < 5) {
      alert("Por favor, digite o parecer do atendimento (mínimo 5 caracteres).");
      return;
    }

    setRespondingId(chamadoId);
    try {
      const authToken = token || user?.token || localStorage.getItem("token") || "";
      const res = await fetch(`/api/v1/suporte/chamados/${chamadoId}/responder`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
        },
        body: JSON.stringify({
          resposta_taxador: texto,
          status: "RESPONDIDO"
        })
      });

      if (res.ok) {
        setRespostaTaxadorInput(prev => ({ ...prev, [chamadoId]: "" }));
        fetchChamados();
      } else {
        alert("Erro ao enviar resposta do Taxador.");
      }
    } catch (err) {
      alert("Erro ao conectar ao servidor.");
    } finally {
      setRespondingId(null);
    }
  };

  // Dispensar Alerta Urgente
  const handleDismissToast = async (notifId: number) => {
    setDismissedToastIds(prev => [...prev, notifId]);
    if (activeToast?.id === notifId) {
      setActiveToast(null);
    }

    try {
      const authToken = token || user?.token || localStorage.getItem("token") || "";
      await fetch(`/api/v1/taxador/notificacoes-urgentes/dispensar/${notifId}`, {
        method: "POST",
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });
      fetchNotificacoesUrgentes();
    } catch (e) {
      console.error("Erro ao dispensar notificação no backend:", e);
    }
  };

  // Marcar como Lido
  const handleMarkAsRead = async (notifId: number) => {
    try {
      const authToken = token || user?.token || localStorage.getItem("token") || "";
      await fetch(`/api/v1/taxador/notificacoes-urgentes/marcar-lido/${notifId}`, {
        method: "POST",
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });
      fetchNotificacoesUrgentes();
    } catch (e) {
      console.error("Erro ao marcar lido:", e);
    }
  };

  // Simular Envio de Guia Urgente para Teste do Taxador
  const handleSimularEnvioUrgente = async () => {
    setIsSimulatingAlert(true);
    try {
      const authToken = token || user?.token || localStorage.getItem("token") || "";
      const res = await fetch("/api/v1/taxador/simular-alerta-urgente", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
        },
        body: JSON.stringify({
          escola_nome: 'E.E. "Emília Esteves Marques" (5097012)',
          tipo_guia: "Guia de QI (Substituição de Professor)",
          motivo_urgencia: "Substituição Imediata de PEBD em Licença Médica - Risco de Perda de Prazo de Folha (Preclusão em 24h)"
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.notificacao) {
          seenNotifIdsRef.current.delete(data.notificacao.id);
          setActiveToast(data.notificacao);
          playUrgentChime();
          fetchNotificacoesUrgentes();
        }
      }
    } catch (e) {
      console.error("Erro ao simular alerta:", e);
    } finally {
      setIsSimulatingAlert(false);
    }
  };

  return (
    <>
      {/* ========================================================= */}
      {/* 1. TOAST NOTIFICATION FLUTUANTE DE AUDITORIA PRIORITÁRIA */}
      {/* ========================================================= */}
      <AnimatePresence>
        {isSreOrTaxador && activeToast && !isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9, x: 20 }}
            animate={{ opacity: 1, y: 0, scale: 1, x: 0 }}
            exit={{ opacity: 0, y: 30, scale: 0.9, x: 20 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="fixed bottom-36 right-6 z-[99999] w-[92vw] max-w-[430px] font-sans pointer-events-auto select-none"
          >
            <div className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white rounded-2xl shadow-2xl border-2 border-amber-500/80 p-4 sm:p-5 backdrop-blur-xl ring-4 ring-amber-500/20">
              
              {/* Efeito Glow / Pulso no Topo */}
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-500 via-amber-400 to-orange-500 animate-pulse" />

              {/* Cabeçalho do Toast */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-red-600 to-amber-500 flex items-center justify-center text-white shadow-lg ring-2 ring-amber-400/40 animate-bounce">
                    <Flame size={20} className="text-amber-100" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-500/20 text-red-300 text-[10px] font-extrabold uppercase tracking-wider border border-red-500/40">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-ping" />
                        AUDITORIA PRIORITÁRIA
                      </span>
                      <span className="text-[10px] font-bold text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/30 font-mono">
                        SRE {activeToast.sre_id}
                      </span>
                    </div>
                    <h4 className="text-xs font-extrabold text-white mt-1 leading-snug">
                      Nova Guia Urgente Submetida
                    </h4>
                  </div>
                </div>

                <button
                  onClick={() => handleDismissToast(activeToast.id)}
                  className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                  title="Dispensar alerta"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Informações da Guia e Escola */}
              <div className="mt-3.5 space-y-2 bg-slate-900/90 rounded-xl p-3 border border-slate-800 text-xs">
                <div className="flex items-start gap-2 text-slate-200">
                  <Building2 size={15} className="text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block font-mono">Unidade Escolar</span>
                    <strong className="text-slate-100 font-bold leading-tight block">{activeToast.escola_nome}</strong>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-slate-300 pt-1 border-t border-slate-800">
                  <FileText size={14} className="text-indigo-400 shrink-0" />
                  <span className="font-semibold text-[11px] text-indigo-200">{activeToast.tipo_guia}</span>
                  <span className="text-[10px] text-slate-500 font-mono ml-auto">
                    {new Date(activeToast.criado_em_utc).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>

                <div className="bg-amber-950/40 border border-amber-500/30 rounded-lg p-2.5 text-[11px] text-amber-200/95 leading-relaxed font-medium">
                  <span className="font-bold text-amber-400 flex items-center gap-1 mb-0.5">
                    <AlertTriangle size={12} /> Motivo do Enquadramento Prioritário:
                  </span>
                  {activeToast.motivo_urgencia}
                </div>
              </div>

              {/* Botões de Ação Imediata */}
              <div className="mt-3.5 flex items-center gap-2">
                <button
                  onClick={() => {
                    handleMarkAsRead(activeToast.id);
                    setActiveToast(null);
                    setIsOpen(true);
                    setActiveTab("ALERTAS_URGENTES");
                    if (onNavigateAudit) {
                      onNavigateAudit(activeToast.tipo_guia, activeToast.referencia_id);
                    }
                  }}
                  className="flex-1 py-2 px-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <Zap size={14} className="fill-current" />
                  <span>Auditar Agora</span>
                </button>

                <button
                  onClick={() => {
                    handleMarkAsRead(activeToast.id);
                    setActiveToast(null);
                    setIsOpen(true);
                    setActiveTab("ALERTAS_URGENTES");
                  }}
                  className="py-2 px-3 bg-white/10 hover:bg-white/20 text-slate-200 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                  title="Ver detalhes no widget"
                >
                  <Eye size={14} />
                  <span>Ver Fila</span>
                </button>

                <button
                  onClick={() => handleDismissToast(activeToast.id)}
                  className="py-2 px-2.5 text-slate-400 hover:text-slate-200 text-xs font-medium transition-colors cursor-pointer"
                  title="Dispensar da tela"
                >
                  Dispensar
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================= */}
      {/* 2. TRIGGER BUTTON FLUTUANTE (AVATAR / BONECO DO SUPORTE) */}
      {/* ========================================================= */}
      <div className="fixed bottom-16 right-6 z-50 font-sans">
        {!isOpen && (
          <motion.button
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsOpen(true)}
            className={`relative group text-white p-4 rounded-full shadow-2xl transition-all duration-300 flex items-center justify-center cursor-pointer ring-4 ring-white/80 ${
              isSreOrTaxador && urgentCount > 0
                ? "bg-gradient-to-r from-red-600 via-orange-600 to-amber-600 shadow-orange-500/40 ring-amber-400/50"
                : "bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:shadow-blue-500/30"
            }`}
            title="Central de Ajuda & Suporte Técnico SRE"
          >
            {/* Badge de Alertas Urgentes ou Chamados */}
            {isSreOrTaxador && urgentCount > 0 ? (
              <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white font-black text-[10px] px-2 py-0.5 rounded-full flex items-center justify-center border-2 border-white shadow-lg animate-bounce gap-0.5">
                <Flame size={10} className="fill-current text-yellow-300" />
                {urgentCount}
              </span>
            ) : openCount > 0 ? (
              <span className="absolute -top-1 -right-1 bg-amber-500 text-slate-900 font-extrabold text-[10px] w-5 h-5 rounded-full flex items-center justify-center border-2 border-white animate-bounce shadow-xs">
                {openCount}
              </span>
            ) : null}

            <div className="flex items-center gap-2 px-1">
              {isSreOrTaxador && urgentCount > 0 ? (
                <BellRing size={24} className="animate-pulse text-amber-200" />
              ) : (
                <MessageSquare size={24} className="animate-pulse" />
              )}
              <span className="hidden group-hover:inline-block text-xs font-bold tracking-wide pr-1">
                {isSreOrTaxador && urgentCount > 0 ? "Alertas SRE" : "Suporte SRE"}
              </span>
            </div>

            {/* Efeito Glow / Halo */}
            <span
              className={`absolute -inset-1 rounded-full blur-sm -z-10 transition-all ${
                isSreOrTaxador && urgentCount > 0
                  ? "bg-red-500/40 group-hover:bg-red-500/60"
                  : "bg-blue-400/20 group-hover:bg-blue-400/40"
              }`}
            />
          </motion.button>
        )}

        {/* ========================================================= */}
        {/* 3. JANELA PRINCIPAL DO WIDGET (MATERIAL DESIGN 3) */}
        {/* ========================================================= */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="w-[380px] sm:w-[460px] max-h-[calc(100vh-6rem)] h-[82vh] bg-white rounded-[28px] shadow-2xl border border-slate-200/90 flex flex-col overflow-hidden text-slate-800"
            >
              {/* CABEÇALHO DO CHAT */}
              <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 text-white p-4 sm:p-5 flex items-center justify-between relative border-b border-slate-700/60">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-500 to-indigo-500 flex items-center justify-center text-white font-bold shadow-md ring-2 ring-white/20">
                    <Sparkles size={20} className="animate-pulse" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base leading-tight flex items-center gap-2 font-display">
                      Central de Ajuda & Auditoria SRE
                    </h3>
                    <p className="text-[11px] text-blue-200/90 flex items-center gap-1.5 font-medium mt-0.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping inline-block" />
                      <span>⚡ Fila Regional Ativa • {sreRegionalNome || user?.municipio_sre || "SEE-MG"}</span>
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsOpen(false)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer"
                  title="Fechar"
                >
                  <X size={18} />
                </button>
              </div>

              {/* BANNER DE AUDITORIA PRIORITÁRIA (PARA TAXADORES QUANDO HOUVER GUIAS PENDENTES) */}
              {isSreOrTaxador && urgentCount > 0 && (
                <div className="bg-gradient-to-r from-red-600 to-amber-600 text-white p-2.5 px-4 flex items-center justify-between shadow-inner">
                  <div className="flex items-center gap-2 text-xs font-extrabold">
                    <Flame size={15} className="animate-bounce text-yellow-300" />
                    <span>{urgentCount} Guia(s) com Auditoria Urgente Requisitada</span>
                  </div>
                  <button
                    onClick={() => setActiveTab("ALERTAS_URGENTES")}
                    className="text-[10px] bg-white text-slate-900 font-bold px-2 py-0.5 rounded-lg shadow-xs hover:bg-yellow-100 transition-colors cursor-pointer"
                  >
                    Ver Alertas
                  </button>
                </div>
              )}

              {/* BARRA DE TABS NAVEGÁVEIS */}
              <div className="bg-slate-100 p-1.5 border-b border-slate-200 flex items-center justify-between text-xs font-semibold gap-1 overflow-x-auto">
                <button
                  onClick={() => {
                    setActiveTab("FAQ");
                    setSelectedFaq(null);
                  }}
                  className={`flex-1 py-2 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    activeTab === "FAQ"
                      ? "bg-white text-blue-700 shadow-xs font-bold"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                  }`}
                >
                  <HelpCircle size={14} />
                  <span>Respostas</span>
                </button>

                <button
                  onClick={() => setActiveTab("NOVO_CHAMADO")}
                  className={`flex-1 py-2 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    activeTab === "NOVO_CHAMADO"
                      ? "bg-white text-blue-700 shadow-xs font-bold"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                  }`}
                >
                  <AlertTriangle size={14} className="text-amber-500" />
                  <span>Falar Suporte</span>
                </button>

                <button
                  onClick={() => setActiveTab("MEUS_CHAMADOS")}
                  className={`py-2 px-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer relative whitespace-nowrap ${
                    activeTab === "MEUS_CHAMADOS"
                      ? "bg-white text-blue-700 shadow-xs font-bold"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                  }`}
                >
                  <Inbox size={14} />
                  <span>Chamados</span>
                  {openCount > 0 && (
                    <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                  )}
                </button>

                {/* ABA EXCLUSIVA DE ALERTAS PRIORITÁRIOS PARA TAXADORES */}
                {isSreOrTaxador && (
                  <button
                    onClick={() => setActiveTab("ALERTAS_URGENTES")}
                    className={`py-2 px-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer relative whitespace-nowrap ${
                      activeTab === "ALERTAS_URGENTES"
                        ? "bg-red-600 text-white shadow-xs font-bold"
                        : "text-red-700 hover:bg-red-50"
                    }`}
                  >
                    <Flame size={14} className={urgentCount > 0 ? "animate-pulse" : ""} />
                    <span>Urgências</span>
                    {urgentCount > 0 && (
                      <span className="bg-amber-400 text-slate-950 font-black text-[9px] px-1.5 py-0.2 rounded-full">
                        {urgentCount}
                      </span>
                    )}
                  </button>
                )}
              </div>

              {/* CORPO DO CHAT BASEADO NA TAB SELECIONADA */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F8FAFC]">
                {/* TAB 1: FAQ / RESPOSTAS AUTOMÁTICAS */}
                {activeTab === "FAQ" && (
                  <div className="space-y-4">
                    {/* Busca Interna */}
                    <div className="relative">
                      <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Qual a sua dúvida? (Ex: Impressão, Leitura, Faltas...)"
                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900 placeholder:text-slate-400 shadow-2xs"
                      />
                    </div>

                    {/* Exibição detalhada de FAQ Selecionado */}
                    {selectedFaq ? (
                      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-3">
                        <button
                          onClick={() => setSelectedFaq(null)}
                          className="text-xs text-blue-600 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          ← Voltar à lista de dúvidas
                        </button>
                        <h4 className="font-bold text-sm text-slate-900">{selectedFaq.question}</h4>
                        <p className="text-xs text-slate-600 leading-relaxed font-medium bg-blue-50/60 p-3 rounded-xl border border-blue-100">
                          {selectedFaq.summary}
                        </p>
                        <div className="space-y-2 pt-1">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                            Passo a Passo de Resolução:
                          </p>
                          {selectedFaq.steps.map((step, idx) => (
                            <div key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                              <span className="w-4 h-4 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                                {idx + 1}
                              </span>
                              <span>{step}</span>
                            </div>
                          ))}
                        </div>
                        {onOpenManualModal && (
                          <button
                            onClick={() => onOpenManualModal()}
                            className="w-full mt-2 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <BookOpen size={13} />
                            <span>Abrir Manual Completo no Sistema</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      /* Lista Sanfonada de Dúvidas Rápidas */
                      <div className="space-y-2.5">
                        {filteredFaqs.map((faq) => (
                          <div
                            key={faq.id}
                            onClick={() => setSelectedFaq(faq)}
                            className="bg-white p-3.5 rounded-2xl border border-slate-200/80 hover:border-blue-400 shadow-2xs hover:shadow-xs transition-all cursor-pointer space-y-1 group"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold text-blue-700 uppercase bg-blue-50 px-2 py-0.5 rounded-md">
                                {faq.category}
                              </span>
                              <span className="text-[10px] font-semibold text-slate-400">
                                {faq.badgeLabel}
                              </span>
                            </div>
                            <h5 className="font-bold text-xs text-slate-900 group-hover:text-blue-700 transition-colors">
                              {faq.question}
                            </h5>
                            <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                              {faq.summary}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: NOVO CHAMADO COM SELEÇÃO DO TAXADOR DA REGIONAL */}
                {activeTab === "NOVO_CHAMADO" && (
                  <form onSubmit={handleCreateChamado} className="space-y-3.5 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                      <Send size={13} className="text-blue-600" />
                      <span>Registrar Chamado para a Regional</span>
                    </h4>

                    {submitSuccess && (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl font-medium">
                        {submitSuccess}
                      </div>
                    )}

                    {errorMessage && (
                      <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-medium">
                        {errorMessage}
                      </div>
                    )}

                    {/* 1. SELEÇÃO DO TAXADOR DA SRE OU FILA GERAL */}
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                        <span>Destinatário na SRE ({sreRegionalNome || "Regional"}):</span>
                        {loadingTaxadores && <RefreshCw size={11} className="animate-spin text-slate-400" />}
                      </label>
                      <select
                        value={selectedTaxadorEmail}
                        onChange={(e) => setSelectedTaxadorEmail(e.target.value)}
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-800 shadow-2xs"
                      >
                        <option value="">🏢 Fila Geral da SRE (Qualquer Taxador Disponível)</option>
                        {taxadores.map((tax) => (
                          <option key={tax.id} value={tax.email}>
                            👤 {tax.nome} ({tax.email})
                          </option>
                        ))}
                      </select>
                      <p className="text-[10px] text-slate-500 font-medium">
                        * Os técnicos listados acima pertencem exclusivamente à circunscrição da sua SRE.
                      </p>
                    </div>

                    {/* 2. TÓPICO RELACIONADO */}
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">Tópico Relacionado:</label>
                      <select
                        value={topicoRelacionado}
                        onChange={(e) => setTopicoRelacionado(e.target.value)}
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-800 shadow-2xs"
                      >
                        <option value="Upload & Leitura de QI">Upload & Leitura de QI</option>
                        <option value="Impressão & Assinatura Digital">Impressão & Assinatura Digital</option>
                        <option value="Módulo Guia de Faltas">Módulo Guia de Faltas</option>
                        <option value="Guia de Ocorrência & Requerimento">Guia de Ocorrência & Requerimento</option>
                        <option value="Divergência de Matriz ou Componente">Divergência de Matriz ou Componente</option>
                        <option value="Auditoria Urgente / Fechamento de Folha">Auditoria Urgente / Fechamento de Folha</option>
                        <option value="Outros">Outros assuntos</option>
                      </select>
                    </div>

                    {/* 3. DESCRIÇÃO DA DÚVIDA */}
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">
                        Descrição Detalhada do Problema / Dúvida:
                      </label>
                      <textarea
                        rows={3}
                        value={mensagemDuvida}
                        onChange={(e) => setMensagemDuvida(e.target.value)}
                        placeholder="Descreva o que ocorreu (Ex: Enviei o lote #104, mas a disciplina de Educação Física veio sem código de matriz...)"
                        className="w-full p-3 bg-white border border-slate-200 rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900 placeholder:text-slate-400 shadow-2xs resize-none"
                      />
                    </div>

                    {/* BOTÃO MESTRE DE ENVIO */}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-2xl text-xs font-bold transition-all shadow-md hover:shadow-blue-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {submitting ? (
                        <>
                          <RefreshCw size={14} className="animate-spin" />
                          <span>Despachando chamado prioritário...</span>
                        </>
                      ) : (
                        <>
                          <Send size={14} />
                          <span>ENVIAR CHAMADO AO SUPORTE DA SRE</span>
                        </>
                      )}
                    </button>
                  </form>
                )}

                {/* TAB 3: MINHA FILA / MEUS CHAMADOS & PAINEL DE ATENDIMENTO */}
                {activeTab === "MEUS_CHAMADOS" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs uppercase tracking-wider text-slate-600">
                        {isSreOrTaxador ? "Fila Regional de Chamados SRE" : "Seus Chamados de Suporte"}
                      </h4>
                      <button
                        onClick={fetchChamados}
                        className="p-1 text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                        title="Atualizar chamados"
                      >
                        <RefreshCw size={14} className={loadingChamados ? "animate-spin" : ""} />
                      </button>
                    </div>

                    {chamados.length === 0 ? (
                      <div className="bg-white p-6 rounded-2xl border border-slate-200 text-center space-y-2">
                        <Inbox size={28} className="text-slate-400 mx-auto" />
                        <p className="text-xs font-semibold text-slate-700">Nenhum chamado pendente</p>
                        <p className="text-[11px] text-slate-500">
                          {isSreOrTaxador
                            ? "Não há dúvidas pendentes de resposta na comarca regional."
                            : "Você ainda não abriu chamados de suporte técnico."}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {chamados.map((c) => (
                          <div
                            key={c.id}
                            className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-2.5 text-xs"
                          >
                            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                              <span className="font-bold text-slate-900 flex items-center gap-1.5">
                                <span>Chamado #{c.id}</span>
                                <span className="text-[10px] font-normal text-slate-500">({c.topico_relacionado})</span>
                              </span>

                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  c.status === "ABERTO"
                                    ? "bg-amber-100 text-amber-800"
                                    : c.status === "RESPONDIDO" || c.status === "RESOLVIDO"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {c.status}
                              </span>
                            </div>

                            <div className="space-y-1">
                              <p className="text-slate-600 text-[11px]">
                                <span className="font-bold text-slate-800">{c.emissor_nome}</span> • SRE: <span className="font-semibold text-slate-800">{c.sre_id}</span>
                              </p>

                              {c.taxador_destino_email ? (
                                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-800 text-[10px] font-medium">
                                  <AtSign size={10} className="text-blue-600" />
                                  <span>Responsável: <strong className="font-bold">{c.taxador_destino_email}</strong></span>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px]">
                                  <Users size={10} />
                                  <span>Fila Geral da Regional</span>
                                </div>
                              )}
                            </div>

                            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-slate-800 font-medium leading-relaxed">
                              "{c.mensagem_duvida}"
                            </div>

                            {c.resposta_taxador ? (
                              <div className="bg-emerald-50/80 p-3 rounded-xl border border-emerald-200 space-y-1">
                                <p className="font-bold text-emerald-950 text-[11px] flex items-center gap-1">
                                  <UserCheck size={13} className="text-emerald-600" />
                                  Parecer de {c.taxador_nome || "Taxador SRE"}:
                                </p>
                                <p className="text-emerald-900 text-xs leading-relaxed font-medium">
                                  {c.resposta_taxador}
                                </p>
                              </div>
                            ) : (
                              isSreOrTaxador && (
                                <div className="pt-2 border-t border-slate-100 space-y-2">
                                  <textarea
                                    rows={2}
                                    value={respostaTaxadorInput[c.id] || ""}
                                    onChange={(e) =>
                                      setRespostaTaxadorInput({ ...respostaTaxadorInput, [c.id]: e.target.value })
                                    }
                                    placeholder="Digite o parecer técnico para a escola..."
                                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                                  />
                                  <button
                                    onClick={() => handleResponderChamado(c.id)}
                                    disabled={respondingId === c.id}
                                    className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
                                  >
                                    {respondingId === c.id ? (
                                      <span>Enviando parecer...</span>
                                    ) : (
                                      <>
                                        <CheckCircle2 size={13} />
                                        <span>Enviar Resposta & Sanar Dúvida</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              )
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 4: FILA DE AUDITORIAS PRIORITÁRIAS & GUIAS URGENTES (TAXADOR SRE) */}
                {activeTab === "ALERTAS_URGENTES" && isSreOrTaxador && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Flame size={16} className="text-red-500" />
                        <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800">
                          Alertas & Guias Prioritárias SRE
                        </h4>
                      </div>

                      <button
                        onClick={fetchNotificacoesUrgentes}
                        className="p-1 text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                        title="Atualizar alertas"
                      >
                        <RefreshCw size={14} className={loadingNotificacoes ? "animate-spin" : ""} />
                      </button>
                    </div>

                    {/* BOTÃO DE SIMULAÇÃO RÁPIDA (PARA TESTE EM TEMPO REAL) */}
                    <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-red-500/10 border border-amber-300/80 rounded-2xl p-3 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-amber-900 flex items-center gap-1.5">
                          <Zap size={13} className="text-amber-600" />
                          Simulador de Envio Urgente
                        </span>
                        <span className="text-[10px] text-amber-700 font-mono font-bold">Modo Teste</span>
                      </div>
                      <p className="text-[11px] text-amber-800 leading-snug">
                        Acione um envio emergencial fictício de escola para testar o disparo imediato do Toast Notification em tela.
                      </p>
                      <button
                        onClick={handleSimularEnvioUrgente}
                        disabled={isSimulatingAlert}
                        className="w-full py-2 bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-700 hover:to-amber-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {isSimulatingAlert ? (
                          <>
                            <RefreshCw size={13} className="animate-spin" />
                            <span>Emitindo alerta na rede...</span>
                          </>
                        ) : (
                          <>
                            <Flame size={13} className="text-yellow-300" />
                            <span>Simular Envio de Guia Urgente (Disparar Toast)</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* LISTA DE GUIAS PRIORITÁRIAS */}
                    {notificacoesUrgentes.length === 0 ? (
                      <div className="bg-white p-6 rounded-2xl border border-slate-200 text-center space-y-2">
                        <CheckCheck size={28} className="text-emerald-500 mx-auto" />
                        <p className="text-xs font-semibold text-slate-700">Fila de Prioridades Zerada</p>
                        <p className="text-[11px] text-slate-500">
                          Nenhuma unidade escolar possui guias com auditoria urgente pendente no momento.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {notificacoesUrgentes.map((notif) => (
                          <div
                            key={notif.id}
                            className={`bg-white p-4 rounded-2xl border transition-all text-xs space-y-2.5 ${
                              notif.status === "PENDENTE"
                                ? "border-amber-400/90 shadow-sm ring-2 ring-amber-400/20"
                                : "border-slate-200 opacity-75"
                            }`}
                          >
                            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                              <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
                                <Building2 size={13} className="text-blue-600 shrink-0" />
                                <span className="truncate max-w-[220px]">{notif.escola_nome}</span>
                              </span>

                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  notif.status === "PENDENTE"
                                    ? "bg-red-100 text-red-800 animate-pulse"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {notif.status === "PENDENTE" ? "🚨 URGENTE" : notif.status}
                              </span>
                            </div>

                            <div className="space-y-1 text-[11px]">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                                  {notif.tipo_guia}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  {new Date(notif.criado_em_utc).toLocaleDateString("pt-BR")} às{" "}
                                  {new Date(notif.criado_em_utc).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                                </span>
                              </div>

                              <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200/70 text-amber-950 font-medium leading-relaxed mt-1.5">
                                <p className="font-bold text-[10px] text-amber-800 uppercase tracking-wider mb-0.5">
                                  Justificativa / Enquadramento de Urgência:
                                </p>
                                {notif.motivo_urgencia}
                              </div>
                            </div>

                            <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                              <button
                                onClick={() => {
                                  handleMarkAsRead(notif.id);
                                  setIsOpen(false);
                                  if (onNavigateAudit) {
                                    onNavigateAudit(notif.tipo_guia, notif.referencia_id);
                                  }
                                }}
                                className="flex-1 py-1.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                              >
                                <Zap size={13} className="text-amber-400 fill-current" />
                                <span>Iniciar Auditoria Técnica</span>
                              </button>

                              {notif.status === "PENDENTE" && (
                                <button
                                  onClick={() => handleDismissToast(notif.id)}
                                  className="py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                                  title="Marcar como atendido/dispensado"
                                >
                                  Dispensar
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* RODAPÉ DO CHAT */}
              <div className="p-3 bg-slate-100 border-t border-slate-200 text-center text-[10px] text-slate-500 font-medium">
                SISTEMA DE GERENCIAMENTO DE GUIAS • SEE-MG
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
};

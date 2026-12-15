import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  X,
  BookOpen,
  HelpCircle,
  CheckCircle2,
  Lock,
  FileText,
  Calculator,
  UploadCloud,
  ChevronDown,
  Copy,
  ExternalLink,
  Sparkles,
  ShieldAlert,
  ArrowRight,
  Filter,
  Check,
  RefreshCw,
  Layers
} from "lucide-react";

export interface FAQItem {
  id: string;
  question: string;
  category: string;
  targetAudience: string;
  requiredMinLevel: "ESCOLA" | "TAXADOR" | "ADMIN_SRE";
  badgeLabel: string;
  summary: string;
  steps: string[];
  manualFilename: string;
  manualTitle: string;
  tags: string[];
}

export interface IndexedSection {
  id: string;
  title: string;
  manualTitle: string;
  manualFilename: string;
  category: string;
  requiredMinLevel: "ESCOLA" | "TAXADOR" | "ADMIN_SRE";
  requiredRoleLabel: string;
  snippet: string;
  fullContent: string;
  steps?: string[];
  tags: string[];
}

export interface HelpCenterProps {
  user: any;
  token?: string;
  onOpenManual?: (filename: string) => void;
  onClose?: () => void;
  className?: string;
}

// Fallback local caso o backend demore ou esteja offline
const LOCAL_FALLBACK_FAQS: FAQItem[] = [
  {
    id: "faq-impressao-bloqueada",
    question: "Por que o botão de impressão exibe o ícone de cadeado 🔒 e está bloqueado?",
    category: "Impressão & Assinatura",
    targetAudience: "Secretários Escolares e Diretores de Escola",
    requiredMinLevel: "ESCOLA",
    badgeLabel: "Nível 3 • Escola",
    summary: "O botão de impressão oficial em PDF fica desativado enquanto a guia está em análise no setor de pagamento da SRE (status AGUARDANDO_TAXACAO). O documento impresso com chancela digital só é liberado após a homologação do Taxador.",
    steps: [
      "Envie o lote de guias na Unidade Escolar e certifique-se de que o status mudou para 'AGUARDANDO_TAXACAO'.",
      "Aguarde a verificação técnica e o cálculo previdenciário realizados pelo Taxador na Fila Regional da SRE.",
      "Assim que o Taxador clicar em 'HOMOLOGAR GUIA', a situação do lote mudará imediatamente para 'APROVADA'.",
      "Acesse novamente o painel da escola: o botão de impressão estará destravado para emissão do documento oficial em PDF."
    ],
    manualFilename: "manual-emissor-diretor-local.md",
    manualTitle: "Manual do Usuário: Escola (Secretário e Diretor)",
    tags: ["impressao", "cadeado", "bloqueada", "aguardando_taxacao", "homologacao", "pdf", "aprovada"]
  },
  {
    id: "faq-envio-pendente",
    question: "Como resolver o erro 'Arquivo rejeitado: Envio pendente' na leitura do QI?",
    category: "Upload & QI",
    targetAudience: "Secretários Escolares",
    requiredMinLevel: "ESCOLA",
    badgeLabel: "Nível 3 • Escola",
    summary: "A barreira automática de segurança recusa PDFs cujo processo de emissão no portal gerador de origem não foi finalizado ou encontra-se em modo rascunho/pendente.",
    steps: [
      "Acesse o sistema gerador oficial da SEE-MG de onde o Quadro Informativo (QI) foi extraído.",
      "Certifique-se de concluir a emissão final do documento antes de fazer o download.",
      "Faça o download da versão final homologada em formato PDF.",
      "Retorne ao Gerenciador de Guias, abra a caixa de envio (Dropzone) e processe o novo arquivo PDF."
    ],
    manualFilename: "manual-passo-a-passo-operacional.md",
    manualTitle: "Passo a Passo Operacional Geral",
    tags: ["envio pendente", "rejeitado", "barreira", "pdf", "upload", "quadro informativo", "qi"]
  },
  {
    id: "faq-aec-vs-rb",
    question: "Como funciona a identificação automática de matérias AEC e RB no Espelho do QI?",
    category: "Upload & QI",
    targetAudience: "Secretários Escolares e Taxadores",
    requiredMinLevel: "ESCOLA",
    badgeLabel: "Nível 3 • Escola",
    summary: "O leitor inteligente converte automaticamente os códigos numéricos de disciplinas da SEE-MG. Códigos de Atividade de Enriquecimento Curricular (11-378, 11-379 e 11-380) recebem a sigla AEC, enquanto as demais recebem RB (Regência de Bloco).",
    steps: [
      "Faça o upload do PDF do Quadro Informativo no Módulo QI.",
      "Na Etapa 2 (Espelho Oficial), verifique a coluna de tipo de disciplina.",
      "Códigos 11-378, 11-379 e 11-380 exibem automaticamente a sigla 'AEC' com descrição por extenso.",
      "Todas as outras matérias curriculares são marcadas automaticamente com a sigla 'RB'."
    ],
    manualFilename: "manual-emissor-diretor-local.md",
    manualTitle: "Manual do Usuário: Escola (Secretário e Diretor)",
    tags: ["aec", "rb", "disciplinas", "11-378", "11-379", "11-380", "regencia de bloco", "enriquecimento"]
  },
  {
    id: "faq-expurgo-linhas-qi",
    question: "Como realizar o expurgo e remoção de linhas com erros na Guia de QI?",
    category: "Upload & QI",
    targetAudience: "Secretários Escolares",
    requiredMinLevel: "ESCOLA",
    badgeLabel: "Nível 3 • Escola",
    summary: "Para manter a integridade do documento oficial, o Módulo QI não permite digitação livre. Correções são feitas marcando os checkboxes das linhas incorretas para expurgo.",
    steps: [
      "Na Etapa 2 de conferência do lote de QI, desça até o rodapé e clique no botão laranja 'ÁREA DE CORREÇÕES (ETAPA 3)'.",
      "Marque a caixa de seleção (checkbox) ao lado de cada servidor ou contrato que deve ser removido.",
      "Clique no botão 'SALVAR REMOÇÕES E ATUALIZAR GUIA'.",
      "O sistema reprocessará o lote instantaneamente, removendo as linhas selecionadas.",
      "Marque a declaração de responsabilidade e clique em 'ASSINAR E TRAMITAR GUIA'."
    ],
    manualFilename: "manual-emissor-diretor-local.md",
    manualTitle: "Manual do Usuário: Escola (Secretário e Diretor)",
    tags: ["expurgo", "remocao", "checkbox", "etapa 3", "ajuste qi", "excluir linha"]
  },
  {
    id: "faq-modulo-faltas",
    question: "Como utilizar a automação do Módulo Guia de Faltas e apurar ausências?",
    category: "Ocorrências & Faltas",
    targetAudience: "Secretários Escolares e Diretores",
    requiredMinLevel: "ESCOLA",
    badgeLabel: "Nível 3 • Escola",
    summary: "O Módulo de Faltas calcula automaticamente a equivalência entre dias e horas de ausência com base na carga horária e na folha de frequência do servidor.",
    steps: [
      "No menu da Unidade Escolar, acesse o módulo 'GUIA DE FALTAS'.",
      "Clique no botão '+ LANÇAR FALTA'.",
      "Digite o MASP, Nome Completo, Cargo e a Situação de Exercício (SITEX) do servidor.",
      "Informe a quantidade de faltas e o período correspondente.",
      "O sistema aplicará a fórmula de conversão e exibirá o total exato de horas/dias de débito.",
      "Clique em 'EMITIR GUIA DE FALTAS' para gerar o documento com selo de autenticidade Hash SHA-256."
    ],
    manualFilename: "manual-emissor-diretor-local.md",
    manualTitle: "Manual do Usuário: Escola (Secretário e Diretor)",
    tags: ["faltas", "ausencias", "horas", "dias", "sitex", "calculo automatico", "guia de faltas"]
  },
  {
    id: "faq-anexo-requerimento-ocorrencia",
    question: "Como anexar o Requerimento e o QI na Guia de Ocorrência sem divergência?",
    category: "Ocorrências & Faltas",
    targetAudience: "Secretários Escolares",
    requiredMinLevel: "ESCOLA",
    badgeLabel: "Nível 3 • Escola",
    summary: "A Guia de Ocorrência exige dois suportes em PDF: o Quadro Informativo na caixa superior e o Requerimento/Atestado assinado na caixa inferior.",
    steps: [
      "Acesse 'GUIA DE OCORRÊNCIA' e clique em '+ NOVA OCORRÊNCIA'.",
      "No campo superior, anexe o PDF do Quadro Informativo (QI) que serve como base.",
      "No campo inferior, anexe o PDF do Requerimento ou Atestado assinado pelo servidor.",
      "Clique em '+ ADICIONAR NOVO SERVIDOR' para preencher Nome, MASP, Cargo e SITEX.",
      "Clique em '+ REGISTRAR AFASTAMENTO' sob o servidor para detalhar o código SITAF e vigência.",
      "Revise os documentos e clique em 'DESPACHAR OCORRÊNCIA PARA A SRE'."
    ],
    manualFilename: "manual-passo-a-passo-operacional.md",
    manualTitle: "Passo a Passo Operacional Geral",
    tags: ["requerimento", "atestado", "ocorrencia", "anexo", "sitaf", "afastamento", "qi suporte"]
  },
  {
    id: "faq-auditoria-fila-sre",
    question: "Como realizar a auditoria técnica de guias na Fila Regional da SRE?",
    category: "Auditoria & Calculadora",
    targetAudience: "Taxadores da SRE e Analistas de Pagamento",
    requiredMinLevel: "TAXADOR",
    badgeLabel: "Nível 2 • Taxador SRE",
    summary: "A Fila Regional reúne todos os lotes no status AGUARDANDO_TAXACAO enviados pelas escolas da circunscrição para análise detalhada do setor de pagamento.",
    steps: [
      "No painel da SRE, acesse a opção 'FILA REGIONAL SRE'.",
      "Localize a guia desejada e clique no botão 'AUDITAR PROCESSOS'.",
      "Confira os dados cadastrais (MASP, Cargo, SITEX, SITAF e vigências).",
      "Confira a tradução automática das disciplinas por extenso e os selos AEC/RB.",
      "Utilize a Calculadora Previdenciária para validar os valores e contribuições do contrato.",
      "Emita a decisão final: 'HOMOLOGAR GUIA' (aprovar) ou 'DEVOLVER / REPROVAR' (com parecer)."
    ],
    manualFilename: "manual-taxador-regional-sre.md",
    manualTitle: "Manual do Usuário: Taxador SRE (Auditoria e Homologação)",
    tags: ["fila regional", "auditoria", "taxador", "sre", "homologar", "conferência", "pagamento"]
  },
  {
    id: "faq-calculadora-previdenciaria",
    question: "Como operar a Calculadora Previdenciária de Contratos Devidos e Indevidos?",
    category: "Auditoria & Calculadora",
    targetAudience: "Taxadores Regionais e Analistas da SRE",
    requiredMinLevel: "TAXADOR",
    badgeLabel: "Nível 2 • Taxador SRE",
    summary: "Ferramenta de uso exclusivo dos Taxadores da SRE no Módulo de Ocorrências que cruza datas e faixas salariais com as matrizes tributárias oficiais do INSS e RPPS (IPSEMG).",
    steps: [
      "Acesse a tela de auditoria da Guia de Ocorrência na Fila Regional da SRE.",
      "Clique no botão 'CALCULADORA PREVIDENCIÁRIA' (exclusivo para perfil SRE).",
      "O sistema realizará o cruzamento automático com as faixas salariais e alíquotas do INSS e RPPS.",
      "Analise o demonstrativo na tela exibindo os totais de 'Valores Devidos', 'Valores Indevidos' e o acerto líquido sugerido.",
      "Confira os valores para fundamentar o deferimento ou o parecer técnico."
    ],
    manualFilename: "manual-taxador-regional-sre.md",
    manualTitle: "Manual do Usuário: Taxador SRE (Auditoria e Homologação)",
    tags: ["calculadora", "previdenciaria", "inss", "ipsemg", "rpps", "devidos", "indevidos", "taxador"]
  },
  {
    id: "faq-parecer-tecnico-devolucao",
    question: "Por que o Parecer Técnico é obrigatório na devolução de processos pela SRE?",
    category: "Auditoria & Calculadora",
    targetAudience: "Taxadores Regionais SRE",
    requiredMinLevel: "TAXADOR",
    badgeLabel: "Nível 2 • Taxador SRE",
    summary: "Para garantir o devido processo legal e orientar a escola na correção, o sistema exige a justificativa fundamentada antes de permitir a devolução.",
    steps: [
      "Ao identificar uma incorreção na auditoria da guia, clique no botão vermelho 'DEVOLVER / REPROVAR GUIA'.",
      "No campo de texto exibido, digite o 'Parecer Técnico' detalhando a divergência (ex: 'Data de término da licença difere do requerimento').",
      "O botão de confirmação permanecerá bloqueado até o preenchimento da justificativa.",
      "Após confirmar, o status passará para REPROVADA e o parecer ficará visível na tela da escola para correção."
    ],
    manualFilename: "manual-taxador-regional-sre.md",
    manualTitle: "Manual do Usuário: Taxador SRE (Auditoria e Homologação)",
    tags: ["parecer tecnico", "devolucao", "reprovada", "justificativa", "taxador", "sre", "obrigatorio"]
  },
  {
    id: "faq-estrutura-e-matrizes",
    question: "Como realizar a atualização das Matrizes Oficiais (.xlsx) e do Calendário Estadual?",
    category: "Parâmetros & Matrizes",
    targetAudience: "Administrador Regional SRE (ADMIN_SRE)",
    requiredMinLevel: "ADMIN_SRE",
    badgeLabel: "Nível 1 • Admin SRE",
    summary: "O Administrador Regional da SRE gerencia o Cockpit em Cascata, provisiona SREs, ajusta prazos do calendário e faz o upload das planilhas Excel contendo tabelas tributárias e de componentes curriculares.",
    steps: [
      "No painel do Administrador Regional SRE, utilize o menu de botões rápidos.",
      "Clique em '⚙️ PARÂMETROS GLOBAIS' para ajustar as datas de abertura e fechamento da janela do calendário.",
      "Acesse 'MATRIZES OFICIAIS' e envie as planilhas .xlsx atualizadas de Componentes Curriculares, Matriz do INSS e Matriz do IPSEMG.",
      "O sistema reindexará instantaneamente as tabelas aplicadas nas calculadoras."
    ],
    manualFilename: "manual-admin-central-sre.md",
    manualTitle: "Manual do Usuário: Administrador Regional SRE",
    tags: ["matrizes", "xlsx", "calendario", "inss", "ipsemg", "componentes curriculares", "admin sre", "prazos"]
  }
];

export const HelpCenter: React.FC<HelpCenterProps> = ({
  user,
  token,
  onOpenManual,
  onClose,
  className = ""
}) => {
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("Todas");
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>("faq-impressao-bloqueada");
  const [loading, setLoading] = useState<boolean>(false);
  const [faqs, setFaqs] = useState<FAQItem[]>(LOCAL_FALLBACK_FAQS);
  const [indexedSections, setIndexedSections] = useState<IndexedSection[]>([]);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  // Identificação do nível hierárquico do perfil logado
  const userRole = String(user?.role || "").toUpperCase();

  const isAdminSre = !!(
    user?.is_super_admin ||
    userRole === "ADMIN_SRE" ||
    user?.perfil === "ADMIN_SRE"
  );

  const isTaxadorOrAdmin = isAdminSre || (
    userRole === "TAXADOR" ||
    user?.perfil === "TAXADOR"
  );

  const userLevel: "ESCOLA" | "TAXADOR" | "ADMIN_SRE" = isAdminSre
    ? "ADMIN_SRE"
    : isTaxadorOrAdmin
    ? "TAXADOR"
    : "ESCOLA";

  // Categorias disponíveis filtradas por permissão de acesso
  const availableCategories = useMemo(() => {
    const cats = ["Todas", "Upload & QI", "Impressão & Assinatura", "Ocorrências & Faltas"];
    if (isTaxadorOrAdmin) cats.push("Auditoria & Calculadora");
    if (isAdminSre) cats.push("Parâmetros & Matrizes");
    return cats;
  }, [isTaxadorOrAdmin, isAdminSre]);

  // Efeito de busca no backend com debounce
  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const authToken = token || user?.token || localStorage.getItem("token") || "";
        const res = await fetch(`/api/v1/suporte/busca?q=${encodeURIComponent(searchTerm)}`, {
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
        });

        if (res.ok) {
          const data = await res.json();
          if (data.faqs && Array.isArray(data.faqs)) {
            setFaqs(data.faqs);
          }
          if (data.indexedSections && Array.isArray(data.indexedSections)) {
            setIndexedSections(data.indexedSections);
          }
        } else {
          // Fallback para filtro local
          filterLocalFaqs(searchTerm);
        }
      } catch (err) {
        filterLocalFaqs(searchTerm);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [searchTerm, token, userLevel]);

  const filterLocalFaqs = (term: string) => {
    const q = term.toLowerCase().trim();
    const filtered = LOCAL_FALLBACK_FAQS.filter(faq => {
      // RBAC
      if (!isAdminSre) {
        if (!isTaxadorOrAdmin && faq.requiredMinLevel !== "ESCOLA") return false;
        if (isTaxadorOrAdmin && faq.requiredMinLevel === "ADMIN_SRE") return false;
      }
      if (!q) return true;
      return (
        faq.question.toLowerCase().includes(q) ||
        faq.summary.toLowerCase().includes(q) ||
        faq.category.toLowerCase().includes(q) ||
        faq.tags.some(t => t.includes(q))
      );
    });
    setFaqs(filtered);
    setIndexedSections([]);
  };

  // Filtragem final da lista de FAQs exibida com base na categoria selecionada
  const displayedFaqs = useMemo(() => {
    return faqs.filter(faq => {
      // Aplicar filtro estrito de RBAC
      if (!isAdminSre) {
        if (!isTaxadorOrAdmin && faq.requiredMinLevel !== "ESCOLA") return false;
        if (isTaxadorOrAdmin && faq.requiredMinLevel === "ADMIN_SRE") return false;
      }
      if (selectedCategory !== "Todas" && faq.category !== selectedCategory) {
        return false;
      }
      return true;
    });
  }, [faqs, selectedCategory, isTaxadorOrAdmin, isAdminSre]);

  const handleCopySolution = (faq: FAQItem) => {
    const textToCopy = `📌 [SUPORTE SEE-MG] ${faq.question}\n\n${faq.summary}\n\nPASSO A PASSO:\n` +
      faq.steps.map((s, idx) => `${idx + 1}. ${s}`).join("\n") +
      `\n\n📖 Origem: ${faq.manualTitle}`;

    navigator.clipboard.writeText(textToCopy);
    setCopyFeedback(faq.id);
    setTimeout(() => setCopyFeedback(null), 2500);
  };

  const handleShortcutClick = (queryText: string, category: string = "Todas") => {
    setSearchTerm(queryText);
    setSelectedCategory(category);
  };

  return (
    <div className={`min-h-full bg-[#F0F4F9] text-slate-800 font-sans p-4 md:p-8 rounded-[28px] ${className}`}>
      {/* Top Banner / Gemini Ambient Header */}
      <div className="max-w-5xl mx-auto space-y-8">
        
        {/* Header Branding */}
        <div className="text-center space-y-3 relative">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-blue-600/10 via-purple-600/10 to-pink-600/10 border border-blue-200/50 text-blue-800 text-xs font-semibold tracking-wide uppercase shadow-xs">
            <Sparkles size={14} className="text-blue-600 animate-pulse" />
            <span>CENTRAL DE AJUDA & SUPORTE INTELLIGENT • ESTILO GEMINI</span>
          </div>

          <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight text-slate-900 font-display">
            Como podemos <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent">ajudar você</span> hoje?
          </h2>

          <p className="text-sm md:text-base text-slate-600 max-w-2xl mx-auto font-normal">
            Base de conhecimento unificada em Linguagem Simples com respostas diretas e suporte contextual por perfil de atuação (<span className="font-semibold text-slate-800">{userLevel === "ADMIN_SRE" ? "Nível Administrador Regional SRE" : userLevel === "TAXADOR" ? "Nível Taxador SRE" : "Nível Unidade Escolar"}</span>).
          </p>

          {onClose && (
            <button
              onClick={onClose}
              className="absolute top-0 right-0 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-full transition-all cursor-pointer"
              title="Fechar Central de Ajuda"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* BARRA DE PESQUISA CENTRALIZADA (MATERIAL DESIGN 3 - GEMINI STYLE) */}
        <div className="relative max-w-2xl mx-auto w-full group">
          <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
            <Search size={22} />
          </div>

          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Como podemos ajudar você hoje? (Ex: Impressão bloqueada, upload QI, faltas...)"
            className="w-full pl-14 pr-12 py-4 text-base font-medium bg-white border border-slate-200/90 rounded-full shadow-md hover:shadow-lg focus:shadow-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all text-slate-900 placeholder:text-slate-400"
          />

          {searchTerm ? (
            <button
              onClick={() => setSearchTerm("")}
              className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              title="Limpar pesquisa"
            >
              <X size={20} />
            </button>
          ) : (
            loading && (
              <div className="absolute inset-y-0 right-0 pr-4 flex items-center text-blue-600">
                <RefreshCw size={18} className="animate-spin" />
              </div>
            )
          )}
        </div>

        {/* ATALHOS DE TERMOS RÁPIDOS (Pills / Chips de Busca) */}
        <div className="flex flex-wrap items-center justify-center gap-2 max-w-3xl mx-auto text-xs font-medium">
          <span className="text-slate-500 flex items-center gap-1 font-semibold mr-1">
            <Sparkles size={13} className="text-amber-500" /> Dúvidas frequentes:
          </span>
          <button
            onClick={() => handleShortcutClick("impressao bloqueada", "Impressão & Assinatura")}
            className="px-3 py-1.5 bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50/80 text-slate-700 hover:text-blue-700 rounded-full shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Lock size={12} className="text-amber-600" /> Impressão Bloqueada 🔒
          </button>

          <button
            onClick={() => handleShortcutClick("envio pendente", "Upload & QI")}
            className="px-3 py-1.5 bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50/80 text-slate-700 hover:text-blue-700 rounded-full shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
          >
            <UploadCloud size={12} className="text-blue-600" /> Envio Pendente QI
          </button>

          <button
            onClick={() => handleShortcutClick("aec", "Upload & QI")}
            className="px-3 py-1.5 bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50/80 text-slate-700 hover:text-blue-700 rounded-full shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
          >
            <BookOpen size={12} className="text-purple-600" /> Disciplinas AEC vs RB
          </button>

          <button
            onClick={() => handleShortcutClick("faltas", "Ocorrências & Faltas")}
            className="px-3 py-1.5 bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50/80 text-slate-700 hover:text-blue-700 rounded-full shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
          >
            <FileText size={12} className="text-emerald-600" /> Guia de Faltas
          </button>

          {isTaxadorOrAdmin && (
            <button
              onClick={() => handleShortcutClick("calculadora", "Auditoria & Calculadora")}
              className="px-3 py-1.5 bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50/80 text-slate-700 hover:text-blue-700 rounded-full shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Calculator size={12} className="text-indigo-600" /> Calculadora Previdenciária
            </button>
          )}
        </div>

        {/* GRID DE ATALHOS RÁPIDOS POR CARDS (ROUNDED-[24PX] BRANCOS) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1: Dúvidas de Upload & QI */}
          <div
            onClick={() => handleShortcutClick("qi", "Upload & QI")}
            className="bg-white p-6 rounded-[24px] border border-slate-200/80 shadow-xs hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between hover:border-blue-300 relative overflow-hidden"
          >
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold group-hover:scale-110 transition-transform">
                <UploadCloud size={24} />
              </div>
              <h3 className="font-bold text-lg text-slate-900 group-hover:text-blue-600 transition-colors">
                Dúvidas de Upload & QI
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Leitura automática de PDFs, rejeição por 'Envio pendente', expurgo de linhas incorretas e conversão AEC vs. RB.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-blue-600">
              <span>Ver tópicos de upload</span>
              <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* Card 2: Impressão Bloqueada & Chancela */}
          <div
            onClick={() => handleShortcutClick("impressao", "Impressão & Assinatura")}
            className="bg-white p-6 rounded-[24px] border border-slate-200/80 shadow-xs hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between hover:border-amber-300 relative overflow-hidden"
          >
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold group-hover:scale-110 transition-transform">
                <Lock size={24} />
              </div>
              <h3 className="font-bold text-lg text-slate-900 group-hover:text-amber-600 transition-colors">
                Impressão Bloqueada 🔒
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Entenda o fluxo de liberação do botão de impressão PDF após a homologação e chancela do Taxador na SRE.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-amber-600">
              <span>Ver regras de liberação</span>
              <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* Card 3: Calculadora ou Faltas (Sintonizado por perfil) */}
          {isTaxadorOrAdmin ? (
            <div
              onClick={() => handleShortcutClick("calculadora", "Auditoria & Calculadora")}
              className="bg-white p-6 rounded-[24px] border border-slate-200/80 shadow-xs hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between hover:border-indigo-300 relative overflow-hidden"
            >
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold group-hover:scale-110 transition-transform">
                  <Calculator size={24} />
                </div>
                <h3 className="font-bold text-lg text-slate-900 group-hover:text-indigo-600 transition-colors">
                  Calculadora Previdenciária
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Apuração automática de valores devidos e indevidos, cruzamento com alíquotas INSS e RPPS IPSEMG para Taxadores SRE.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-indigo-600">
                <span>Instruções da SRE</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          ) : (
            <div
              onClick={() => handleShortcutClick("faltas", "Ocorrências & Faltas")}
              className="bg-white p-6 rounded-[24px] border border-slate-200/80 shadow-xs hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between hover:border-emerald-300 relative overflow-hidden"
            >
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold group-hover:scale-110 transition-transform">
                  <FileText size={24} />
                </div>
                <h3 className="font-bold text-lg text-slate-900 group-hover:text-emerald-600 transition-colors">
                  Guia de Faltas & Ausências
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Lançamento de frequência com cálculo automático de equivalência em dias e horas de débito funcional.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-emerald-600">
                <span>Ver Módulo de Faltas</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          )}
        </div>

        {/* BARRA DE FILTROS POR CATEGORIA */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 overflow-x-auto gap-2 pt-2">
          <div className="flex items-center gap-1.5">
            <Filter size={15} className="text-slate-400 ml-1 mr-1" />
            {availableCategories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-white text-slate-600 hover:bg-slate-200/70 border border-slate-200"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <span className="text-xs font-medium text-slate-500 whitespace-nowrap hidden sm:inline">
            Exibindo <span className="font-bold text-slate-800">{displayedFaqs.length}</span> tópicos de suporte
          </span>
        </div>

        {/* SEÇÃO DE RESOLUÇÃO DE ERROS (ACCORDION SANFONADO SLIDE-DOWN) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-xl text-slate-900 flex items-center gap-2">
              <HelpCircle size={20} className="text-blue-600" />
              Perguntas Frequentes e Resolução de Erros (FAQ)
            </h3>
            {searchTerm && (
              <span className="text-xs bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full border border-blue-200 font-medium">
                Busca: "{searchTerm}"
              </span>
            )}
          </div>

          {displayedFaqs.length === 0 ? (
            <div className="bg-white p-8 rounded-[24px] border border-slate-200 text-center space-y-3">
              <ShieldAlert size={36} className="text-slate-400 mx-auto" />
              <h4 className="font-bold text-slate-800 text-base">Nenhum tópico encontrado para sua pesquisa</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Tente buscar com palavras-chave mais genéricas como "upload", "impressão", "faltas" ou "SRE".
              </p>
              <button
                onClick={() => {
                  setSearchTerm("");
                  setSelectedCategory("Todas");
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Limpar filtros e ver todos
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedFaqs.map((faq) => {
                const isExpanded = expandedFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className={`bg-white rounded-[20px] border transition-all overflow-hidden ${
                      isExpanded
                        ? "border-blue-300 shadow-md ring-1 ring-blue-500/20"
                        : "border-slate-200/80 shadow-2xs hover:border-slate-300 hover:shadow-xs"
                    }`}
                  >
                    {/* Header do Accordion */}
                    <button
                      onClick={() => setExpandedFaqId(isExpanded ? null : faq.id)}
                      className="w-full p-5 text-left flex items-start justify-between gap-4 cursor-pointer select-none"
                    >
                      <div className="space-y-1.5 pr-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                            faq.requiredMinLevel === "ADMIN_SRE"
                              ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                              : faq.requiredMinLevel === "TAXADOR"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}>
                            {faq.badgeLabel}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                            • {faq.category}
                          </span>
                        </div>

                        <h4 className="font-bold text-slate-900 text-base md:text-lg leading-snug">
                          {faq.question}
                        </h4>
                      </div>

                      <div className={`p-1.5 rounded-full bg-slate-100 text-slate-500 transition-transform duration-300 ${isExpanded ? "rotate-180 bg-blue-50 text-blue-600" : ""}`}>
                        <ChevronDown size={18} />
                      </div>
                    </button>

                    {/* Conteúdo Expansível do Accordion (Slide Down) */}
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.28, ease: "easeInOut" }}
                          className="overflow-hidden border-t border-slate-100 bg-slate-50/50"
                        >
                          <div className="p-5 md:p-6 space-y-5 text-sm text-slate-700">
                            {/* Resumo em Linguagem Simples */}
                            <div className="bg-blue-50/60 p-4 rounded-2xl border border-blue-100/80">
                              <p className="font-medium text-blue-900 leading-relaxed text-xs md:text-sm">
                                💡 <span className="font-bold">Resumo Direto:</span> {faq.summary}
                              </p>
                            </div>

                            {/* Passo a Passo Numerado Sequencial */}
                            {faq.steps && faq.steps.length > 0 && (
                              <div className="space-y-3">
                                <h5 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                                  <CheckCircle2 size={15} className="text-emerald-600" />
                                  Passo a Passo de Solução:
                                </h5>

                                <ol className="space-y-2 pl-2">
                                  {faq.steps.map((step, idx) => (
                                    <li key={idx} className="flex items-start gap-3 text-xs md:text-sm">
                                      <span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[11px] flex items-center justify-center mt-0.5">
                                        {idx + 1}
                                      </span>
                                      <span className="text-slate-700 font-medium leading-relaxed">
                                        {step}
                                      </span>
                                    </li>
                                  ))}
                                </ol>
                              </div>
                            )}

                            {/* Rodapé do Card com Ações */}
                            <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between flex-wrap gap-3">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleCopySolution(faq)}
                                  className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
                                >
                                  {copyFeedback === faq.id ? (
                                    <>
                                      <Check size={14} className="text-emerald-600" />
                                      <span className="text-emerald-700 font-bold">Copiado!</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy size={14} className="text-slate-500" />
                                      <span>Copiar Solução</span>
                                    </>
                                  )}
                                </button>

                                {onOpenManual && (
                                  <button
                                    onClick={() => onOpenManual(faq.manualFilename)}
                                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                                  >
                                    <BookOpen size={14} />
                                    <span>Abrir Manual Completo ({faq.manualFilename})</span>
                                  </button>
                                )}
                              </div>

                              <span className="text-[11px] text-slate-600 font-medium">
                                Fonte oficial: <span className="text-slate-800 font-semibold">{faq.manualTitle}</span>
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RESULTADOS DE SEÇÕES INDEXADAS DOS MANUAIS .MD (Quando houver busca) */}
        {searchTerm && indexedSections.length > 0 && (
          <div className="space-y-4 pt-4 border-t border-slate-200">
            <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
              <BookOpen size={18} className="text-purple-600" />
              Trechos Encontrados nos Manuais Oficiais ({indexedSections.length})
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {indexedSections.map((sec) => (
                <div
                  key={sec.id}
                  className="bg-white p-5 rounded-[20px] border border-slate-200 shadow-2xs space-y-2 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200 inline-block">
                      {sec.manualTitle}
                    </span>
                    <h5 className="font-bold text-slate-900 text-sm">{sec.title}</h5>
                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                      {sec.snippet}
                    </p>
                  </div>

                  {onOpenManual && (
                    <div className="pt-2">
                      <button
                        onClick={() => onOpenManual(sec.manualFilename)}
                        className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
                      >
                        <span>Ler seção completa no manual</span>
                        <ExternalLink size={12} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

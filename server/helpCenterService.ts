import fs from "fs";
import path from "path";

export type HelpHierarchyLevel = "ESCOLA" | "TAXADOR" | "ADMIN_SRE";

export interface HelpDocSection {
  id: string;
  title: string;
  manualTitle: string;
  manualFilename: string;
  category: string;
  requiredMinLevel: HelpHierarchyLevel;
  requiredRoleLabel: string;
  snippet: string;
  fullContent: string;
  steps?: string[];
  tags: string[];
  relevanceScore?: number;
}

export interface FAQItem {
  id: string;
  question: string;
  category: string;
  targetAudience: string;
  requiredMinLevel: HelpHierarchyLevel;
  badgeLabel: string;
  summary: string;
  steps: string[];
  manualFilename: string;
  manualTitle: string;
  tags: string[];
}

let indexedSectionsCache: HelpDocSection[] | null = null;

/**
 * Mapeia o perfil do usuário JWT para o nível hierárquico dos 4 perfis ativos
 */
export function getUserHierarchyLevel(user: any): HelpHierarchyLevel {
  if (!user) return "ESCOLA";
  const role = String(user.role || user.perfil || "").toUpperCase();

  if (role === "ADMIN_SRE") {
    return "ADMIN_SRE";
  }

  if (role === "TAXADOR") {
    return "TAXADOR";
  }

  return "ESCOLA";
}

const CURATED_FAQS: FAQItem[] = [
  {
    id: "faq-impressao-bloqueada",
    question: "Por que o botão de impressão exibe o ícone de cadeado 🔒 e está bloqueado?",
    category: "Impressão & Assinatura",
    targetAudience: "Secretários Escolares e Diretores de Escola",
    requiredMinLevel: "ESCOLA",
    badgeLabel: "Nível 3 • Escola",
    summary: "O botão de impressão oficial em PDF fica desativado enquanto a guia está em análise no setor de pagamento da SRE (status AGUARDANDO_TAXACAO). O documento oficial com chancela só é liberado após a homologação do Taxador.",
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
    summary: "Ferramenta dos Taxadores da SRE no Módulo de Ocorrências que cruza datas e faixas salariais com as matrizes tributárias oficiais do INSS e RPPS (IPSEMG).",
    steps: [
      "Acesse a tela de auditoria da Guia de Ocorrência na Fila Regional da SRE.",
      "Clique no botão 'CALCULADORA PREVIDENCIÁRIA'.",
      "O sistema realizará o cruzamento automático com as faixas salariais e alíquotas do INSS e RPPS.",
      "Analise o demonstrativo na tela exibindo os totais de 'Valores Devidos', 'Valores Indevidos' e o acerto líquido sugerido.",
      "Confira os valores para fundamentar o deferimento ou o parecer técnico."
    ],
    manualFilename: "manual-taxador-regional-sre.md",
    manualTitle: "Manual do Usuário: Taxador SRE (Auditoria e Homologação)",
    tags: ["calculadora", "previdenciaria", "inss", "ippsemg", "rpps", "devidos", "indevidos", "taxador"]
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
    question: "Como realizar a atualização das Matrizes Oficiais (.xlsx) e do Calendário Regional?",
    category: "Parâmetros & Matrizes",
    targetAudience: "Administrador Regional da SRE",
    requiredMinLevel: "ADMIN_SRE",
    badgeLabel: "Nível 1 • Administrador SRE",
    summary: "O Administrador SRE gerencia o Cockpit Regional, cadastra SREs e unidades, ajusta prazos do calendário e faz o upload das planilhas Excel contendo tabelas tributárias e de componentes curriculares.",
    steps: [
      "No painel do Administrador SRE, utilize os controles administrativos no topo.",
      "Clique em '⚙️ PARÂMETROS GLOBAIS' para ajustar as datas de abertura e fechamento da janela do calendário.",
      "Acesse 'MATRIZES OFICIAIS' e envie as planilhas .xlsx atualizadas de Componentes Curriculares, Matriz do INSS e Matriz do IPSEMG.",
      "O sistema reindexará instantaneamente as tabelas aplicadas nas calculadoras."
    ],
    manualFilename: "manual-admin-central-sre.md",
    manualTitle: "Manual do Usuário: Administrador SRE",
    tags: ["matrizes", "xlsx", "calendario", "inss", "ipsemg", "componentes curriculares", "admin sre", "prazos"]
  }
];

export function buildIndexFromDocsFolder(): HelpDocSection[] {
  if (indexedSectionsCache) return indexedSectionsCache;

  const docsDir = path.join(process.cwd(), "docs");
  const sections: HelpDocSection[] = [];

  if (!fs.existsSync(docsDir)) {
    indexedSectionsCache = [];
    return indexedSectionsCache;
  }

  function walkAndIndex(currentDir: string) {
    const files = fs.readdirSync(currentDir);
    for (const f of files) {
      const fullPath = path.join(currentDir, f);
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory()) {
        walkAndIndex(fullPath);
      } else if (f.endsWith(".md")) {
        const relativeFile = path.relative(docsDir, fullPath).replace(/\\/g, "/");
        const content = fs.readFileSync(fullPath, "utf-8");

        let manualTitle = f.replace(".md", "");
        let reqLevel: HelpHierarchyLevel = "ESCOLA";
        let reqRoleLabel = "Escola";

        if (relativeFile.includes("admin-central") || relativeFile.includes("perfis") || relativeFile.includes("arquitetura")) {
          reqLevel = "ADMIN_SRE";
          reqRoleLabel = "Administrador SRE";
        } else if (relativeFile.includes("taxador") || relativeFile.includes("sre") || relativeFile.includes("taxacao")) {
          reqLevel = "TAXADOR";
          reqRoleLabel = "Taxador SRE";
        }

        const lines = content.split("\n");
        let currentHeader = "";
        let currentBuffer: string[] = [];
        let secIndex = 0;

        for (const line of lines) {
          if (line.startsWith("# ") || line.startsWith("## ") || line.startsWith("### ")) {
            if (currentHeader && currentBuffer.length > 0) {
              const fullText = currentBuffer.join("\n").trim();
              if (fullText.length > 30) {
                const titleText = currentHeader.replace(/^#+\s*/, "").replace(/^[0-9.]+\s*/, "");
                const stepMatches = fullText.match(/^\s*([0-9]+\.|\*|-)\s+(.*)$/gm);
                const steps = stepMatches ? stepMatches.slice(0, 6).map(s => s.replace(/^\s*([0-9]+\.|\*|-)\s*/, "").trim()) : undefined;

                sections.push({
                  id: `${relativeFile}-${secIndex++}`,
                  title: titleText,
                  manualTitle,
                  manualFilename: relativeFile,
                  category: reqLevel === "ADMIN_SRE" ? "Parâmetros & Matrizes" : reqLevel === "TAXADOR" ? "Auditoria & Calculadora" : "Upload & QI",
                  requiredMinLevel: reqLevel,
                  requiredRoleLabel: reqRoleLabel,
                  snippet: fullText.substring(0, 220).replace(/[#*`_]/g, "") + "...",
                  fullContent: fullText,
                  steps,
                  tags: titleText.toLowerCase().split(/\s+/).filter(w => w.length > 3)
                });
              }
            }
            if (line.startsWith("# ")) {
              manualTitle = line.replace("# ", "").trim();
            }
            currentHeader = line;
            currentBuffer = [line];
          } else {
            currentBuffer.push(line);
          }
        }

        if (currentHeader && currentBuffer.length > 0) {
          const fullText = currentBuffer.join("\n").trim();
          if (fullText.length > 30) {
            const titleText = currentHeader.replace(/^#+\s*/, "");
            sections.push({
              id: `${relativeFile}-${secIndex++}`,
              title: titleText,
              manualTitle,
              manualFilename: relativeFile,
              category: reqLevel === "ADMIN_SRE" ? "Parâmetros & Matrizes" : reqLevel === "TAXADOR" ? "Auditoria & Calculadora" : "Upload & QI",
              requiredMinLevel: reqLevel,
              requiredRoleLabel: reqRoleLabel,
              snippet: fullText.substring(0, 220).replace(/[#*`_]/g, "") + "...",
              fullContent: fullText,
              tags: titleText.toLowerCase().split(/\s+/).filter(w => w.length > 3)
            });
          }
        }
      }
    }
  }

  try {
    walkAndIndex(docsDir);
  } catch (err) {
    console.error("[HELP CENTER SERVICE] Erro ao indexar pasta docs:", err);
  }

  indexedSectionsCache = sections;
  return indexedSectionsCache;
}

export function searchHelpCenter(
  queryTerm: string,
  userLevel: HelpHierarchyLevel
) {
  const normalizedQuery = (queryTerm || "").toLowerCase().trim();
  const rawQueryWords = normalizedQuery.split(/\s+/).filter(w => w.length >= 2);

  const allowedFaqs = CURATED_FAQS.filter(faq => {
    if (userLevel === "ADMIN_SRE") return true;
    if (userLevel === "TAXADOR") return faq.requiredMinLevel === "ESCOLA" || faq.requiredMinLevel === "TAXADOR";
    return faq.requiredMinLevel === "ESCOLA";
  });

  if (!normalizedQuery) {
    return {
      query: "",
      totalMatches: allowedFaqs.length,
      faqs: allowedFaqs,
      indexedSections: []
    };
  }

  const scoredFaqs = allowedFaqs.map(faq => {
    let score = 0;
    const qLower = faq.question.toLowerCase();
    const sumLower = faq.summary.toLowerCase();
    const catLower = faq.category.toLowerCase();

    if (qLower.includes(normalizedQuery)) score += 100;
    if (sumLower.includes(normalizedQuery)) score += 40;
    if (catLower.includes(normalizedQuery)) score += 30;

    for (const tag of faq.tags) {
      if (normalizedQuery.includes(tag) || tag.includes(normalizedQuery)) score += 25;
    }

    for (const word of rawQueryWords) {
      if (qLower.includes(word)) score += 15;
      if (sumLower.includes(word)) score += 10;
    }

    return { ...faq, relevanceScore: score };
  }).filter(f => f.relevanceScore > 0)
    .sort((a, b) => b.relevanceScore - a.relevanceScore);

  const allSections = buildIndexFromDocsFolder();
  const allowedSections = allSections.filter(sec => {
    if (userLevel === "ADMIN_SRE") return true;
    if (userLevel === "TAXADOR") return sec.requiredMinLevel === "ESCOLA" || sec.requiredMinLevel === "TAXADOR";
    return sec.requiredMinLevel === "ESCOLA";
  });

  const scoredSections = allowedSections.map(sec => {
    let score = 0;
    const titleLower = sec.title.toLowerCase();
    const contentLower = sec.fullContent.toLowerCase();

    if (titleLower.includes(normalizedQuery)) score += 80;
    if (contentLower.includes(normalizedQuery)) score += 30;

    for (const word of rawQueryWords) {
      if (titleLower.includes(word)) score += 12;
      if (contentLower.includes(word)) score += 5;
    }

    return { ...sec, relevanceScore: score };
  }).filter(s => s.relevanceScore > 0)
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, 8);

  return {
    query: queryTerm,
    totalMatches: scoredFaqs.length + scoredSections.length,
    faqs: scoredFaqs,
    indexedSections: scoredSections
  };
}

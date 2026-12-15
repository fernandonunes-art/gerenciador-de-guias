import React from "react";
import { CheckCircle, AlertTriangle, FileEdit, Archive, ArrowUpRight } from "lucide-react";
import { cn } from "../lib/utils";

export interface StatusCountItem {
  aprovadas: number;
  reprovadas: number;
  emPreenchimento: number;
  concluidas: number;
}

export interface ConectaRhStatusGridProps {
  uploads?: Array<{ status: string; extracted_data?: string | null }>;
  customCounts?: StatusCountItem;
  selectedStatus?: string;
  onSelectStatus?: (status: string) => void;
  title?: string;
  subtitle?: string;
  flowType?: "QI" | "OCORRENCIA" | "FALTAS" | "GERAL";
  className?: string;
}

export function ConectaRhStatusGrid({
  uploads = [],
  customCounts,
  selectedStatus = "TODOS",
  onSelectStatus,
  title,
  subtitle,
  flowType = "GERAL",
  className = ""
}: ConectaRhStatusGridProps) {
  // Cálculo das métricas em tempo real caso não sejam passadas manualmente
  const counts = React.useMemo<StatusCountItem>(() => {
    if (customCounts) return customCounts;

    let aprovadas = 0;
    let reprovadas = 0;
    let emPreenchimento = 0;
    let concluidas = 0;

    uploads.forEach(u => {
      const st = String(u.status || "").toUpperCase();
      if (st === "APROVADA" || st === "CONCLUIDO_E_ASSINADO" || st === "COMPLETED") {
        aprovadas++;
      } else if (st === "REPROVADA" || st === "DEVOLVIDO") {
        reprovadas++;
      } else if (
        st === "EM_PREENCHIMENTO" || 
        st === "PENDING" || 
        st === "UPLOADED" || 
        st === "EXTRACTED" || 
        st === "AGUARDANDO_TAXACAO" ||
        st === "ASSINADO_DIRETOR" ||
        st === "AGUARDANDO_ASSINATURA"
      ) {
        emPreenchimento++;
      } else if (st === "CONSOLIDADO") {
        concluidas++;
      } else {
        emPreenchimento++;
      }
    });

    return { aprovadas, reprovadas, emPreenchimento, concluidas };
  }, [uploads, customCounts]);

  const totalGeral = counts.aprovadas + counts.reprovadas + counts.emPreenchimento + counts.concluidas;

  const blocks = [
    {
      id: "APROVADA",
      label: flowType === "GERAL" ? "GUIAS APROVADAS DA SRE" : "GUIAS APROVADAS",
      count: counts.aprovadas,
      colorClass: "text-[#137333]", // Verde Floresta Institucional
      bgClass: "bg-[#E6F4EA]",
      borderClass: "border-[#CEEAD6]",
      icon: <CheckCircle size={16} className="text-[#137333]" />,
      desc: "Processos homologados com aval técnico e prontos para arquivamento",
      badgeText: "Aval Técnico OK",
      activeBg: "bg-[#F0FDF4] ring-2 ring-[#137333]/30"
    },
    {
      id: "REPROVADA",
      label: flowType === "GERAL" ? "GUIAS REPROVADAS / CORREÇÃO DA SRE" : "GUIAS REPROVADAS / AJUSTES",
      count: counts.reprovadas,
      colorClass: "text-[#D93025]", // Vermelho Coral
      bgClass: "bg-[#FCE8E6]",
      borderClass: "border-[#FAD2CF]",
      icon: <AlertTriangle size={16} className="text-[#D93025]" />,
      desc: "Lotes devolvidos com notas técnicas para correção escolar",
      badgeText: "Devolvido p/ Ajuste",
      activeBg: "bg-[#FEF2F2] ring-2 ring-[#D93025]/30"
    },
    {
      id: "EM_PREENCHIMENTO",
      label: flowType === "GERAL" ? "GUIAS EM PREENCHIMENTO NA SRE" : "GUIAS EM PREENCHIMENTO",
      count: counts.emPreenchimento,
      colorClass: "text-[#F2994A]", // Laranja Regulatório (#F2994A)
      bgClass: "bg-[#FEF7E0]",
      borderClass: "border-[#FEEFC3]",
      icon: <FileEdit size={16} className="text-[#F2994A]" />,
      desc: "Volumetria de rascunhos ativos nas escolas da jurisdição",
      badgeText: "Em Tramitação",
      activeBg: "bg-[#FFFBEB] ring-2 ring-[#F2994A]/30"
    },
    {
      id: "CONCLUIDO_E_ASSINADO",
      label: flowType === "GERAL" ? "GUIAS CONCLUÍDAS DA SRE" : "GUIAS CONCLUÍDAS",
      count: counts.concluidas,
      colorClass: "text-[#1A73E8]", // Azul Corporativo Real (#1A73E8)
      bgClass: "bg-[#E8F0FE]",
      borderClass: "border-[#D2E3FC]",
      icon: <Archive size={16} className="text-[#1A73E8]" />,
      desc: "Processos com dupla checagem, assinados e arquivados",
      badgeText: "Ciclo Concluído",
      activeBg: "bg-[#EFF6FF] ring-2 ring-[#1A73E8]/30"
    }
  ];

  return (
    <section className={cn("w-full space-y-3 font-sans", className)}>
      {/* Header Institucional G-Guia.IA */}
      {(title || subtitle) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
          <div>
            {title && (
              <h3 className="text-sm font-bold text-[#202124] tracking-tight flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#1A73E8]"></span>
                {title}
              </h3>
            )}
            {subtitle && <p className="text-xs text-[#5F6368] mt-0.5">{subtitle}</p>}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-[#5F6368] bg-[#F1F3F4] px-2.5 py-1 rounded-full border border-[#E0E4EC]">
              Volume Total: <strong className="text-[#202124]">{totalGeral}</strong> processos
            </span>
            {onSelectStatus && selectedStatus !== "TODOS" && (
              <button
                type="button"
                onClick={() => onSelectStatus("TODOS")}
                className="text-[11px] font-bold text-[#1A73E8] hover:underline cursor-pointer bg-white px-2.5 py-1 rounded-full border border-[#1A73E8]/30"
              >
                Limpar Filtro
              </button>
            )}
          </div>
        </div>
      )}

      {/* Grid Horizontal de 4 Blocos Estatísticos Lineares (Padrão G-Guia.IA) */}
      <div className="bg-white rounded-2xl border border-[#E0E4EC] shadow-xs overflow-hidden divide-y md:divide-y-0 md:divide-x divide-[#E0E4EC] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {blocks.map(block => {
          const isSelected = selectedStatus === block.id;
          const isClickable = !!onSelectStatus;

          return (
            <div
              key={block.id}
              onClick={() => {
                if (isClickable) {
                  onSelectStatus(isSelected ? "TODOS" : block.id);
                }
              }}
              className={cn(
                "p-5 transition-all relative flex flex-col justify-between group",
                isClickable ? "cursor-pointer hover:bg-[#F8F9FA]" : "",
                isSelected ? block.activeBg : "bg-white"
              )}
            >
              {/* Topo do Bloco: Rótulo e Badge */}
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <span className={cn("p-1.5 rounded-lg border", block.bgClass, block.borderClass)}>
                    {block.icon}
                  </span>
                  <span className="text-[11px] font-bold tracking-wider text-[#5F6368] uppercase leading-tight">
                    {block.label}
                  </span>
                </div>

                {isClickable && (
                  <ArrowUpRight
                    size={14}
                    className={cn(
                      "text-[#5F6368] opacity-0 group-hover:opacity-100 transition-opacity",
                      isSelected ? "opacity-100 text-[#1A73E8]" : ""
                    )}
                  />
                )}
              </div>

              {/* Número Grande Centralizado */}
              <div className="my-2 text-center sm:text-left">
                <div className={cn("text-4xl font-extrabold tracking-tight font-sans leading-none", block.colorClass)}>
                  {block.count}
                </div>
              </div>

              {/* Rodapé do Bloco: Subtítulo e Mini-Badge */}
              <div className="mt-3 pt-2.5 border-t border-[#F1F3F4] flex items-center justify-between gap-2">
                <p className="text-[11px] text-[#5F6368] leading-tight line-clamp-1">
                  {block.desc}
                </p>
                <span
                  className={cn(
                    "text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 border",
                    block.bgClass,
                    block.borderClass,
                    block.colorClass
                  )}
                >
                  {block.badgeText}
                </span>
              </div>

              {/* Barra indicadora inferior */}
              <div
                className={cn(
                  "absolute bottom-0 left-0 right-0 h-[3px] transition-all",
                  isSelected ? "bg-current" : "bg-transparent group-hover:bg-current/30",
                  block.colorClass
                )}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}

import React, { useState, useEffect } from "react";
import { 
  Shield, 
  CheckCircle, 
  AlertTriangle, 
  Users, 
  DollarSign, 
  RotateCw, 
  Search, 
  Filter, 
  Lock, 
  Unlock, 
  Clock, 
  Activity, 
  FileText,
  Building,
  UserCheck,
  ChevronDown
} from "lucide-react";

interface RegionalAuditReportsProps {
  token: string;
  isAdminSre: boolean;
}

interface SreItem {
  id_sre: number;
  nome_sre: string;
  cidade: string;
  superintendente: string;
  email_admin: string;
}

interface UserAuditItem {
  id: number;
  nome: string;
  email: string;
  masp: string;
  role: string;
  sre_nome: string;
  escola_nome: string;
  status: string;
  is_valid: boolean;
  error_details: string[];
}

interface MovementLog {
  id: number;
  username: string;
  role: string;
  endpoint: string;
  details: string;
  timestamp_utc: string;
  signature_hash: string;
}

interface ReportData {
  sres: SreItem[];
  metrics: {
    total_users: number;
    roles_breakdown: {
      admin_sre: number;
      taxadores: number;
      diretores: number;
      emissores: number;
    };
    valid_profiles: number;
    valid_percentage: string;
    invalid_profiles: number;
    financial_impact: number;
  };
  users: UserAuditItem[];
  movement_logs: MovementLog[];
}

export function RegionalAuditReports({ token, isAdminSre }: RegionalAuditReportsProps) {
  const [selectedSre, setSelectedSre] = useState<string>("ALL");
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filterIntegrity, setFilterIntegrity] = useState<"ALL" | "VALID" | "INVALID">("ALL");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string>("");

  const fetchReport = async (sreId: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/reports/regional-audit?sre_id=${sreId}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Erro ao carregar relatório de auditoria.");
      }
      const data: ReportData = await res.json();
      setReportData(data);
    } catch (err: any) {
      setError(err.message || "Falha na comunicação com o servidor.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport(selectedSre);
  }, [selectedSre]);

  const handleToggleStatus = async (userEmail: string, currentStatus: string) => {
    const newStatus = currentStatus === "Ativo" ? "Inativo" : "Ativo";
    if (!confirm(`Deseja alterar o status da credencial ${userEmail} para '${newStatus}'?`)) {
      return;
    }
    setActionLoading(userEmail);
    setActionSuccess("");
    try {
      const res = await fetch("/api/admin/users/toggle-status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ email: userEmail, new_status: newStatus })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao atualizar status.");
      }
      setActionSuccess(`Status de ${userEmail} alterado para ${newStatus}!`);
      setTimeout(() => setActionSuccess(""), 4000);
      fetchReport(selectedSre);
    } catch (err: any) {
      alert(err.message || "Erro ao alterar status.");
    } finally {
      setActionLoading(null);
    }
  };

  if (!isAdminSre) {
    return (
      <div className="bg-rose-50 border-2 border-rose-200 p-8 rounded-[24px] text-center space-y-3 font-sans my-4">
        <Shield size={40} className="mx-auto text-rose-600 animate-bounce" />
        <h3 className="text-lg font-black text-rose-900 uppercase tracking-tight">Acesso Restrito</h3>
        <p className="text-xs text-rose-700 max-w-md mx-auto">
          Este módulo de varredura e auditoria cadastral de regionais é exclusivo para o perfil Administrador Regional da SRE (ADMIN_SRE).
        </p>
      </div>
    );
  }

  const filteredUsers = (reportData?.users || []).filter((u) => {
    const matchesSearch = 
      u.nome.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.masp.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.sre_nome.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.escola_nome.toLowerCase().includes(searchQuery.toLowerCase());

    if (filterIntegrity === "VALID") return matchesSearch && u.is_valid;
    if (filterIntegrity === "INVALID") return matchesSearch && !u.is_valid;
    return matchesSearch;
  });

  return (
    <div className="bg-[#F0F4F9] p-6 rounded-[24px] border border-stone-200 space-y-6 text-stone-900 font-sans shadow-sm">
      
      {/* HEADER DO MÓDULO DE RELATÓRIOS */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white p-6 rounded-[24px] border border-stone-200 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-blue-100 text-blue-900 rounded-xl">
              <Activity size={20} className="text-blue-700 animate-pulse" />
            </span>
            <div>
              <h2 className="text-base font-black uppercase text-stone-900 tracking-tight font-mono">
                📊 RELATÓRIOS E AUDITORIA CADASTRAL DE REGIONAIS
              </h2>
              <p className="text-xs text-stone-600 font-medium">
                Varredura ao vivo em tempo de execução das Superintendências Regionais de Ensino (SEE-MG)
              </p>
            </div>
          </div>
        </div>

        {/* 1. FILTRO DE VARREDURA POR SRE (LOOKUP SELECTION) */}
        <div className="w-full lg:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative shrink-0">
            <label className="block text-[10px] font-mono font-black text-stone-500 uppercase tracking-wider mb-1">
              Inspecionar Superintendência Regional:
            </label>
            <div className="relative">
              <select
                value={selectedSre}
                onChange={(e) => setSelectedSre(e.target.value)}
                className="w-full sm:w-[320px] bg-stone-50 hover:bg-stone-100 border-2 border-stone-300 rounded-xl px-4 py-2.5 text-xs font-bold text-stone-800 shadow-xs focus:ring-2 focus:ring-blue-500 focus:outline-hidden transition-all appearance-none pr-10 cursor-pointer"
              >
                <option value="ALL">
                  [✓] Visualizar Consolidado Estadual (Todas as SREs)
                </option>
                {(reportData?.sres || []).map((sre) => (
                  <option key={sre.id_sre} value={String(sre.id_sre)}>
                    SRE {sre.nome_sre} ({sre.cidade})
                  </option>
                ))}
              </select>
              <ChevronDown size={16} className="absolute right-3 top-3 text-stone-500 pointer-events-none" />
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchReport(selectedSre)}
            disabled={loading}
            className="self-end px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs active:scale-95 disabled:opacity-50"
          >
            <RotateCw size={14} className={loading ? "animate-spin" : ""} />
            <span>Atualizar</span>
          </button>
        </div>
      </div>

      {actionSuccess && (
        <div className="bg-emerald-50 border-2 border-emerald-300 p-4 rounded-xl text-emerald-900 font-bold text-xs flex items-center gap-2 animate-fadeIn">
          <CheckCircle size={16} className="text-emerald-600 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {error && (
        <div className="bg-rose-50 border-2 border-rose-300 p-4 rounded-xl text-rose-900 font-bold text-xs flex items-center gap-2">
          <AlertTriangle size={16} className="text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. PAINEL DE MÉTRICAS E VOLUMETRIA DE PERFIS (ESTILO GEMINI) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* CARD 1: CONTROLE GERAL DE CONTAS */}
        <div className="bg-white p-5 rounded-[24px] border border-stone-200 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-black uppercase text-stone-500 tracking-wider">
              1. Controle Geral de Contas
            </span>
            <span className="p-2 bg-blue-50 text-blue-700 rounded-2xl">
              <Users size={18} />
            </span>
          </div>

          <div>
            <div className="text-3xl font-black text-stone-900 font-mono">
              {loading ? "..." : (reportData?.metrics.total_users || 0)}
            </div>
            <p className="text-[11px] text-stone-500 font-medium">Usuários Registrados na Regional</p>
          </div>

          <div className="pt-3 border-t border-stone-100 grid grid-cols-2 gap-2 text-[10px]">
            <div className="bg-stone-50 p-1.5 rounded-lg border border-stone-200">
              <span className="text-stone-500 block">Admin SRE:</span>
              <span className="font-bold text-stone-800">{reportData?.metrics.roles_breakdown.admin_sre || 0}</span>
            </div>
            <div className="bg-stone-50 p-1.5 rounded-lg border border-stone-200">
              <span className="text-stone-500 block">Taxadores:</span>
              <span className="font-bold text-stone-800">{reportData?.metrics.roles_breakdown.taxadores || 0}</span>
            </div>
            <div className="bg-stone-50 p-1.5 rounded-lg border border-stone-200">
              <span className="text-stone-500 block">Diretores:</span>
              <span className="font-bold text-stone-800">{reportData?.metrics.roles_breakdown.diretores || 0}</span>
            </div>
            <div className="bg-stone-50 p-1.5 rounded-lg border border-stone-200">
              <span className="text-stone-500 block">Secretários:</span>
              <span className="font-bold text-stone-800">{reportData?.metrics.roles_breakdown.emissores || 0}</span>
            </div>
          </div>
        </div>

        {/* CARD 2: AUDITORIA DE INTEGRIDADE */}
        <div className="bg-white p-5 rounded-[24px] border border-stone-200 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-black uppercase text-emerald-600 tracking-wider">
              2. Auditoria de Integridade
            </span>
            <span className="p-2 bg-emerald-50 text-emerald-700 rounded-2xl">
              <CheckCircle size={18} />
            </span>
          </div>

          <div>
            <div className="flex items-baseline gap-2">
              <div className="text-3xl font-black text-emerald-700 font-mono">
                {loading ? "..." : (reportData?.metrics.valid_profiles || 0)}
              </div>
              <span className="text-xs font-bold text-emerald-600 bg-emerald-100 px-2 py-0.5 rounded-full">
                {reportData?.metrics.valid_percentage || "100.0"}%
              </span>
            </div>
            <p className="text-[11px] text-stone-500 font-medium">Cadastros 100% Corretos e Validados</p>
          </div>

          <div className="pt-3 border-t border-stone-100 text-[11px] text-emerald-800 bg-emerald-50/50 p-2 rounded-xl">
            ✓ Sem inconsistências de e-mail, MASP ou chaves estrangeiras.
          </div>
        </div>

        {/* CARD 3: PAINEL DE ALERTA DE INCONSISTÊNCIAS */}
        <div className="bg-white p-5 rounded-[24px] border border-stone-200 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-black uppercase text-amber-600 tracking-wider">
              3. Painel de Alerta (Pente-Fino)
            </span>
            <span className="p-2 bg-amber-50 text-amber-700 rounded-2xl">
              <AlertTriangle size={18} />
            </span>
          </div>

          <div>
            <div className="text-3xl font-black text-amber-700 font-mono">
              {loading ? "..." : (reportData?.metrics.invalid_profiles || 0)}
            </div>
            <p className="text-[11px] text-stone-500 font-medium">Inconsistências ou Dados Corrompidos</p>
          </div>

          <div className="pt-3 border-t border-stone-100 text-[10px] text-amber-800 bg-amber-50/60 p-2 rounded-xl space-y-1">
            <p className="font-bold uppercase font-mono text-[9px]">Falhas Detectadas:</p>
            <p className="text-[10px] leading-tight">MASP fora de padrão, e-mail não institucional ou falta de vínculo.</p>
          </div>
        </div>

        {/* CARD 4: IMPACTO FINANCEIRO DA CALCULADORA */}
        <div className="bg-white p-5 rounded-[24px] border border-stone-200 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-black uppercase text-indigo-600 tracking-wider">
              4. Impacto Financeiro Apurado
            </span>
            <span className="p-2 bg-indigo-50 text-indigo-700 rounded-2xl">
              <DollarSign size={18} />
            </span>
          </div>

          <div>
            <div className="text-2xl sm:text-3xl font-black text-indigo-950 font-mono truncate">
              {loading ? "..." : (reportData?.metrics.financial_impact || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
            </div>
            <p className="text-[11px] text-stone-500 font-medium">Valores Devidos e Calculados (INSS/RPPS)</p>
          </div>

          <div className="pt-3 border-t border-stone-100 text-[10px] text-indigo-900 bg-indigo-50/50 p-2 rounded-xl">
            Calculadora de Faltas & Licenças (Cruzamento de tabelas previdenciárias).
          </div>
        </div>
      </div>

      {/* 3. TABELA DINÂMICA DE AUDITORIA CRÍTICA DE PERFIS (DATA INTEGRITY LIST) */}
      <div className="bg-white rounded-[24px] border border-stone-200 p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h3 className="text-sm font-black uppercase text-stone-900 tracking-tight font-mono flex items-center gap-2">
              <FileText size={16} className="text-blue-600" />
              Tabela de Auditoria Crítica de Perfis Cadastrados
            </h3>
            <p className="text-xs text-stone-500">
              Pente-fino em tempo de execução nos atributos de identificação e vínculos multi-tenant
            </p>
          </div>

          {/* BARRA DE PESQUISA E FILTRO */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative shrink-0">
              <input
                type="text"
                placeholder="Buscar operador, e-mail, MASP..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-stone-50 border border-stone-300 rounded-xl px-3 py-1.5 pl-8 text-xs font-medium text-stone-800 focus:ring-2 focus:ring-blue-500 focus:outline-hidden w-full sm:w-[220px]"
              />
              <Search size={14} className="absolute left-2.5 top-2 text-stone-400" />
            </div>

            <div className="flex items-center bg-stone-100 p-1 rounded-xl border border-stone-200">
              <button
                type="button"
                onClick={() => setFilterIntegrity("ALL")}
                className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer ${
                  filterIntegrity === "ALL" ? "bg-white text-stone-900 shadow-xs" : "text-stone-600 hover:text-stone-900"
                }`}
              >
                Todos ({reportData?.users.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setFilterIntegrity("VALID")}
                className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer ${
                  filterIntegrity === "VALID" ? "bg-emerald-600 text-white shadow-xs" : "text-emerald-700 hover:text-emerald-900"
                }`}
              >
                Íntegros ({reportData?.metrics.valid_profiles || 0})
              </button>
              <button
                type="button"
                onClick={() => setFilterIntegrity("INVALID")}
                className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer ${
                  filterIntegrity === "INVALID" ? "bg-rose-600 text-white shadow-xs" : "text-rose-700 hover:text-rose-900"
                }`}
              >
                Com Erro ({reportData?.metrics.invalid_profiles || 0})
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-stone-200">
          <table className="w-full text-left text-xs text-stone-800 font-sans">
            <thead className="bg-stone-100 text-[10px] font-mono font-black uppercase tracking-wider text-stone-600 border-b border-stone-200">
              <tr>
                <th className="p-3.5">Dados do Operador</th>
                <th className="p-3.5">Função (RBAC)</th>
                <th className="p-3.5">Chaves Identificadoras (MASP / Email)</th>
                <th className="p-3.5">Status de Validação Cadastral</th>
                <th className="p-3.5 text-right">Controle Lógico</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-stone-500 font-mono text-xs">
                    <RotateCw size={18} className="animate-spin mx-auto mb-2 text-blue-600" />
                    Executando varredura e validação cadastral...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-stone-500 font-mono text-xs">
                    Nenhum registro localizado com os filtros selecionados.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.email} className="hover:bg-stone-50/80 transition-colors">
                    {/* DADOS DO OPERADOR */}
                    <td className="p-3.5">
                      <div className="font-bold text-stone-900">{user.nome}</div>
                      <div className="text-[10px] text-stone-500 flex items-center gap-1 mt-0.5">
                        <Building size={11} className="text-stone-400 shrink-0" />
                        <span>SRE {user.sre_nome} • {user.escola_nome}</span>
                      </div>
                    </td>

                    {/* PERFIL / FUNÇÃO (RBAC) */}
                    <td className="p-3.5">
                      <span className="px-2.5 py-1 bg-stone-100 border border-stone-300 text-stone-800 rounded-lg text-[10px] font-bold font-mono uppercase inline-block">
                        {user.role}
                      </span>
                    </td>

                    {/* CHAVES IDENTIFICADORAS */}
                    <td className="p-3.5 font-mono text-[11px]">
                      <div className="font-bold text-stone-800">{user.email}</div>
                      <div className="text-[10px] text-stone-500">MASP: <strong className="text-stone-700">{user.masp}</strong></div>
                    </td>

                    {/* STATUS DE VALIDAÇÃO CADASTRAL */}
                    <td className="p-3.5">
                      {user.is_valid ? (
                        <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-full text-[10px] font-black font-mono uppercase inline-flex items-center gap-1 shadow-2xs">
                          <CheckCircle size={12} className="text-emerald-600" />
                          ✓ Cadastro Íntegro
                        </span>
                      ) : (
                        <div className="space-y-1">
                          <span className="px-2.5 py-1 bg-rose-100 text-rose-800 border border-rose-300 rounded-full text-[10px] font-black font-mono uppercase inline-flex items-center gap-1 shadow-2xs">
                            <AlertTriangle size={12} className="text-rose-600 animate-pulse" />
                            ⚠️ Erro de Cadastro
                          </span>
                          <div className="text-[9.5px] text-rose-700 font-sans font-medium bg-rose-50 p-1.5 rounded-lg border border-rose-200">
                            {user.error_details.map((err, idx) => (
                              <div key={idx} className="flex items-center gap-1">
                                <span>•</span>
                                <span>{err}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </td>

                    {/* CONTROLE LÓGICO */}
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(user.email, user.status)}
                        disabled={actionLoading === user.email}
                        className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer border shadow-2xs inline-flex items-center gap-1.5 active:scale-95 ${
                          user.status === "Ativo"
                            ? "bg-stone-900 text-white hover:bg-rose-700 border-stone-800"
                            : "bg-emerald-600 text-white hover:bg-emerald-700 border-emerald-700"
                        }`}
                      >
                        {actionLoading === user.email ? (
                          <RotateCw size={12} className="animate-spin" />
                        ) : user.status === "Ativo" ? (
                          <>
                            <Lock size={12} />
                            <span>Bloquear</span>
                          </>
                        ) : (
                          <>
                            <Unlock size={12} />
                            <span>Ativar</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. LOGS DE MOVIMENTAÇÃO CRONOLÓGICA (UTC) */}
      <div className="bg-white rounded-[24px] border border-stone-200 p-6 space-y-4 shadow-xs">
        <div>
          <h3 className="text-sm font-black uppercase text-stone-900 tracking-tight font-mono flex items-center gap-2">
            <Clock size={16} className="text-indigo-600" />
            Logs de Movimentação Cronológica e Transmissão Atômica (Fuso UTC)
          </h3>
          <p className="text-xs text-stone-500">
            Trilhas de auditoria imutáveis com carimbo de data/hora UTC mestre do servidor e Hash de Assinatura SHA-256
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-stone-200">
          <table className="w-full text-left text-xs text-stone-800 font-mono">
            <thead className="bg-stone-100 text-[10px] font-black uppercase tracking-wider text-stone-600 border-b border-stone-200">
              <tr>
                <th className="p-3">Data/Hora de Envio (UTC)</th>
                <th className="p-3">Usuário Responsável</th>
                <th className="p-3">Role / Perfil</th>
                <th className="p-3">Endpoint / Operação</th>
                <th className="p-3">Hash de Assinatura (SHA-256)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-[11px]">
              {(reportData?.movement_logs || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-stone-400">
                    Nenhum log de movimentação registrado no período.
                  </td>
                </tr>
              ) : (
                (reportData?.movement_logs || []).map((log) => (
                  <tr key={log.id} className="hover:bg-stone-50">
                    <td className="p-3 font-bold text-indigo-900">{log.timestamp_utc || "UTC Timestamp"}</td>
                    <td className="p-3 font-semibold text-stone-800">{log.username || "Sistema"}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 bg-stone-100 border border-stone-200 text-stone-700 rounded text-[9.5px] font-bold">
                        {log.role || "SYSTEM"}
                      </span>
                    </td>
                    <td className="p-3 text-stone-600 max-w-[200px] truncate">{log.endpoint}</td>
                    <td className="p-3 text-[10px] text-stone-500 font-mono">{log.signature_hash}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}

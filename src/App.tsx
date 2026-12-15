import { useState, useEffect, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import { Upload, FileText, CheckCircle, XCircle, Clock, Search, LogOut, Shield, Database, Activity, Plus, ToggleLeft, ToggleRight, Printer, Mail, Key, Building, ArrowRight, Layers, Filter, ChevronDown, Check, UserCheck, Cloud, Trash2, Calendar, BarChart3, PieChart, Edit3, Lock, Phone, PhoneCall, Camera, CheckCircle2, Users, Settings, BookOpen, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { GuiaDeQiDocument, cleanInformacoes, resolveCargoSimbolo } from "./components/GuiaDeQiDocument";
import { GuiaPreviewModal } from "./components/GuiaPreviewModal";
import { DelegacaoEmissor } from "./components/DelegacaoEmissor";
import { DelegacaoDiretor } from "./components/DelegacaoDiretor";
import { GoogleWorkspaceControl } from "./components/GoogleWorkspaceControl";
import GuiaFaltasManager from "./components/GuiaFaltasManager";
import { ModalIngestaoComponentes } from "./components/ModalIngestaoComponentes";
import { CentralMatrizesGlobais } from "./components/CentralMatrizesGlobais";
import { CardPerfilUsuario } from "./components/CardPerfilUsuario";
import { RegionalAuditReports } from "./components/RegionalAuditReports";
import { ManualsModal } from "./components/ManualsModal";
import { WidgetSuporteEstadual } from "./components/WidgetSuporteEstadual";
import { ConectaRhStatusGrid } from "./components/ConectaRhStatusGrid";
import { sortServidores } from "./utils/sortServidores";

// --- Types ---
type Role = "ADMIN_SRE" | "TAXADOR" | "DIRETOR" | "SECRETARIO";

// --- Global Fetch Interceptor to synchronize Tenant-Switch Context headers ---
try {
  const originalFetch = window.fetch;
  Object.defineProperty(window, "fetch", {
    value: async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const savedUserStr = localStorage.getItem("user");
      const rawCtx = localStorage.getItem("superAdminContext");
      const superAdminContext =
        rawCtx === "TAXADOR" || rawCtx === "TAXADOR_SRE"
          ? "TAXADOR"
          : rawCtx === "ADMIN_SRE" || rawCtx === "SUPER_ADMIN" || rawCtx === "SRE_ADMIN"
          ? "ADMIN_SRE"
          : null;
      const tempSreName = localStorage.getItem("tempSreName");
      
      if (savedUserStr) {
        try {
          const u = JSON.parse(savedUserStr);
          const isAdminSreUser = u.role === "ADMIN_SRE" || u.is_super_admin;
          if (isAdminSreUser && (superAdminContext === "ADMIN_SRE" || superAdminContext === "TAXADOR") && tempSreName) {
            const actingRole = superAdminContext === "ADMIN_SRE" ? "ADMIN_SRE" : "TAXADOR";
            init = init || {};
            if (init.headers instanceof Headers) {
              init.headers.set("x-acting-role", actingRole);
              init.headers.set("x-acting-sre", tempSreName);
            } else if (Array.isArray(init.headers)) {
              init.headers.push(["x-acting-role", actingRole]);
              init.headers.push(["x-acting-sre", tempSreName]);
            } else {
              init.headers = {
                ...init.headers,
                "x-acting-role": actingRole,
                "x-acting-sre": tempSreName
              };
            }
          }
        } catch (e) {}
      }
      return originalFetch.call(window, input, init);
    },
    writable: true,
    configurable: true
  });
} catch (e) {
  console.warn("Could not redefine window.fetch safely:", e);
}

interface User {
  token: string;
  role: Role;
  name?: string;
  profile?: string;
  email?: string;
  codigo_escola?: string;
  schoolName?: string;
  municipio_sre?: string;
  is_super_admin?: boolean;
  masp?: string;
  telefone?: string;
  ramal?: string;
  avatar_url?: string;
}

interface UploadEntry {
  id: number;
  filename: string;
  status: "PENDING" | "COMPLETED" | "FAILED" | "APROVADA" | "REPROVADA" | "EM_PREENCHIMENTO" | "AGUARDANDO_ASSINATURA" | "CONCLUIDO_E_ASSINADO" | "AGUARDANDO_TAXACAO" | "CONSOLIDADO";
  extracted_data: string;
  timestamp: string;
  username?: string;
  rejection_notes?: string;
  nome_escola?: string;
  municipio_sre?: string;
  codigo_escola?: string;
  total_requerimentos?: number;
  pending_requerimentos?: number;
}

interface AuditLog {
  id: number;
  user_id: number;
  username: string;
  role: string;
  endpoint: string;
  method: string;
  status_code: number;
  details?: string;
  timestamp: string;
}

interface Escuela {
  id_escola: number;
  codigo_escola: string;
  nome_escola: string;
  municipio_sre: string;
  email_escola: string;
  status: "Ativo" | "Inativo";
  total_qis: number;
  data_cadastro?: string;
}

// --- Utils ---
const cn = (...args: any[]) => args.filter(Boolean).join(" ");

function LockTooltip({ dateString }: { dateString: string }) {
  if (!dateString) return null;
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return null;
  
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  
  const formatted = `${day}/${month}/${year} às ${hours}:${minutes}`;

  return (
    <span className="group/lock relative inline-block cursor-help ml-1.5 select-none align-middle" id="lock-tooltip-container">
      <span className="animate-pulse">🔒</span>
      <span 
        id="lock-tooltip-box"
        className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 bg-[#141414] text-white text-[9.5px] font-mono font-bold py-2 px-2.5 rounded shadow-[4px_4px_0px_0px_rgba(245,158,11,1)] border border-[#141414] scale-95 opacity-0 group-hover/lock:scale-100 group-hover/lock:opacity-100 transition-all duration-150 z-[9999] text-center"
      >
        <span className="block text-amber-500 uppercase tracking-widest text-[8px] mb-1 font-black">
          Liberação Programada
        </span>
        <span className="block text-white normal-case">
          {formatted}
        </span>
        {/* Setinha */}
        <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#141414]" />
      </span>
    </span>
  );
}

// --- Dictionary mapping (i18n) ---
export const DICTIONARY = {
  QI: {
    contexto_ativo: "QI",
    label_guia: "Guia de QI",
    label_sigla: "QI",
    titulo_pagina: "Gerenciamento de Guia de QI",
    filtro_escola: "Filtrar Escolas por QI",
    analise_guias: "Análise de Guias de QI",
    cadastro_guia: "Cadastrar Nova Guia de QI",
    historico_guia: "Histórico de Guias de QI"
  },
  OCORRENCIA: {
    contexto_ativo: "Ocorrencia",
    label_guia: "Guia de Ocorrência",
    label_sigla: "Ocorrência",
    titulo_pagina: "Gerenciamento de Guia de Ocorrência",
    filtro_escola: "Filtrar Escolas por Ocorrência",
    analise_guias: "Análise de Guias de Ocorrência",
    cadastro_guia: "Registrar Nova Guia de Ocorrência",
    historico_guia: "Histórico de Guias de Ocorrência"
  },
  FALTAS: {
    contexto_ativo: "Faltas",
    label_guia: "Guia de Faltas",
    label_sigla: "Faltas",
    titulo_pagina: "Gerenciamento de Guia de Faltas",
    filtro_escola: "Filtrar Escolas por Faltas",
    analise_guias: "Análise de Guias de Faltas",
    cadastro_guia: "Registrar Nova Guia de Faltas",
    historico_guia: "Histórico de Guias de Faltas"
  }
};

export function getTranslation(flowType: "QI" | "OCORRENCIA" | "FALTAS" | null | undefined, key: keyof typeof DICTIONARY["QI"]) {
  const active = (flowType === "FALTAS" ? "FALTAS" : flowType === "OCORRENCIA" ? "OCORRENCIA" : "QI");
  return DICTIONARY[active][key];
}

// --- Components ---

const customFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const savedUserStr = localStorage.getItem("user");
  const rawCtx = localStorage.getItem("superAdminContext");
  const ctx =
    rawCtx === "TAXADOR" || rawCtx === "TAXADOR_SRE"
      ? "TAXADOR"
      : rawCtx === "ADMIN_SRE" || rawCtx === "SUPER_ADMIN" || rawCtx === "SRE_ADMIN"
      ? "ADMIN_SRE"
      : null;
  const sre = localStorage.getItem("tempSreName");

  if (savedUserStr && (ctx === "ADMIN_SRE" || ctx === "TAXADOR") && sre) {
    try {
      const u = JSON.parse(savedUserStr);
      if (u.role === "ADMIN_SRE" || u.is_super_admin) {
        const actingRole = ctx === "ADMIN_SRE" ? "ADMIN_SRE" : "TAXADOR";
        init = init || {};
        init.headers = init.headers || {};
        if (init.headers instanceof Headers) {
          init.headers.set("X-Acting-SRE", sre);
          init.headers.set("X-Acting-Role", actingRole);
        } else if (Array.isArray(init.headers)) {
          const headersArr = [...init.headers];
          headersArr.push(["X-Acting-SRE", sre]);
          headersArr.push(["X-Acting-Role", actingRole]);
          init.headers = headersArr;
        } else {
          init.headers = {
            ...init.headers,
            "X-Acting-SRE": sre,
            "X-Acting-Role": actingRole
          };
        }
      }
    } catch (e) {}
  }

  const res = await window.fetch(input, init);
  const urlStr = typeof input === "string" ? input : input instanceof URL ? input.toString() : (input as any).url || "";

  if (urlStr && urlStr.includes("/api")) {
    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("text/html") || (!contentType.includes("application/json") && res.status === 200)) {
      return new Response(JSON.stringify({ error: "API endpoint returned HTML fallback", fallback: true }), {
        status: 404,
        headers: { "Content-Type": "application/json" }
      });
    }
  }

  return res;
};

const fetch = customFetch;

function GoogleAccountSelectorPopup({ 
  rawUser, 
  user, 
  getRoleLabel, 
  superAdminContext, 
  tempSreName, 
  setSuperAdminContext, 
  setTempSreName, 
  setGuiaSelecionada,
  onLogout,
  onOpenManuals
}: { 
  rawUser: User | null; 
  user: User; 
  getRoleLabel: () => string; 
  superAdminContext: "ADMIN_SRE" | "TAXADOR" | null; 
  tempSreName: string | null; 
  setSuperAdminContext: (ctx: "ADMIN_SRE" | "TAXADOR" | null) => void; 
  setTempSreName: (name: string | null) => void; 
  setGuiaSelecionada?: (guia: "QI" | "OCORRENCIA" | "FALTAS" | null) => void;
  onLogout: () => void; 
  onOpenManuals?: (doc?: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  // Estados do formulário de troca de senha
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  // Estados do formulário do modal "Editar Perfil"
  const [editNome, setEditNome] = useState(user.name || rawUser?.name || "");
  const [editMasp, setEditMasp] = useState(user.masp || rawUser?.masp || "");
  const [editCargo, setEditCargo] = useState(user.profile || user.role || "Secretário Escolar");
  const [editPerfilAcesso, setEditPerfilAcesso] = useState(getRoleLabel());
  const [editEscolaSre, setEditEscolaSre] = useState(user.codigo_escola || user.schoolName || user.municipio_sre || "");
  const [editEmail, setEditEmail] = useState(user.email || rawUser?.email || "");
  const [editTelefone, setEditTelefone] = useState(user.telefone || "");
  const [editRamal, setEditRamal] = useState(user.ramal || "");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user.avatar_url || null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarProgress, setAvatarProgress] = useState(0);
  const [editError, setEditError] = useState("");
  const [editSuccess, setEditSuccess] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Sincronizar dados do perfil do backend ao abrir o modal de Edição
  const loadUserProfileData = async () => {
    try {
      const activeToken = user.token || (rawUser && rawUser.token) || "";
      const res = await fetch("/api/user/profile", {
        headers: { Authorization: `Bearer ${activeToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.profile) {
          setEditNome(data.profile.nome || user.name || "");
          setEditMasp(data.profile.masp || user.masp || "");
          setEditCargo(data.profile.cargo || user.profile || user.role || "");
          setEditPerfilAcesso(data.profile.perfil_acesso || getRoleLabel());
          setEditEscolaSre(data.profile.unidade_vinculada || user.codigo_escola || user.schoolName || user.municipio_sre || "");
          setEditEmail(data.profile.email || user.email || "");
          setEditTelefone(data.profile.telefone || user.telefone || "");
          setEditRamal(data.profile.ramal || user.ramal || "");
          setAvatarPreview(data.profile.avatar_url || null);
          user.avatar_url = data.profile.avatar_url || "";
          user.telefone = data.profile.telefone || "";
          user.ramal = data.profile.ramal || "";
        }
      }
    } catch (e) {
      console.warn("Could not fetch user profile details:", e);
    }
  };

  const getInitials = (name: any) => {
    if (!name || typeof name !== "string") return "U";
    return name.split(" ").filter(Boolean).map(n => n[0]).slice(0, 2).join("").toUpperCase();
  };

  const currentRoleLabel = getRoleLabel ? getRoleLabel() : (() => {
    const role = String(user?.role || '').toUpperCase();
    const profile = String(user?.profile || (user as any)?.perfil || '').toUpperCase();
    if (role === 'ADMIN_SRE' || profile.includes('ADMIN_SRE')) return 'ADMINISTRADOR REGIONAL SRE';
    if (role === 'TAXADOR' || profile.includes('TAXADOR')) return 'TAXADOR SRE';
    if (role === 'DIRETOR' || profile.includes('DIRETOR')) return 'DIRETOR DA ESCOLA';
    if (role === 'SECRETARIO' || profile.includes('SECRETARIO')) return 'SECRETÁRIO ESCOLAR';
    return 'USUÁRIO';
  })();

  // Handler para Upload e Otimização de Foto de Perfil
  const handleAvatarFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setEditError("");
    setEditSuccess("");

    // Validação Client-Side estrita
    const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      setEditError("Formato inválido. Aceitos exclusivamente arquivos .jpg, .jpeg, .png e .webp.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setEditError("Tamanho de arquivo excedido. A foto de perfil deve possuir no máximo 5 MB.");
      return;
    }

    setUploadingAvatar(true);
    setAvatarProgress(15);

    const reader = new FileReader();
    reader.onprogress = (evt) => {
      if (evt.lengthComputable) {
        setAvatarProgress(Math.round((evt.loaded / evt.total) * 40));
      }
    };

    reader.onload = async (event) => {
      try {
        const img = new Image();
        img.src = event.target?.result as string;
        await new Promise((res) => { img.onload = res; });

        setAvatarProgress(60);

        // Otimização e Redimensionamento Automático (Max 400x400)
        const canvas = document.createElement("canvas");
        const maxDim = 400;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else {
          if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
        }

        const optimizedDataUrl = canvas.toDataURL("image/jpeg", 0.88);
        setAvatarProgress(85);

        // Envio ao servidor para Persistência e Log de Auditoria
        const activeToken = user.token || (rawUser && rawUser.token) || "";
        const actionType = avatarPreview ? "REPLACE" : "UPLOAD";

        const res = await fetch("/api/user/avatar", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${activeToken}`
          },
          body: JSON.stringify({
            avatar_url: optimizedDataUrl,
            action: actionType
          })
        });

        const data = await res.json();
        setAvatarProgress(100);

        if (!res.ok) {
          setEditError(data.error || "Falha ao registrar imagem de perfil.");
        } else {
          setAvatarPreview(data.avatar_url);
          user.avatar_url = data.avatar_url;
          if (rawUser) rawUser.avatar_url = data.avatar_url;
          setEditSuccess("Foto de perfil atualizada e otimizada com sucesso!");
        }
      } catch (err) {
        setEditError("Erro durante o processamento da imagem.");
      } finally {
        setTimeout(() => {
          setUploadingAvatar(false);
          setAvatarProgress(0);
        }, 400);
      }
    };

    reader.readAsDataURL(file);
  };

  // Handler para Remoção de Foto de Perfil (Retorno ao Avatar Padrão)
  const handleRemoveAvatar = async () => {
    setEditError("");
    setEditSuccess("");
    setUploadingAvatar(true);

    try {
      const activeToken = user.token || (rawUser && rawUser.token) || "";
      const res = await fetch("/api/user/avatar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${activeToken}`
        },
        body: JSON.stringify({ action: "REMOVE" })
      });

      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || "Erro ao remover imagem de perfil.");
      } else {
        setAvatarPreview(null);
        user.avatar_url = "";
        if (rawUser) rawUser.avatar_url = "";
        setEditSuccess("Foto de perfil removida. Restaurado avatar com as iniciais do nome.");
      }
    } catch (err) {
      setEditError("Erro ao comunicar com o servidor.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  // Handler para Salvar Perfil Institucional
  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setEditError("");
    setEditSuccess("");
    setSavingProfile(true);

    try {
      const activeToken = user.token || (rawUser && rawUser.token) || "";
      const res = await fetch("/api/user/profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${activeToken}`
        },
        body: JSON.stringify({
          nome: editNome,
          masp: editMasp,
          cargo: editCargo,
          perfil_acesso: editPerfilAcesso,
          unidade_vinculada: editEscolaSre,
          email: editEmail,
          telefone: editTelefone,
          ramal: editRamal
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || "Erro ao atualizar dados do perfil.");
      } else {
        setEditSuccess("Perfil institucional atualizado com sucesso!");
        user.name = editNome;
        user.masp = editMasp;
        user.profile = editCargo;
        user.email = editEmail;
        user.telefone = editTelefone;
        user.ramal = editRamal;
        user.codigo_escola = editEscolaSre;
        if (rawUser) {
          rawUser.name = editNome;
          rawUser.email = editEmail;
        }
        setTimeout(() => {
          setShowEditProfileModal(false);
          setEditSuccess("");
        }, 1200);
      }
    } catch (err) {
      setEditError("Erro de comunicação com o servidor.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleModalPasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorMsg("Todos os campos de senha são obrigatórios.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("A nova senha e a confirmação não coincidem.");
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg("A nova senha deve possuir pelo menos 8 caracteres.");
      return;
    }

    setSavingPassword(true);
    try {
      const activeToken = user.token || (rawUser && rawUser.token) || "";
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${activeToken}`
        },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Ocorreu um erro ao alterar sua senha.");
      } else {
        setSuccessMsg(data.message || "Senha atualizada com sucesso!");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setTimeout(() => {
          setShowPasswordModal(false);
          setSuccessMsg("");
        }, 1500);
      }
    } catch (err) {
      setErrorMsg("Erro de conexão ao servidor.");
    } finally {
      setSavingPassword(false);
    }
  };

  const activeAvatarUrl = avatarPreview || user.avatar_url || (rawUser && rawUser.avatar_url) || "";

  const isAdminSreRole = superAdminContext === "ADMIN_SRE" || (!superAdminContext && (user.role === "ADMIN_SRE" || rawUser?.is_super_admin));

  return (
    <div className="relative font-sans shrink-0">
      {/* Target Action - Touch height minimum of 44px */}
      <button
        type="button"
        id="workspace-user-profile-btn"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 bg-white border border-[#E0E4EC] hover:border-blue-300 px-4 py-2 rounded-full shadow-xs cursor-pointer transition-all duration-200 select-none group focus:outline-none"
      >
        {/* Avatar Redondo */}
        <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-inner shrink-0 overflow-hidden">
          {activeAvatarUrl ? (
            <img src={activeAvatarUrl} alt="Foto de Perfil" className="w-full h-full object-cover" />
          ) : (
            getInitials(user.name || rawUser?.name || "Usuário")
          )}
        </div>

        {/* Textos Dinâmicos e Sincronizados */}
        <div className="hidden md:block text-left font-sans">
          <h4 className="text-sm font-semibold text-[#131314] leading-tight group-hover:text-blue-600 transition-colors">
            {user.name || rawUser?.name || "Usuário"}
          </h4>
          <p className="text-[10px] font-bold text-[#70757A] uppercase tracking-wider mt-0.5">
            {currentRoleLabel}
          </p>
        </div>

        {/* Ícone de Seta para Baixo (Dropdown de Troca Rápida) */}
        <span className="text-[#5F6368] text-xs ml-1 transition-transform duration-200 group-hover:text-[#131314]">
          ▼
        </span>
      </button>

      {/* Backdrop overlay for closing */}
      {isOpen && (
        <div className="fixed inset-0 z-[1999]" onClick={() => setIsOpen(false)} />
      )}

      {/* Workspace Menu Container */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            id="workspace-profile-panel"
            className="absolute right-0 mt-3 w-80 bg-white shadow-xl border border-neutral-200 rounded-[24px] z-[2000] p-5 overflow-hidden text-neutral-800"
          >
            {/* Context/Tenant Information */}
            <div className="text-center pb-4 border-b border-neutral-100 space-y-2 mt-1">
              <span className="text-[9px] font-mono font-bold tracking-widest text-neutral-400 uppercase">
                CONTA INSTITUCIONAL SEE-MG
              </span>
              <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-tr from-[#1A73E8] to-indigo-500 text-white flex items-center justify-center font-bold text-lg shadow-md uppercase font-sans overflow-hidden">
                {activeAvatarUrl ? (
                  <img src={activeAvatarUrl} alt="Foto de Perfil" className="w-full h-full object-cover" />
                ) : (
                  getInitials(rawUser?.name || "U")
                )}
              </div>
              <div>
                <h4 className="font-semibold text-sm text-neutral-900 font-sans truncate">{rawUser?.name || user.name || "Usuário"}</h4>
                <p className="text-xs text-neutral-500 font-medium truncate max-w-[250px] font-sans">{rawUser?.email || user.email}</p>
              </div>
              <span className="inline-block bg-[#F0F4F9] text-[#1A73E8] border border-[#DADCE0] px-3 py-1 rounded-full text-[10.5px] font-semibold uppercase tracking-wide font-sans">
                {currentRoleLabel}
              </span>
            </div>

            {/* Ações Principais do Menu do Usuário em Ordem Estrita */}
            <div className="py-3 border-b border-neutral-100 space-y-1">
              {/* 1. Meu Perfil */}
              <button
                type="button"
                id="user-menu-profile-btn"
                onClick={() => {
                  setIsOpen(false);
                  setShowProfileModal(true);
                }}
                className="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-neutral-50 text-neutral-800 font-semibold text-xs transition-colors flex items-center gap-3 cursor-pointer"
              >
                <UserCheck size={16} className="text-indigo-600 shrink-0" />
                <span>Meu Perfil</span>
              </button>

              {/* 2. Editar Perfil */}
              <button
                type="button"
                id="user-menu-edit-profile-btn"
                onClick={() => {
                  setIsOpen(false);
                  setEditError("");
                  setEditSuccess("");
                  loadUserProfileData();
                  setShowEditProfileModal(true);
                }}
                className="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-neutral-50 text-neutral-800 font-semibold text-xs transition-colors flex items-center gap-3 cursor-pointer"
              >
                <Edit3 size={16} className="text-blue-600 shrink-0" />
                <span>Editar Perfil</span>
              </button>

              {/* 3. Alterar Senha */}
              <button
                type="button"
                id="user-menu-change-password-btn"
                onClick={() => {
                  setIsOpen(false);
                  setErrorMsg("");
                  setSuccessMsg("");
                  setCurrentPassword("");
                  setNewPassword("");
                  setConfirmPassword("");
                  setShowPasswordModal(true);
                }}
                className="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-neutral-50 text-neutral-800 font-semibold text-xs transition-colors flex items-center gap-3 cursor-pointer"
              >
                <Key size={16} className="text-amber-600 shrink-0" />
                <span>Alterar Senha</span>
              </button>
            </div>

            {/* Linked profiles transition buttons (ADMIN_SRE) */}
            {(rawUser?.role === "ADMIN_SRE" || rawUser?.is_super_admin) && (
              <div className="py-3 border-b border-neutral-100 space-y-1.5">
                <span className="block text-[10px] text-left uppercase text-neutral-500 font-mono tracking-wider font-extrabold px-1">
                  Alternar Perfil de Acesso
                </span>
                
                <button
                  type="button"
                  id="profile-admin-sre-workspace-btn"
                  onClick={() => {
                    setSuperAdminContext("ADMIN_SRE");
                    localStorage.setItem("superAdminContext", "ADMIN_SRE");
                    if (setGuiaSelecionada) {
                      setGuiaSelecionada("QI");
                      localStorage.setItem("guiaSelecionada", "QI");
                    }
                    setIsOpen(false);
                  }}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all duration-200 cursor-pointer flex items-center justify-between gap-2.5 ${
                    !superAdminContext || superAdminContext === "ADMIN_SRE"
                      ? "bg-blue-50/80 border-blue-300 text-blue-700 font-bold"
                      : "bg-white border-neutral-200 hover:bg-neutral-50 text-neutral-700"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Shield size={14} className={`shrink-0 ${!superAdminContext || superAdminContext === "ADMIN_SRE" ? 'text-blue-600' : 'text-neutral-400'}`} />
                    <span className="text-xs font-sans">Administrador Regional SRE</span>
                  </div>
                  {(!superAdminContext || superAdminContext === "ADMIN_SRE") && <Check size={14} className="text-blue-600" />}
                </button>

                <button
                  type="button"
                  id="profile-taxador-workspace-btn"
                  onClick={() => {
                    setSuperAdminContext("TAXADOR");
                    localStorage.setItem("superAdminContext", "TAXADOR");
                    if (setGuiaSelecionada) {
                      setGuiaSelecionada("QI");
                      localStorage.setItem("guiaSelecionada", "QI");
                    }
                    setIsOpen(false);
                  }}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all duration-200 cursor-pointer flex items-center justify-between gap-2.5 ${
                    superAdminContext === "TAXADOR"
                      ? "bg-amber-50/80 border-amber-300 text-amber-800 font-bold"
                      : "bg-white border-neutral-200 hover:bg-neutral-50 text-neutral-700"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileText size={14} className={`shrink-0 ${superAdminContext === "TAXADOR" ? 'text-amber-600' : 'text-neutral-400'}`} />
                    <span className="text-xs font-sans">Taxador SRE (Análise)</span>
                  </div>
                  {superAdminContext === "TAXADOR" && <Check size={14} className="text-amber-600" />}
                </button>
              </div>
            )}

            {/* 4. Sair da Conta */}
            <div className="pt-3 flex justify-between items-center text-xs">
              <span className="text-[10px] font-mono text-slate-400 uppercase font-bold">
                Sessão Ativa
              </span>
              <button
                type="button"
                id="user-menu-logout-btn"
                onClick={() => {
                  setIsOpen(false);
                  onLogout();
                }}
                className="px-4 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold rounded-xl transition-all duration-200 cursor-pointer flex items-center gap-1.5 font-sans shadow-xs"
              >
                <LogOut size={12} /> Sair da Conta
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL 1: Meu Perfil */}
      {showProfileModal && createPortal(
        <AnimatePresence>
          <div className="fixed inset-0 z-[9999] overflow-y-auto bg-black/60 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full p-5 sm:p-6 text-slate-800 font-sans my-auto max-h-[88vh] flex flex-col overflow-hidden relative z-[10000]"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-blue-50 text-[#18375B] rounded-xl">
                    <UserCheck size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold font-sans text-slate-900 uppercase">Meu Perfil Institucional</h3>
                    <p className="text-[10px] text-slate-500 font-mono">Dados da conta cadastrada no portal</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full cursor-pointer transition-colors"
                >
                  <XCircle size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-3 space-y-4 pr-1 text-xs">
                <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <div className="w-12 h-12 rounded-full bg-[#18375B] text-white flex items-center justify-center font-extrabold text-base shadow-xs uppercase overflow-hidden shrink-0">
                    {activeAvatarUrl ? (
                      <img src={activeAvatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      getInitials(user.name || "U")
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm text-neutral-900 truncate">{user.name || "Usuário Institucional"}</p>
                    <p className="text-neutral-500 text-[11px] truncate">{user.email || "E-mail não informado"}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 font-mono text-[11px]">
                  <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-150">
                    <span className="block text-[9px] uppercase text-neutral-400 font-bold">Perfil / Nível</span>
                    <span className="font-bold text-neutral-800">{currentRoleLabel}</span>
                  </div>

                  <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-150">
                    <span className="block text-[9px] uppercase text-neutral-400 font-bold">Código / Regional</span>
                    <span className="font-bold text-neutral-800 truncate block">{user.codigo_escola || user.municipio_sre || "Matriz SEE-MG"}</span>
                  </div>

                  {user.masp && (
                    <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-150 col-span-2">
                      <span className="block text-[9px] uppercase text-neutral-400 font-bold">MASP do Servidor</span>
                      <span className="font-bold text-neutral-800">{user.masp}</span>
                    </div>
                  )}

                  {user.telefone && (
                    <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-150">
                      <span className="block text-[9px] uppercase text-neutral-400 font-bold">Telefone</span>
                      <span className="font-bold text-neutral-800">{user.telefone}</span>
                    </div>
                  )}

                  {user.ramal && (
                    <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-150">
                      <span className="block text-[9px] uppercase text-neutral-400 font-bold">Ramal</span>
                      <span className="font-bold text-neutral-800">{user.ramal}</span>
                    </div>
                  )}
                </div>

                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center gap-2 text-[11px]">
                  <Shield size={16} className="text-emerald-600 shrink-0" />
                  <span className="font-semibold">Conta ativa, autenticada e vinculada à rede SEE-MG.</span>
                </div>
              </div>

              <div className="pt-3 border-t border-neutral-100 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="px-5 py-2.5 bg-neutral-900 hover:bg-black text-white font-bold text-xs uppercase rounded-xl transition-all cursor-pointer shadow-sm"
                >
                  Fechar
                </button>
              </div>
            </motion.div>
          </div>
        </AnimatePresence>,
        document.body
      )}

      {/* MODAL 2: EDITAR PERFIL (Personalização de Conta e Upload de Foto) */}
      {showEditProfileModal && createPortal(
        <AnimatePresence>
          <div className="fixed inset-0 z-[9999] overflow-y-auto bg-black/60 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-lg w-full p-5 sm:p-6 text-slate-800 font-sans my-auto max-h-[88vh] flex flex-col overflow-hidden relative z-[10000]"
            >
              {/* Header Fixo */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-blue-50 text-[#18375B] rounded-xl">
                    <Edit3 size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold font-sans text-slate-900 uppercase">Editar Perfil Institucional</h3>
                    <p className="text-[10px] text-slate-500 font-mono">Personalização de avatar e dados de contato</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEditProfileModal(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full cursor-pointer transition-colors"
                >
                  <XCircle size={18} />
                </button>
              </div>

              {/* Formulário com Área Interna Rolar */}
              <form onSubmit={handleSaveProfile} className="flex-1 min-h-0 flex flex-col pt-3">
                {/* Área Rolável */}
                <div className="flex-1 overflow-y-auto pr-1.5 space-y-4">
                  {/* Mensagens de Erro ou Sucesso */}
                  {editError && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 font-bold text-[10px] font-mono uppercase rounded-xl flex items-center gap-2">
                      <span>⚠️</span>
                      <span>{editError}</span>
                    </div>
                  )}
                  {editSuccess && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-[10px] font-mono uppercase rounded-xl flex items-center gap-2">
                      <span>✅</span>
                      <span>{editSuccess}</span>
                    </div>
                  )}

                  {/* Seção 1: Gerenciamento de Foto de Perfil / Avatar */}
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                    <label className="block text-[11px] font-bold font-mono uppercase text-slate-700">
                      Foto de Perfil / Avatar
                    </label>
                    
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      {/* Preview do Avatar */}
                      <div className="relative group shrink-0">
                        <div className="w-20 h-20 rounded-full bg-[#18375B] text-white flex items-center justify-center font-extrabold text-2xl shadow-md uppercase overflow-hidden border-2 border-white ring-2 ring-blue-100">
                          {activeAvatarUrl ? (
                            <img src={activeAvatarUrl} alt="Preview Avatar" className="w-full h-full object-cover" />
                          ) : (
                            getInitials(user.name || "U")
                          )}
                        </div>
                      </div>

                      {/* Ações de Foto */}
                      <div className="flex-1 space-y-2 w-full">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="px-3.5 py-2 bg-[#18375B] hover:bg-[#10243e] text-white font-bold text-xs rounded-xl cursor-pointer transition-colors flex items-center gap-1.5 shadow-xs">
                            <Camera size={14} />
                            <span>{activeAvatarUrl ? "Substituir Foto" : "Fazer Upload"}</span>
                            <input
                              type="file"
                              accept=".jpg,.jpeg,.png,.webp"
                              onChange={handleAvatarFileSelect}
                              className="hidden"
                              disabled={uploadingAvatar}
                            />
                          </label>

                          {activeAvatarUrl && (
                            <button
                              type="button"
                              onClick={handleRemoveAvatar}
                              disabled={uploadingAvatar}
                              className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 size={14} />
                              <span>Remover</span>
                            </button>
                          )}
                        </div>

                        <p className="text-[10px] text-slate-500 font-mono">
                          Formatos aceitos: <strong>JPG, PNG, WEBP</strong> (Máx. 5 MB). Otimização automática.
                        </p>

                        {/* Barra de Progresso de Upload */}
                        {uploadingAvatar && (
                          <div className="space-y-1 pt-1">
                            <div className="flex justify-between text-[10px] font-mono text-[#18375B] font-bold">
                              <span>Processando foto...</span>
                              <span>{avatarProgress}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#18375B] transition-all duration-300"
                                style={{ width: `${avatarProgress}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Seção 2: Dados Cadastrais Institucionais (Liberados para Edição) */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-mono font-bold text-[#18375B] flex items-center gap-1">
                        <Edit3 size={12} className="text-[#18375B]" /> Dados do Perfil Institucional (Liberados para Edição)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 flex items-center justify-between">
                          <span>Nome Completo</span>
                          <span className="text-[9px] text-slate-500 font-normal flex items-center gap-0.5"><Lock size={10} /> Bloqueado (SEE-MG)</span>
                        </label>
                        <input
                          type="text"
                          disabled
                          value={editNome}
                          className="w-full bg-slate-100 border border-slate-200 rounded-xl p-2.5 text-slate-600 text-xs cursor-not-allowed font-sans"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 flex items-center justify-between">
                          <span>MASP</span>
                          <span className="text-[9px] text-slate-500 font-normal flex items-center gap-0.5"><Lock size={10} /> Bloqueado (SEE-MG)</span>
                        </label>
                        <input
                          type="text"
                          disabled
                          value={editMasp}
                          className="w-full bg-slate-100 border border-slate-200 rounded-xl p-2.5 text-slate-600 text-xs cursor-not-allowed font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 flex items-center justify-between">
                          <span>Cargo / Função</span>
                          <span className="text-[9px] text-slate-500 font-normal flex items-center gap-0.5"><Lock size={10} /> Bloqueado (SEE-MG)</span>
                        </label>
                        <input
                          type="text"
                          disabled
                          value={editCargo}
                          className="w-full bg-slate-100 border border-slate-200 rounded-xl p-2.5 text-slate-600 text-xs cursor-not-allowed font-sans"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 flex items-center justify-between">
                          <span>Perfil de Acesso</span>
                          <span className="text-[9px] text-slate-500 font-normal flex items-center gap-0.5"><Lock size={10} /> Bloqueado</span>
                        </label>
                        <input
                          type="text"
                          disabled
                          value={editPerfilAcesso}
                          className="w-full bg-slate-100 border border-slate-200 rounded-xl p-2.5 text-slate-600 text-xs cursor-not-allowed font-sans"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 flex items-center justify-between">
                          <span>Escola / SRE Vinculada</span>
                          <span className="text-[9px] text-slate-500 font-normal flex items-center gap-0.5"><Lock size={10} /> Bloqueado (Origem SEE-MG)</span>
                        </label>
                        <input
                          type="text"
                          disabled
                          value={editEscolaSre}
                          className="w-full bg-slate-100 border border-slate-200 rounded-xl p-2.5 text-slate-600 text-xs cursor-not-allowed font-sans"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 flex items-center justify-between">
                          <span>E-mail Institucional</span>
                          <span className="text-[9px] text-slate-500 font-normal flex items-center gap-0.5"><Lock size={10} /> Bloqueado (SEE-MG)</span>
                        </label>
                        <input
                          type="email"
                          disabled
                          value={editEmail}
                          className="w-full bg-slate-100 border border-slate-200 rounded-xl p-2.5 text-slate-600 text-xs cursor-not-allowed font-sans"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Seção 3: Campos Editáveis (Telefone de Contato e Ramal) */}
                  <div className="pt-2 space-y-3 border-t border-slate-100">
                    <span className="block text-[10px] uppercase font-mono font-bold text-[#18375B]">
                      Dados Editáveis de Contato
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="sm:col-span-2 space-y-1">
                        <label className="block text-[10px] uppercase font-bold text-slate-600 flex items-center gap-1">
                          <Phone size={12} className="text-slate-500" /> Telefone de Contato
                        </label>
                        <input
                          type="text"
                          value={editTelefone}
                          onChange={e => setEditTelefone(e.target.value)}
                          placeholder="(31) 99999-9999"
                          className="w-full border border-slate-300 rounded-xl p-2.5 text-xs focus:ring-2 focus:ring-blue-500/20 focus:border-[#18375B] outline-none transition-all font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[10px] uppercase font-bold text-slate-600 flex items-center gap-1">
                          <PhoneCall size={12} className="text-slate-500" /> Ramal
                        </label>
                        <input
                          type="text"
                          value={editRamal}
                          onChange={e => setEditRamal(e.target.value)}
                          placeholder="Ex: 204"
                          className="w-full border border-slate-300 rounded-xl p-2.5 text-xs focus:ring-2 focus:ring-blue-500/20 focus:border-[#18375B] outline-none transition-all font-mono"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Ações Finais (Rodapé Fixo) */}
                <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-end gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowEditProfileModal(false)}
                    className="px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs uppercase rounded-xl transition-colors cursor-pointer font-sans"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile || uploadingAvatar}
                    className="px-5 py-2.5 bg-[#18375B] hover:bg-[#10243e] text-white font-bold text-xs uppercase rounded-xl transition-all cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5 font-sans"
                  >
                    {savingProfile ? "Salvação em andamento..." : "Salvar Alterações"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        </AnimatePresence>,
        document.body
      )}

      {/* MODAL 3: Alterar Senha */}
      {showPasswordModal && createPortal(
        <AnimatePresence>
          <div className="fixed inset-0 z-[9999] overflow-y-auto bg-black/60 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full p-5 sm:p-6 text-slate-800 font-sans my-auto max-h-[88vh] flex flex-col overflow-hidden relative z-[10000]"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-blue-50 text-[#18375B] rounded-xl">
                    <Key size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold font-sans text-slate-900 uppercase">Alterar Senha</h3>
                    <p className="text-[10px] text-slate-500 font-mono">Atualize suas credenciais com segurança</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full cursor-pointer transition-colors"
                >
                  <XCircle size={18} />
                </button>
              </div>

              <form onSubmit={handleModalPasswordChange} className="space-y-4 font-mono text-xs">
                {errorMsg && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 font-bold text-[10px] uppercase rounded-xl flex items-center gap-2">
                    <span>⚠️</span>
                    <span>{errorMsg}</span>
                  </div>
                )}
                {successMsg && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-[10px] uppercase rounded-xl flex items-center gap-2">
                    <span>✅</span>
                    <span>{successMsg}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-[10px] uppercase font-bold text-slate-600">Senha Atual</label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    placeholder="Digitar sua senha atual"
                    className="w-full border border-slate-300 rounded-xl p-3 text-xs focus:ring-2 focus:ring-blue-500/20 focus:border-[#18375B] outline-none transition-all font-sans"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] uppercase font-bold text-slate-600">Nova Senha</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Digitar nova senha (mínimo 8 dígitos)"
                    className="w-full border border-slate-300 rounded-xl p-3 text-xs focus:ring-2 focus:ring-blue-500/20 focus:border-[#18375B] outline-none transition-all font-sans"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] uppercase font-bold text-slate-600">Confirmar Nova Senha</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Repetir nova senha por segurança"
                    className="w-full border border-slate-300 rounded-xl p-3 text-xs focus:ring-2 focus:ring-blue-500/20 focus:border-[#18375B] outline-none transition-all font-sans"
                  />
                </div>

                <div className="pt-3 flex items-center justify-end gap-2.5 font-sans">
                  <button
                    type="button"
                    onClick={() => setShowPasswordModal(false)}
                    className="px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs uppercase rounded-xl transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="px-5 py-2.5 bg-[#18375B] hover:bg-[#10243e] text-white font-bold text-xs uppercase rounded-xl transition-all cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {savingPassword ? "Salvando..." : "Salvar Senha"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}

export default function App() {
  const [rawUser, setRawUser] = useState<User | null>((() => {
    const saved = localStorage.getItem("user");
    return saved ? JSON.parse(saved) : null;
  })());

  const [superAdminContext, setSuperAdminContext] = useState<"ADMIN_SRE" | "TAXADOR" | null>(() => {
    const saved = localStorage.getItem("superAdminContext");
    if (saved === "ADMIN_SRE" || saved === "SUPER_ADMIN" || saved === "SRE_ADMIN") return "ADMIN_SRE";
    if (saved === "TAXADOR" || saved === "TAXADOR_SRE") return "TAXADOR";
    return null;
  });

  const [tempSreName, setTempSreName] = useState<string | null>(() => {
    return localStorage.getItem("tempSreName");
  });

  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const isAdminSreAccount = !!(
    rawUser && (rawUser.role === "ADMIN_SRE" || rawUser.is_super_admin)
  );

  const user = (rawUser && isAdminSreAccount)
    ? (superAdminContext === "TAXADOR"
        ? { ...rawUser, is_super_admin: true, role: "TAXADOR" as const, profile: "TAXADOR", perfil: "TAXADOR", municipio_sre: tempSreName || rawUser.municipio_sre || "Carangola" }
        : { ...rawUser, is_super_admin: true, role: "ADMIN_SRE" as const, profile: "ADMIN_SRE", perfil: "ADMIN_SRE", ...(tempSreName ? { municipio_sre: tempSreName } : {}) })
    : rawUser;

  const setUser = (u: User | null) => {
    setRawUser(u);
    if (!u) {
      localStorage.removeItem("user");
    } else {
      localStorage.setItem("user", JSON.stringify(u));
    }
  };

  const [guiaSelecionada, setGuiaSelecionada] = useState<"QI" | "OCORRENCIA" | "FALTAS" | null>(() => {
    const saved = localStorage.getItem("guiaSelecionada");
    if (saved === "QI" || saved === "OCORRENCIA" || saved === "FALTAS") return saved;
    const savedUserStr = localStorage.getItem("user");
    if (savedUserStr) {
      try {
        const u = JSON.parse(savedUserStr);
        if (u.role === "ADMIN_SRE") return "QI";
      } catch (e) {}
    }
    return null;
  });

  const [retentionStatus, setRetentionStatus] = useState<any>(null);

  const [liberacaoSettings, setLiberacaoSettings] = useState<{
    dataLiberacao: string | null;
    released: boolean;
    updated_by?: string;
    updated_at?: string;
    dataAtualServidor?: string;

    data_liberacao_qi?: string | null;
    qi_released?: boolean;
    qi_updated_by?: string;
    qi_updated_at?: string;

    data_liberacao_ocorrencia?: string | null;
    ocorrencia_released?: boolean;
    ocorrencia_updated_by?: string;
    ocorrencia_updated_at?: string;
  } | null>(null);

  const [showManualsModal, setShowManualsModal] = useState(false);
  const [manualsDefaultDoc, setManualsDefaultDoc] = useState("manual-do-sistema.md");

  const fetchLiberacaoSettings = () => {
    fetch("/api/system-settings")
      .then(async res => {
        if (res.status === 429) return null;
        if (!res.ok) return null;
        const contentType = res.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) {
          return null;
        }
        return res.json();
      })
      .then(data => {
        if (data && !data.error) {
          setLiberacaoSettings(data);
        }
      })
      .catch(err => {
        const msg = String(err?.message || "");
        if (!msg.includes("429") && !msg.includes("Failed to fetch") && err?.name !== "TypeError") {
          console.error("Erro ao buscar configurações temporais:", err);
        }
      });
  };

  useEffect(() => {
    fetchLiberacaoSettings();
    const interval = setInterval(fetchLiberacaoSettings, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (user && (user.role === "ADMIN_SRE" || user.role === "TAXADOR")) {
      fetch("/api/retention/status", {
        headers: { "Authorization": `Bearer ${user.token}` }
      })
      .then(async res => {
        if (!res.ok) return null;
        const contentType = res.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          return res.json();
        }
        return null;
      })
      .then(data => {
        if (data && !data.error) {
          setRetentionStatus(data);
        }
      })
      .catch(err => console.error("Erro ao carregar status de retenção:", err));
    } else {
      setRetentionStatus(null);
    }
  }, [user?.token, user?.role]);

  const handleDownloadBackup = async () => {
    if (!user) return;
    try {
      const res = await fetch("/api/retention/backup", {
        headers: { "Authorization": `Bearer ${user.token}` }
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `backup_seguranca_see_mg_${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        
        // Recarregar status para atualizar logs e data de último download
        const res2 = await fetch("/api/retention/status", {
          headers: { "Authorization": `Bearer ${user.token}` }
        });
        const data2 = await res2.json();
        if (!data2.error) {
          setRetentionStatus(data2);
          alert("Backup de segurança baixado com sucesso! Os logs foram gravados no sistema de conformidade.");
        }
      } else {
        alert("Erro ao exportar backup.");
      }
    } catch (err) {
      console.error(err);
      alert("Falha de rede ao baixar backup de exportação.");
    }
  };

  const t = (key: keyof typeof DICTIONARY["QI"]) => {
    return getTranslation(guiaSelecionada, key);
  };

  const handleLogin = (newUser: User) => {
    setUser(newUser);
    localStorage.setItem("user", JSON.stringify(newUser));
    if (newUser.role === "ADMIN_SRE") {
      setGuiaSelecionada("QI");
      localStorage.setItem("guiaSelecionada", "QI");
    }
  };

  const handleLogout = () => {
    setUser(null);
    setSuperAdminContext(null);
    setTempSreName(null);
    setGuiaSelecionada(null);
    localStorage.removeItem("user");
    localStorage.removeItem("guiaSelecionada");
    localStorage.removeItem("superAdminContext");
    localStorage.removeItem("tempSreName");
  };

  const handleSelectModule = (mod: "QI" | "OCORRENCIA" | "FALTAS") => {
    setGuiaSelecionada(mod);
    localStorage.setItem("guiaSelecionada", mod);
  };

  if (!rawUser) {
    return <Login onLogin={handleLogin} />;
  }

  if (rawUser && (rawUser.role === "ADMIN_SRE" || rawUser.is_super_admin) && superAdminContext === null) {
    return (
      <ProfileSelector 
        onSelect={(context, sreName) => {
          setSuperAdminContext(context);
          setTempSreName(sreName || null);
          localStorage.setItem("superAdminContext", context);
          if (sreName) {
            localStorage.setItem("tempSreName", sreName);
          } else {
            localStorage.removeItem("tempSreName");
          }
        }} 
        token={rawUser.token} 
        onLogout={handleLogout} 
      />
    );
  }

  const isQiLocked = !!(liberacaoSettings && (liberacaoSettings.qi_released !== undefined ? !liberacaoSettings.qi_released : !liberacaoSettings.released) && user.role !== "ADMIN_SRE");
  const isOcorrenciaLocked = !!(liberacaoSettings && (liberacaoSettings.ocorrencia_released !== undefined ? !liberacaoSettings.ocorrencia_released : true) && user.role !== "ADMIN_SRE");
  const isModuleCurrentlyLocked = !!((guiaSelecionada === "QI" && isQiLocked) || (guiaSelecionada === "OCORRENCIA" && isOcorrenciaLocked));

  // Obter rótulo do cargo de forma dinâmica
  const getRoleLabel = () => {
    if (!user) return 'USUÁRIO';
    if (isAdminSreAccount && superAdminContext) {
      if (superAdminContext === 'ADMIN_SRE') return 'ADMINISTRADOR REGIONAL SRE';
      if (superAdminContext === 'TAXADOR') return 'TAXADOR SRE';
    }
    const role = String(user.role || '').toUpperCase();
    const profile = String(user.profile || (user as any)?.perfil || '').toUpperCase();

    if (role === 'ADMIN_SRE' || profile.includes('ADMIN_SRE')) return 'ADMINISTRADOR REGIONAL SRE';
    if (role === 'TAXADOR' || profile.includes('TAXADOR')) return 'TAXADOR SRE';
    if (role === 'DIRETOR' || profile.includes('DIRETOR')) return 'DIRETOR DA ESCOLA';
    if (role === 'SECRETARIO' || profile.includes('SECRETARIO')) return 'SECRETÁRIO ESCOLAR';
    return 'USUÁRIO DA REDE ESTADUAL';
  };

  if (!guiaSelecionada) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] text-slate-800 font-sans flex flex-col justify-between pb-16">
        <header className="sticky top-0 z-[1000] border-b border-slate-200 p-4 flex justify-between items-center bg-white shadow-sm relative">
          {/* Linha de Destaque Institucional Superior (Vermelho MG) */}
          <div className="absolute top-0 left-0 right-0 h-[3px] bg-[#E30613]" />
          
          <div className="flex items-center gap-3 mt-1">
            <div className="bg-[#18375B] text-white p-2.5 rounded-xl shadow-sm">
              <Database size={20} className="text-white" />
            </div>
            <div>
              <h1 className="font-display font-extrabold text-xl tracking-tight text-slate-900 leading-none">
                PORTAL DE GUIAS SEE-MG
              </h1>
              <p className="text-[10px] uppercase tracking-widest text-slate-700 font-mono font-semibold mt-1">
                GOVERNO DE MINAS GERAIS • PLATAFORMA UNIFICADA
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setManualsDefaultDoc("manual-do-sistema.md");
                setShowManualsModal(true);
              }}
              type="button"
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#18375B] hover:bg-[#2A527A] text-white font-bold text-xs rounded-xl shadow-sm transition-all cursor-pointer"
              title="Abrir Central de Manuais do Sistema"
            >
              <BookOpen size={16} />
              <span className="hidden sm:inline">Manuais do Sistema</span>
            </button>

            <GoogleAccountSelectorPopup 
              rawUser={rawUser}
              user={user}
              getRoleLabel={getRoleLabel}
              superAdminContext={superAdminContext}
              tempSreName={tempSreName}
              setSuperAdminContext={setSuperAdminContext}
              setTempSreName={setTempSreName}
              setGuiaSelecionada={setGuiaSelecionada}
              onLogout={handleLogout}
              onOpenManuals={(doc) => {
                if (doc) setManualsDefaultDoc(doc);
                setShowManualsModal(true);
              }}
            />
          </div>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center p-6 max-w-6xl mx-auto w-full space-y-8 my-auto relative">
          <div className="text-center space-y-3 mt-4">
            <span className="bg-[#18375B] text-white text-[9px] font-mono tracking-widest uppercase py-1 px-3 font-semibold rounded-full shadow-xs">
              PORTAL UNIFICADO • POST-LOGIN HUB
            </span>
            <h2 className="font-display font-black text-3xl md:text-5xl text-slate-900 tracking-tight leading-none">
              Gerenciamento de <span className="text-[#18375B]">Guias</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
            {/* Card 1: Guia de QI */}
            <div className="relative group/qi">
              <motion.div 
                whileHover={!isQiLocked ? { y: -4, scale: 1.01 } : {}}
                className={cn(
                  "bg-white rounded-2xl p-8 transition-all flex flex-col justify-between relative overflow-hidden h-full border shadow-md",
                  isQiLocked 
                    ? "border-amber-200 bg-amber-50/40 shadow-none opacity-80 cursor-not-allowed" 
                    : "border-slate-200 hover:border-slate-300 hover:shadow-lg duration-200"
                )}
              >
                <div className="space-y-6">
                  <div className={cn(
                    "w-14 h-14 flex items-center justify-center rounded-2xl border transition-colors",
                    isQiLocked 
                      ? "bg-amber-100/70 text-amber-700 border-amber-200"
                      : "bg-[#EBF3FA] text-[#18375B] border-blue-100 group-hover/qi:bg-blue-100/70"
                  )}>
                    {isQiLocked ? <Clock size={24} /> : <FileText size={24} />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-extrabold text-xl tracking-tight text-slate-900">
                        Gerenciar Guia de QI
                      </h3>
                      {isQiLocked ? (
                        <span className="bg-amber-50 text-amber-800 text-[10px] font-mono tracking-wider font-extrabold uppercase px-2.5 py-1 rounded-full border border-amber-300 animate-pulse">
                          Acesso Reservado
                        </span>
                      ) : (
                        <span className="bg-blue-50 text-[#18375B] text-[10px] font-mono tracking-wider font-bold uppercase px-2.5 py-1 rounded-full border border-blue-200">
                          QI Ativo
                        </span>
                      )}
                    </div>
                    {isQiLocked ? (
                      <p className="text-xs text-amber-900 mt-2 font-mono leading-relaxed">
                        Cronograma ativo. Abertura agendada para: {new Date(liberacaoSettings?.data_liberacao_qi || liberacaoSettings?.dataLiberacao || "").toLocaleString("pt-BR")}. O bloqueio se encerrará automaticamente.
                      </p>
                    ) : (
                      <p className="text-sm text-slate-600 mt-2 leading-relaxed font-sans font-normal">
                        Módulo livre para consolidação de cotas, validação de lotações organizacionais de pessoal, assinatura eletrônica e tramitação de guias.
                      </p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => handleSelectModule("QI")}
                  className={cn(
                    "mt-8 w-full font-sans font-bold py-3.5 px-4 rounded-xl text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm",
                    isQiLocked
                      ? "bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300"
                      : "bg-[#18375B] hover:bg-[#2A527A] text-white shadow-sm hover:-translate-y-0.5 active:translate-y-0"
                  )}
                >
                  {isQiLocked ? (
                    <>
                      <Clock size={14} /> Ver Cronômetro de Abertura
                    </>
                  ) : (
                    <>
                      Gerenciar Guia de QI <ArrowRight size={14} className="group-hover/qi:translate-x-1 transition-transform" />
                    </>
                  )}
                </button>
              </motion.div>
              {isQiLocked && (
                <div className="pointer-events-none opacity-0 group-hover/qi:opacity-100 transition-opacity bg-slate-900 text-white text-[10px] rounded-lg py-2 px-3 absolute left-1/2 -translate-x-1/2 bottom-full mb-2 whitespace-nowrap z-50 shadow-md font-mono border border-slate-700">
                  Disponível em {new Date(liberacaoSettings?.data_liberacao_qi || liberacaoSettings?.dataLiberacao || "").toLocaleDateString("pt-BR")}
                </div>
              )}
            </div>

            {/* Card 2: Guia de Ocorrência */}
            <div className="relative group/ocorrencia">
              <motion.div 
                whileHover={!isOcorrenciaLocked ? { y: -4, scale: 1.01 } : {}}
                className={cn(
                  "bg-white rounded-2xl p-8 transition-all flex flex-col justify-between relative overflow-hidden h-full border shadow-md",
                  isOcorrenciaLocked 
                    ? "border-amber-200 bg-amber-50/40 shadow-none opacity-80 cursor-not-allowed" 
                    : "border-slate-200 hover:border-slate-300 hover:shadow-lg duration-200"
                )}
              >
                <div className="space-y-6">
                  <div className={cn(
                    "w-14 h-14 flex items-center justify-center rounded-2xl border transition-colors",
                    isOcorrenciaLocked 
                      ? "bg-amber-100/70 text-amber-700 border-amber-200"
                      : "bg-[#EBF3FA] text-[#18375B] border-blue-100 group-hover/ocorrencia:bg-blue-100/70"
                  )}>
                    {isOcorrenciaLocked ? <Clock size={24} /> : <Activity size={24} />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-extrabold text-xl tracking-tight text-slate-900">
                        Gerenciar Guia de Ocorrência
                      </h3>
                      {isOcorrenciaLocked ? (
                        <span className="bg-amber-50 text-amber-800 text-[10px] font-mono tracking-wider font-extrabold uppercase px-2.5 py-1 rounded-full border border-amber-300 animate-pulse">
                          Acesso Reservado
                        </span>
                      ) : (
                        <span className="bg-blue-50 text-[#18375B] text-[10px] font-mono tracking-wider font-bold uppercase px-2.5 py-1 rounded-full border border-blue-200">
                          Ativo
                        </span>
                      )}
                    </div>
                    {isOcorrenciaLocked ? (
                      <p className="text-xs text-amber-900 mt-2 font-mono leading-relaxed">
                        Cronograma ativo. Abertura agendada para: {new Date(liberacaoSettings?.data_liberacao_ocorrencia || "").toLocaleString("pt-BR")}. O bloqueio se encerrará automaticamente.
                      </p>
                    ) : (
                      <p className="text-sm text-slate-600 mt-2 leading-relaxed font-sans font-normal">
                        Módulo completo para apuração de intercorrências administrativas, retificações urgentes e justificativas legais de lotação funcional.
                      </p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => handleSelectModule("OCORRENCIA")}
                  className={cn(
                    "mt-8 w-full font-sans font-bold py-3.5 px-4 rounded-xl text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm",
                    isOcorrenciaLocked
                      ? "bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300"
                      : "bg-[#18375B] hover:bg-[#2A527A] text-white shadow-sm hover:-translate-y-0.5 active:translate-y-0"
                  )}
                >
                  {isOcorrenciaLocked ? (
                    <>
                      <Clock size={14} /> Ver Cronômetro de Abertura
                    </>
                  ) : (
                    <>
                      Gerenciar Guia de Ocorrência <ArrowRight size={14} className="group-hover/ocorrencia:translate-x-1 transition-transform" />
                    </>
                  )}
                </button>
              </motion.div>
              {isOcorrenciaLocked && (
                <div className="pointer-events-none opacity-0 group-hover/ocorrencia:opacity-100 transition-opacity bg-slate-900 text-white text-[10px] rounded-lg py-2 px-3 absolute left-1/2 -translate-x-1/2 bottom-full mb-2 whitespace-nowrap z-50 shadow-md font-mono border border-slate-700">
                  Disponível em {new Date(liberacaoSettings?.data_liberacao_ocorrencia || "").toLocaleDateString("pt-BR")}
                </div>
              )}
            </div>

            {/* Card 3: Guia de Faltas */}
            <div className="relative group/faltas">
              <motion.div 
                whileHover={{ y: -4, scale: 1.01 }}
                className="bg-white rounded-2xl p-8 transition-all flex flex-col justify-between relative overflow-hidden h-full border border-slate-200 hover:border-slate-300 shadow-md hover:shadow-lg duration-200"
              >
                <div className="space-y-6">
                  <div className="w-14 h-14 flex items-center justify-center rounded-2xl border transition-colors bg-orange-50 text-[#F37021] border-orange-200 group-hover/faltas:bg-orange-100/70">
                    <Calendar size={24} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-extrabold text-xl tracking-tight text-slate-900">
                        Gerenciar Guia de Faltas
                      </h3>
                      <span className="bg-orange-50 text-orange-700 border border-orange-200 font-medium text-[10px] font-mono tracking-wider uppercase px-2.5 py-1 rounded-full">
                        Ativo
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed font-sans font-normal">
                      Módulo para lançamento de faltas de servidores. Atribuições de escrita igualitárias e logs de auditoria detalhados por unidade escolar.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => handleSelectModule("FALTAS")}
                  className="mt-8 w-full font-sans font-semibold py-3.5 px-4 rounded-xl text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm bg-[#F37021] hover:bg-[#E05E10] text-white hover:opacity-95 shadow-orange-500/10 hover:-translate-y-0.5 active:translate-y-0"
                >
                  Gerenciar Guia de Faltas <ArrowRight size={14} className="group-hover/faltas:translate-x-1 transition-transform" />
                </button>
              </motion.div>
            </div>
          </div>
        </main>

        <footer className="fixed bottom-0 left-0 w-full p-3 border-t border-slate-200 bg-white/95 backdrop-blur-md flex justify-between items-center px-6 z-20 shadow-sm">
          <p className="text-[10px] font-sans uppercase tracking-wider font-bold text-slate-700">
            © 2026 Desenvolvido por: Fernando Alcântara Nunes - G-Guia.IA
          </p>
          <div className="flex gap-4">
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#18375B] font-bold bg-blue-50 py-1 px-3 rounded-full border border-blue-200">
              <span className="w-2 h-2 rounded-full bg-[#18375B] animate-pulse"></span>
              SISTEMA INTEGRADO (AES-256)
            </div>
          </div>
        </footer>

        {user && (
          <WidgetSuporteEstadual
            user={user}
            token={user?.token}
            onOpenManualModal={() => setShowManualsModal(true)}
            onNavigateAudit={(guiaType) => {
              if (guiaType.toLowerCase().includes("faltas")) {
                setGuiaSelecionada("FALTAS");
              } else if (guiaType.toLowerCase().includes("ocorrência") || guiaType.toLowerCase().includes("ocorrencia")) {
                setGuiaSelecionada("OCORRENCIA");
              } else {
                setGuiaSelecionada("QI");
              }
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-800 font-sans pb-16">
      <header className="sticky top-0 z-[1000] border-b border-slate-200 p-4 flex justify-between items-center bg-white shadow-sm relative">
        {/* Linha de Destaque Superior (Vermelho MG) */}
        <div className="absolute top-0 left-0 right-0 h-[3px] bg-[#E30613]" />
        
        <div className="flex items-center gap-3 mt-1">
          <div className="bg-[#18375B] text-white p-2.5 rounded-xl shadow-sm">
            {guiaSelecionada === "OCORRENCIA" ? <Activity size={20} /> : <Database size={20} />}
          </div>
          <div>
            <h1 className="font-display font-extrabold text-lg tracking-tight text-slate-900 leading-none">
              {t('label_guia').toUpperCase()}
            </h1>
            <p className="text-[10px] uppercase tracking-wider text-slate-600 font-mono font-semibold mt-1">
              {t('titulo_pagina')} • GESTÃO DE DADOS
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => {
              setGuiaSelecionada(null);
              localStorage.removeItem("guiaSelecionada");
            }}
            title="Alternar Módulo / Seleção de Guias"
            className="p-2 border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-xl transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider bg-white shadow-sm text-slate-800"
          >
            <Layers size={14} /> <span className="hidden md:inline">Alternar Módulo</span>
          </button>
          
          <button
            onClick={() => {
              setManualsDefaultDoc("manual-do-sistema.md");
              setShowManualsModal(true);
            }}
            type="button"
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#18375B] hover:bg-[#2A527A] text-white font-bold text-xs rounded-xl shadow-sm transition-all cursor-pointer"
            title="Abrir Central de Manuais do Sistema"
          >
            <BookOpen size={16} />
            <span className="hidden sm:inline">Manuais do Sistema</span>
          </button>

          <GoogleAccountSelectorPopup 
            rawUser={rawUser}
            user={user}
            getRoleLabel={getRoleLabel}
            superAdminContext={superAdminContext}
            tempSreName={tempSreName}
            setSuperAdminContext={setSuperAdminContext}
            setTempSreName={setTempSreName}
            setGuiaSelecionada={setGuiaSelecionada}
            onLogout={handleLogout}
            onOpenManuals={(doc) => {
              if (doc) setManualsDefaultDoc(doc);
              setShowManualsModal(true);
            }}
          />
        </div>
      </header>

      <main className="p-6">
        {isModuleCurrentlyLocked ? (
          <TimingLockBarrier 
            dataLiberacao={guiaSelecionada === "QI" ? (liberacaoSettings?.data_liberacao_qi || liberacaoSettings?.dataLiberacao || "") : (liberacaoSettings?.data_liberacao_ocorrencia || "")} 
            agendadoPor={guiaSelecionada === "QI" ? (liberacaoSettings?.qi_updated_by || liberacaoSettings?.updated_by || "Administrador SRE") : (liberacaoSettings?.ocorrencia_updated_by || "Administrador SRE")} 
            onRefresh={fetchLiberacaoSettings}
            serverTimeOffset={liberacaoSettings?.dataAtualServidor ? (new Date(liberacaoSettings.dataAtualServidor).getTime() - Date.now()) : 0}
            tipoModulo={guiaSelecionada}
          />
        ) : user.role === "ADMIN_SRE" ? (
          <AdminPanel token={user.token} flowType={guiaSelecionada} isAdminSre={true} role={user.role} />
        ) : (user.role === "DIRETOR" || user.role === "SECRETARIO") ? (
          <SchoolPanel 
            token={user.token} 
            user={user} 
            flowType={guiaSelecionada} 
            onBack={() => {
              setGuiaSelecionada(null);
              localStorage.removeItem("guiaSelecionada");
            }} 
          />
        ) : (
          <SrePanel token={user.token} user={user} flowType={guiaSelecionada} />
        )}
      </main>
      
      <footer className="fixed bottom-0 left-0 w-full p-3 border-t border-slate-200 bg-white/95 backdrop-blur-md flex justify-between items-center px-6 z-20 shadow-sm">
        <p className="text-[10px] font-sans uppercase tracking-wider font-bold text-slate-700">
          © 2026 Desenvolvido por: Fernando Alcântara Nunes - {
            guiaSelecionada === "QI" ? "Guias de QI" :
            guiaSelecionada === "OCORRENCIA" ? "Guias de Ocorrência" :
            guiaSelecionada === "FALTAS" ? "Guias de Faltas" :
            "G-Guia.IA"
          }
        </p>
        <div className="flex gap-4">
          <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#18375B] font-bold bg-blue-50 py-1 px-3 rounded-full border border-blue-200">
            <span className="w-2 h-2 rounded-full bg-[#18375B] animate-pulse"></span>
            COMPILADOR INTEGRAL (AES-256)
          </div>
        </div>
      </footer>

      <ManualsModal
        isOpen={showManualsModal}
        onClose={() => setShowManualsModal(false)}
        defaultDoc={manualsDefaultDoc}
        user={user}
        token={user?.token || (rawUser && rawUser.token) || ""}
      />

      {user && (
        <WidgetSuporteEstadual
          user={user}
          token={user?.token || (rawUser && rawUser.token) || ""}
          onOpenManualModal={() => setShowManualsModal(true)}
          onNavigateAudit={(guiaType) => {
            if (guiaType.toLowerCase().includes("faltas")) {
              setGuiaSelecionada("FALTAS");
            } else if (guiaType.toLowerCase().includes("ocorrência") || guiaType.toLowerCase().includes("ocorrencia")) {
              setGuiaSelecionada("OCORRENCIA");
            } else {
              setGuiaSelecionada("QI");
            }
          }}
        />
      )}
    </div>
  );
}

function TimingLockBarrier({ 
  dataLiberacao, 
  agendadoPor, 
  onRefresh,
  serverTimeOffset = 0,
  tipoModulo = "QI"
}: { 
  dataLiberacao: string; 
  agendadoPor: string; 
  onRefresh: () => void;
  serverTimeOffset?: number;
  tipoModulo?: "QI" | "OCORRENCIA" | null;
}) {
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number } | null>(null);

  useEffect(() => {
    const calculateTime = () => {
      const targetTime = new Date(dataLiberacao).getTime();
      const currentSyncedTime = Date.now() + serverTimeOffset;
      const difference = targetTime - currentSyncedTime;

      if (difference <= 0) {
        setTimeLeft(null);
        onRefresh(); // Trigger refresh to unlock
        return;
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((difference / 1000 / 60) % 60);
      const seconds = Math.floor((difference / 1000) % 60);

      setTimeLeft({ days, hours, minutes, seconds });
    };

    calculateTime();
    const timer = setInterval(calculateTime, 1000);
    return () => clearInterval(timer);
  }, [dataLiberacao, serverTimeOffset, onRefresh]);

  const rawDate = new Date(dataLiberacao);
  const formattedDate = rawDate.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const moduloLabel = tipoModulo === "OCORRENCIA" ? "Ocorrência" : "QI";

  return (
    <div id="timing-lock-barrier" className="max-w-2xl mx-auto my-12 bg-white border-4 border-[#141414] p-8 shadow-[8px_8px_0px_0px_rgba(20,20,20,1)] text-[#141414] text-center space-y-8 animate-fade-in relative overflow-hidden">
      {/* Decorative warning strip */}
      <div className="absolute top-0 left-0 w-full h-3 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 border-b-2 border-[#141414]" />

      <div className="pt-4 space-y-3">
        <div className="inline-flex p-3 bg-amber-50 border-2 border-[#141414] text-amber-500 rounded-full animate-bounce">
          <Clock size={36} className="text-[#141414]" />
        </div>
        <h2 className="text-xl md:text-2xl font-black tracking-tight text-[#141414] uppercase">
          Acesso Temporariamente Reservado
        </h2>
        <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-md text-xs font-semibold max-w-md mx-auto leading-relaxed">
          "O período de gerenciamento de Guias de {moduloLabel} ainda não foi iniciado."
        </div>
      </div>

      {timeLeft ? (
        <div className="space-y-4">
          <p className="text-[10px] uppercase tracking-widest font-mono font-bold opacity-60">
            Abertura automática do sistema de Guias de {moduloLabel} em:
          </p>
          <div className="grid grid-cols-4 gap-2 max-w-md mx-auto font-mono">
            {[
              { label: "Dias", val: timeLeft.days },
              { label: "Horas", val: timeLeft.hours },
              { label: "Minutos", val: timeLeft.minutes },
              { label: "Segundos", val: timeLeft.seconds },
            ].map((col, idx) => (
              <div key={idx} className="border-2 border-[#141414] bg-[#F8F9FA] p-3 shadow-[2px_2px_0px_0px_rgba(20,20,20,1)]">
                <div className="text-xl md:text-2xl font-black text-[#141414]">
                  {String(col.val).padStart(2, "0")}
                </div>
                <div className="text-[9px] uppercase tracking-wider font-bold opacity-50 mt-1">
                  {col.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="p-4 border-2 border-green-500 bg-green-50 text-green-800 font-mono text-sm font-bold animate-pulse">
          Sincronizando liberação automática...
        </div>
      )}

      <div className="border-t border-stone-200 pt-6 space-y-4 text-xs font-sans">
        <div className="bg-stone-50 border border-[#141414] p-4 text-left space-y-2 rounded-md">
          <div className="flex justify-between items-center text-[10px] font-mono font-bold opacity-60 uppercase border-b border-stone-200 pb-1.5">
            <span>Item</span>
            <span>Detalhe Detalhado</span>
          </div>
          <div className="flex justify-between">
            <span className="font-medium text-stone-500">Agendado por:</span>
            <span className="font-bold text-stone-850">{agendadoPor}</span>
          </div>
          <div className="flex justify-between">
            <span className="font-medium text-stone-500">Abertura agendada:</span>
            <span className="font-mono font-bold text-stone-850">{formattedDate} (Horário de Brasília)</span>
          </div>
          <div className="flex justify-between">
            <span className="font-medium text-stone-500">Hora atual do servidor:</span>
            <span className="font-mono text-[#141414] font-bold">
              {new Date(Date.now() + serverTimeOffset).toLocaleTimeString('pt-BR')}
            </span>
          </div>
        </div>

        <p className="text-[10px] text-stone-500 italic max-w-sm mx-auto leading-relaxed">
          Para garantir total transparência e segurança jurídica para as escolas municipais e estaduais, o acesso é cronometrado com base no relógio oficial do servidor estadual (UTC) e não pode ser alterado por modificações de hora locais no celular ou computador.
        </p>
      </div>
    </div>
  );
}

interface ProfileSelectorProps {
  onSelect: (context: "ADMIN_SRE" | "TAXADOR", sreName?: string) => void;
  token: string;
  onLogout: () => void;
}

function ProfileSelector({ onSelect, token, onLogout }: ProfileSelectorProps) {
  const [sres, setSres] = useState<any[]>([]);
  const [selectedSreId, setSelectedSreId] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    fetch("/api/admin/sres", {
      headers: { "Authorization": `Bearer ${token}` }
    })
      .then(async res => {
        if (!res.ok) throw new Error("Server returned status " + res.status);
        const text = await res.text();
        try {
          return JSON.parse(text);
        } catch {
          throw new Error("Resposta do servidor não é um JSON válido.");
        }
      })
      .then(data => {
        if (Array.isArray(data)) {
          setSres(data);
          if (data.length > 0) {
            setSelectedSreId(data[0].nome_sre);
          }
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("Erro ao buscar SREs para seleção de perfil:", err);
        setLoading(false);
      });
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F0F4F9] p-6 font-sans">
      <div className="bg-white border border-neutral-200 shadow-xl rounded-[24px] p-8 max-w-2xl w-full text-[#141414] relative space-y-8">
        <div className="text-center space-y-2 border-b border-[#141414]/10 pb-6">
          <div className="inline-flex p-3 bg-neutral-100 text-[#141414] tracking-widest text-[9px] uppercase font-mono font-black mb-2 rounded-full px-4">
            Plataforma Unificada Multi-Tenant • SEE-MG
          </div>
          <h2 className="text-2xl md:text-3xl font-black tracking-tight text-[#141414]">SELEÇÃO DE AMBIENTE OPERACIONAL</h2>
          <p className="text-xs text-stone-500 leading-relaxed font-mono">
            Sua conta de Administrador Regional SRE possui privilégios de governança regional. <br/>
            Selecione a Superintendência Regional (SRE) e escolha o perfil de acesso desejado:
          </p>
        </div>

        {/* Global SRE Dropdown Selector */}
        <div className="bg-stone-50 p-5 rounded-2xl border border-neutral-150 space-y-2">
          <label className="text-[10px] font-mono font-black text-neutral-500 uppercase tracking-widest block">
            1. SUPERINTENDÊNCIA REGIONAL (SRE) DE DESTINO
          </label>
          {loading ? (
            <div className="text-xs text-stone-400 font-mono animate-pulse">Consultando superintendências...</div>
          ) : sres.length === 0 ? (
            <div className="text-xs text-red-600 bg-red-50 p-2.5 font-mono border border-red-200 rounded-xl">
              Nenhuma SRE disponível. Crie uma primeira SRE no cockpit.
            </div>
          ) : (
            <select 
              id="profile-sre-selector"
              value={selectedSreId} 
              onChange={(e) => setSelectedSreId(e.target.value)}
              className="w-full text-xs font-mono font-bold p-3 border border-neutral-200 bg-white text-[#141414] rounded-xl outline-none focus:ring-1 focus:ring-blue-500 transition-all shadow-xs cursor-pointer"
            >
              {sres.map((sre) => (
                <option key={sre.id_sre} value={sre.nome_sre}>
                  SRE {sre.nome_sre}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* PROVISIONAMENTO BANNER PARA ADMIN SRE */}
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shadow-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-amber-200 text-amber-950 rounded-lg">
                <Shield size={16} className="animate-pulse" />
              </span>
              <h4 className="text-xs font-black uppercase text-amber-950 tracking-wider font-mono">
                ESTEIRA DE PROVISIONAMENTO: SRE & RESPONSÁVEL
              </h4>
            </div>
            <p className="text-[11px] text-amber-900 font-sans leading-relaxed">
              Precisa cadastrar uma nova Superintendência Regional ou vincular o Administrador SRE? Acesse diretamente a Esteira de Provisionamento Regional.
            </p>
          </div>
          <button
            type="button"
            id="btn-open-sre-esteira"
            onClick={() => {
              localStorage.setItem("adminActiveTab", "SRES");
              onSelect("ADMIN_SRE", sres.length > 0 ? selectedSreId : undefined);
            }}
            className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-[11px] uppercase tracking-wider rounded-xl shadow-sm border border-amber-700 transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 hover:scale-[1.02] active:scale-95"
          >
            <span>➕ Criar SRE / Responsável</span>
            <ArrowRight size={14} />
          </button>
        </div>

        {/* Profile Choice Grid */}
        <div>
          <label className="text-[10px] font-mono font-black text-neutral-500 uppercase tracking-widest block mb-3">
            2. PERFIL DE ACESSO OPERACIONAL
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Option A: Administrador Regional da SRE */}
            <div 
              onClick={() => {
                onSelect("ADMIN_SRE", sres.length > 0 ? selectedSreId : undefined);
              }}
              id="profile-admin-sre-card"
              className="border border-neutral-200 hover:border-blue-400 bg-white hover:bg-neutral-50/50 p-6 flex flex-col justify-between h-56 transition-all duration-250 cursor-pointer shadow-sm rounded-[24px] relative overflow-hidden group"
            >
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="p-2.5 bg-neutral-100 group-hover:bg-blue-50 text-neutral-800 group-hover:text-blue-600 rounded-full transition-colors">
                    <Shield size={20} className="animate-pulse" />
                  </span>
                  <span className="text-[8px] font-mono font-black border border-neutral-200 bg-stone-50 text-stone-800 tracking-wider px-1.5 py-0.5 rounded-full">
                    GOVERNANÇA REGIONAL
                  </span>
                </div>
                <h3 className="font-bold text-sm tracking-tight text-[#141414] uppercase group-hover:text-blue-600 transition-colors">Administrador Regional SRE</h3>
                <p className="text-[10px] text-zinc-600 leading-normal font-sans">
                  Acesso total ao Cockpit de Gestão, Matrizes Globais, Prazos e Auditoria da regional selecionada. Gerencie unidades de ensino, taxadores, diretores e parâmetros.
                </p>
              </div>
              <div className="flex justify-between items-center pt-4 border-t border-neutral-100">
                <span className="text-[10px] font-mono tracking-widest font-black text-[#141414] group-hover:text-blue-600 group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                  ENTRAR <ArrowRight size={12} />
                </span>
              </div>
            </div>

            {/* Option B: Taxador SRE */}
            <div 
              onClick={() => {
                if (sres.length > 0) {
                  onSelect("TAXADOR", selectedSreId);
                }
              }}
              id="profile-taxador-sre-card"
              className="border border-neutral-200 hover:border-amber-400 bg-white hover:bg-neutral-50/50 p-6 flex flex-col justify-between h-56 transition-all duration-250 cursor-pointer shadow-sm rounded-[24px] relative overflow-hidden group"
            >
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="p-2.5 bg-neutral-100 group-hover:bg-amber-50 text-neutral-800 group-hover:text-amber-600 rounded-full transition-colors">
                    <Building size={20} />
                  </span>
                  <span className="text-[8px] font-mono font-black border border-neutral-200 bg-amber-50 text-amber-800 tracking-wider px-1.5 py-0.5 rounded-full">
                    HOMOLOGAÇÃO REGIONAL SRE
                  </span>
                </div>
                <h3 className="font-bold text-sm tracking-tight text-[#141414] uppercase group-hover:text-amber-600 transition-colors">Taxador SRE</h3>
                <p className="text-[10px] text-zinc-600 leading-normal font-sans">
                  Acesso regional legítimo para visualizar, auditar, analisar, homologar, assinar e gerenciar as guias de QI e Ocorrências enviadas pelas escolas.
                </p>
              </div>
              <div className="flex justify-between items-center pt-4 border-t border-neutral-100">
                <span className="text-[10px] font-mono tracking-widest font-black text-[#141414] group-hover:text-amber-600 group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                  ENTRAR <ArrowRight size={12} />
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-between items-center pt-4 border-t border-neutral-150">
          <p className="text-[9px] font-mono text-zinc-500">
            Sua auditoria de Administrador Regional SRE continuará sendo executada compulsoriamente em todas as ações realizadas.
          </p>
          <button 
            onClick={onLogout}
            className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 text-[10px] uppercase font-bold tracking-wider border border-neutral-200 rounded-full transition-colors flex items-center gap-1.5 cursor-pointer font-sans"
          >
            <LogOut size={12} /> Sair Conta
          </button>
        </div>
      </div>
    </div>
  );
}

function Login({ onLogin }: { onLogin: (user: User) => void }) {
  const [view, setView] = useState<"LOGIN" | "FORGOT" | "RESET">("LOGIN");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [quickAccessMode, setQuickAccessMode] = useState<"TREINAMENTO" | "HOMOLOGACAO">("TREINAMENTO");

  // Recuperação de senha segura
  const [forgotEmail, setForgotEmail] = useState("");
  const [recoveryLink, setRecoveryLink] = useState("");
  const [recoveryToken, setRecoveryToken] = useState("");

  // Redefinição de senha real
  const [resetToken, setResetToken] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");
  const [resetSuccessMsg, setResetSuccessMsg] = useState("");

  // Estados relacionados à redefinição obrigatória de senha provisória
  const [mustChange, setMustChange] = useState(false);
  const [tempToken, setTempToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetSuccess, setResetSuccess] = useState("");

  // Verificar se há token de redefinição na URL na inicialização
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tokenParam = params.get("resetToken");
    if (tokenParam) {
      setResetToken(tokenParam);
      setView("RESET");
    }
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      
      let data: any;
      try {
        data = await res.json();
      } catch (jsonErr) {
        throw new Error("O servidor de validação retornou uma resposta inválida ou passa por reinicialização temporária. Por favor, aguarde alguns instantes e clique em ENTRAR novamente.");
      }
      
      if (res.ok) {
        if (data.mustChangePassword) {
          setTempToken(data.tempToken);
          setMustChange(true);
        } else {
          onLogin(data);
        }
      } else {
        setError(data.error || "Credenciais incompatíveis ou erro desconhecido.");
      }
    } catch (err: any) {
      setError(err.message || "Falha na conexão com o servidor de validação.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setRecoveryLink("");
    setRecoveryToken("");

    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!cleanEmail) {
      setError("Por favor, informe o seu e-mail institucional oficial.");
      setLoading(false);
      return;
    }

    if (!cleanEmail.endsWith("@educacao.mg.gov.br")) {
      setError("Restrição de Domínio: O e-mail deve pertencer ao domínio oficial @educacao.mg.gov.br.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail })
      });

      let data: any;
      try {
        data = await res.json();
      } catch (jsonErr) {
        throw new Error("O servidor de validação está em manutenção ou reinicialização temporária. Por favor, aguarde alguns instantes e tente novamente.");
      }

      if (!res.ok) {
        if (res.status === 404) {
          setError(`E-mail não localizado: O e-mail "${cleanEmail}" não consta no cadastro do sistema.`);
        } else {
          setError(data.error || "Não foi possível processar a solicitação de recuperação no momento.");
        }
      } else {
        setRecoveryToken(data.token);
        const origin = window.location.origin;
        setRecoveryLink(`${origin}/?resetToken=${data.token}`);
      }
    } catch (err: any) {
      setError(err.message || "Falha de comunicação com o servidor. Verifique sua conexão e tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (resetPassword.length < 6) {
      setError("A senha deve possuir pelo menos 6 caracteres.");
      setLoading(false);
      return;
    }

    if (resetPassword !== resetConfirm) {
      setError("As senhas inseridas não correspondem.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: resetToken, newPassword: resetPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro ao processar alteração com token.");
      } else {
        setResetSuccessMsg("✓ Senha institucional redefinida com pleno sucesso!");
        setTimeout(() => {
          setView("LOGIN");
          setResetSuccessMsg("");
          setResetToken("");
          setResetPassword("");
          setResetConfirm("");
          // Limpa query params
          window.history.replaceState({}, document.title, "/");
        }, 3000);
      }
    } catch (err: any) {
      setError("Erro interno de comunicação com o servidor.");
    } finally {
      setLoading(false);
    }
  };

  const handleForceChangePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    
    if (newPassword.length < 6) {
      setError("A nova senha deve possuir pelo menos 6 caracteres.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("As senhas inseridas não correspondem.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/force-change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tempToken, newPassword })
      });
      
      let data: any;
      try {
        data = await res.json();
      } catch (jsonErr) {
        throw new Error("Resposta inesperada do servidor durante a redefinição de senha. Por favor, tente novamente.");
      }

      if (res.ok) {
        setResetSuccess("Senha atualizada com êxito!");
        setTimeout(() => {
          onLogin({ token: data.token, role: data.role, profile: data.profile || data.role, name: data.name, email: data.email });
        }, 1500);
      } else {
        setError(data.error || "Erro de validação ao redefinir.");
      }
    } catch (err: any) {
      setError(err.message || "Erro ao autenticar redefinição no servidor.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0F172A] p-6 relative overflow-hidden font-sans">
      {/* Background gradients refinados e escuros para máximo contraste com o card */}
      <div className="absolute -top-[10%] -left-[10%] w-[50%] h-[50%] rounded-full bg-blue-700/15 blur-[120px] pointer-events-none" />
      <div className="absolute -bottom-[10%] -right-[10%] w-[50%] h-[50%] rounded-full bg-indigo-700/15 blur-[120px] pointer-events-none" />
      <div className="absolute top-[30%] right-[10%] w-[35%] h-[35%] rounded-full bg-cyan-600/10 blur-[100px] pointer-events-none" />

      <AnimatePresence mode="wait">
        {mustChange ? (
          <motion.div 
            key="force-change"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full max-w-md bg-white border border-slate-200 p-8 rounded-3xl shadow-2xl relative"
          >
            <div className="mb-6 text-center">
              <div className="inline-flex bg-amber-50 text-amber-700 border border-amber-200 p-4 mb-4 rounded-2xl shadow-sm">
                <Key size={30} className="animate-pulse" />
              </div>
              <h2 className="text-xl font-bold tracking-tight uppercase text-slate-900">Primeiro Acesso Obrigatório</h2>
              <p className="text-xs uppercase font-mono tracking-wider mt-1.5 text-slate-600 font-semibold">Conta: {username}</p>
            </div>

            <div className="bg-amber-50 border-l-4 border-amber-600 p-4 rounded-r-xl mb-6">
              <p className="text-xs text-amber-900 font-medium leading-relaxed">
                <strong className="font-bold">🔒 Medida de Segurança Exigida:</strong> Redefina sua credencial para ativar sua unidade e prosseguir.
              </p>
            </div>

            <form onSubmit={handleForceChangePasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs uppercase font-bold tracking-wider text-slate-700 mb-1.5">Nova Senha Escolhida</label>
                <input 
                  type="password" 
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 py-3 px-4 rounded-xl text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#18375B] focus:border-[#18375B] transition-all placeholder-slate-400"
                  placeholder="Mínimo 6 dígitos de segurança"
                  required
                />
              </div>
              <div>
                <label className="block text-xs uppercase font-bold tracking-wider text-slate-700 mb-1.5">Confirmar Nova Senha</label>
                <input 
                  type="password" 
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 py-3 px-4 rounded-xl text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#18375B] focus:border-[#18375B] transition-all placeholder-slate-400"
                  placeholder="Repita a nova senha"
                  required
                />
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 p-3 rounded-xl text-red-800 text-xs font-mono font-bold">
                  ⚠️ {error}
                </div>
              )}

              {resetSuccess && (
                <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-emerald-800 text-xs font-mono font-bold flex items-center gap-1.5 animate-bounce">
                  <CheckCircle size={14} /> {resetSuccess} Redirecionando...
                </div>
              )}

              <button 
                type="submit"
                disabled={loading || resetSuccess !== ""}
                className="w-full bg-[#18375B] hover:bg-[#2A527A] text-white py-3.5 rounded-xl font-bold uppercase tracking-wider disabled:opacity-50 cursor-pointer text-xs transition-colors shadow-md"
              >
                {loading ? "PROCESSANDO..." : "CONSOLIDAR E RECONECTAR"}
              </button>

              <button 
                type="button"
                onClick={() => setMustChange(false)}
                className="w-full bg-transparent text-slate-500 font-bold p-1 text-xs uppercase hover:text-slate-900 cursor-pointer transition-colors"
              >
                Voltar ao Login convencional
              </button>
            </form>
          </motion.div>
        ) : view === "LOGIN" ? (
          <motion.div 
            key="login"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full max-w-md bg-white border border-slate-200 p-8 md:p-10 rounded-3xl shadow-2xl relative overflow-hidden"
          >
            <div className="mb-6 text-center">
              <div className="inline-flex bg-[#18375B] text-white p-4 mb-4 rounded-2xl shadow-md items-center justify-center">
                <Shield size={32} />
              </div>
              <h2 className="text-3xl font-bold tracking-tight text-[#18375B]">
                G-Guia.IA
              </h2>
              <p className="text-[10px] tracking-widest text-slate-600 uppercase font-bold mt-2">
                Portal Inteligente de Gestão de Guias
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs uppercase font-bold tracking-wider text-slate-700 mb-1.5">
                  E-mail Institucional
                </label>
                <input 
                  type="text" 
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 py-3 px-4 rounded-xl text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#18375B] focus:border-[#18375B] transition-all placeholder-slate-400"
                  placeholder="exemplo@educacao.mg.gov.br"
                  required
                />
              </div>
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-xs uppercase font-bold tracking-wider text-slate-700">
                    Senha de Acesso
                  </label>
                  <button 
                    type="button" 
                    onClick={() => { setView("FORGOT"); setError(""); }}
                    className="text-xs font-bold text-[#18375B] hover:text-[#2A527A] hover:underline cursor-pointer transition-colors"
                  >
                    Esqueci minha senha
                  </button>
                </div>
                <input 
                  type="password" 
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 py-3 px-4 rounded-xl text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#18375B] focus:border-[#18375B] transition-all placeholder-slate-400"
                  placeholder="••••••••"
                  required
                />
              </div>
              {error && (
                <div className="bg-red-50 border border-red-200 p-3.5 rounded-xl text-left">
                  <p className="text-red-800 text-xs font-mono uppercase font-black">⚠️ Falha na Autenticação</p>
                  <p className="text-xs text-red-700 mt-1 font-medium leading-relaxed">{error}</p>
                </div>
              )}
              <button 
                type="submit"
                disabled={loading}
                className="w-full bg-[#18375B] hover:bg-[#2A527A] active:scale-[0.99] text-white rounded-xl py-3.5 px-4 font-bold uppercase tracking-wider transition-all disabled:opacity-50 cursor-pointer text-xs shadow-md hover:shadow-lg flex items-center justify-center gap-2"
              >
                {loading ? "AUTENTICANDO..." : "ENTRAR NO SISTEMA"}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-200">
              <div className="flex items-center justify-between gap-2 mb-3">
                <p className="text-[11px] font-mono uppercase tracking-wider font-bold text-slate-600">
                  Acesso Rápido
                </p>
                <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-[10px] font-mono font-bold">
                  <button
                    type="button"
                    id="btn-mode-treinamento"
                    onClick={() => setQuickAccessMode("TREINAMENTO")}
                    className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                      quickAccessMode === "TREINAMENTO"
                        ? "bg-[#18375B] text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Treinamento (9999999)
                  </button>
                  <button
                    type="button"
                    id="btn-mode-homologacao"
                    onClick={() => setQuickAccessMode("HOMOLOGACAO")}
                    className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                      quickAccessMode === "HOMOLOGACAO"
                        ? "bg-[#18375B] text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Homologação
                  </button>
                </div>
              </div>

              {quickAccessMode === "TREINAMENTO" ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2 text-left">
                    <button
                      type="button"
                      id="btn-login-training-admin"
                      onClick={() => {
                        setUsername("admin.treinamento@educacao.mg.gov.br");
                        setPassword("Treinamento_2026!");
                      }}
                      className="p-2.5 bg-slate-50 hover:bg-white border border-slate-300 hover:border-red-500 hover:shadow-sm rounded-xl transition-all cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-red-200 group"
                    >
                      <p className="text-xs font-bold text-slate-900 group-hover:text-red-700">Admin SRE</p>
                      <p className="text-[9.5px] font-mono text-slate-600 truncate mt-0.5 font-medium">admin.treinamento@educacao.mg.gov.br</p>
                    </button>
                    <button
                      type="button"
                      id="btn-login-training-taxador"
                      onClick={() => {
                        setUsername("taxador.treinamento@educacao.mg.gov.br");
                        setPassword("Treinamento_2026!");
                      }}
                      className="p-2.5 bg-slate-50 hover:bg-white border border-slate-300 hover:border-[#18375B] hover:shadow-sm rounded-xl transition-all cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-indigo-200 group"
                    >
                      <p className="text-xs font-bold text-slate-900 group-hover:text-[#18375B]">Taxador SRE</p>
                      <p className="text-[9.5px] font-mono text-slate-600 truncate mt-0.5 font-medium">taxador.treinamento@educacao.mg.gov.br</p>
                    </button>
                    <button
                      type="button"
                      id="btn-login-training-diretor"
                      onClick={() => {
                        setUsername("diretor.treinamento@educacao.mg.gov.br");
                        setPassword("Treinamento_2026!");
                      }}
                      className="p-2.5 bg-slate-50 hover:bg-white border border-slate-300 hover:border-emerald-600 hover:shadow-sm rounded-xl transition-all cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-emerald-200 group"
                    >
                      <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700">Diretor de Escola</p>
                      <p className="text-[9.5px] font-mono text-slate-600 truncate mt-0.5 font-medium">diretor.treinamento@educacao.mg.gov.br</p>
                    </button>
                    <button
                      type="button"
                      id="btn-login-training-secretario"
                      onClick={() => {
                        setUsername("secretario.treinamento@educacao.mg.gov.br");
                        setPassword("Treinamento_2026!");
                      }}
                      className="p-2.5 bg-slate-50 hover:bg-white border border-slate-300 hover:border-blue-600 hover:shadow-sm rounded-xl transition-all cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-blue-200 group"
                    >
                      <p className="text-xs font-bold text-slate-900 group-hover:text-blue-700">Secretário Escolar</p>
                      <p className="text-[9.5px] font-mono text-slate-600 truncate mt-0.5 font-medium">secretario.treinamento@educacao.mg.gov.br</p>
                    </button>
                  </div>
                  <p className="text-[10px] font-mono text-center text-slate-500">
                    Escola Modelo 9999999 • SRE Carangola
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 text-left">
                  <button
                    type="button"
                    id="btn-login-quick-admin"
                    onClick={() => {
                      setUsername("admin@educacao.mg.gov.br");
                      setPassword("admin123");
                    }}
                    className="p-2.5 bg-slate-50 hover:bg-white border border-slate-300 hover:border-red-500 hover:shadow-sm rounded-xl transition-all cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-red-200 group"
                  >
                    <p className="text-xs font-bold text-slate-900 group-hover:text-red-700">Admin SRE 🛡️</p>
                    <p className="text-[9.5px] font-mono text-slate-600 truncate mt-0.5 font-medium">admin@educacao.mg.gov.br</p>
                  </button>
                  <button
                    type="button"
                    id="btn-login-quick-sre"
                    onClick={() => {
                      setUsername("taxador.carangola@educacao.mg.gov.br");
                      setPassword("sre123");
                    }}
                    className="p-2.5 bg-slate-50 hover:bg-white border border-slate-300 hover:border-[#18375B] hover:shadow-sm rounded-xl transition-all cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-indigo-200 group"
                  >
                    <p className="text-xs font-bold text-slate-900 group-hover:text-[#18375B]">Taxador SRE 🏛️</p>
                    <p className="text-[9.5px] font-mono text-slate-600 truncate mt-0.5 font-medium">taxador.carangola@educacao.mg.gov.br</p>
                  </button>
                  <button
                    type="button"
                    id="btn-login-quick-diretor"
                    onClick={() => {
                      setUsername("diretor.5097012@educacao.mg.gov.br");
                      setPassword("escola123");
                    }}
                    className="p-2.5 bg-slate-50 hover:bg-white border border-slate-300 hover:border-emerald-600 hover:shadow-sm rounded-xl transition-all cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-emerald-200 group"
                  >
                    <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700">Diretor Escola 🎓</p>
                    <p className="text-[9.5px] font-mono text-slate-600 truncate mt-0.5 font-medium">diretor.5097012@educacao.mg.gov.br</p>
                  </button>
                  <button
                    type="button"
                    id="btn-login-quick-emissor"
                    onClick={() => {
                      setUsername("servidor.5097012@educacao.mg.gov.br");
                      setPassword("escola123");
                    }}
                    className="p-2.5 bg-slate-50 hover:bg-white border border-slate-300 hover:border-blue-600 hover:shadow-sm rounded-xl transition-all cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-blue-200 group"
                  >
                    <p className="text-xs font-bold text-slate-900 group-hover:text-blue-700">Secretário Escolar 📝</p>
                    <p className="text-[9.5px] font-mono text-slate-600 truncate mt-0.5 font-medium">servidor.5097012@educacao.mg.gov.br</p>
                  </button>
                </div>
              )}
            </div>
            
            <div className="mt-6 pt-4 border-t border-slate-100 text-center">
              <div className="text-[10px] font-mono text-slate-500 tracking-wider uppercase font-semibold">
                CONTROLE SEGURO CONFORME LGPD E DIRETRIZES DO SRE
              </div>
            </div>
          </motion.div>
        ) : view === "FORGOT" ? (
          <motion.div 
            key="forgot"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full max-w-md bg-white border border-slate-200 p-8 md:p-10 rounded-3xl shadow-2xl relative overflow-hidden"
          >
            <div className="mb-6 text-center">
              <div className="inline-flex bg-[#18375B] text-white p-4 mb-4 rounded-2xl shadow-md items-center justify-center">
                <Mail size={32} />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-[#18375B]">Esqueci Minha Senha</h2>
              <p className="text-xs tracking-wider text-slate-600 uppercase font-semibold mt-1">Recuperação de Acesso Institucional</p>
            </div>

            <form onSubmit={handleForgotPasswordSubmit} className="space-y-5">
              <div>
                <label className="block text-xs uppercase font-bold tracking-wider text-slate-700 mb-1.5">E-mail Institucional Registrado</label>
                <input 
                  type="email" 
                  value={forgotEmail}
                  onChange={e => setForgotEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 py-3 px-4 rounded-xl text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#18375B] focus:border-[#18375B] transition-all placeholder-slate-400"
                  placeholder="nome@educacao.mg.gov.br"
                  required
                />
                <span className="text-[10px] text-amber-800 mt-2 block leading-relaxed font-sans font-medium">
                  ⚠️ Por motivos de segurança administrativa, o sistema aceita exclusivamente e-mails oficiais terminados com @educacao.mg.gov.br.
                </span>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 p-4 rounded-2xl text-left space-y-2.5 shadow-sm font-sans">
                  <div className="flex items-center gap-2 text-red-800 font-mono text-xs font-bold uppercase">
                    <XCircle size={16} className="text-red-600 shrink-0" />
                    <span>Falha na Recuperação de Senha</span>
                  </div>
                  <p className="text-xs text-red-800 leading-relaxed font-medium">
                    {error}
                  </p>
                  <div className="bg-white border border-red-100 p-3 rounded-xl text-[10.5px] text-slate-700 leading-normal space-y-1 mt-2">
                    <p className="font-bold text-slate-900 uppercase text-[10px] font-mono">Orientação e Suporte Técnico:</p>
                    <ul className="list-disc list-inside space-y-1 text-slate-700">
                      <li>Certifique-se de que o e-mail informado pertence ao domínio oficial <strong className="text-slate-900">@educacao.mg.gov.br</strong>.</li>
                      <li>Caso seja um novo Diretor ou Taxador, verifique se a SRE já homologou e ativou o seu cadastro.</li>
                      <li>Se o sistema estiver em atualização, aguarde alguns instantes e tente novamente.</li>
                    </ul>
                  </div>
                </div>
              )}

              {recoveryLink && (
                <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl text-left space-y-3">
                  <p className="text-xs text-emerald-900 font-mono font-bold uppercase tracking-wider">
                    ✓ TOKEN CRIPTOGRÁFICO DE SEGURANÇA GERADO
                  </p>
                  <p className="text-xs text-emerald-950 leading-relaxed font-medium">
                    Sua chave temporária de redefinição foi gerada. Clique no botão abaixo para avançar diretamente à redefinição da sua senha:
                  </p>
                  <button 
                    type="button"
                    onClick={() => {
                      if (recoveryToken) {
                        setResetToken(recoveryToken);
                        setView("RESET");
                        setError("");
                      }
                    }}
                    className="w-full text-center bg-emerald-700 hover:bg-emerald-800 text-white font-sans font-bold text-xs py-3 rounded-xl uppercase tracking-wider transition-colors shadow-md cursor-pointer"
                  >
                    Ativar Chave Temporária e Redefinir Senha
                  </button>
                </div>
              )}

              <div className="flex flex-col gap-3 pt-2">
                <button 
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#18375B] hover:bg-[#2A527A] text-white py-3.5 rounded-xl font-bold uppercase tracking-wider text-xs transition-all shadow-md active:scale-98"
                >
                  {loading ? "VERIFICANDO DOMÍNIO..." : "GERAR REDEFINIÇÃO SEGURA"}
                </button>

                <button 
                  type="button"
                  onClick={() => { setView("LOGIN"); setError(""); }}
                  className="w-full bg-transparent text-slate-600 font-bold p-1 text-xs uppercase font-sans hover:text-slate-900 cursor-pointer transition-colors"
                >
                  Cancelar e Voltar ao Login
                </button>
              </div>
            </form>
          </motion.div>
        ) : (
          <motion.div 
            key="reset"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full max-w-md bg-white border border-slate-200 p-8 md:p-10 rounded-3xl shadow-2xl"
          >
            <div className="mb-6 text-center">
              <div className="inline-flex bg-[#18375B] text-white p-4 mb-4 rounded-2xl shadow-md items-center justify-center">
                <Key size={32} />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-[#18375B]">Definir Nova Senha</h2>
              <p className="text-xs tracking-wider text-slate-600 uppercase font-semibold mt-1">Chave Unificada via Token Criptográfico</p>
            </div>

            <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs uppercase font-bold tracking-wider text-slate-700 mb-1.5">Token Criptográfico Identificado</label>
                <input 
                  type="text" 
                  value={resetToken}
                  readOnly
                  className="w-full bg-slate-100 border border-slate-300 py-2.5 px-4 rounded-xl text-slate-600 text-xs font-mono focus:outline-none cursor-not-allowed select-all"
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-bold tracking-wider text-slate-700 mb-1.5">Nova Senha Escolhida</label>
                <input 
                  type="password" 
                  value={resetPassword}
                  onChange={e => setResetPassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 py-3 px-4 rounded-xl text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#18375B] focus:border-[#18375B] transition-all placeholder-slate-400"
                  placeholder="Mínimo de 6 caracteres robustos"
                  required
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-bold tracking-wider text-slate-700 mb-1.5">Confirmar Nova Senha</label>
                <input 
                  type="password" 
                  value={resetConfirm}
                  onChange={e => setResetConfirm(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 py-3 px-4 rounded-xl text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#18375B] focus:border-[#18375B] transition-all placeholder-slate-400"
                  placeholder="Confirme a nova senha"
                  required
                />
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 p-3 rounded-xl text-left">
                  <p className="text-red-800 text-xs font-mono uppercase font-black">⚠️ Falha na Operação</p>
                  <p className="text-xs mt-1 text-red-700 font-sans leading-relaxed font-medium">{error}</p>
                </div>
              )}

              {resetSuccessMsg && (
                <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-emerald-800 text-xs font-semibold animate-bounce leading-relaxed text-left">
                  ✓ {resetSuccessMsg} Redirecionando de volta ao login seguro...
                </div>
              )}

              <div className="flex flex-col gap-3 pt-2">
                <button 
                  type="submit"
                  disabled={loading || resetSuccessMsg !== ""}
                  className="w-full bg-[#18375B] hover:bg-[#2A527A] text-white rounded-xl py-3.5 font-bold uppercase tracking-wider text-xs transition-all shadow-md active:scale-98"
                >
                  {loading ? "CONFIGURANDO SENHA..." : "REDEFINIR SENHA E VALIDAR"}
                </button>

                <button 
                  type="button"
                  onClick={() => { setView("LOGIN"); setError(""); }}
                  className="w-full bg-transparent text-slate-600 font-bold p-1 text-xs uppercase font-sans hover:text-slate-900 cursor-pointer transition-colors"
                >
                  Voltar ao Login
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SchoolPanel({ token, user, flowType = "QI", onBack }: { token: string; user: User; flowType?: "QI" | "OCORRENCIA" | "FALTAS"; onBack?: () => void }) {
  const navigate = useNavigate();
  if (flowType === "FALTAS") {
    return <GuiaFaltasManager token={token} user={user} onClose={onBack} />;
  }

  const isDiretor = user.role === 'DIRETOR' || user.profile === 'DIRETOR';
  const isOcorrencia = flowType === "OCORRENCIA";
  const apiBase = isOcorrencia ? "/api/ocorrencia" : "/api";
  const t = (key: keyof typeof DICTIONARY["QI"]) => {
    return getTranslation(flowType, key);
  };
  const [uploads, setUploads] = useState<UploadEntry[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [failedFiles, setFailedFiles] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [selectedGuia, setSelectedGuia] = useState<any | null>(null);
  const [selectedUploadItem, setSelectedUploadItem] = useState<UploadEntry | null>(null);
  const [previewGuia, setPreviewGuia] = useState<any | null>(null);
  const [previewUploadItem, setPreviewUploadItem] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<'COCKPIT' | 'DASHBOARD' | 'SECURITY' | 'DELEGATE' | 'GOOGLE'>(
    isDiretor ? 'COCKPIT' : 'DASHBOARD'
  );
  const [autoOpenSignState, setAutoOpenSignState] = useState(false);
  const [showBatchConfirmModal, setShowBatchConfirmModal] = useState(false);
  const [batchVisualCheck, setBatchVisualCheck] = useState(false);
  const [uploadDialog, setUploadDialog] = useState<{
    show: boolean;
    title: string;
    message: string;
    errors?: Array<{ filename: string; schoolName: string; schoolCode: string; status: string; reason?: string }>;
  } | null>(null);

  const [inputMode, setInputMode] = useState<'UPLOAD' | 'MANUAL'>('UPLOAD');
  const [manualMesRef, setManualMesRef] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  });
  const [creatingManual, setCreatingManual] = useState(false);

  // Garante que o Módulo Guia de QI opere exclusivamente em modo UPLOAD de PDF
  useEffect(() => {
    if (!isOcorrencia) {
      setInputMode('UPLOAD');
    }
  }, [isOcorrencia]);

  // Estados de Unificação / Junção de Guias (PDF + Manual)
  const [selectedUploadIdsForMerge, setSelectedUploadIdsForMerge] = useState<number[]>([]);
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [mergingGuias, setMergingGuias] = useState(false);
  const [mergeGuideName, setMergeGuideName] = useState("");
  const [mergeKeepOriginals, setMergeKeepOriginals] = useState(false);
  const [mergeError, setMergeError] = useState<string | null>(null);

  const toggleSelectForMerge = (id: number) => {
    setSelectedUploadIdsForMerge(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllForMerge = () => {
    const mergeable = uploads.filter(u => u.status !== 'CONSOLIDADO').map(u => u.id);
    if (selectedUploadIdsForMerge.length === mergeable.length) {
      setSelectedUploadIdsForMerge([]);
    } else {
      setSelectedUploadIdsForMerge(mergeable);
    }
  };

  const handleOpenMergeModal = () => {
    if (selectedUploadIdsForMerge.length < 2) return;
    setMergeError(null);
    const d = new Date();
    const formattedDate = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    setMergeGuideName(`GUIA CONSOLIDADA UNIFICADA (${isOcorrencia ? 'OCORRÊNCIA' : 'QI'}) - ${formattedDate}`);
    setShowMergeModal(true);
  };

  const handleConfirmMerge = async () => {
    if (selectedUploadIdsForMerge.length < 2) {
      setMergeError("Selecione ao menos 2 guias ou registros para unificar.");
      return;
    }
    setMergingGuias(true);
    setMergeError(null);
    try {
      const res = await fetch(`${apiBase}/school/unificar-guias`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          guide_ids: selectedUploadIdsForMerge,
          isOcorrencia,
          nome_customizado: mergeGuideName,
          keep_originals: mergeKeepOriginals
        })
      });

      const resData = await res.json();
      if (!res.ok) {
        setMergeError(resData.error || "Erro ao unificar as guias selecionadas.");
      } else {
        await fetchUploads();
        setShowMergeModal(false);
        setSelectedUploadIdsForMerge([]);
        if (resData.uploadId) {
          navigate(`/guia/${resData.uploadId}?flowType=${flowType}`);
        }
      }
    } catch (err: any) {
      setMergeError(err.message || "Erro de conexão ao unificar as guias.");
    } finally {
      setMergingGuias(false);
    }
  };

  const handleIniciarGuiaManual = async () => {
    setCreatingManual(true);
    try {
      const payload = {
        nome_escola: user.schoolName || user.name || "E.E. Estadual",
        codigo: user.codigo_escola || "05097012",
        municipio: user.municipio_sre ? `${user.municipio_sre} - MG` : "Carangola - MG",
        mes_referencia: manualMesRef || `${String(new Date().getMonth() + 1).padStart(2, '0')}/${new Date().getFullYear()}`,
        diretor_nome: isDiretor ? user.name : "",
        diretor_masp: isDiretor ? user.masp : "",
        responsavel_nome: user.name || "",
        responsavel_masp: user.masp || "",
        data_responsavel: new Date().toLocaleDateString("pt-BR"),
        tipo_guia: flowType,
        servidores: []
      };

      const endpoint = isOcorrencia ? "/api/ocorrencia/manual-entry" : "/api/manual-entry";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ data: payload })
      });

      if (res.ok) {
        const json = await res.json();
        fetchUploads();
        setSelectedUploadItem({
          id: json.uploadId,
          filename: json.filename,
          status: "EM_PREENCHIMENTO",
          extracted_data: JSON.stringify(json.data),
          timestamp: new Date().toISOString()
        });
        setSelectedGuia(json.data);
      } else {
        setSelectedGuia(payload);
      }
    } catch (err) {
      console.error("Erro ao iniciar guia manual:", err);
    } finally {
      setCreatingManual(false);
    }
  };

  // Estados relacionados à alteração de senha
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const fetchUploads = async () => {
    const res = await fetch(`${apiBase}/school/uploads`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) setUploads(await res.json());
  };

  useEffect(() => {
    fetchUploads();
    const interval = setInterval(fetchUploads, 15000);
    return () => clearInterval(interval);
  }, [flowType]);

  const handleUpload = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (files.length === 0) return;
    setUploading(true);
    setFailedFiles([]);
    const formData = new FormData();
    files.forEach(f => {
      formData.append("pdf", f);
    });
    try {
      const res = await fetch(`${apiBase}/uploads`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        setFiles([]);
        setFailedFiles([]);
        fetchUploads();
      } else if (res.status === 422) {
        const errorData = await res.json().catch(() => ({}));
        const errors = errorData.errors || [];
        setFailedFiles(errors.map((err: any) => err.filename));
        setUploadDialog({
          show: true,
          title: "Aviso de Bloqueio de Taxação (Perfil Secretário Escolar / Diretor)",
          message: "Identificamos inconsistências de Taxação nos arquivos selecionados. A tramitação para a Guia foi interrompida.\n\nConforme as regras do sistema, os únicos QIs que apresentam erro de envio são aqueles com 'Taxação: Falha' ou 'Taxação: Envio Pendente'.\nQIs com 'Taxação: Processado' e modalidades de 'Taxação: Manual' (Ampliação, Redução ou Alteração de Carga Horária) são aceitos normalmente.",
          errors: errors
        });
      } else {
        let errMsg = "Não foi possível enviar as guias para processamento.";
        let errorData: any = {};
        try {
          const rawText = await res.text();
          if (rawText.includes("<html") || rawText.includes("403 Forbidden")) {
            errMsg = "Sua sessão expirou ou não possui autorização no momento. Por favor, refaça o login no sistema para renovar suas credenciais.";
          } else {
            try {
              errorData = JSON.parse(rawText);
              errMsg = errorData.error || errorData.mensagem || errorData.erro || errorData.message || (errorData.code === "TEMPORAL_LOCK_ACTIVE" ? errorData.mensagem : null) || rawText || errMsg;
            } catch {
              errMsg = rawText || `Erro na transmissão (HTTP ${res.status})`;
            }
          }
        } catch {
          errMsg = `Erro ${res.status}: ${res.statusText || 'Falha ao processar resposta do servidor'}`;
        }

        setUploadDialog({
          show: true,
          title: (res.status === 403 || res.status === 401) ? "ACESSO OU SESSÃO EXPIRADA" : "FALHA DE ENVIO",
          message: errMsg,
          errors: errorData.errors || []
        });
      }
    } catch (err: any) {
      console.error(err);
      setUploadDialog({
        show: true,
        title: "FALHA DE COMUNICAÇÃO",
        message: err?.message || "Erro ao tentar se comunicar com o servidor de upload."
      });
    } finally {
      setUploading(false);
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorMsg("Todos os campos de senha são obrigatórios.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("A nova senha e a confirmação não coincidem.");
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg("A nova senha deve possuir pelo menos 8 caracteres.");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/school/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Ocorreu um erro ao alterar sua senha.");
      } else {
        setSuccessMsg(data.message || "Senha atualizada com sucesso via Autodeclaração!");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch (err) {
      setErrorMsg("Erro de conexão ao servidor.");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Custom Sandbox Safe Modal Dialog */}
      {uploadDialog && uploadDialog.show && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in font-mono">
          <div className="bg-white border-2 border-[#141414] shadow-[4px_4px_0px_0px_#141414] max-w-xl w-full p-6 text-[#141414]">
            <div className="flex items-center gap-2 border-b-2 border-[#141414] pb-3 mb-4">
              <span className="w-3 h-3 rounded-full bg-red-650"></span>
              <h3 className="text-xs font-black uppercase tracking-wider">{uploadDialog.title}</h3>
            </div>
            <p className="text-xs leading-relaxed text-zinc-700 whitespace-pre-line mb-2">
              {uploadDialog.message}
            </p>

            {uploadDialog.errors && uploadDialog.errors.length > 0 && (
              <>
                <div className="my-4 p-4 bg-red-50 border border-red-200 text-red-950 text-[11px] space-y-2 max-h-60 overflow-y-auto font-mono text-left leading-relaxed">
                  {uploadDialog.errors.map((err, idx) => (
                    <div key={idx} className="border-b border-red-100 last:border-b-0 pb-2 mb-2 last:pb-0 last:mb-0">
                      <div>• Arquivo: <span className="font-extrabold text-[#141414]">'{err.filename}'</span> &rarr; {err.schoolName} (Código: {err.schoolCode})</div>
                      <div className="mt-1">
                        Situação Identificada: <span className="underline font-bold text-red-650 bg-red-100/80 px-1.5 py-0.5 rounded">'{err.status}'</span>
                      </div>
                      {err.reason && (
                        <p className="text-[10px] text-red-800 font-sans mt-1 font-normal">
                          {err.reason}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-md text-amber-950 text-[11px] mb-4 space-y-1.5 font-sans leading-relaxed text-left">
                  <div className="font-extrabold text-amber-900 flex items-center gap-1.5 uppercase font-mono tracking-wider text-[10px]">
                    <span>⚠️ AVISO PARA O PERFIL SECRETÁRIO ESCOLAR E DIRETOR</span>
                  </div>
                  <p className="text-zinc-800">
                    • <strong>Taxação: Falha</strong> ou <strong>Taxação: Envio Pendente:</strong> São os <u>únicos</u> tipos de QI cujo upload é estritamente bloqueado. Arquivos nessa condição apresentam erro técnico de transmissão ou aguardam conclusão na SRE e não podem compor a Guia.
                  </p>
                  <p className="text-zinc-800">
                    • <strong>QIs Aceitos:</strong> São aceitos regularmente QIs com <em>"Taxação: Processado"</em> e modalidades de <em>"Taxação: Manual"</em> ("Manual - Ampliação de Carga Horária", "Manual - Redução de Carga Horária" ou "Manual - Alteração de Carga Horária").
                  </p>
                </div>
              </>
            )}

            <div className="flex flex-col sm:flex-row justify-end gap-3 text-[10px] uppercase font-bold tracking-wider">
              {uploadDialog.errors && uploadDialog.errors.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const errFilenames = new Set((uploadDialog.errors || []).map(e => e.filename));
                    setFiles(prev => prev.filter(f => !errFilenames.has(f.name)));
                    setFailedFiles(prev => prev.filter(name => !errFilenames.has(name)));
                    setUploadDialog(null);
                  }}
                  className="px-5 py-2.5 bg-red-50 text-red-650 hover:bg-red-100 border border-red-300 transition-colors cursor-pointer text-center font-black"
                >
                  Limpar Arquivos com Erro
                </button>
              )}
              <button
                type="button"
                onClick={() => setUploadDialog(null)}
                className="px-5 py-2.5 bg-[#141414] hover:bg-zinc-800 text-white border border-[#141414] transition-colors cursor-pointer text-center"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedGuia && (
        <GuiaDeQiDocument 
          data={selectedUploadItem ? { ...selectedGuia, rejection_notes: selectedUploadItem.rejection_notes } : selectedGuia} 
          onClose={() => {
            setSelectedGuia(null);
            setSelectedUploadItem(null);
            setAutoOpenSignState(false);
          }} 
          uploadId={selectedUploadItem?.id}
          uploadStatus={selectedUploadItem?.status}
          role={user.role}
          profile={user.profile || user.role}
          token={token}
          user={user}
          onActionComplete={() => {
            fetchUploads();
            setSelectedGuia(null);
            setSelectedUploadItem(null);
            setAutoOpenSignState(false);
          }}
          autoOpenSign={autoOpenSignState}
          flowType={flowType}
        />
      )}

      {previewGuia && (
        <GuiaPreviewModal
          selectedGuia={previewGuia}
          uploadItem={previewUploadItem ? { id: previewUploadItem.id, status: previewUploadItem.status, filename: previewUploadItem.filename } : undefined}
          token={token}
          user={user}
          onClose={() => {
            setPreviewGuia(null);
            setPreviewUploadItem(null);
          }}
          onSuccess={() => {
            setPreviewGuia(null);
            setPreviewUploadItem(null);
            fetchUploads();
          }}
          flowType={flowType}
        />
      )}

      {showBatchConfirmModal && (
        <div id="batch-confirmation-modal" className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[99999] flex items-center justify-center p-4 font-mono select-none">
          <div className="bg-[#1e2028] border-2 border-[#333742] rounded-lg shadow-2xl w-full max-w-lg overflow-hidden text-slate-100 animate-in fade-in duration-200">
            <div className="bg-[#14151a] p-4 border-b border-[#2d313d] flex justify-between items-center">
              <div className="flex items-center gap-3">
                <span className="flex h-2.5 w-2.5 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
                </span>
                <span className="text-xs font-black uppercase tracking-widest text-white">
                  CONFIRMAÇÃO PRÉVIA DE LOTE
                </span>
              </div>
              <button 
                onClick={() => {
                  setShowBatchConfirmModal(false);
                  setBatchVisualCheck(false);
                }} 
                className="text-slate-400 hover:text-red-500 cursor-pointer"
              >
                <XCircle size={16} />
              </button>
            </div>

            <div className="p-6 space-y-4 font-sans text-xs leading-relaxed">
              <p className="text-slate-300 font-semibold">
                Você selecionou <strong className="text-amber-400 font-extrabold">{files.length} arquivo(s) PDF</strong> para transmissão e processamento em lote aos servidores de taxação.
              </p>

              <div className="bg-[#0f1013] border border-[#2d313d] rounded p-3 max-h-36 overflow-y-auto space-y-1.5 font-mono text-[10px]">
                <p className="font-bold text-slate-400 border-b border-[#2d313d] pb-1 mb-1 bg-transparent px-1 flex justify-between uppercase">
                  <span>Arquivos na Fila de Transmissão:</span>
                  <span className="text-amber-400 font-black">({files.length})</span>
                </p>
                {files.map((file, idx) => (
                  <div key={idx} className="flex justify-between text-slate-200 hover:text-white truncate">
                    <span className="truncate pr-4">📄 {file.name}</span>
                    <span className="text-slate-500 font-bold shrink-0">{(file.size / (1024 * 1024)).toFixed(2)} MB</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-[#2d313d] pt-4 flex items-start gap-3">
                <input 
                  type="checkbox" 
                  id="batch-visual-chk"
                  className="mt-0.5 h-4 w-4 bg-[#252833] border-slate-600 rounded text-amber-500 focus:ring-amber-500 cursor-pointer"
                  checked={batchVisualCheck}
                  onChange={(e) => setBatchVisualCheck(e.target.checked)}
                />
                <div className="flex flex-col select-none">
                  <label htmlFor="batch-visual-chk" className="text-slate-100 font-extrabold cursor-pointer">
                    Atendo e declaro conformidade de lote para processamento
                  </label>
                  <p className="text-[10px] text-slate-400 mt-1 leading-tight font-sans">
                    Atesto que todos os PDFs selecionados dizem respeito à nossa unidade de ensino e contêm os dados válidos correspondentes ao Quadro Informativo.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-[#14151a] p-4 border-t border-[#2d313d] flex gap-3 font-mono text-[11px] font-bold">
              <button
                type="button"
                onClick={() => {
                  setShowBatchConfirmModal(false);
                  setBatchVisualCheck(false);
                }}
                className="flex-1 px-4 py-3.5 bg-[#252833] hover:bg-[#323645] border border-slate-700 text-slate-300 rounded uppercase tracking-wider transition-all cursor-pointer text-center hover:text-white"
              >
                Voltar e Ajustar
              </button>
              <button
                type="button"
                disabled={!batchVisualCheck}
                onClick={() => {
                  setShowBatchConfirmModal(false);
                  setBatchVisualCheck(false);
                  handleUpload();
                }}
                className={`flex-1 px-4 py-3.5 text-center uppercase tracking-wider font-extrabold rounded transition-all cursor-pointer shadow-md ${
                  batchVisualCheck 
                    ? "bg-amber-600 hover:bg-amber-700 text-white border border-amber-700 hover:shadow-amber-900/30 font-extrabold" 
                    : "bg-slate-800 text-slate-500 border border-transparent cursor-not-allowed opacity-50 font-normal"
                }`}
              >
                Confirmar Lote e Iniciar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tabs da Escola */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex flex-wrap gap-2 shadow-xs mb-6">
        {isDiretor && (
          <button 
            onClick={() => setActiveTab('COCKPIT')}
            className={cn(
              "flex-1 min-w-[180px] p-3 text-xs font-bold font-mono tracking-wider flex items-center justify-center gap-2 rounded-lg transition-all cursor-pointer",
              activeTab === 'COCKPIT' ? "bg-[#18375B] text-white shadow-xs" : "hover:bg-slate-100 text-slate-700"
            )}
          >
            <CheckCircle size={14} /> COCKPIT DE ASSINATURAS
          </button>
        )}
        {isDiretor && (
          <button 
            onClick={() => setActiveTab('DELEGATE')}
            className={cn(
              "flex-1 min-w-[180px] p-3 text-xs font-bold font-mono tracking-wider flex items-center justify-center gap-2 rounded-lg transition-all cursor-pointer",
              activeTab === 'DELEGATE' ? "bg-[#18375B] text-white shadow-xs" : "hover:bg-slate-100 text-slate-700"
            )}
          >
            <UserCheck size={14} /> DELEGAR SECRETÁRIO
          </button>
        )}
        <button 
          onClick={() => setActiveTab('DASHBOARD')}
          className={cn(
            "flex-1 min-w-[180px] p-3 text-xs font-bold font-mono tracking-wider flex items-center justify-center gap-2 rounded-lg transition-all cursor-pointer",
            activeTab === 'DASHBOARD' ? "bg-[#18375B] text-white shadow-xs" : "hover:bg-slate-100 text-slate-700"
          )}
        >
          <Upload size={14} /> NOVO ENVIO & PROCESSAMENTO
        </button>
        <button 
          onClick={() => setActiveTab('GOOGLE')}
          className={cn(
            "flex-1 min-w-[180px] p-3 text-xs font-bold font-mono tracking-wider flex items-center justify-center gap-2 rounded-lg transition-all cursor-pointer",
            activeTab === 'GOOGLE' ? "bg-[#18375B] text-white shadow-xs" : "hover:bg-slate-100 text-slate-700"
          )}
        >
          <Cloud size={14} /> GOOGLE WORKSPACE
        </button>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'COCKPIT' ? (
          <motion.div 
            key="cockpit"
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            className="space-y-8"
          >
            {/* Grid G-Guia.IA - Indicadores Estatísticos Lineares */}
            <ConectaRhStatusGrid
              uploads={uploads}
              title="Painel de Controle e Assinaturas (G-Guia.IA)"
              subtitle="Visão estatística linear em tempo real das guias da unidade escolar"
              flowType={flowType}
            />

            {/* Fila de Trabalho */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="border-b border-slate-200 pb-4 mb-6 flex justify-between items-center">
                <div>
                  <h3 className="text-xs font-mono font-bold uppercase flex items-center gap-2 text-slate-800">
                    <FileText size={14} className="text-[#18375B]" /> Cockpit de Assinaturas (Fila de Trabalho Dinâmica)
                  </h3>
                  <p className="text-[10px] text-slate-500 uppercase font-mono mt-1">Guias da Unidade Escolar pendentes ou homologadas</p>
                </div>
                <span className="text-[10px] bg-[#18375B] text-white px-3 py-1 font-mono uppercase font-bold tracking-wider rounded-lg shadow-xs">
                  Escola Ativa: {user.name}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse font-sans">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-mono text-[10px] uppercase text-slate-500">
                      <th className="p-3">Servidor Avaliado</th>
                      <th className="p-3">MASP</th>
                      <th className="p-3">Data de Envio</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs font-mono">
                    {uploads.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-12 text-slate-400 italic">
                          Nenhuma {t('label_guia')} encontrada nesta unidade.
                        </td>
                      </tr>
                    ) : (
                      uploads.map(u => {
                        let parsedData: any = {};
                        try {
                          if (u.extracted_data) parsedData = JSON.parse(u.extracted_data);
                        } catch (e) {}

                        const firstServidor = parsedData?.servidores?.[0] || {};
                        const name = firstServidor.nome || "Não Identificado";
                        const masp = firstServidor.masp || "Não Identificado";
                        const date = parsedData.data_responsavel || new Date(u.timestamp).toLocaleDateString("pt-BR");

                        return (
                          <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50/70 transition-colors">
                            <td className="p-3 font-semibold text-slate-900">{name}</td>
                            <td className="p-3 text-slate-600">{masp}</td>
                            <td className="p-3 text-slate-500">{date}</td>
                            <td className="p-3">
                              <StatusBadge status={u.status} />
                              {isOcorrencia && (u.total_requerimentos !== undefined && u.total_requerimentos > 0) && (
                                <div className="mt-1 flex flex-col gap-0.5 text-[9px] font-mono leading-none">
                                  <span className="text-blue-800 font-bold whitespace-nowrap">📂 Requerimentos: {u.total_requerimentos}</span>
                                  {u.pending_requerimentos > 0 ? (
                                    <span className="text-amber-600 font-black text-[8px] animate-pulse">
                                      ⚠️ {u.pending_requerimentos} PENDENTE
                                    </span>
                                  ) : (
                                    <span className="text-emerald-600 font-black text-[8px]">
                                      ✓ VERIFICADO
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="p-3 text-right">
                              {u.status === 'FAILED' ? (
                                <span className="text-[10px] text-red-500 italic">Processamento Falhou</span>
                              ) : (
                                <div className="flex gap-2 justify-end">
                                  <button
                                    onClick={() => {
                                      navigate(`/guia/${u.id}?flowType=${flowType}`);
                                    }}
                                    className="bg-[#18375B] hover:bg-[#2A527A] text-white font-extrabold px-3.5 py-2 uppercase text-[10px] tracking-wider font-mono rounded-lg transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                                  >
                                    🌟 {isDiretor ? "Conferir e Assinar" : "Conferir e Tramitar"}
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        ) : activeTab === 'DELEGATE' ? (
          <motion.div 
            key="delegate"
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            className="space-y-8"
          >
            <DelegacaoEmissor token={token} />
          </motion.div>
        ) : activeTab === 'GOOGLE' ? (
          <motion.div 
            key="google"
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            className="space-y-8"
          >
            <GoogleWorkspaceControl token={token} />
          </motion.div>
        ) : activeTab === 'DASHBOARD' ? (
          <motion.div 
            key="dashboard"
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            className="grid grid-cols-1 lg:grid-cols-2 gap-8"
          >
            <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
              <div>
                {/* Switcher de Modalidade de Entrada (Exclusivo do Módulo Híbrido da Guia de Ocorrência) */}
                {isOcorrencia && (
                  <div className="flex border border-slate-200 rounded-xl p-1 bg-slate-50 mb-6 font-mono text-xs font-bold select-none gap-1">
                    <button
                      type="button"
                      onClick={() => setInputMode('UPLOAD')}
                      className={cn(
                        "flex-1 py-2.5 px-3 flex items-center justify-center gap-1.5 transition-all rounded-lg cursor-pointer text-center",
                        inputMode === 'UPLOAD'
                          ? "bg-[#18375B] text-white shadow-xs"
                          : "text-slate-600 hover:bg-slate-200/60"
                      )}
                    >
                      <Upload size={13} />
                      <span>REGISTRO VIA PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputMode('MANUAL')}
                      className={cn(
                        "flex-1 py-2.5 px-3 flex items-center justify-center gap-1.5 transition-all rounded-lg cursor-pointer text-center",
                        inputMode === 'MANUAL'
                          ? "bg-[#18375B] text-white shadow-xs"
                          : "text-slate-600 hover:bg-slate-200/60"
                      )}
                    >
                      <Edit3 size={13} />
                      <span>REGISTRO MANUAL (SEM PDF)</span>
                    </button>
                  </div>
                )}

                {inputMode === 'UPLOAD' ? (
                  <div>
                    <h3 className="text-xs font-mono font-bold uppercase border-b border-slate-200 pb-3 mb-5 flex items-center justify-between text-slate-800">
                      <span className="flex items-center gap-2">
                        <Upload size={14} className="text-[#18375B]" /> {t('cadastro_guia').toUpperCase()} (UPLOAD DE PDF)
                      </span>
                      <span className="text-[9px] bg-blue-50 text-[#18375B] border border-blue-200 px-2.5 py-1 rounded-md font-mono font-bold">
                        ARQUIVOS DIGITALIZADOS
                      </span>
                    </h3>

                    {/* Orientações de Taxação do QI para Perfil Emissor e Diretor */}
                    <div className="mb-5 p-3.5 bg-slate-50 border border-slate-200 rounded-xl font-sans text-xs">
                      <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b border-slate-200">
                        <span className="font-mono font-bold text-[11px] text-slate-800 flex items-center gap-1.5">
                          📋 CRITÉRIOS DE VALIDAÇÃO DE TAXAÇÃO DO QI
                        </span>
                        <span className="text-[10px] font-mono text-slate-500 uppercase font-semibold">
                          Perfil Emissor &amp; Diretor
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                        <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-lg p-2.5">
                          <span className="text-emerald-800 font-bold flex items-center gap-1 mb-1">
                            ✓ QIs com Upload Permitido:
                          </span>
                          <ul className="text-emerald-950 space-y-0.5 text-[10.5px] list-disc list-inside">
                            <li><strong>Taxação: Processado</strong></li>
                            <li><strong>Taxação: Manual - Ampliação de Carga Horária</strong></li>
                            <li><strong>Taxação: Manual - Redução de Carga Horária</strong></li>
                            <li><strong>Taxação: Manual - Alteração de Carga Horária</strong></li>
                          </ul>
                        </div>
                        <div className="bg-red-50/70 border border-red-200/80 rounded-lg p-2.5">
                          <span className="text-red-800 font-bold flex items-center gap-1 mb-1">
                            ✕ QIs Bloqueados (Apresentam Erro):
                          </span>
                          <ul className="text-red-950 space-y-0.5 text-[10.5px] list-disc list-inside">
                            <li><strong>Taxação: Falha</strong> (Erro técnico no processamento)</li>
                            <li><strong>Taxação: Envio Pendente</strong> (Aguardando tramitação)</li>
                          </ul>
                          <p className="text-[9.5px] text-red-700/90 mt-1 italic">
                            Estes são os únicos QIs que interrompem o envio.
                          </p>
                        </div>
                      </div>
                    </div>
                    
                    <form onSubmit={e => e.preventDefault()} className="space-y-6">
                      <div 
                        className={cn(
                          "border-2 border-dashed rounded-2xl p-10 text-center transition-all cursor-pointer",
                          files.length > 0 ? "bg-amber-50/70 border-amber-300" : "border-slate-300 bg-slate-50/50 hover:bg-blue-50/30 hover:border-blue-300"
                        )}
                        onDragOver={e => e.preventDefault()}
                        onDrop={e => {
                          e.preventDefault();
                          const dropped = (Array.from(e.dataTransfer.files) as File[]).filter(f => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
                          if (dropped.length > 0) {
                            setFiles(prev => [...prev, ...dropped]);
                          }
                        }}
                      >
                        <input 
                          type="file" 
                          multiple
                          accept=".pdf,application/pdf" 
                          onChange={e => {
                            const selected = (Array.from(e.target.files || []) as File[]).filter(f => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
                            if (selected.length > 0) {
                              setFiles(prev => [...prev, ...selected]);
                            }
                          }}
                          className="hidden"
                          id="pdf-upload"
                        />
                        <label htmlFor="pdf-upload" className="cursor-pointer block">
                          <FileText size={44} className="mx-auto mb-3 text-[#18375B]/60" />
                          <p className="text-sm font-bold text-slate-800 mb-1">
                            {files.length > 0 ? `${files.length} ${files.length === 1 ? 'ARQUIVO SELECIONADO' : 'ARQUIVOS SELECIONADOS'}` : `CLIQUE OU ARRASTE OS PDFs DA ${t('label_sigla').toUpperCase()} AQUI`}
                          </p>
                          <p className="text-[10px] uppercase font-mono tracking-wider text-slate-500 font-semibold">SUPORTA MÚLTIPLOS PDFs SIMULTÂNEOS (MÁXIMO 5MB CADA)</p>
                        </label>
                      </div>

                      {/* Queue of Pre-processing Files */}
                      {files.length > 0 && (
                        <div className="space-y-3 mt-4 border-t border-slate-200 pt-4 text-xs">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                              Fila de Pré-processamento ({files.length})
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setFiles([]);
                                setFailedFiles([]);
                              }}
                              className="text-[10px] text-red-600 hover:underline font-mono uppercase font-black cursor-pointer"
                            >
                              Limpar Todos
                            </button>
                          </div>

                          <div className="max-h-56 overflow-y-auto space-y-2 pr-1 font-mono">
                            {files.map((f, idx) => {
                              const isFailed = failedFiles.includes(f.name);
                              return (
                                <div 
                                  key={idx}
                                  className={cn(
                                    "p-3 border flex items-center justify-between transition-all rounded-xl",
                                    isFailed 
                                      ? "bg-red-50 border-red-300 text-red-900" 
                                      : "bg-slate-50 border-slate-200 text-slate-800"
                                  )}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    <FileText size={16} className={isFailed ? "text-red-600" : "text-slate-500"} />
                                    <div className="min-w-0 flex-1 pr-2">
                                      <p className={cn("text-[11px] truncate font-bold", isFailed && "line-through opacity-85")}>{f.name}</p>
                                      <div className="flex items-center gap-2 text-[9px] opacity-70">
                                        <span>{(f.size / (1024 * 1024)).toFixed(2)} MB</span>
                                        <span>•</span>
                                        {isFailed ? (
                                          <span className="text-red-600 font-black tracking-wider uppercase">VALIDAÇÃO REPROVADA</span>
                                        ) : (
                                          <span className="text-emerald-700 font-bold uppercase">PREPARADO PARA VALIDAÇÃO</span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-3 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFiles(prev => prev.filter((_, i) => i !== idx));
                                        setFailedFiles(prev => prev.filter(name => name !== f.name));
                                      }}
                                      className="text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                                      title="Remover da fila"
                                    >
                                      <XCircle size={14} />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      
                      <button 
                        type="button"
                        onClick={() => {
                          if (files.length > 0) {
                            setShowBatchConfirmModal(true);
                          }
                        }}
                        disabled={files.length === 0 || uploading}
                        className="w-full bg-[#18375B] hover:bg-[#2A527A] text-white py-3.5 px-4 font-bold uppercase tracking-wider transition-all disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer text-xs rounded-xl shadow-sm"
                      >
                        {uploading ? "EXECUTANDO LEITURA PARALELA E VALIDAÇÃO..." : isOcorrencia ? `PROCESSAR E REGISTRAR LOTE (${files.length} ARQUIVOS)` : `TRANSMITIR E TRAMITAR LOTE (${files.length} ARQUIVOS)`}
                      </button>

                      {isOcorrencia && (
                        <div className="pt-2 text-center">
                          <button
                            type="button"
                            onClick={() => setInputMode('MANUAL')}
                            className="text-[11px] text-[#18375B] hover:underline font-mono font-bold cursor-pointer"
                          >
                            ✍️ Prefere registrar e digitar sem PDF? Clique aqui para o Registro Manual
                          </button>
                        </div>
                      )}
                    </form>
                  </div>
                ) : (
                  <div>
                    <h3 className="text-xs font-mono font-bold uppercase border-b border-slate-200 pb-3 mb-5 flex items-center justify-between text-slate-800">
                      <span className="flex items-center gap-2">
                        <Edit3 size={14} className="text-[#18375B]" /> REGISTRO MANUAL DE {isOcorrencia ? "GUIA DE OCORRÊNCIA" : "GUIA DE QI"}
                      </span>
                      <span className="text-[9px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-md font-mono font-bold">
                        SEM NECESSIDADE DE PDF
                      </span>
                    </h3>

                    <div className="space-y-4 font-sans text-xs">
                      <div className="bg-blue-50/60 border border-blue-200 p-4 rounded-xl text-slate-900 leading-relaxed font-sans text-xs">
                        <p className="font-bold flex items-center gap-1.5 text-[#18375B] mb-1">
                          <span>✨</span> Módulo Híbrido e Cumulativo Ativo
                        </p>
                        <p className="text-slate-700 text-[11.5px]">
                          Crie uma nova {isOcorrencia ? "Guia de Ocorrência" : "Guia de QI"} diretamente na plataforma. Você poderá adicionar servidores, cadastrar ocorrências ou afastamentos, anexar requerimentos comprobatórios e assinar digitalmente para envio à SRE.
                        </p>
                      </div>

                      <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-3 font-mono text-[11px]">
                        <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                          <span className="text-slate-500 uppercase font-bold">Unidade Escolar:</span>
                          <span className="font-bold text-slate-900 truncate max-w-[200px]">{user.schoolName || user.name || "E.E. Estadual"}</span>
                        </div>
                        <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                          <span className="text-slate-500 uppercase font-bold">Código da Escola:</span>
                          <span className="font-bold text-slate-900">{user.codigo_escola || "05097012"}</span>
                        </div>
                        <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                          <span className="text-slate-500 uppercase font-bold">SRE de Destino:</span>
                          <span className="font-bold text-slate-900">{user.municipio_sre ? `${user.municipio_sre} - MG` : "Carangola - MG"}</span>
                        </div>
                        <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                          <span className="text-slate-500 uppercase font-bold">Responsável:</span>
                          <span className="font-bold text-slate-900">{user.name || "Não informado"} (MASP: {user.masp || "S/Masp"})</span>
                        </div>
                        <div className="flex justify-between items-center pt-1">
                          <label htmlFor="manual-mes-ref" className="text-slate-700 uppercase font-bold cursor-pointer">
                            Mês de Referência:
                          </label>
                          <input
                            id="manual-mes-ref"
                            type="text"
                            value={manualMesRef}
                            onChange={(e) => setManualMesRef(e.target.value)}
                            placeholder="MM/AAAA (ex: 05/2026)"
                            className="bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-center font-bold text-xs w-28 focus:outline-none focus:ring-1 focus:ring-[#18375B]"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={creatingManual}
                        onClick={handleIniciarGuiaManual}
                        className="w-full bg-[#18375B] hover:bg-[#2A527A] text-white py-3.5 px-4 font-bold uppercase tracking-wider transition-all rounded-xl shadow-sm cursor-pointer flex items-center justify-center gap-2 text-xs disabled:opacity-50"
                      >
                        <Plus size={16} />
                        {creatingManual ? "INICIANDO GUIA MANUAL..." : `INICIAR GUIA DE ${isOcorrencia ? 'OCORRÊNCIA' : 'QI'} MANUAL`}
                      </button>

                      <div className="text-center pt-1">
                        <button
                          type="button"
                          onClick={() => setInputMode('UPLOAD')}
                          className="text-[11px] text-slate-600 hover:text-slate-900 hover:underline font-mono cursor-pointer font-semibold"
                        >
                          📄 Deseja enviar um PDF em lote em vez de digitar? Alternar para Upload
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Banner de atalho para unificar quando houver múltiplos registros */}
                {uploads.filter(u => u.status !== 'CONSOLIDADO').length >= 2 && (
                  <div className="mt-4 p-4 bg-blue-50/70 border border-blue-200 rounded-xl flex items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-center gap-3 text-slate-800 font-mono text-[11px]">
                      <div className="p-2 bg-[#18375B] text-white rounded-lg shrink-0 shadow-xs">
                        <Layers size={16} />
                      </div>
                      <div>
                        <span className="font-bold block text-[#18375B]">
                          {isOcorrencia 
                            ? "Possui arquivos PDF e Registros Manuais separados?" 
                            : "Possui múltiplos arquivos de Guia de QI?"}
                        </span>
                        <span className="text-[10px] text-slate-600 font-sans">
                          Você tem <strong>{uploads.filter(u => u.status !== 'CONSOLIDADO').length} guias/lotes</strong> no histórico. Junte todos em uma única Guia Consolidada para tramitar ao taxador.
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const mergeable = uploads.filter(u => u.status !== 'CONSOLIDADO').map(u => u.id);
                        setSelectedUploadIdsForMerge(mergeable);
                        setMergeError(null);
                        const d = new Date();
                        const formattedDate = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
                        setMergeGuideName(`GUIA CONSOLIDADA UNIFICADA (${isOcorrencia ? 'OCORRÊNCIA' : 'QI'}) - ${formattedDate}`);
                        setShowMergeModal(true);
                      }}
                      className="shrink-0 px-4 py-2.5 bg-[#18375B] hover:bg-[#2A527A] text-white font-mono font-bold text-[10px] rounded-lg transition-colors cursor-pointer uppercase shadow-xs flex items-center gap-1.5"
                    >
                      <Sparkles size={12} />
                      Juntar Todos
                    </button>
                  </div>
                )}
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 mb-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-xs font-mono font-bold uppercase flex items-center gap-2 text-slate-800">
                    <Clock size={14} className="text-[#18375B]" /> HISTÓRICO DE TRAMITAÇÃO
                  </h3>
                  <button
                    onClick={() => {
                      if (isOcorrencia) {
                        const sampleOcorrencia = {
                          nome_escola: "E.E. \"Emília Esteves Marques\"",
                          codigo: "05097012",
                          municipio: "Carangola - MG",
                          mes_referencia: "05/2026",
                          tipo_guia: "OCORRENCIA",
                          diretor_nome: "Maria Célia Dornelas Carvalho",
                          diretor_masp: "522.960-4",
                          data_diretor: "18/05/2026",
                          responsavel_nome: "Ronaldo Guedes Viana",
                          responsavel_masp: "374.078-4",
                          data_responsavel: "18/05/2026",
                          servidores: [
                            {
                              masp: "1.544.973-9",
                              adm: "01",
                              nome: "IVONETE APARECIDA DA SILVA",
                              cargo: "ASB1A",
                              cod_sit_ex: "02",
                              cod_sit_af: "03",
                              informacoes: "OCORRÊNCIA: LICENÇA SAÚDE DE 05/05/2026 A 15/05/2026 (11 DIAS)\nATESTADO MÉDICO Nº 84920 ANEXADO - SUBSTITUTO CONTRATADO"
                            },
                            {
                              masp: "1.312.887-1",
                              adm: "03",
                              nome: "FARLISON BELAN LAVIOLA",
                              cargo: "PEBD1",
                              cod_sit_ex: "09",
                              cod_sit_af: "08",
                              informacoes: "OCORRÊNCIA: FALTA JUSTIFICADA NO DIA 12/05/2026 - REQUERIMENTO DE COMPENSAÇÃO DE CARGA HORÁRIA DE HISTÓRIA APROVADO"
                            }
                          ]
                        };
                        setSelectedGuia(sampleOcorrencia);
                      } else {
                        const sampleQi = {
                          nome_escola: "E.E. \"Emília Esteves Marques\"",
                          codigo: "05097012",
                          municipio: "Carangola - MG",
                          mes_referencia: "05/2026",
                          tipo_guia: "QI",
                          diretor_nome: "Maria Célia Dornelas Carvalho",
                          diretor_masp: "522.960-4",
                          data_diretor: "18/05/2026",
                          responsavel_nome: "Ronaldo Guedes Viana",
                          responsavel_masp: "374.078-4",
                          data_responsavel: "18/05/2026",
                          servidores: [
                            {
                              masp: "1.544.973-9",
                              adm: "01",
                              nome: "IVONETE APARECIDA DA SILVA",
                              cargo: "ASB1A",
                              cod_sit_ex: "02",
                              cod_sit_af: "",
                              informacoes: "QI DE CONTRATAÇÃO DE 04/05/2026 A 07/06/2026 (PROCESSADO)\nNAT. 74-430 – TIPO 30 – NÍVEL 04 – RB 30 – TURNO 15\nEM SUBST. MASP 1.231.218-7, ADM 01 – FÉRIAS REGULAMENTARES"
                            },
                            {
                              masp: "1.312.887-1",
                              adm: "03",
                              nome: "FARLISON BELAN LAVIOLA",
                              cargo: "PEBD1",
                              cod_sit_ex: "09",
                              cod_sit_af: "",
                              informacoes: "QI DE CONTRATAÇÃO DE 04/05/2026 A 04/07/2026 (PROCESSADO)\nNAT. 07-185 – TIPO 01 – NÍVEL 03 – MODAL 04 – 10300 HISTÓRIA - RB 02 – TURNO 15\nNAT. 07-185 – TIPO 01 – NÍVEL 04 – MODAL 04 – 20200 HISTÓRIA - RB 02 – TURNO 15\nEM SUBST. MASP 389.193-4, ADM 02 – FÉRIAS PRÊMIO"
                            }
                          ]
                        };
                        setSelectedGuia(sampleQi);
                      }
                    }}
                    className="text-[10px] font-mono text-[#18375B] hover:underline cursor-pointer font-bold"
                  >
                    🔎 Ver Modelo de Demonstração
                  </button>
                </div>

                {/* Barra de Ações de Unificação Multi-Seleção */}
                {uploads.filter(u => u.status !== 'CONSOLIDADO').length > 1 && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono text-xs text-slate-700">
                      <label className="flex items-center gap-1.5 cursor-pointer font-bold select-none">
                        <input
                          type="checkbox"
                          checked={selectedUploadIdsForMerge.length > 0 && selectedUploadIdsForMerge.length === uploads.filter(u => u.status !== 'CONSOLIDADO').length}
                          onChange={handleSelectAllForMerge}
                          className="rounded text-[#18375B] focus:ring-[#18375B] w-3.5 h-3.5 cursor-pointer"
                        />
                        <span className="text-[10px]">
                          {selectedUploadIdsForMerge.length === 0
                            ? `Selecionar Todos (${uploads.filter(u => u.status !== 'CONSOLIDADO').length})`
                            : `${selectedUploadIdsForMerge.length} de ${uploads.filter(u => u.status !== 'CONSOLIDADO').length} Selecionados`}
                        </span>
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedUploadIdsForMerge.length >= 2 ? (
                        <button
                          type="button"
                          onClick={handleOpenMergeModal}
                          className="px-3.5 py-2 bg-[#18375B] hover:bg-[#2A527A] text-white font-mono font-bold text-[10px] rounded-lg shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                        >
                          <Layers size={13} />
                          <span>🔗 JUNTAR OS {selectedUploadIdsForMerge.length} ARQUIVOS EM UMA ÚNICA GUIA</span>
                        </button>
                      ) : selectedUploadIdsForMerge.length === 1 ? (
                        <span className="text-[9.5px] font-mono text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded-md">
                          💡 Marque ao menos mais 1 item para unificar em uma única Guia.
                        </span>
                      ) : (
                        <span className="text-[9.5px] font-mono text-slate-500">
                          {isOcorrencia 
                            ? "Marque os checkboxes para juntar PDF + Registro Manual." 
                            : "Marque os checkboxes para juntar os lotes de QI em uma única guia."}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
              
              <div className="space-y-4 overflow-y-auto max-h-[500px] pr-2">
                {uploads.length === 0 && (
                  <div className="text-center py-12 border border-dashed border-slate-300 rounded-xl bg-slate-50">
                    <p className="text-xs font-mono italic text-slate-400">Nenhum documento transmitido ainda.</p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {isOcorrencia 
                        ? "Faça novo upload ou inicie um registro manual acima."
                        : "Selecione ou arraste os arquivos PDF da Guia de QI ao lado para iniciar."}
                    </p>
                  </div>
                )}
                {uploads.map(up => {
                  const isSelectedForMerge = selectedUploadIdsForMerge.includes(up.id);
                  let srvCount = 0;
                  try {
                    const parsed = typeof up.extracted_data === 'string' ? JSON.parse(up.extracted_data) : up.extracted_data;
                    if (parsed?.servidores && Array.isArray(parsed.servidores)) {
                      srvCount = parsed.servidores.length;
                    }
                  } catch (e) {}

                  return (
                    <div 
                      key={up.id} 
                      className={cn(
                        "border p-4 transition-all relative rounded-xl",
                        isSelectedForMerge 
                          ? "border-[#18375B] bg-blue-50/40 ring-2 ring-[#18375B]/20" 
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      )}
                    >
                      {/* Checkbox de seleção para unificar */}
                      {up.status !== 'CONSOLIDADO' && (
                        <div className="mb-2 pb-2 border-b border-slate-200 flex items-center justify-between">
                          <label className="flex items-center gap-2 cursor-pointer text-[10px] font-mono font-bold text-slate-800 select-none">
                            <input
                              type="checkbox"
                              checked={isSelectedForMerge}
                              onChange={() => toggleSelectForMerge(up.id)}
                              className="rounded text-[#18375B] focus:ring-[#18375B] w-3.5 h-3.5 cursor-pointer"
                            />
                            <span>{isSelectedForMerge ? "✓ Selecionado para Unificar" : "Selecionar para Juntar em Guia Única"}</span>
                          </label>

                          <span className="text-[9px] font-mono text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md font-semibold">
                            {srvCount} {srvCount === 1 ? "servidor" : "servidores"}
                          </span>
                        </div>
                      )}

                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono font-bold uppercase text-slate-900">
                            {up.filename?.startsWith('MANUAL-') ? "✍️ REGISTRO MANUAL" : "📄 " + (up.filename ? (up.filename.split('-').slice(1).join('-') || up.filename) : "Sem Nome")}
                          </span>
                          {up.filename?.startsWith('MANUAL-') && (
                            <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[8px] font-mono font-bold px-1.5 py-0.5 rounded">
                              DIGITAÇÃO
                            </span>
                          )}
                          {up.filename?.startsWith('GUIA-CONSOLIDADA-') && (
                            <span className="bg-blue-50 text-[#18375B] border border-blue-200 text-[8px] font-mono font-bold px-1.5 py-0.5 rounded flex items-center gap-1">
                              <Layers size={9} /> UNIFICADA
                            </span>
                          )}
                        </div>
                        <StatusBadge status={up.status} />
                      </div>
                      {isOcorrencia && (up.total_requerimentos !== undefined && up.total_requerimentos > 0) && (
                        <div className="mb-2 flex items-center gap-1.5 text-[9.5px] font-mono">
                          <span className="text-blue-800 font-bold whitespace-nowrap">📂 Requerimentos: {up.total_requerimentos}</span>
                          {up.pending_requerimentos > 0 ? (
                            <span className="bg-amber-100 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded font-black text-[8px] uppercase">
                              ⚠️ {up.pending_requerimentos} PENDENTE
                            </span>
                          ) : (
                            <span className="bg-emerald-100 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded font-black text-[8px] uppercase">
                              ✓ VERIFICADO
                            </span>
                          )}
                        </div>
                      )}
                      <div className="flex justify-between items-center text-[10px] font-mono text-slate-500">
                        <span>ID: {up.id ? up.id.toString().padStart(6, '0') : "-"}</span>
                        <span>{up.timestamp ? new Date(up.timestamp).toLocaleString("pt-BR") : "-"}</span>
                      </div>
                      
                      {['EM_PREENCHIMENTO', 'COMPLETED', 'APROVADA', 'REPROVADA', 'AGUARDANDO_TAXACAO', 'AGUARDANDO_ASSINATURA', 'CONCLUIDO_E_ASSINADO'].includes(up.status) && up.extracted_data && (
                        <div className="mt-4 pt-3 border-t border-slate-200 space-y-3">
                          <button 
                            onClick={() => {
                              navigate(`/guia/${up.id}?flowType=${flowType}`);
                            }}
                            className="w-full py-2.5 bg-[#18375B] hover:bg-[#2A527A] text-white font-bold text-[10px] font-mono tracking-wider uppercase rounded-lg transition-colors cursor-pointer text-center flex items-center justify-center gap-1.5 shadow-xs"
                          >
                            🌟 ABRIR {t('label_guia').toUpperCase()} FORMATADA (MODELO SEEMG)
                          </button>

                          {up.status === 'REPROVADA' && up.rejection_notes && (
                            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-mono rounded-lg">
                              <p className="font-bold uppercase tracking-wider text-rose-950 border-b border-rose-200 pb-1 mb-1.5 flex items-center gap-1">
                                ⚠️ LISTA DE INCONSISTÊNCIAS APONTADAS (TAXADOR)
                              </p>
                              <p className="whitespace-pre-wrap leading-relaxed text-rose-900">{up.rejection_notes}</p>
                            </div>
                          )}

                          {up.status === 'APROVADA' && (
                            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-mono rounded-lg text-center font-bold">
                              🎉 DOCUMENTO HOMOLOGADO E APROVADO PELO TAXADOR SRE
                            </div>
                          )}
                          
                          <ExtractedDataSummary dataStr={up.extracted_data} />
                        </div>
                      )}
                      {up.status === 'FAILED' && (
                        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-[10px] font-mono text-red-700 whitespace-pre-wrap">
                          <span className="font-bold block mb-1">❌ FALHA NO PROCESSAMENTO</span>
                          {up.extracted_data || "O documento não pôde ser processado."}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Modal de Unificação de Guias (PDF + Manual) */}
      {showMergeModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-[11000] p-4 select-none animate-fadeIn">
          <div className="bg-white border border-slate-300 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col font-sans max-h-[90vh]">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white p-5 px-6 flex justify-between items-center">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider font-mono flex items-center gap-2">
                  <Layers className="text-amber-400" size={18} />
                  {isOcorrencia 
                    ? "UNIFICAÇÃO E CONSOLIDAÇÃO DE GUIAS (PDF + REGISTRO MANUAL)"
                    : "UNIFICAÇÃO E CONSOLIDAÇÃO DE LOTES DA GUIA DE QI (PDF)"}
                </h3>
                <p className="text-[11px] text-blue-100 font-sans mt-0.5">
                  {isOcorrencia
                    ? "Junte os arquivos de extração PDF e as digitações manuais em um único documento oficial SEEMG para tramitação ao taxador."
                    : "Junte os múltiplos arquivos PDF de QI em um único documento consolidado oficial SEEMG para tramitação ao taxador."}
                </p>
              </div>
              <button
                onClick={() => setShowMergeModal(false)}
                className="text-white/80 hover:text-white text-xl font-bold font-mono px-2 py-1 hover:bg-white/10 rounded transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-5">
              {mergeError && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-mono rounded-lg flex items-center gap-2">
                  <XCircle size={16} className="text-rose-600 shrink-0" />
                  <span>{mergeError}</span>
                </div>
              )}

              {/* Selected Sources List */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-black uppercase tracking-tight font-mono text-slate-800">
                    Guias e Lotes Selecionados para Unificar ({selectedUploadIdsForMerge.length}):
                  </label>
                  <span className="text-[10px] font-mono text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    {(() => {
                      let totalSrvs = 0;
                      uploads.filter(u => selectedUploadIdsForMerge.includes(u.id)).forEach(u => {
                        try {
                          const parsed = typeof u.extracted_data === 'string' ? JSON.parse(u.extracted_data) : u.extracted_data;
                          if (parsed?.servidores) totalSrvs += parsed.servidores.length;
                        } catch (e) {}
                      });
                      return `Total de Servidores: ${totalSrvs}`;
                    })()}
                  </span>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 bg-slate-50/50">
                  {uploads.filter(u => selectedUploadIdsForMerge.includes(u.id)).map((u, idx) => {
                    let srvCount = 0;
                    try {
                      const parsed = typeof u.extracted_data === 'string' ? JSON.parse(u.extracted_data) : u.extracted_data;
                      if (parsed?.servidores && Array.isArray(parsed.servidores)) {
                        srvCount = parsed.servidores.length;
                      }
                    } catch (e) {}

                    const isManual = u.filename?.startsWith('MANUAL-');

                    return (
                      <div key={u.id} className="p-3 flex items-center justify-between text-xs font-mono bg-white hover:bg-slate-50">
                        <div className="flex items-center gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-800 flex items-center justify-center font-bold text-[10px]">
                            {idx + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-1.5 font-bold text-slate-900">
                              {isManual ? "✍️ REGISTRO MANUAL" : "📄 PDF: " + (u.filename ? (u.filename.split('-').slice(1).join('-') || u.filename) : "Sem Nome")}
                              <span className={cn(
                                "text-[9px] px-1.5 py-0.5 rounded font-bold uppercase",
                                isManual ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800"
                              )}>
                                {isManual ? "DIGITAÇÃO" : "EXTRAÇÃO"}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 font-sans">
                              ID: #{String(u.id).padStart(6, '0')} • {new Date(u.timestamp).toLocaleString("pt-BR")}
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="bg-emerald-100 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded font-bold text-[10px]">
                            {srvCount} servidor(es)
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Consolidated Servidores Preview */}
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-tight font-mono text-slate-800">
                  Prévia dos Registros Funcionais Consolidados:
                </label>
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto bg-white">
                  <table className="w-full text-[11px] font-mono">
                    <thead className="bg-slate-100 text-slate-700 text-[10px] uppercase font-bold sticky top-0 border-b border-slate-200">
                      <tr>
                        <th className="p-2 text-left">MASP</th>
                        <th className="p-2 text-left">Servidor</th>
                        <th className="p-2 text-left">Cargo</th>
                        <th className="p-2 text-left">Origem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(() => {
                        const combined: any[] = [];
                        uploads.filter(u => selectedUploadIdsForMerge.includes(u.id)).forEach(u => {
                          try {
                            const parsed = typeof u.extracted_data === 'string' ? JSON.parse(u.extracted_data) : u.extracted_data;
                            if (parsed?.servidores && Array.isArray(parsed.servidores)) {
                              parsed.servidores.forEach((s: any) => {
                                combined.push({
                                  ...s,
                                  origemTipo: u.filename?.startsWith('MANUAL-') ? 'MANUAL' : 'PDF',
                                  origemNome: u.filename
                                });
                              });
                            }
                          } catch (e) {}
                        });

                        if (combined.length === 0) {
                          return (
                            <tr>
                              <td colSpan={4} className="p-4 text-center text-slate-400 italic font-sans text-xs">
                                Nenhum servidor listado nos itens selecionados.
                              </td>
                            </tr>
                          );
                        }

                        return combined.map((srv, srvIdx) => (
                          <tr key={srvIdx} className="hover:bg-slate-50">
                            <td className="p-2 font-bold text-slate-900">{srv.masp || "-"}</td>
                            <td className="p-2">{srv.nome || "-"}</td>
                            <td className="p-2 text-slate-600">{resolveCargoSimbolo(srv) || "-"}</td>
                            <td className="p-2">
                              <span className={cn(
                                "px-1.5 py-0.5 rounded text-[9px] font-bold uppercase",
                                srv.origemTipo === 'MANUAL' ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800"
                              )}>
                                {srv.origemTipo === 'MANUAL' ? "✍️ MANUAL" : "📄 PDF"}
                              </span>
                            </td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Name input */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-tight font-mono text-slate-800">
                  Identificação / Título da Guia Consolidada:
                </label>
                <input
                  type="text"
                  value={mergeGuideName}
                  onChange={(e) => setMergeGuideName(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2.5 text-xs font-mono text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 shadow-sm"
                  placeholder="Ex: GUIA CONSOLIDADA (PDF + MANUAL) - 08/2026"
                />
              </div>

              {/* Options */}
              <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-mono text-blue-950 font-bold">
                  <input
                    type="checkbox"
                    checked={mergeKeepOriginals}
                    onChange={(e) => setMergeKeepOriginals(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                  />
                  <span>Manter os lotes parciais originais no histórico (além da nova Guia Consolidada)</span>
                </label>
                <p className="text-[10px] text-blue-800 font-sans pl-6">
                  Por padrão, ao unificar, os lotes intermediários serão arquivados para manter seu histórico limpo e organizado com a Guia Unificada.
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 px-6 bg-slate-50 border-t border-slate-200 flex justify-between items-center font-mono">
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                className="px-4 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer"
              >
                CANCELAR
              </button>

              <button
                type="button"
                disabled={mergingGuias}
                onClick={handleConfirmMerge}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 shadow-md disabled:opacity-50"
              >
                {mergingGuias ? (
                  <>
                    <Activity className="animate-spin" size={14} />
                    <span>CONSOLIDANDO E GERANDO GUIA...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={14} />
                    <span>CONFIRMAR E ABRIR GUIA UNIFICADA (MODELO SEEMG)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SrePanel({ token, user, flowType = "QI" }: { token: string; user: User; flowType?: "QI" | "OCORRENCIA" | "FALTAS" }) {
  const navigate = useNavigate();
  if (flowType === "FALTAS") {
    return <GuiaFaltasManager token={token} user={user} />;
  }

  const isOcorrencia = flowType === "OCORRENCIA";
  const apiBase = isOcorrencia ? "/api/ocorrencia" : "/api";
  const t = (key: keyof typeof DICTIONARY["QI"]) => {
    return getTranslation(flowType, key);
  };
  const [data, setData] = useState<{ uploads: UploadEntry[], auditLogs: AuditLog[] }>({ uploads: [], auditLogs: [] });
  const [activeTab, setActiveTab] = useState<'TRANSFERS' | 'SECURITY' | 'RETENTION'>('TRANSFERS');
  const [selectedGuia, setSelectedGuia] = useState<any | null>(null);
  const [selectedUploadItem, setSelectedUploadItem] = useState<UploadEntry | null>(null);
  const [previewGuia, setPreviewGuia] = useState<any | null>(null);
  const [previewUploadItem, setPreviewUploadItem] = useState<any | null>(null);
  const [selectedMunicipio, setSelectedMunicipio] = useState<string>("TODOS");
  const [selectedStatus, setSelectedStatus] = useState<string>("TODOS");

  const [retentionStatus, setRetentionStatus] = useState<any>(null);

  const fetchRetentionStatus = async () => {
    try {
      const res = await fetch("/api/retention/status", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const resData = await res.json();
        if (!resData.error) setRetentionStatus(resData);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const res = await fetch("/api/retention/backup", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `backup_seguranca_see_mg_${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        
        await fetchRetentionStatus();
        alert("Backup de segurança baixado com sucesso!");
      } else {
        alert("Erro ao realizar download do backup.");
      }
    } catch (err) {
      console.error(err);
      alert("Falha de rede ao compilar backup.");
    }
  };

  const fetchData = async () => {
    try {
      const res = await fetch(`${apiBase}/sre/status`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        if (json && typeof json === "object") {
          setData({
            uploads: Array.isArray(json.uploads) ? json.uploads : [],
            auditLogs: Array.isArray(json.auditLogs) ? json.auditLogs : []
          });
        }
      }
    } catch (e) {
      console.error("Erro ao carregar dados SRE:", e);
    }
  };

  useEffect(() => {
    fetchData();
    fetchRetentionStatus();
    const interval = setInterval(() => {
      fetchData();
      fetchRetentionStatus();
    }, 10000);
    return () => clearInterval(interval);
  }, [flowType]);

  const safeUploads = Array.isArray(data?.uploads) ? data.uploads : [];

  // Obter lista única de Municípios de forma limpa e classificada
  const municipiosUnicos = Array.from(
    new Set(safeUploads.map(up => up.municipio_sre).filter(Boolean))
  ).sort() as string[];

  // Lista pré-filtrada por município para estatística de contagem do dropdown
  const uploadsByMunicipio = selectedMunicipio === "TODOS"
    ? safeUploads
    : safeUploads.filter(up => up.municipio_sre === selectedMunicipio);

  // Filtro de município e status ativos combinados
  const filteredUploads = uploadsByMunicipio.filter(up => selectedStatus === "TODOS" || up.status === selectedStatus);

  return (
    <div className="space-y-8">
      {selectedGuia && (
        <GuiaDeQiDocument 
          data={selectedUploadItem ? { ...selectedGuia, rejection_notes: selectedUploadItem.rejection_notes } : selectedGuia} 
          onClose={() => {
            setSelectedGuia(null);
            setSelectedUploadItem(null);
          }} 
          uploadId={selectedUploadItem?.id}
          uploadStatus={selectedUploadItem?.status}
          role={user.role || "TAXADOR"}
          token={token}
          user={user}
          onActionComplete={() => {
            fetchData();
            setSelectedGuia(null);
            setSelectedUploadItem(null);
          }}
          flowType={flowType}
        />
      )}

      {previewGuia && (
        <GuiaPreviewModal
          selectedGuia={previewGuia}
          uploadItem={previewUploadItem ? { id: previewUploadItem.id, status: previewUploadItem.status, filename: previewUploadItem.filename } : undefined}
          token={token}
          user={user}
          onClose={() => {
            setPreviewGuia(null);
            setPreviewUploadItem(null);
          }}
          onSuccess={() => {
            setPreviewGuia(null);
            setPreviewUploadItem(null);
            fetchData(); // SRE uses fetchData()
          }}
          flowType={flowType}
        />
      )}

      {/* Tabs com Estilo G-Guia.IA (SUGESP/SEPLAG) */}
      <div className="flex border border-[#E0E4EC] bg-white rounded-2xl p-1.5 shadow-xs font-sans flex-col sm:flex-row gap-1">
        <button 
          onClick={() => setActiveTab('TRANSFERS')}
          className={cn(
            "flex-1 py-3 px-4 text-xs font-bold tracking-normal rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all",
            activeTab === 'TRANSFERS' ? "bg-[#1A73E8] text-white shadow-xs" : "hover:bg-[#F1F3F4] text-[#5F6368]"
          )}
        >
          <Activity size={15} /> Fila de Municípios / Taxação ({flowType})
        </button>
        <button 
          onClick={() => setActiveTab('SECURITY')}
          className={cn(
            "flex-1 py-3 px-4 text-xs font-bold tracking-normal rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all",
            activeTab === 'SECURITY' ? "bg-[#1A73E8] text-white shadow-xs" : "hover:bg-[#F1F3F4] text-[#5F6368]"
          )}
        >
          <Shield size={15} /> Certificado de Taxação e Logs
        </button>
        <button 
          onClick={() => setActiveTab('RETENTION')}
          className={cn(
            "flex-1 py-3 px-4 text-xs font-bold tracking-normal rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all",
            activeTab === 'RETENTION' ? "bg-[#1A73E8] text-white shadow-xs" : "hover:bg-[#F1F3F4] text-[#5F6368]"
          )}
        >
          <Database size={15} /> Política de Retenção (90 Dias)
        </button>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'TRANSFERS' && (
          <motion.div 
            key="transfers"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="bg-white border border-[#E0E4EC] rounded-2xl shadow-xs overflow-hidden"
          >
            {/* Header com estilo elegante G-Guia.IA */}
            <div className="p-4 border-b border-[#E0E4EC] flex flex-col md:flex-row md:items-center justify-between gap-2 bg-[#F8F9FA]">
              <div>
                <h3 className="text-sm font-bold text-[#202124] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#1A73E8]"></span>
                  MUNICÍPIOS SOB TAXAÇÃO ATIVA (SRE)
                </h3>
                <p className="text-xs text-[#5F6368] mt-0.5">{t('analise_guias')} por circunscrição regional com trava geográfica</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold bg-[#E8F0FE] text-[#1A73E8] border border-[#D2E3FC] px-3 py-1 rounded-full shadow-2xs">
                  {user?.municipio_sre ? `Jurisdição Regional: SRE ${user.municipio_sre}` : "Jurisdição: SRE Regional"}
                </span>
                <span className="text-[11px] font-semibold bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6] px-2.5 py-1 rounded-full flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#137333]"></span>
                  Trava LGPD: Ativa
                </span>
              </div>
            </div>

            {/* Grid G-Guia.IA - Indicadores em Tempo Real com Filtro Interativo */}
            <div className="p-4 border-b border-[#E0E4EC] bg-white">
              <ConectaRhStatusGrid
                uploads={uploadsByMunicipio}
                selectedStatus={selectedStatus}
                onSelectStatus={setSelectedStatus}
                title="Quadro Analítico G-Guia.IA (Regional SRE)"
                subtitle="Clique nos cards para filtrar a fila de trabalho por situação da guia"
                flowType={flowType}
              />
            </div>

            {/* Filtros em Grid (Município e Status) com Padrão G-Guia.IA */}
            <div className="p-4 border-b border-[#E0E4EC] bg-[#F8F9FA] grid grid-cols-1 lg:grid-cols-2 gap-4 font-sans text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <Search size={16} className="text-[#1A73E8] shrink-0" />
                  <span className="font-bold text-xs text-[#202124]">{t('filtro_escola')} / Município:</span>
                </div>
                <select
                  value={selectedMunicipio}
                  onChange={e => setSelectedMunicipio(e.target.value)}
                  className="w-full sm:w-72 bg-white border border-[#E0E4EC] p-2.5 rounded-xl font-sans text-xs text-[#202124] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/30 focus:border-[#1A73E8] cursor-pointer shadow-2xs"
                >
                  <option value="TODOS">🔍 MOSTRAR TODOS OS MUNICÍPIOS ({data.uploads.length})</option>
                  {municipiosUnicos.map(mun => (
                    <option key={mun} value={mun}>📍 {mun.toUpperCase()}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 lg:border-l lg:border-[#E0E4EC] lg:pl-4">
                <div className="flex items-center gap-2">
                  <Filter size={16} className="text-[#1A73E8] shrink-0" />
                  <span className="font-bold text-xs text-[#202124]">Filtrar por Situação / Status:</span>
                </div>
                <select
                  value={selectedStatus}
                  onChange={e => setSelectedStatus(e.target.value)}
                  className="w-full sm:w-72 bg-white border border-[#E0E4EC] p-2.5 rounded-xl font-sans text-xs text-[#202124] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/30 focus:border-[#1A73E8] cursor-pointer shadow-2xs"
                >
                  <option value="TODOS">🔍 TODAS AS SITUAÇÕES ({uploadsByMunicipio.length})</option>
                  <option value="EM_PREENCHIMENTO">📝 EM PREENCHIMENTO ({uploadsByMunicipio.filter(u => u.status === 'EM_PREENCHIMENTO').length})</option>
                  <option value="AGUARDANDO_ASSINATURA">⏳ AGUARDANDO ASSINATURA ({uploadsByMunicipio.filter(u => u.status === 'AGUARDANDO_ASSINATURA').length})</option>
                  <option value="APROVADA">✅ APROVADAS / REVISADAS ({uploadsByMunicipio.filter(u => u.status === 'APROVADA').length})</option>
                  <option value="CONCLUIDO_E_ASSINADO">❇️ CONCLUÍDAS E ASSINADAS ({uploadsByMunicipio.filter(u => u.status === 'CONCLUIDO_E_ASSINADO').length})</option>
                  <option value="REPROVADA">❌ DEVOLVIDAS / CORREÇÃO ({uploadsByMunicipio.filter(u => u.status === 'REPROVADA').length})</option>
                </select>
              </div>
            </div>
            
            {/* Tabela de Guias com zebra-striping e paddings G-Guia.IA */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-sans">
                <thead>
                  <tr className="bg-[#F8F9FA] border-b border-[#E0E4EC] text-xs text-[#5F6368]">
                    <th className="p-4 text-[11px] font-bold uppercase tracking-wider">Escola Emitente</th>
                    <th className="p-4 text-[11px] font-bold uppercase tracking-wider">SRE / Município</th>
                    <th className="p-4 text-[11px] font-bold uppercase tracking-wider">Identificador da {t('label_guia')}</th>
                    <th className="p-4 text-[11px] font-bold uppercase tracking-wider">Horário de Envio</th>
                    <th className="p-4 text-[11px] font-bold uppercase tracking-wider">Situação</th>
                    <th className="p-4 text-[11px] font-bold uppercase tracking-wider text-right">Ação de Controle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E0E4EC]">
                  {filteredUploads.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-xs text-[#5F6368] font-sans bg-white">
                        Nenhuma guia correspondente aos critérios de busca ou de município selecionado nesta regional.
                      </td>
                    </tr>
                  ) : (
                    filteredUploads.map((up, index) => (
                      <tr 
                        key={up.id} 
                        className={cn(
                          "transition-colors text-xs font-sans",
                          index % 2 === 0 ? "bg-white" : "bg-[#F8F9FA]/60",
                          "hover:bg-[#E8F0FE]/40"
                        )}
                      >
                        <td className="p-4">
                          <span className="font-bold text-[#202124] block mb-0.5">{up.nome_escola || up.username}</span>
                          {up.codigo_escola && <span className="text-[10px] text-[#5F6368] font-mono tracking-wider">CÓDIGO: {up.codigo_escola}</span>}
                        </td>
                        <td className="p-4 text-[#202124] font-medium font-sans">
                          {up.municipio_sre || "Não Informado"}
                        </td>
                        <td className="p-4">
                          <span className="text-xs text-[#5F6368] font-sans block truncate max-w-[220px]" title={up.filename}>
                            {up.filename ? (up.filename.split('-').slice(1).join('-') || up.filename) : "Sem Nome"}
                          </span>
                        </td>
                        <td className="p-4 text-[#5F6368] text-xs">
                          {up.timestamp ? new Date(up.timestamp).toLocaleString("pt-BR") : "-"}
                        </td>
                        <td className="p-4">
                          <StatusBadge status={up.status} />
                          {isOcorrencia && (up.total_requerimentos !== undefined && up.total_requerimentos > 0) && (
                            <div className="mt-1 flex flex-col gap-0.5 text-[10px] font-sans leading-none">
                              <span className="text-[#1A73E8] font-bold whitespace-nowrap">📂 Requerimentos: {up.total_requerimentos}</span>
                              {up.pending_requerimentos > 0 ? (
                                <span className="text-[#D93025] font-bold text-[9px] animate-pulse">
                                  ⚠️ {up.pending_requerimentos} PENDENTE
                                </span>
                              ) : (
                                <span className="text-[#137333] font-bold text-[9px]">
                                  ✓ VERIFICADO
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="p-4 text-right">
                          {up.extracted_data ? (
                            <div className="flex gap-2 justify-end">
                              <button
                                onClick={() => {
                                  navigate(`/guia/${up.id}?flowType=${flowType}`);
                                }}
                                className="bg-[#1A73E8] hover:bg-[#1557B0] text-white px-4 py-2 text-xs font-bold tracking-wide font-sans transition-all shadow-2xs cursor-pointer inline-flex items-center gap-1.5 rounded-xl"
                              >
                                Analisar {t('label_guia')}
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-[#5F6368] opacity-40">-</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="bg-[#F8F9FA] p-3.5 border-t border-[#E0E4EC] flex justify-between items-center text-xs font-sans text-[#5F6368] font-semibold">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#137333]"></span>
                Isolamento Geográfico Multi-Tenant: ATIVADO (SRE Jurisdicionada)
              </span>
              <span>Total de Guias Exibidas: <strong className="text-[#202124]">{filteredUploads.length}</strong></span>
            </div>
          </motion.div>
        )}

        {activeTab === 'SECURITY' && (
          <motion.div 
            key="security"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="bg-white border border-[#141414] shadow-sm overflow-hidden"
          >
            <div className="p-4 border-b border-[#141414] flex justify-between items-center bg-[#F8F9FA]">
              <div>
                <h3 className="text-xs font-mono font-bold uppercase italic text-gray-800">REGISTRO GERAL DE ACESSOS E TAXAÇÃO SRE</h3>
                <p className="text-[10px] text-gray-500 font-mono mt-0.5">Rastreabilidade integral das homologações e revisões da regional</p>
              </div>
              <span className="text-[10px] font-mono opacity-50 uppercase tracking-widest font-bold">Rastreamento ativado</span>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-white border-b border-[#141414] font-mono text-xs">
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60">Identidade</th>
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60 font-mono">Nível de Acesso</th>
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60">Caminho da Ação</th>
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60">Resultado (HTTP Status)</th>
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60 text-right">Horário de Execução</th>
                  </tr>
                </thead>
                <tbody>
                  {data.auditLogs.map((log, index) => (
                    <tr 
                      key={log.id} 
                      className={cn(
                        "border-b border-black/10 transition-colors text-xs font-mono",
                        index % 2 === 0 ? "bg-white" : "bg-[#F8F9FA]/75",
                        "hover:bg-[#EBF2FA]/40"
                      )}
                    >
                      <td className="p-4 text-[11px] font-bold text-slate-800">{log.username || 'ANONYMOUS'}</td>
                      <td className="p-4">
                        <span className={cn(
                          "px-1.5 py-0.5 text-[9px] font-bold rounded uppercase font-mono",
                          log.role === 'TAXADOR' || log.role === 'ADMIN_SRE' ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"
                        )}>
                          {log.role}
                        </span>
                      </td>
                      <td className="p-4 text-[11px]">
                        <span className="opacity-45 mr-1 font-bold">{log.method}</span> {log.endpoint}
                        {log.details && (
                          <div className="text-[10px] text-amber-700 font-sans mt-0.5 font-semibold">
                            Motivo/Detalhes: {log.details}
                          </div>
                        )}
                      </td>
                      <td className="p-4 text-[11px]">
                        <span className={cn(
                          "font-bold",
                          log.status_code >= 400 ? "text-red-500" : "text-green-600"
                        )}>
                          {log.status_code}
                        </span>
                      </td>
                      <td className="p-4 text-right text-[10px] opacity-60">
                        {new Date(log.timestamp).toLocaleString("pt-BR")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {activeTab === 'RETENTION' && (
          <motion.div 
            key="retention"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="bg-white border border-[#141414] shadow-sm overflow-hidden text-[#141414]"
          >
            <div className="p-4 border-b border-[#141414] bg-[#F8F9FA] flex justify-between items-center flex-col sm:flex-row gap-2 font-mono">
              <div>
                <h3 className="text-xs font-bold uppercase italic text-gray-800">POLÍTICA DE RETENÇÃO E AUDITORIA DE EXCLUSÃO (90 DIAS)</h3>
                <p className="text-[10px] text-gray-500 mt-0.5">Visão unificada das políticas de descarte, logs de auditoria e downloads preventivos SRE</p>
              </div>
              <span className="text-[10px] bg-red-105 text-red-800 border border-red-300 font-bold uppercase tracking-widest px-2.5 py-1">
                Base Ativa Máxima: 90 Dias
              </span>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono">
                <div className="border border-[#141414] p-4 bg-amber-50">
                  <span className="block text-[10px] uppercase text-stone-600">Alerta de Expiração:</span>
                  <strong className="text-2xl font-black block mt-1">{retentionStatus?.expiringCount || 0} arquivos</strong>
                  <span className="text-[10px] text-stone-500 block mt-1">Registros com idade de 80 a 90 dias pré-exclusão.</span>
                </div>
                <div className="border border-[#141414] p-4 bg-white">
                  <span className="block text-[10px] uppercase text-stone-600">Contagem Regressiva:</span>
                  <strong className="text-2xl font-black block mt-1 text-red-650">Restam {retentionStatus?.countdownDays || 0} dias</strong>
                  <span className="text-[10px] text-stone-500 block mt-1">Prazo para download de segurança / backup obrigatório.</span>
                </div>
                <div className="border border-[#141414] p-4 bg-white">
                  <span className="block text-[10px] uppercase text-stone-600">Total de Registros Ativos:</span>
                  <strong className="text-2xl font-black block mt-1">{retentionStatus?.totalFilesActive || 0} arquivos</strong>
                  <span className="text-[10px] text-stone-500 block mt-1">Soma unificada nas tabelas do banco regulamentada.</span>
                </div>
              </div>

              {retentionStatus && retentionStatus.expiringCount > 0 && (
                <div className="bg-red-50 border border-red-200 p-4 space-y-3 font-mono">
                  <h4 className="text-[11px] font-black text-red-800 uppercase flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-650 animate-ping"></span> Expirações Agendadas para este Ciclo
                  </h4>
                  <div className="overflow-x-auto border border-[#141414] text-[10px] bg-white">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-[#141414] text-white">
                          <th className="p-2">Origem da Guia</th>
                          <th className="p-2">Identificador do Arquivo</th>
                          <th className="p-2">Cadastrado em</th>
                          <th className="p-2 text-right">Idade Atual (Dias)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {retentionStatus.expiringData.map((item: any) => (
                          <tr key={item.id} className="border-b border-[#141414]/15">
                            <td className="p-2 font-bold uppercase">{item.origin_table === 'uploads' ? 'QI (Quadro)' : 'Ocorrência'}</td>
                            <td className="p-2">{item.filename}</td>
                            <td className="p-2">{new Date(item.created_at).toLocaleString("pt-BR")}</td>
                            <td className="p-2 text-right font-bold text-red-600">{Math.ceil(item.age_days)} dias</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
                    <p className="text-[10px] text-zinc-650 leading-tight max-w-xl">
                      Atenção: A execução da limpeza automática de 90 dias ocorre compulsoriamente às 02h00. É altamente recomendado realizar o download preventivo antes da exclusão.
                    </p>
                    <button
                      onClick={handleDownloadBackup}
                      className="bg-[#141414] hover:bg-neutral-800 text-white font-extrabold text-[10px] px-4 py-2.5 uppercase tracking-wider cursor-pointer border border-[#141414] transition-colors"
                    >
                      Fazer Download de Segurança / Backup
                    </button>
                  </div>
                </div>
              )}

              {/* Tabela de Devolutivos e Histórico de Exclusões */}
              <div className="space-y-3 font-mono">
                <h4 className="text-xs font-black uppercase text-gray-800">
                  📋 Histórico de Execução de Limpeza Automatizada (Registro Geral de Conformidade)
                </h4>
                <div className="border border-[#141414] overflow-hidden">
                  <table className="w-full text-[11px] text-left">
                    <thead>
                      <tr className="bg-[#141414] text-white text-[10px] uppercase font-bold">
                        <th className="p-3">Horário de Limpeza</th>
                        <th className="p-3">Status da Ação</th>
                        <th className="p-3">Registros Deletados (Base Ativa)</th>
                        <th className="p-3 text-right">Backup Prévio Efetuado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {retentionStatus?.deletionLogs && retentionStatus.deletionLogs.length > 0 ? (
                        retentionStatus.deletionLogs.map((log: any) => (
                          <tr key={log.id} className="border-b border-[#141414]/15 hover:bg-gray-50">
                            <td className="p-3">{new Date(log.timestamp).toLocaleString("pt-BR")}</td>
                            <td className="p-3 font-bold text-green-700">✓ EXCLUSÃO FONTES CONCLUÍDA</td>
                            <td className="p-3 font-bold">{log.volume_deleted} registros apagados</td>
                            <td className="p-3 text-right">
                              {log.had_prior_backup === 1 ? (
                                <span className="bg-emerald-50 text-emerald-800 px-1.5 py-0.5 rounded border border-emerald-300 font-bold">SIM / RECOMPILADO</span>
                              ) : (
                                <span className="bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded border border-amber-300 font-bold">NÃO RECOMPILADO</span>
                              )}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="p-4 text-center text-gray-400 italic">
                            Nenhum registro de exclusão pendente. O ciclo diário executa na madrugada às 02:00 de forma automática.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ExtractedDataSummary({ dataStr }: { dataStr: string }) {
  const [showJson, setShowJson] = useState(false);

  if (!dataStr) return null;

  let data: any = null;
  try {
    data = JSON.parse(dataStr);
  } catch (e) {
    return (
      <div className="p-3 bg-white border border-slate-200 rounded-xl font-sans text-[11px] text-slate-600">
        <p className="font-bold text-slate-500 mb-1 uppercase tracking-wider text-[9px] font-mono">Resumo dos Dados:</p>
        <div className="whitespace-pre-wrap font-mono text-[10px] bg-slate-50 p-2 rounded-lg border border-slate-200 max-h-[150px] overflow-y-auto">
          {dataStr}
        </div>
      </div>
    );
  }

  const rawServidores = Array.isArray(data?.servidores) ? data.servidores : [];
  const servidores = sortServidores(rawServidores, data);

  return (
    <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs font-sans text-[11px] text-slate-800 space-y-3">
      <div className="border-b border-slate-200 pb-2.5 flex justify-between items-center bg-slate-50/70 -m-4 mb-2 p-4 rounded-t-xl">
        <div>
          <span className="block font-bold text-[#18375B] uppercase tracking-wider text-[10px]">
            📝 CONTEÚDO EXTRAÍDO DA GUIA
          </span>
          {data.mes_referencia && (
            <span className="text-[9px] font-mono font-bold text-[#18375B] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
              Ref: {data.mes_referencia}
            </span>
          )}
        </div>
        <button
          onClick={() => setShowJson(!showJson)}
          className="text-[9px] font-mono text-slate-500 hover:text-[#18375B] uppercase tracking-wider border border-slate-200 hover:border-[#18375B] px-2.5 py-1 rounded-md transition-colors font-semibold"
        >
          {showJson ? "Ocultar Código" : "Ver Código JSON"}
        </button>
      </div>

      {!showJson ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
            {data.nome_escola && (
              <div>
                <span className="font-bold text-slate-400 uppercase text-[8px] block tracking-normal">Unidade Escolar</span>
                <span className="text-slate-900 font-semibold">{data.nome_escola}</span>
              </div>
            )}
            {data.codigo && (
              <div>
                <span className="font-bold text-slate-400 uppercase text-[8px] block tracking-normal">Código INEP/SRE</span>
                <span className="text-slate-900 font-mono font-medium">{data.codigo}</span>
              </div>
            )}
            {data.municipio && (
              <div>
                <span className="font-bold text-slate-400 uppercase text-[8px] block tracking-normal">Cidade / Regional</span>
                <span className="text-slate-900">{data.municipio}</span>
              </div>
            )}
            {(data.diretor_nome || data.responsavel_nome) && (
              <div>
                <span className="font-bold text-slate-400 uppercase text-[8px] block tracking-normal">Responsável / Diretor</span>
                <span className="text-slate-900">
                  {data.diretor_nome || data.responsavel_nome}
                  {(data.diretor_masp || data.responsavel_masp) && (
                    <span className="text-slate-500 font-mono text-[10px] ml-1">
                      (MASP: {data.diretor_masp || data.responsavel_masp})
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>

          {servidores.length > 0 && (
            <div className="pt-2.5 border-t border-dashed border-slate-200 space-y-2">
              <span className="font-extrabold text-slate-800 uppercase text-[9px] tracking-wider block">
                👤 Quadros de Pessoal / Servidores:
              </span>
              <div className="space-y-2">
                {servidores.map((srv: any, idx: number) => (
                  <div key={idx} className="bg-slate-50 border border-slate-200 p-3 rounded-lg text-[10.5px] font-sans flex flex-col sm:flex-row sm:items-start justify-between gap-1.5">
                    <div>
                      <p className="font-bold text-slate-900 uppercase">{srv.nome || "Nome não informado"}</p>
                      <div className="flex flex-wrap gap-x-2 text-slate-500 text-[9.5px] mt-0.5 font-mono">
                        <span>MASP: <strong className="text-slate-700">{srv.masp || "N/A"}</strong></span>
                        <span>•</span>
                        <span>Cargo: <strong className="text-slate-700">{resolveCargoSimbolo(srv) || "PEB"}</strong></span>
                        {srv.adm && (
                          <>
                            <span>•</span>
                            <span>Adm: <strong className="text-slate-700">{srv.adm}</strong></span>
                          </>
                        )}
                        {srv.cod_sit_ex && (
                          <>
                            <span>•</span>
                            <span>Sit. Exercício: <strong className="text-slate-700">{srv.cod_sit_ex}</strong></span>
                          </>
                        )}
                      </div>
                      {srv.informacoes && (
                        <p className="text-[9.5px] text-blue-900 bg-blue-50/70 border border-blue-100 p-2 rounded-md mt-1.5 font-sans leading-normal whitespace-pre-line">
                          {cleanInformacoes(srv.informacoes)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg font-mono text-[9px] text-emerald-400 whitespace-pre-wrap leading-relaxed max-h-[220px] overflow-y-auto">
          {JSON.stringify(data, null, 2)}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: UploadEntry['status'] | string }) {
  const styles: Record<string, string> = {
    PENDING: "bg-[#FEF7E0] text-[#E08838] border-[#FEEFC3] font-bold",
    PENDENTE: "bg-[#FEF7E0] text-[#E08838] border-[#FEEFC3] font-bold",
    PENDENTE_LEGADO: "bg-[#FEF7E0] text-[#E08838] border-[#FEEFC3] font-bold",
    UPLOADED: "bg-[#E8F0FE] text-[#1A73E8] border-[#D2E3FC] font-bold",
    EXTRACTED: "bg-[#E8F0FE] text-[#1A73E8] border-[#D2E3FC] font-bold",
    RASCUNHO: "bg-[#FEF7E0] text-[#E08838] border-[#FEEFC3] font-bold",
    COMPLETED: "bg-[#E8F0FE] text-[#1A73E8] border-[#D2E3FC] font-bold",
    FAILED: "bg-[#FCE8E6] text-[#D93025] border-[#FAD2CF] font-bold",
    APROVADA: "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6] font-extrabold",
    REPROVADA: "bg-[#FCE8E6] text-[#D93025] border-[#FAD2CF] font-extrabold",
    EM_PREENCHIMENTO: "bg-[#FEF7E0] text-[#E08838] border-[#FEEFC3] font-bold",
    AGUARDANDO_ASSINATURA: "bg-[#E8F0FE] text-[#0056C6] border-[#D2E3FC] font-bold animate-pulse",
    AGUARDANDO_TAXACAO: "bg-[#FEF7E0] text-[#E08838] border-[#FEEFC3] font-bold",
    CONCLUIDO_E_ASSINADO: "bg-[#E8F0FE] text-[#1A73E8] border-[#D2E3FC] font-extrabold",
    CONSOLIDADO: "bg-[#F1F3F4] text-[#202124] border-[#E0E4EC] font-bold"
  };

  const labels: Record<string, string> = {
    PENDING: "Em Processamento",
    PENDENTE: "Pendente de Análise",
    PENDENTE_LEGADO: "Em Preenchimento",
    UPLOADED: "Upload Realizado",
    EXTRACTED: "Dados Extraídos",
    RASCUNHO: "Rascunho Escolar",
    COMPLETED: "Processado",
    FAILED: "Falha Processamento",
    APROVADA: "Aprovada",
    REPROVADA: "Reprovada / Correção",
    EM_PREENCHIMENTO: "Em Preenchimento",
    AGUARDANDO_ASSINATURA: "Aguardando Assinatura",
    AGUARDANDO_TAXACAO: "Aguardando Taxação",
    CONCLUIDO_E_ASSINADO: "Concluído e Assinado",
    CONSOLIDADO: "Unificado / Consolidado"
  };

  const icons: Record<string, React.ReactNode> = {
    PENDING: <Clock size={10} className="text-[#E08838]" />,
    PENDENTE: <Clock size={10} className="text-[#E08838]" />,
    PENDENTE_LEGADO: <Clock size={10} className="text-[#E08838]" />,
    UPLOADED: <Clock size={10} className="text-[#1A73E8]" />,
    EXTRACTED: <Clock size={10} className="text-[#1A73E8]" />,
    RASCUNHO: <Activity size={10} className="text-[#E08838]" />,
    COMPLETED: <CheckCircle size={10} className="text-[#1A73E8]" />,
    FAILED: <XCircle size={10} className="text-[#D93025]" />,
    APROVADA: <CheckCircle size={10} className="text-[#137333]" />,
    REPROVADA: <XCircle size={10} className="text-[#D93025]" />,
    EM_PREENCHIMENTO: <Activity size={10} className="text-[#E08838]" />,
    AGUARDANDO_ASSINATURA: <Clock size={10} className="text-[#0056C6] font-bold" />,
    AGUARDANDO_TAXACAO: <Clock size={10} className="text-[#E08838] font-bold" />,
    CONCLUIDO_E_ASSINADO: <CheckCircle size={10} className="text-[#1A73E8] font-bold" />,
    CONSOLIDADO: <Layers size={10} className="text-[#202124] font-bold" />
  };

  const statusKey = String(status || "").toUpperCase();
  const appliedStyle = styles[statusKey] || "bg-[#F1F3F4] text-[#5F6368] border-[#E0E4EC] font-bold";
  const appliedLabel = labels[statusKey] || (status ? String(status).replace(/_/g, " ") : "Pendente");
  const appliedIcon = icons[statusKey] || <Clock size={10} className="text-[#5F6368]" />;

  return (
    <span className={cn("px-2.5 py-1 rounded-md text-[9.5px] font-bold border uppercase tracking-wider flex items-center gap-1.5 inline-flex shadow-2xs", appliedStyle)}>
      {appliedIcon} {appliedLabel}
    </span>
  );
}

// PAINEL DE ADMINISTRADOR REGIONAL SRE (RBAC)
function AdminPanel({ token, flowType = "QI", isAdminSre = true, role = "ADMIN_SRE" }: { token: string; flowType?: "QI" | "OCORRENCIA" | "FALTAS"; isAdminSre?: boolean; role?: Role }) {
  const hasAdminSreAccess = isAdminSre || role === "ADMIN_SRE";
  if (flowType === "FALTAS") {
    return <GuiaFaltasManager token={token} user={{ email: "admin@educacao.mg.gov.br", name: "Administrador Regional SRE", role: role }} />;
  }

  const [activeFlowType, setActiveFlowType] = useState<"QI" | "OCORRENCIA">(flowType === "OCORRENCIA" ? "OCORRENCIA" : "QI");

  useEffect(() => {
    setActiveFlowType(flowType === "OCORRENCIA" ? "OCORRENCIA" : "QI");
  }, [flowType]);

  const isOcorrencia = activeFlowType === "OCORRENCIA";
  const apiBase = isOcorrencia ? "/api/ocorrencia" : "/api";
  const t = (key: keyof typeof DICTIONARY["QI"]) => {
    return getTranslation(activeFlowType, key);
  };
  const [escolas, setEscolas] = useState<Escuela[]>([]);
  const [statsEscolas, setStatsEscolas] = useState<any[]>([]);
  const [activeTab, setActiveTabState] = useState<'MANAGEMENT' | 'CREATE' | 'TAXADORES' | 'AUDIT' | 'RETENTION' | 'RELEASE' | 'SRES' | 'DIRECTORS' | 'MATRIZES' | 'REGIONAL_REPORTS'>(() => {
    const saved = localStorage.getItem("adminActiveTab");
    if (saved && ['MANAGEMENT', 'CREATE', 'TAXADORES', 'AUDIT', 'RETENTION', 'RELEASE', 'SRES', 'DIRECTORS', 'MATRIZES', 'REGIONAL_REPORTS'].includes(saved)) {
      return saved as any;
    }
    return 'MANAGEMENT';
  });

  const setActiveTab = (tab: 'MANAGEMENT' | 'CREATE' | 'TAXADORES' | 'AUDIT' | 'RETENTION' | 'RELEASE' | 'SRES' | 'DIRECTORS' | 'MATRIZES' | 'REGIONAL_REPORTS') => {
    setActiveTabState(tab);
    localStorage.setItem("adminActiveTab", tab);
  };
  const [expandedCategory, setExpandedCategory] = useState<'ESTRUTURA' | 'EQUIPE' | 'DIRETRIZES' | 'RELATORIOS' | null>('ESTRUTURA');
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [isModalIngestaoOpen, setIsModalIngestaoOpen] = useState(false);

  const fetchStatsEscolas = async () => {
    try {
      const res = await fetch("/api/admin/stats/guias-por-escola", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok && res.headers.get("content-type")?.includes("application/json")) {
        setStatsEscolas(await res.json());
      }
    } catch (e) {
      console.error("Erro ao carregar estatísticas das guias:", e);
    }
  };

  const [chartFlowFilter, setChartFlowFilter] = useState<"QI" | "OCORRENCIA" | "CONSOLIDADO">("QI");
  const [chartSearch, setChartSearch] = useState("");

  const truncateText = (text: string, maxLen: number = 18) => {
    if (!text) return "";
    return text.length > maxLen ? text.substring(0, maxLen) + "..." : text;
  };

  const filteredStats = statsEscolas.filter(esc => {
    const term = chartSearch.toLowerCase().trim();
    if (!term) return true;
    return (
      esc.nome_escola?.toLowerCase().includes(term) ||
      esc.codigo_escola?.toLowerCase().includes(term) ||
      esc.municipio_sre?.toLowerCase().includes(term)
    );
  });

  let totalAprovadas = 0;
  let totalReprovadas = 0;
  let totalPendentes = 0;

  filteredStats.forEach(item => {
    if (chartFlowFilter === "QI") {
      totalAprovadas += item.aprovadas_qi || 0;
      totalReprovadas += item.reprovadas_qi || 0;
      totalPendentes += item.pendentes_qi || 0;
    } else if (chartFlowFilter === "OCORRENCIA") {
      totalAprovadas += item.aprovadas_ocorrencia || 0;
      totalReprovadas += item.reprovadas_ocorrencia || 0;
      totalPendentes += item.pendentes_ocorrencia || 0;
    } else {
      totalAprovadas += (item.aprovadas_qi || 0) + (item.aprovadas_ocorrencia || 0);
      totalReprovadas += (item.reprovadas_qi || 0) + (item.reprovadas_ocorrencia || 0);
      totalPendentes += (item.pendentes_qi || 0) + (item.pendentes_ocorrencia || 0);
    }
  });

  const chartData = filteredStats.slice(0, 15).map(item => {
    let approved = 0;
    let rejected = 0;
    let pending = 0;

    if (chartFlowFilter === "QI") {
      approved = item.aprovadas_qi || 0;
      rejected = item.reprovadas_qi || 0;
      pending = item.pendentes_qi || 0;
    } else if (chartFlowFilter === "OCORRENCIA") {
      approved = item.aprovadas_ocorrencia || 0;
      rejected = item.reprovadas_ocorrencia || 0;
      pending = item.pendentes_ocorrencia || 0;
    } else {
      approved = (item.aprovadas_qi || 0) + (item.aprovadas_ocorrencia || 0);
      rejected = (item.reprovadas_qi || 0) + (item.reprovadas_ocorrencia || 0);
      pending = (item.pendentes_qi || 0) + (item.pendentes_ocorrencia || 0);
    }

    return {
      name: `${item.codigo_escola} - ${truncateText(item.nome_escola || "", 12)}`,
      fullName: item.nome_escola || "",
      code: item.codigo_escola,
      "Aprovadas": approved,
      "Reprovadas": rejected,
      "Pendentes": pending,
    };
  });

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white border border-[#141414] p-3 shadow-lg rounded font-sans text-xs">
          <p className="font-mono font-bold text-[#141414] mb-1.5 uppercase border-b border-black/10 pb-1">
            {data.code} - {data.fullName}
          </p>
          <div className="space-y-1">
            <p className="flex justify-between gap-4">
              <span className="font-medium text-emerald-700">Aprovadas:</span>
              <span className="font-mono font-bold">{data.Aprovadas}</span>
            </p>
            <p className="flex justify-between gap-4">
              <span className="font-medium text-red-600">Reprovadas:</span>
              <span className="font-mono font-bold">{data.Reprovadas}</span>
            </p>
            <p className="flex justify-between gap-4">
              <span className="font-medium text-amber-600">Pendentes:</span>
              <span className="font-mono font-bold">{data.Pendentes}</span>
            </p>
            <p className="flex justify-between gap-4 pt-1 border-t border-dashed border-black/10 font-bold">
              <span>Total:</span>
              <span className="font-mono">{data.Aprovadas + data.Reprovadas + data.Pendentes}</span>
            </p>
          </div>
        </div>
      );
    }
    return null;
  };

  // SRE Management states
  const [sresList, setSresList] = useState<any[]>([]);
  const [sreNome, setSreNome] = useState("");
  const [sreEmail, setSreEmail] = useState("");
  const [srePassword, setSrePassword] = useState("");
  const [sreCidade, setSreCidade] = useState("");
  const [sreSuperintendente, setSreSuperintendente] = useState("");
  const [sreMasp, setSreMasp] = useState("");
  const [editingSreId, setEditingSreId] = useState<number | null>(null);
  const [sreError, setSreError] = useState("");
  const [sreSuccess, setSreSuccess] = useState<string | null>(null);

  // Esteira Linear em Cascata - Admin Central
  const [cascadeStep, setCascadeStep] = useState<1 | 2 | 3>(1);
  const [createdSreData, setCreatedSreData] = useState<{ id_sre: number; sre_id: string; nome_sre: string; cidade: string } | null>(null);

  const fetchSresList = async () => {
    try {
      const res = await fetch("/api/admin/sres", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok && res.headers.get("content-type")?.includes("application/json")) {
        setSresList(await res.json());
      }
    } catch (e) {
      console.error("Erro ao carregar SREs:", e);
    }
  };

  const resetSreCascadeFlow = () => {
    setCascadeStep(1);
    setCreatedSreData(null);
    setSreNome("");
    setSreCidade("");
    setSreSuperintendente("");
    setSreMasp("");
    setSreEmail("");
    setSrePassword("");
    setEditingSreId(null);
    setSreError("");
    setSreSuccess(null);
  };

  // ETAPA 1: Provisionamento de SRE em Branco
  const handleStep1Provision = async (e: FormEvent) => {
    e.preventDefault();
    setSreError("");
    setSreSuccess(null);

    if (!sreNome.trim()) {
      setSreError("O Nome da SRE/Superintendência é obrigatório.");
      return;
    }
    if (!sreCidade.trim()) {
      setSreError("A Cidade Polo é obrigatória.");
      return;
    }

    try {
      const res = await fetch("/api/admin/sres/provision", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          nome_sre: sreNome.trim(),
          cidade: sreCidade.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setSreError(data.error || "Erro ao provisionar SRE em branco.");
      } else {
        setCreatedSreData({
          id_sre: data.id_sre,
          sre_id: data.sre_id,
          nome_sre: data.nome_sre,
          cidade: data.cidade
        });
        setCascadeStep(2); // Avança automaticamente em cascata para Etapa 2 sem sair da página
        fetchSresList();
      }
    } catch (err) {
      console.error("Erro na Etapa 1 de provisionamento:", err);
      setSreError("Falha de conexão com o servidor de banco de dados.");
    }
  };

  // ETAPA 2 & 3: Cadastro do Responsável e Vínculo + Ativação Automática
  const handleStep2BindAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setSreError("");
    setSreSuccess(null);

    if (!createdSreData?.id_sre) {
      setSreError("Instância da SRE inválida. Reinicie a Etapa 1.");
      return;
    }
    if (!sreSuperintendente.trim()) {
      setSreError("O Nome Completo do Responsável é obrigatório.");
      return;
    }
    if (!sreMasp.trim()) {
      setSreError("O MASP do Responsável é obrigatório.");
      return;
    }
    if (!sreEmail.trim()) {
      setSreError("O E-mail Institucional é obrigatório.");
      return;
    }
    if (!sreEmail.replace(/\s+/g, "").toLowerCase().endsWith("@educacao.mg.gov.br")) {
      setSreError("O e-mail do gestor deve ser institucional (@educacao.mg.gov.br).");
      return;
    }

    try {
      const res = await fetch("/api/admin/sres/bind-admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          id_sre: createdSreData.id_sre,
          nome_completo: sreSuperintendente.trim(),
          masp: sreMasp.trim(),
          email_admin: sreEmail.trim(),
          password: srePassword || "sre12345"
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setSreError(data.error || "Erro ao vincular Administrador Regional.");
      } else {
        setSreSuccess(`✓ Instância SRE ${createdSreData.nome_sre} Criada e Administrador Vinculado com Sucesso!`);
        setCascadeStep(3);
        fetchSresList();
      }
    } catch (err) {
      console.error("Erro na Etapa 2/3 de vínculo:", err);
      setSreError("Falha ao salvar vínculo e ativar conta no banco de dados.");
    }
  };

  const handleCreateSre = async (e: FormEvent) => {
    e.preventDefault();
    setSreError("");
    setSreSuccess(null);

    if (!sreNome.trim()) {
      setSreError("O nome da SRE/Superintendência é obrigatório.");
      return;
    }
    if (!sreCidade.trim()) {
      setSreError("A cidade da SRE é obrigatória.");
      return;
    }
    if (!sreSuperintendente.trim()) {
      setSreError("O nome do superintendente é obrigatório.");
      return;
    }
    if (!sreEmail.trim()) {
      setSreError("O e-mail do gestor é obrigatório.");
      return;
    }
    if (!sreEmail.replace(/\s+/g, "").toLowerCase().endsWith("@educacao.mg.gov.br")) {
      setSreError("O e-mail do gestor deve ser institucional (@educacao.mg.gov.br).");
      return;
    }

    try {
      const url = editingSreId ? `/api/admin/sres/${editingSreId}` : "/api/admin/sres";
      const method = editingSreId ? "PUT" : "POST";
      const payload: any = {
        nome_sre: sreNome,
        email_admin: sreEmail,
        cidade: sreCidade,
        superintendente: sreSuperintendente
      };
      if (srePassword) {
        payload.password = srePassword;
      }

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        setSreError(data.error || "Erro ao criar SRE no ecossistema.");
      } else {
        setSreSuccess(editingSreId ? "Cadastro de SRE atualizado com sucesso!" : `Região de Ensino SRE ${sreNome} provisionada com sucesso.`);
        resetSreCascadeFlow();
        fetchSresList();
      }
    } catch (err) {
      console.error("Erro ao registrar SRE:", err);
      setSreError("Não foi possível conectar ao servidor.");
    }
  };

  const handleDeleteSre = async (id: number, name: string) => {
    if (!confirm(`ATENÇÃO ABSOLUTA: Deseja realmente remover a SRE ${name}? Isso excluirá o isolamento de dados regional desta superintendência e seus acessos.`)) {
      return;
    }
    setSreError("");
    setSreSuccess(null);

    try {
      const res = await fetch(`/api/admin/sres/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok) {
        setSreError(data.error || "Erro ao remover SRE.");
      } else {
        setSreSuccess(`SRE ${name} desvinculada com sucesso.`);
        fetchSresList();
      }
    } catch (err) {
      console.error("Erro ao deletar SRE:", err);
      setSreError("Erro de comunicação com o servidor.");
    }
  };

  const [dataLiberacaoQiPicker, setDataLiberacaoQiPicker] = useState("");
  const [dataLiberacaoOcorrenciaPicker, setDataLiberacaoOcorrenciaPicker] = useState("");
  const [liberacaoSettingsLocal, setLiberacaoSettingsLocal] = useState<{
    dataLiberacao: string | null;
    released: boolean;
    updated_by?: string;
    updated_at?: string;
    dataAtualServidor?: string;

    data_liberacao_qi?: string | null;
    qi_released?: boolean;
    qi_updated_by?: string;
    qi_updated_at?: string;

    data_liberacao_ocorrencia?: string | null;
    ocorrencia_released?: boolean;
    ocorrencia_updated_by?: string;
    ocorrencia_updated_at?: string;
  } | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const fetchLiberacaoSettingsLocal = async () => {
    try {
      const res = await fetch("/api/system-settings");
      if (res.status === 429 || !res.ok) return;
      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) return;
      const data = await res.json();
      if (data && !data.error) {
        setLiberacaoSettingsLocal(data);
        if (data.data_liberacao_qi) {
          const date = new Date(data.data_liberacao_qi);
          const tzOffset = date.getTimezoneOffset() * 60000;
          const localISOTime = new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
          setDataLiberacaoQiPicker(localISOTime);
        } else if (data.dataLiberacao) {
          const date = new Date(data.dataLiberacao);
          const tzOffset = date.getTimezoneOffset() * 60000;
          const localISOTime = new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
          setDataLiberacaoQiPicker(localISOTime);
        }

        if (data.data_liberacao_ocorrencia) {
          const date = new Date(data.data_liberacao_ocorrencia);
          const tzOffset = date.getTimezoneOffset() * 60000;
          const localISOTime = new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
          setDataLiberacaoOcorrenciaPicker(localISOTime);
        }
      }
    } catch (e) {
      // ignore transient network errors
    }
  };

  const [retentionStatus, setRetentionStatus] = useState<any>(null);

  // Custom dialog state to prevent browser window.alert/confirm block in sandboxes
  const [dialog, setDialog] = useState<{
    show: boolean;
    type: 'ALERT' | 'CONFIRM';
    title: string;
    message: string;
    onConfirm?: () => void;
  }>({
    show: false,
    type: 'ALERT',
    title: '',
    message: ''
  });

  function customConfirm(title: string, message: string, onConfirm: () => void) {
    setDialog({
      show: true,
      type: 'CONFIRM',
      title,
      message,
      onConfirm: () => {
        setDialog(prev => ({ ...prev, show: false }));
        onConfirm();
      }
    });
  }

  function customAlert(title: string, message: string) {
    setDialog({
      show: true,
      type: 'ALERT',
      title,
      message
    });
  }

  const fetchRetentionStatus = async () => {
    try {
      const res = await fetch("/api/retention/status", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (!data.error) setRetentionStatus(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const res = await fetch("/api/retention/backup", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `backup_seguranca_see_mg_${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        
        await fetchRetentionStatus();
        customAlert("BACKUP CONCLUÍDO", "Backup de segurança compilado e baixado com sucesso!");
      } else {
        customAlert("ERRO DE DOWNLOAD", "Erro ao realizar o download do backup político de 90 dias.");
      }
    } catch (err) {
      console.error(err);
      customAlert("FALHA DE PROCESSAMENTO", "Falha interna ao tentar compilar os arquivos para download.");
    }
  };

  const triggerManualCleanup = async () => {
    customConfirm(
      "CONFIRMAR DISPARO DE LIMPEZA",
      "Confirmar disparo de limpeza compulsória dos dados de simulação/testes com 90+ dias de idade agora?",
      async () => {
        try {
          const res = await fetch("/api/retention/trigger-cleanup", {
            method: "POST",
            headers: { "Authorization": `Bearer ${token}` }
          });
          const resData = await res.json();
          if (res.ok) {
            customAlert(
              "LIMPEZA EXECUTADA",
              `Limpeza compulsória manual concluída com sucesso!\n\nVolume de Registros Deletados: ${resData.volume_deleted}.\n(Detalhes da ação: ${resData.details?.uploads || 0} registros de uploads de Quadro e ${resData.details?.uploads_ocorrencia || 0} ocorrências tratadas).`
            );
            await fetchRetentionStatus();
          } else {
            customAlert("FALHA DE LIMPEZA", `Erro no processamento da limpeza: ${resData.error}`);
          }
        } catch (err) {
          console.error(err);
          customAlert("FALHA DE REDE", "Falha na comunicação de rede ao tentar disparar limpeza.");
        }
      }
    );
  };

  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetPassphraseInput, setResetPassphraseInput] = useState("");
  const [resetError, setResetError] = useState("");
  const [isResetting, setIsResetting] = useState(false);
  const [isResettingTraining, setIsResettingTraining] = useState(false);

  const executeResetTrainingEnvironment = () => {
    customConfirm(
      "RESTAURAR AMBIENTE DE TREINAMENTO",
      "Deseja restaurar a Escola Modelo de Treinamento (9999999) e suas guias demonstrativas (QI, Ocorrência e Faltas) para o estado inicial limpo?\n\nAs escolas oficiais da rede NÃO serão alteradas.",
      async () => {
        setIsResettingTraining(true);
        try {
          const res = await fetch("/api/v1/test/reset-training-environment", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${token}`,
              "Content-Type": "application/json"
            }
          });
          const resData = await res.json();
          if (res.ok && resData.success) {
            customAlert(
              "TREINAMENTO RESTAURADO",
              `${resData.message}\n\nGuias recarregadas: ${resData.summary?.qi_guides || 3} QIs, ${resData.summary?.ocorrencia_guides || 1} Ocorrência e ${resData.summary?.faltas_records || 2} Faltas.`
            );
            await fetchRetentionStatus();
            if (typeof fetchEscolas === "function") fetchEscolas();
          } else {
            customAlert("ERRO NA RESTAURAÇÃO", resData.error || "Não foi possível restaurar o ambiente de treinamento.");
          }
        } catch (err) {
          console.error(err);
          customAlert("FALHA DE COMUNICAÇÃO", "Erro de rede ao restaurar o ambiente de treinamento.");
        } finally {
          setIsResettingTraining(false);
        }
      }
    );
  };

  const executeResetAllTests = async () => {
    if (resetPassphraseInput.trim() !== "RESETAR UPLOADS 2026") {
      setResetError("Frase de segurança incorreta. Digite exatamente 'RESETAR UPLOADS 2026'.");
      return;
    }

    setIsResetting(true);
    setResetError("");

    try {
      const res = await fetch("/api/admin/reset-all-tests", {
        method: "POST",
        headers: { 
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ passphrase: resetPassphraseInput.trim() })
      });

      const resData = await res.json();

      if (res.ok) {
        setIsResetModalOpen(false);
        setResetPassphraseInput("");
        
        customAlert(
          "AMBIENTE DE TESTES REINICIADO", 
          resData.message || "Todos os dados de uploads e testes foram expurgados com sucesso! O banco de dados foi esvaziado e o sistema está limpo em estado inicial."
        );

        await fetchRetentionStatus();
        if (typeof fetchEscolas === "function") fetchEscolas();
      } else {
        setResetError(resData.error || "Falha ao processar o reset total de uploads.");
      }
    } catch (err) {
      console.error(err);
      setResetError("Erro de comunicação com o servidor ao tentar zerar o ambiente.");
    } finally {
      setIsResetting(false);
    }
  };



  // Campos para cadastro de Escola
  const [codigo, setCodigo] = useState("");
  const [nome, setNome] = useState("");
  const [municipio, setMunicipio] = useState("");
  const [municipioPart, setMunicipioPart] = useState("");
  const [srePart, setSrePart] = useState("");
  const [email, setEmail] = useState("");
  const [escolaPassword, setEscolaPassword] = useState("");
  const [editingEscolaId, setEditingEscolaId] = useState<number | null>(null);
  
  const [actionLoading, setActionLoading] = useState(false);
  const [showWipeModal, setShowWipeModal] = useState(false);
  const [wipeConfirmInput, setWipeConfirmInput] = useState("");
  const [schoolToDelete, setSchoolToDelete] = useState<any | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [isDeletingSchool, setIsDeletingSchool] = useState(false);
  const [successBanner, setSuccessBanner] = useState<{ codigo: string, nome: string, tempPass: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  // Campos para cadastro de Taxador SRE
  const [taxadores, setTaxadores] = useState<{ id: number, username: string, nome: string, municipio_sre: string, status?: string }[]>([]);
  const [taxadorUsername, setTaxadorUsername] = useState("");
  const [taxadorNome, setTaxadorNome] = useState("");
  const [taxadorMunicipio, setTaxadorMunicipio] = useState("");
  const [taxadorPassword, setTaxadorPassword] = useState("");
  const [editingTaxadorId, setEditingTaxadorId] = useState<number | null>(null);
  const [taxadorSuccessBanner, setTaxadorSuccessBanner] = useState<{ username: string, nome: string, tempPass: string } | null>(null);
  const [taxadorErrorMsg, setTaxadorErrorMsg] = useState("");

  const fetchEscolas = async () => {
    try {
      const res = await fetch("/api/admin/escolas", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok && res.headers.get("content-type")?.includes("application/json")) {
        setEscolas(await res.json());
      }
    } catch (e) {
      console.error("Erro ao carregar escolas:", e);
    }
  };

  const savedTempSre = localStorage.getItem("tempSreName") || "";

  useEffect(() => {
    if (role === "ADMIN_SRE" && savedTempSre && !editingEscolaId) {
      setMunicipio(savedTempSre);
      setMunicipioPart("");
      setSrePart(savedTempSre.toUpperCase().includes("SRE") ? savedTempSre : `SRE ${savedTempSre}`);
    }
  }, [role, savedTempSre, editingEscolaId]);

  const fetchTaxadores = async () => {
    try {
      const res = await fetch("/api/admin/taxadores", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok && res.headers.get("content-type")?.includes("application/json")) {
        setTaxadores(await res.json());
      }
    } catch (e) {
      console.error("Erro ao carregar taxadores SRE:", e);
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const res = await fetch(`${apiBase}/sre/status`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok && res.headers.get("content-type")?.includes("application/json")) {
        const data = await res.json();
        setAuditLogs(data.auditLogs || []);
      }
    } catch (e) {
      console.error("Erro ao carregar logs:", e);
    }
  };

  useEffect(() => {
    fetchEscolas();
    fetchStatsEscolas();
    fetchTaxadores();
    fetchRetentionStatus();
    if (activeTab === 'AUDIT') {
      fetchAuditLogs();
    }
    if (activeTab === 'RELEASE') {
      fetchLiberacaoSettingsLocal();
    }
    if (activeTab === 'SRES') {
      fetchSresList();
    }
    const interval = setInterval(() => {
      fetchEscolas();
      fetchStatsEscolas();
      fetchTaxadores();
      fetchRetentionStatus();
      if (activeTab === 'AUDIT') fetchAuditLogs();
      if (activeTab === 'RELEASE') fetchLiberacaoSettingsLocal();
      if (activeTab === 'SRES') fetchSresList();
    }, 20000);
    return () => clearInterval(interval);
  }, [activeTab, activeFlowType]);

  const handleDeleteSchool = async () => {
    if (!schoolToDelete) return;
    if (!deleteReason.trim()) {
      customAlert("AVISO", "Por favor, insira o motivo da exclusão.");
      return;
    }

    setIsDeletingSchool(true);
    try {
      const res = await fetch(`/api/admin/escolas/${schoolToDelete.id_escola}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ motivo: deleteReason.trim() })
      });

      const data = await res.json();
      if (res.ok) {
        customAlert("SUCESSO", data.message || "Unidade escolar excluída com sucesso.");
        setSchoolToDelete(null);
        setDeleteReason("");
        fetchEscolas();
      } else {
        customAlert("ERRO", data.error || "Houve um erro ao tentar excluir a escola.");
      }
    } catch (e) {
      console.error(e);
      customAlert("ERRO", "Falha de rede ao tentar excluir a escola.");
    } finally {
      setIsDeletingSchool(false);
    }
  };

  const handleCreateTaxadorSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTaxadorErrorMsg("");
    setTaxadorSuccessBanner(null);
    setActionLoading(true);

    try {
      const url = editingTaxadorId ? `/api/admin/taxadores/${editingTaxadorId}` : "/api/admin/taxadores";
      const method = editingTaxadorId ? "PUT" : "POST";
      const payload: any = {
        username: taxadorUsername,
        nome: taxadorNome,
        municipio_sre: taxadorMunicipio
      };
      if (taxadorPassword) {
        payload.password = taxadorPassword;
      }

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        if (editingTaxadorId) {
          alert("Cadastro de Taxador SRE atualizado com sucesso!");
        } else {
          setTaxadorSuccessBanner({
            username: data.username,
            nome: data.nome,
            tempPass: data.senhaProvisoria
          });
        }
        setTaxadorUsername("");
        setTaxadorNome("");
        setTaxadorMunicipio("");
        setTaxadorPassword("");
        setEditingTaxadorId(null);
        fetchTaxadores();
      } else {
        setTaxadorErrorMsg(data.error || "Erro ao processar cadastro de Taxador SRE.");
      }
    } catch (err) {
      setTaxadorErrorMsg("Erro ao efetuar transmissão de cadastro para o servidor.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteTaxador = async (id: number) => {
    let confirmOk = false;
    try {
      confirmOk = window.confirm("Deseja realmente excluir este Taxador SRE? (Ação irreversível)");
    } catch (e) {
      console.warn("window.confirm bloqueado no delete taxador:", e);
      confirmOk = true;
    }
    if (!confirmOk) return;
    try {
      const res = await fetch(`/api/admin/taxadores/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        fetchTaxadores();
      } else {
        const d = await res.json();
        alert(d.error || "Erro ao excluir Taxador SRE.");
      }
    } catch (e) {
      console.error("Erro ao excluir taxador SRE:", e);
    }
  };

  const handleToggleTaxadorStatus = async (id: number, currentStatus: string) => {
    const newStatus = currentStatus === "Ativo" ? "Inativo" : "Ativo";
    try {
      const res = await fetch(`/api/admin/taxadores/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        fetchTaxadores();
      } else {
        const d = await res.json();
        alert(d.error || "Erro ao alternar status do taxador.");
      }
    } catch (e) {
      console.error("Erro ao atualizar status do taxador:", e);
    }
  };

  const handleCreateEscolaSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessBanner(null);
    setActionLoading(true);

    const finalMunicipioSre = municipioPart.trim() && srePart.trim()
      ? `${municipioPart.trim()} - ${srePart.trim()}`
      : (municipioPart.trim() || srePart.trim() || "");

    try {
      const url = editingEscolaId ? `/api/admin/escolas/${editingEscolaId}` : "/api/admin/escolas";
      const method = editingEscolaId ? "PUT" : "POST";
      const payload: any = {
        codigo_escola: codigo,
        nome_escola: nome,
        municipio_sre: finalMunicipioSre,
        email_escola: email
      };
      if (escolaPassword) {
        payload.password = escolaPassword;
      }

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        if (editingEscolaId) {
          // just show simple message
          alert("Cadastro de Unidade Escolar atualizado com sucesso!");
        } else {
          setSuccessBanner({
            codigo: data.codigo_escola,
            nome: data.nome_escola,
            tempPass: data.senhaProvisoria
          });
        }
        
        setCodigo("");
        setNome("");
        setMunicipio("");
        setMunicipioPart("");
        setSrePart(savedTempSre ? (savedTempSre.toUpperCase().includes("SRE") ? savedTempSre : `SRE ${savedTempSre}`) : "");
        setEmail("");
        setEscolaPassword("");
        setEditingEscolaId(null);

        fetchEscolas();
      } else {
        setErrorMessage(data.error);
      }
    } catch (err) {
      setErrorMessage("Erro ao efetuar transmissão de cadastro para o servidor.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleStatus = async (id: number, currentStatus: "Ativo" | "Inativo") => {
    const newStatus = currentStatus === "Ativo" ? "Inativo" : "Ativo";
    try {
      const res = await fetch(`/api/admin/escolas/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        fetchEscolas();
      }
    } catch (e) {
      console.error("Erro ao atualizar status da escola:", e);
    }
  };

  const handleBulkCleanSchools = async (action: "hard" | "soft") => {
    let targetSre = savedTempSre || "Carangola";
    if (action === "hard") {
      // Wiping out everything globally (bypasses browser alert prompt since we have our custom WipeModal now!)
      targetSre = "all";
    } else {
      const confirmLocal = window.confirm(
        `Deseja inativar de forma lógica todas as unidades escolares vinculadas à SRE '${targetSre}'?`
      );
      if (!confirmLocal) return;
    }
    
    setActionLoading(true);
    try {
      const res = await fetch("/api/admin/bulk-delete-escolas", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ 
          action, 
          SreName: targetSre 
        })
      });
      const data = await res.json();
      if (res.ok) {
        customAlert("SUCESSO", data.message || "Remoção em lote executada com sucesso!");
        if (action === "hard") {
          setEscolas([]);
          setSresList([]);
        } else {
          fetchEscolas();
        }
      } else {
        customAlert("ERRO", data.error || "Houve um erro de processamento na exclusão em massa.");
      }
    } catch (e) {
      console.error("Erro ao limpar dados em lote:", e);
      customAlert("FALHA DE COMUNICAÇÃO", "Houve uma falha na comunicação de rede com o servidor.");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto relative">
      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO INDIVIDUAL COM JUSTIFICATIVA */}
      {schoolToDelete && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in font-mono">
          <div className="bg-white border-4 border-red-600 shadow-[8px_8px_0px_0px_rgba(220,38,38,1)] max-w-lg w-full p-6 text-[#141414] relative">
            <div className="flex items-center gap-3 border-b-2 border-red-600 pb-3 mb-4">
              <span className="w-4 h-4 bg-red-600 text-white font-bold flex items-center justify-center rounded-sm text-[10px] animate-pulse">!</span>
              <h3 className="text-sm font-black uppercase tracking-wider text-red-600">CONFIRMAR EXCLUSÃO DE UNIDADE ESCOLAR</h3>
            </div>
            
            <div className="bg-red-50 border-l-4 border-red-600 p-4 mb-5">
              <p className="text-xs font-bold text-red-700 leading-relaxed">
                Aviso: Você está prestes a deletar permanentemente a escola:
                <br />
                <span className="underline font-mono text-[13px]">{schoolToDelete.codigo_escola} - {schoolToDelete.nome_escola}</span>
              </p>
            </div>

            <p className="text-[11px] leading-relaxed text-zinc-600 mb-4">
              Esta ação executará uma deleção física (Hard Delete) da unidade escolar e de todos os seus registros vinculados no ecossistema (logins de servidores/diretores, uploads de quadros informativos e guias de ocorrências correspondentes). Esta ação é irreversível.
            </p>

            <div className="space-y-2 mb-6">
              <label className="block text-[10px] font-black uppercase tracking-wider text-zinc-700">
                Por favor, informe a justificativa ou o motivo para esta exclusão (Obrigatório):
              </label>
              <textarea
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Ex: Unidade escolar cadastrada de forma incorreta ou duplicada no sistema..."
                rows={3}
                required
                className="w-full px-3 py-2 text-xs border-2 border-zinc-300 focus:border-red-600 outline-none bg-zinc-50 text-zinc-800 transition-all placeholder:text-zinc-400"
              />
            </div>

            <div className="flex justify-end gap-2 text-[10px] uppercase font-bold tracking-wider">
              <button
                type="button"
                onClick={() => {
                  setSchoolToDelete(null);
                  setDeleteReason("");
                }}
                disabled={isDeletingSchool}
                className="px-4 py-2.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-[#141414] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDeleteSchool}
                disabled={!deleteReason.trim() || isDeletingSchool}
                className="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white border border-red-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5"
              >
                {isDeletingSchool ? "Excluindo..." : "Confirmar Exclusão Física"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO CRÍTICA DO GLOBAL BULK DELETE */}
      {showWipeModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in font-mono">
          <div className="bg-white border-4 border-red-600 shadow-[8px_8px_0px_0px_rgba(220,38,38,1)] max-w-lg w-full p-6 text-[#141414] relative">
            <div className="flex items-center gap-3 border-b-2 border-red-600 pb-3 mb-4">
              <span className="w-4 h-4 bg-red-600 text-white font-bold flex items-center justify-center rounded-sm text-[10px] animate-pulse">!</span>
              <h3 className="text-sm font-black uppercase tracking-wider text-red-600">CONFIRMAÇÃO DE EXCLUSÃO CRÍTICA (GLOBAL WIPE)</h3>
            </div>
            
            <div className="bg-red-50 border-l-4 border-red-600 p-4 mb-5">
              <p className="text-xs font-bold text-red-700 leading-relaxed">
                Atenção: Esta ação é irreversível e apagará todas as escolas e usuários vinculados do estado. Digite 'APAGAR TUDO' para confirmar.
              </p>
            </div>

            <p className="text-[11px] leading-relaxed text-zinc-600 mb-4">
              Esta ação executará uma deleção física (Hard Delete) de todas as unidades escolares do ecossistema Multi-Tenant, usuários vinculados (Diretores e Emissores), históricos de afastamento, rascunhos de guias (uploads) e dados espelhos do modo de simulação regional, reiniciando o banco de dados para um estado vazio (Empty State).
            </p>

            <div className="space-y-2 mb-6">
              <label className="block text-[10px] font-black uppercase tracking-wider text-zinc-500">
                Digite exatamente "APAGAR TUDO" no campo abaixo para habilitar a confirmação:
              </label>
              <input
                type="text"
                value={wipeConfirmInput}
                onChange={(e) => setWipeConfirmInput(e.target.value)}
                placeholder="APAGAR TUDO"
                className="w-full px-3 py-2 text-xs font-bold border-2 border-red-300 focus:border-red-600 outline-none uppercase bg-red-50/30 text-red-700 transition-all placeholder:text-red-300"
              />
            </div>

            <div className="flex justify-end gap-2 text-[10px] uppercase font-bold tracking-wider">
              <button
                type="button"
                onClick={() => {
                  setShowWipeModal(false);
                  setWipeConfirmInput("");
                }}
                disabled={actionLoading}
                className="px-4 py-2.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-[#141414] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (wipeConfirmInput === "APAGAR TUDO") {
                    setShowWipeModal(false);
                    setWipeConfirmInput("");
                    handleBulkCleanSchools("hard");
                  }
                }}
                disabled={wipeConfirmInput !== "APAGAR TUDO" || actionLoading}
                className="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white border border-red-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5"
              >
                Confirmar Deleção Absoluta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Sandbox Safe Modal Dialog */}
      {dialog.show && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in font-mono">
          <div className="bg-white border-2 border-[#141414] shadow-[4px_4px_0px_0px_#141414] max-w-md w-full p-6 text-[#141414]">
            <div className="flex items-center gap-2 border-b-2 border-[#141414] pb-3 mb-4">
              <span className={cn(
                "w-3 h-3 rounded-full",
                dialog.type === 'CONFIRM' ? "bg-amber-500 animate-pulse" : "bg-blue-600"
              )}></span>
              <h3 className="text-xs font-black uppercase tracking-wider">{dialog.title}</h3>
            </div>
            <p className="text-xs leading-relaxed text-zinc-700 whitespace-pre-line mb-6">
              {dialog.message}
            </p>
            <div className="flex justify-end gap-2 text-[10px] uppercase font-bold tracking-wider">
              {dialog.type === 'CONFIRM' ? (
                <>
                  <button
                    onClick={() => setDialog(prev => ({ ...prev, show: false }))}
                    className="px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-850 hover:text-black border border-[#141414] transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={dialog.onConfirm}
                    className="px-4 py-2 bg-red-650 hover:bg-red-700 text-white border border-[#141414] transition-colors cursor-pointer"
                  >
                    Confirmar Operação
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setDialog(prev => ({ ...prev, show: false }))}
                  className="px-5 py-2 bg-[#141414] hover:bg-zinc-800 text-white border border-[#141414] transition-colors cursor-pointer w-full text-center"
                >
                  Ok, fechar
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Crítico de Segurança - Reset do Ambiente de Testes */}
      {isResetModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in font-mono">
          <div className="bg-white border-2 border-red-650 shadow-[6px_6px_0px_0px_#991b1b] max-w-lg w-full p-6 text-[#141414]">
            <div className="flex items-center gap-2 border-b-2 border-red-650 pb-3 mb-4">
              <span className="w-3.5 h-3.5 rounded-full bg-red-600 animate-pulse"></span>
              <h3 className="text-xs font-black uppercase tracking-wider text-red-700">
                ⚠️ CONFIRMAÇÃO CRÍTICA - REINICIAR AMBIENTE DE TESTES
              </h3>
            </div>

            <div className="space-y-3 mb-5">
              <p className="text-xs font-bold text-red-900 bg-red-50 p-3 border border-red-200">
                Ação Irreversível: Você está prestes a EXCLUIR DEFINITIVAMENTE todos os dados de uploads e transações do ambiente de testes.
              </p>

              <div className="text-[11px] text-zinc-700 space-y-1.5 leading-relaxed font-sans">
                <p><strong>Itens expurgados em lote no banco de dados e servidor:</strong></p>
                <ul className="list-disc pl-5 text-[10.5px] text-zinc-600 space-y-1 font-mono">
                  <li>Uploads de QIs e Ocorrências (`EM_PREENCHIMENTO`, `AGUARDANDO_TAXACAO`, etc.).</li>
                  <li>Históricos de sub-afastamentos inseridos manualmente.</li>
                  <li>Dados extraídos das linhas de carga horária e registros consolidados.</li>
                  <li>Arquivos brutos de Requerimentos enviados via fluxo pass-through.</li>
                  <li>Todas as tabelas do Módulo Guia de Faltas e backups de retenção.</li>
                  <li>Todos os arquivos PDFs físicos armazenados no servidor.</li>
                </ul>

                <p className="pt-2 font-mono text-[10.5px] text-emerald-800 bg-emerald-50 p-2 border border-emerald-200">
                  <strong>✓ Estrutura SaaS Preservada (NÃO Deletada):</strong><br/>
                  • SREs Cadastradas (ex: SRE Carangola)<br/>
                  • Unidades Escolares Oficiais<br/>
                  • Usuários Legítimos (Fernando Nunes, Administradores, Diretores, Emissores, Taxadores)
                </p>
              </div>

              <div className="pt-3 border-t border-zinc-200">
                <label className="block text-[10.5px] font-bold uppercase text-zinc-800 mb-1 font-mono">
                  Para confirmar, digite exatamente a frase de segurança abaixo:
                </label>
                <div className="bg-zinc-100 p-2 text-center font-mono font-black text-red-700 text-xs border border-zinc-300 select-all mb-2">
                  RESETAR UPLOADS 2026
                </div>

                <input
                  type="text"
                  value={resetPassphraseInput}
                  onChange={(e) => {
                    setResetPassphraseInput(e.target.value);
                    setResetError("");
                  }}
                  placeholder="Digite 'RESETAR UPLOADS 2026'"
                  className="w-full text-xs font-mono p-2.5 border-2 border-[#141414] focus:outline-none focus:border-red-600 uppercase bg-white"
                />

                {resetError && (
                  <p className="text-[11px] font-mono font-bold text-red-650 bg-red-50 p-2 mt-2 border border-red-300">
                    ⚠️ {resetError}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 text-[10px] font-mono uppercase font-bold tracking-wider pt-2 border-t border-zinc-200">
              <button
                type="button"
                onClick={() => {
                  setIsResetModalOpen(false);
                  setResetPassphraseInput("");
                  setResetError("");
                }}
                disabled={isResetting}
                className="px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-850 border border-[#141414] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={executeResetAllTests}
                disabled={resetPassphraseInput.trim() !== "RESETAR UPLOADS 2026" || isResetting}
                className={cn(
                  "px-5 py-2 text-white border border-[#141414] transition-all font-black flex items-center gap-1.5",
                  resetPassphraseInput.trim() === "RESETAR UPLOADS 2026" && !isResetting
                    ? "bg-red-650 hover:bg-red-700 shadow-sm cursor-pointer"
                    : "bg-zinc-400 opacity-60 cursor-not-allowed"
                )}
              >
                {isResetting ? "EXPURGANDO AMBIENTE..." : "CONFIRMAR RESET TOTAL DE UPLOADS"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* COCKPIT HEADER BAR */}
      <div className="bg-white border-2 border-[#141414] p-5 shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="bg-[#141414] text-white text-[9px] font-mono tracking-widest uppercase py-0.5 px-2 font-black leading-none">PAINEL ADMINISTRATIVO CENTRAL (COCKPIT)</span>
          </div>
          <h2 className="text-xl font-mono font-black tracking-tight text-[#141414] uppercase">ADMINISTRAÇÃO, GESTÃO E AUDITORIA GLOBAL</h2>
          <p className="text-xs text-stone-500 max-w-xl font-sans">
            Ambiente unificado para cadastro de unidades escolares, gerenciamento de SREs (superintendências) e perfis taxadores, auditoria de segurança estrita em tempo real, download de backups de conformidade sistêmica (90 dias) e parametrização temporal.
          </p>
        </div>

        {/* ACTIVE FLOW SELECTOR */}
        <div className="flex flex-col gap-1.5 font-mono w-full md:w-auto shrink-0 bg-[#F8F9FA] border border-black/10 p-2.5 rounded-sm">
          <span className="text-[9px] uppercase font-bold text-stone-500">Módulo Ativo sob Visão:</span>
          <div className="flex border border-[#141414] rounded-sm overflow-hidden text-[10px] font-bold shadow-xs bg-white">
            <button
              onClick={() => setActiveFlowType("QI")}
              className={cn(
                "px-3.5 py-1.5 cursor-pointer transition-colors uppercase tracking-wider border-none focus:outline-none",
                activeFlowType === "QI" ? "bg-[#141414] text-white" : "bg-white hover:bg-stone-50 text-stone-600"
              )}
            >
              Guia de QI
            </button>
            <button
              onClick={() => setActiveFlowType("OCORRENCIA")}
              className={cn(
                "px-3.5 py-1.5 cursor-pointer transition-colors uppercase tracking-wider border-l border-[#141414] focus:outline-none",
                activeFlowType === "OCORRENCIA" ? "bg-[#141414] text-white" : "bg-white hover:bg-stone-50 text-stone-600"
              )}
            >
              Ocorrência
            </button>
          </div>
        </div>
      </div>

      {/* MENU EM CASCATA DINÂMICA (PAINEL ADMINISTRATIVO COCKPIT) */}
      <div className="space-y-2">
        {/* LINHA PRINCIPAL: BOTÕES MESTRES CENTRAIS EM FORMATO DE PÍLULA */}
        <div className={cn(
          "grid grid-cols-1 gap-3 bg-[#F8F9FA] p-3 rounded-2xl border-2 border-[#141414] shadow-[3px_3px_0px_0px_rgba(20,20,20,1)]",
          hasAdminSreAccess ? "md:grid-cols-4" : "md:grid-cols-3"
        )}>
          {/* Mestre 1: Gestão de Estrutura Escolar */}
          <button
            type="button"
            onClick={() => setExpandedCategory(prev => prev === 'ESTRUTURA' ? null : 'ESTRUTURA')}
            className={cn(
              "py-3 px-4 rounded-full font-sans text-xs font-bold transition-all duration-200 flex items-center justify-between gap-2 cursor-pointer border shadow-2xs active:scale-95",
              expandedCategory === 'ESTRUTURA' || ['MANAGEMENT', 'CREATE'].includes(activeTab)
                ? "bg-[#141414] text-white border-[#141414] shadow-md ring-2 ring-stone-900/20"
                : "bg-white hover:bg-stone-50 text-stone-800 border-stone-300"
            )}
          >
            <div className="flex items-center gap-2 truncate">
              <span className="text-base">🏛️</span>
              <span className="truncate">1. Gestão de Estrutura Escolar</span>
            </div>
            <ChevronDown
              size={16}
              className={cn(
                "shrink-0 transition-transform duration-300",
                expandedCategory === 'ESTRUTURA' ? "rotate-180 text-blue-400" : "text-stone-400"
              )}
            />
          </button>

          {/* Mestre 2: Controle de Equipe e Perfis */}
          <button
            type="button"
            onClick={() => setExpandedCategory(prev => prev === 'EQUIPE' ? null : 'EQUIPE')}
            className={cn(
              "py-3 px-4 rounded-full font-sans text-xs font-bold transition-all duration-200 flex items-center justify-between gap-2 cursor-pointer border shadow-2xs active:scale-95",
              expandedCategory === 'EQUIPE' || ['TAXADORES', 'DIRECTORS', 'SRES'].includes(activeTab)
                ? "bg-[#141414] text-white border-[#141414] shadow-md ring-2 ring-stone-900/20"
                : "bg-white hover:bg-stone-50 text-stone-800 border-stone-300"
            )}
          >
            <div className="flex items-center gap-2 truncate">
              <span className="text-base">👥</span>
              <span className="truncate">2. Controle de Equipe e Perfis</span>
            </div>
            <ChevronDown
              size={16}
              className={cn(
                "shrink-0 transition-transform duration-300",
                expandedCategory === 'EQUIPE' ? "rotate-180 text-blue-400" : "text-stone-400"
              )}
            />
          </button>

          {/* Mestre 3: Diretrizes, Prazos e Parâmetros */}
          <button
            type="button"
            onClick={() => setExpandedCategory(prev => prev === 'DIRETRIZES' ? null : 'DIRETRIZES')}
            className={cn(
              "py-3 px-4 rounded-full font-sans text-xs font-bold transition-all duration-200 flex items-center justify-between gap-2 cursor-pointer border shadow-2xs active:scale-95",
              expandedCategory === 'DIRETRIZES' || ['AUDIT', 'RETENTION', 'RELEASE', 'MATRIZES'].includes(activeTab)
                ? "bg-[#141414] text-white border-[#141414] shadow-md ring-2 ring-stone-900/20"
                : "bg-white hover:bg-stone-50 text-stone-800 border-stone-300"
            )}
          >
            <div className="flex items-center gap-2 truncate">
              <span className="text-base">⚙️</span>
              <span className="truncate">3. Diretrizes e Parâmetros</span>
            </div>
            <ChevronDown
              size={16}
              className={cn(
                "shrink-0 transition-transform duration-300",
                expandedCategory === 'DIRETRIZES' ? "rotate-180 text-blue-400" : "text-stone-400"
              )}
            />
          </button>

          {/* Mestre 4: Relatórios e Auditoria Cadastral de Regionais (EXCLUSIVO ADMIN_SRE) */}
          {hasAdminSreAccess && (
            <button
              type="button"
              id="admin-reports-tab-btn"
              onClick={() => {
                setExpandedCategory('RELATORIOS');
                setActiveTab('REGIONAL_REPORTS');
              }}
              className={cn(
                "py-3 px-4 rounded-full font-sans text-xs font-bold transition-all duration-200 flex items-center justify-between gap-2 cursor-pointer border shadow-2xs active:scale-95",
                expandedCategory === 'RELATORIOS' || activeTab === 'REGIONAL_REPORTS'
                  ? "bg-blue-900 text-white border-blue-950 shadow-md ring-2 ring-blue-800/40 font-extrabold"
                  : "bg-blue-50/90 hover:bg-blue-100 text-blue-950 border-blue-300 font-bold"
              )}
            >
              <div className="flex items-center gap-2 truncate">
                <span className="text-base">📊</span>
                <span className="truncate">4. Relatórios e Auditoria SREs</span>
              </div>
              <ChevronDown
                size={16}
                className={cn(
                  "shrink-0 transition-transform duration-300",
                  expandedCategory === 'RELATORIOS' ? "rotate-180 text-blue-200" : "text-blue-600"
                )}
              />
            </button>
          )}
        </div>

        {/* BARRA SECUNDÁRIA EXPANSÍVEL EM CASCATA (ACCORDION SLIDE-DOWN) */}
        <AnimatePresence>
          {expandedCategory && (
            <motion.div
              key={expandedCategory}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="bg-[#F8F9FA] border-2 border-[#141414] p-3 rounded-2xl shadow-sm flex flex-wrap items-center gap-2.5">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-500 mr-1 flex items-center gap-1.5 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></span>
                  Sub-Aba Ativa:
                </span>

                {/* ESTRUTURA Sub-options */}
                {expandedCategory === 'ESTRUTURA' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveTab('MANAGEMENT')}
                      className={cn(
                        "px-4 py-2 rounded-full text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer border shadow-2xs active:scale-95",
                        activeTab === 'MANAGEMENT'
                          ? "bg-[#141414] text-white border-[#141414] shadow-xs scale-[1.02]"
                          : "bg-white hover:bg-stone-100 text-stone-800 border-stone-300/80"
                      )}
                    >
                      <Building size={14} className={activeTab === 'MANAGEMENT' ? "text-blue-400" : "text-stone-500"} />
                      <span>Gestão de Unidades Escolares</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('CREATE')}
                      className={cn(
                        "px-4 py-2 rounded-full text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer border shadow-2xs active:scale-95",
                        activeTab === 'CREATE'
                          ? "bg-[#141414] text-white border-[#141414] shadow-xs scale-[1.02]"
                          : "bg-white hover:bg-stone-100 text-stone-800 border-stone-300/80"
                      )}
                    >
                      <Plus size={14} className={activeTab === 'CREATE' ? "text-emerald-400" : "text-stone-500"} />
                      <span>Cadastrar Uni. de Ensino</span>
                    </button>

                    {hasAdminSreAccess && (
                      <button
                        type="button"
                        id="admin-sres-tab-btn-estrutura"
                        onClick={() => setActiveTab('SRES')}
                        className={cn(
                          "px-4 py-2 rounded-full text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer border shadow-2xs active:scale-95",
                          activeTab === 'SRES'
                            ? "bg-amber-600 text-white border-amber-700 shadow-xs font-black scale-[1.02]"
                            : "bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200"
                        )}
                      >
                        <Shield size={14} className={activeTab === 'SRES' ? "text-white" : "text-amber-600 animate-pulse"} />
                        <span>Gerenciar SREs (Provisionamento)</span>
                      </button>
                    )}
                  </>
                )}

                {/* EQUIPE Sub-options */}
                {expandedCategory === 'EQUIPE' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveTab('TAXADORES')}
                      className={cn(
                        "px-4 py-2 rounded-full text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer border shadow-2xs active:scale-95",
                        activeTab === 'TAXADORES'
                          ? "bg-[#141414] text-white border-[#141414] shadow-xs scale-[1.02]"
                          : "bg-white hover:bg-stone-100 text-stone-800 border-stone-300/80"
                      )}
                    >
                      <Plus size={14} className={activeTab === 'TAXADORES' ? "text-emerald-400" : "text-stone-500"} />
                      <span>Cadastrar Taxador SRE</span>
                    </button>

                    <button
                      type="button"
                      id="admin-directors-tab-btn"
                      onClick={() => setActiveTab('DIRECTORS')}
                      className={cn(
                        "px-4 py-2 rounded-full text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer border shadow-2xs active:scale-95",
                        activeTab === 'DIRECTORS'
                          ? "bg-[#141414] text-white border-[#141414] shadow-xs scale-[1.02]"
                          : "bg-white hover:bg-stone-100 text-stone-800 border-stone-300/80"
                      )}
                    >
                      <UserCheck size={14} className={activeTab === 'DIRECTORS' ? "text-indigo-400" : "text-stone-500"} />
                      <span>Gerenciar e Cadastrar Diretores</span>
                    </button>

                    {hasAdminSreAccess && (
                      <button
                        type="button"
                        id="admin-sres-tab-btn"
                        onClick={() => setActiveTab('SRES')}
                        className={cn(
                          "px-4 py-2 rounded-full text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer border shadow-2xs active:scale-95",
                          activeTab === 'SRES'
                            ? "bg-amber-600 text-white border-amber-700 shadow-xs font-black scale-[1.02]"
                            : "bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200"
                        )}
                      >
                        <Shield size={14} className={activeTab === 'SRES' ? "text-white" : "text-amber-600 animate-pulse"} />
                        <span>Gerenciar SREs</span>
                      </button>
                    )}
                  </>
                )}

                {/* DIRETRIZES Sub-options */}
                {expandedCategory === 'DIRETRIZES' && (
                  <>
                    {hasAdminSreAccess && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('AUDIT');
                          fetchAuditLogs();
                        }}
                        className={cn(
                          "px-4 py-2 rounded-full text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer border shadow-2xs active:scale-95",
                          activeTab === 'AUDIT'
                            ? "bg-[#141414] text-white border-[#141414] shadow-xs scale-[1.02]"
                            : "bg-white hover:bg-stone-100 text-stone-800 border-stone-300/80"
                        )}
                      >
                        <Shield size={14} className={activeTab === 'AUDIT' ? "text-amber-400" : "text-stone-500"} />
                        <span>Segurança e Taxação Geral</span>
                      </button>
                    )}

                    {hasAdminSreAccess && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('RELEASE')}
                        className={cn(
                          "px-4 py-2 rounded-full text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer border shadow-2xs active:scale-95",
                          activeTab === 'RELEASE'
                            ? "bg-[#141414] text-white border-[#141414] shadow-xs scale-[1.02]"
                            : "bg-white hover:bg-stone-100 text-stone-800 border-stone-300/80"
                        )}
                      >
                        <Clock size={14} className={activeTab === 'RELEASE' ? "text-blue-400" : "text-stone-500"} />
                        <span>Liberar/Encerrar Prazos</span>
                      </button>
                    )}

                    {hasAdminSreAccess && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('RETENTION')}
                        className={cn(
                          "px-4 py-2 rounded-full text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer border shadow-2xs active:scale-95",
                          activeTab === 'RETENTION'
                            ? "bg-[#141414] text-white border-[#141414] shadow-xs scale-[1.02]"
                            : "bg-white hover:bg-stone-100 text-stone-800 border-stone-300/80"
                        )}
                      >
                        <Database size={14} className={activeTab === 'RETENTION' ? "text-purple-400" : "text-stone-500"} />
                        <span>Regras de Retenção (90 dias)</span>
                      </button>
                    )}

                    {hasAdminSreAccess && (
                      <button
                        type="button"
                        id="admin-matrizes-tab-btn"
                        onClick={() => setActiveTab('MATRIZES')}
                        className={cn(
                          "px-4 py-2 rounded-full text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer border shadow-2xs active:scale-95",
                          activeTab === 'MATRIZES'
                            ? "bg-blue-600 text-white border-blue-700 shadow-xs font-black scale-[1.02]"
                            : "bg-blue-50 hover:bg-blue-100 text-blue-900 border-blue-200"
                        )}
                      >
                        <Database size={14} className={activeTab === 'MATRIZES' ? "text-white" : "text-blue-600"} />
                        <span>Central de Matrizes Globais (.xlsx)</span>
                      </button>
                    )}
                  </>
                )}

                {/* RELATORIOS Sub-options (Exclusivo ADMIN_SRE) */}
                {expandedCategory === 'RELATORIOS' && hasAdminSreAccess && (
                  <button
                    type="button"
                    id="sub-tab-regional-reports"
                    onClick={() => setActiveTab('REGIONAL_REPORTS')}
                    className={cn(
                      "px-4 py-2 rounded-full text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer border shadow-2xs active:scale-95",
                      activeTab === 'REGIONAL_REPORTS'
                        ? "bg-blue-900 text-white border-blue-950 shadow-xs font-black scale-[1.02]"
                        : "bg-blue-50 hover:bg-blue-100 text-blue-950 border-blue-300"
                    )}
                  >
                    <Activity size={14} className={activeTab === 'REGIONAL_REPORTS' ? "text-white" : "text-blue-700 animate-pulse"} />
                    <span>📊 Relatórios e Auditoria Cadastral de Regionais</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'MANAGEMENT' && (
          <motion.div 
            key="management"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="bg-white border border-[#141414] shadow-sm overflow-hidden"
          >
            <div className="p-4 border-b border-[#141414] flex flex-wrap gap-4 justify-between items-center bg-[#F8F9FA]">
              <div>
                <h3 className="text-xs font-mono font-bold uppercase italic text-gray-800">UNIDADES CADASTRADAS (MULTI-TENANCY)</h3>
                <p className="text-[10px] text-gray-500 font-mono mt-0.5">Visão de {t('label_sigla')} e Taxação do Estado</p>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <a 
                  href={`${apiBase}/admin/relatorio?token=${token}`}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-[#141414] hover:bg-black text-white font-bold py-2.5 px-4 text-xs uppercase font-mono rounded flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Printer size={13} /> GERAR RELATÓRIO PDF
                </a>
              </div>
            </div>

            {/* Grid G-Guia.IA - Indicadores Globais do Estado */}
            <div className="p-6 border-b border-[#141414] bg-white">
              <ConectaRhStatusGrid
                customCounts={{
                  aprovadas: totalAprovadas,
                  reprovadas: totalReprovadas,
                  emPreenchimento: totalPendentes,
                  concluidas: totalAprovadas
                }}
                title="Consolidação Estadual de Guias (G-Guia.IA)"
                subtitle="Visão estatística analítica em tempo real de todas as superintendências e escolas"
                flowType={chartFlowFilter === "QI" ? "QI" : chartFlowFilter === "OCORRENCIA" ? "OCORRENCIA" : "QI"}
              />
            </div>

            {/* PAINEL DE VISUALIZAÇÃO DE DADOS (RECHARTS) */}
            <div className="p-6 border-b border-[#141414] bg-[#FCFDFD]">
              <div className="flex flex-col lg:flex-row gap-6 justify-between items-stretch">
                
                {/* Lado Esquerdo: Controles & KPIs */}
                <div className="w-full lg:w-1/3 flex flex-col justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#1A73E8] text-white text-[9px] font-mono font-bold tracking-wider uppercase mb-2 rounded shadow-2xs">
                      <BarChart3 size={10} /> Estatísticas de Processamento
                    </span>
                    <h4 className="text-sm font-sans font-bold text-neutral-800 tracking-tight">Estatísticas das Unidades Escolares</h4>
                    <p className="text-xs text-neutral-500 mt-1">
                      Acompanhamento em tempo real do processamento de guias e fluxos de validação.
                    </p>
                  </div>

                  {/* Filtros rápidos do gráfico */}
                  <div className="space-y-3 bg-white p-4 border border-[#E0E4EC] shadow-xs rounded-lg">
                    <div className="space-y-1">
                      <label className="block text-[10px] font-mono font-bold uppercase text-neutral-500">Filtrar por Fluxo</label>
                      <select
                        value={chartFlowFilter}
                        onChange={(e: any) => setChartFlowFilter(e.target.value)}
                        className="w-full text-xs font-mono border border-neutral-300 rounded p-1.5 bg-white text-neutral-800 focus:outline-none focus:border-[#1A73E8] cursor-pointer font-bold"
                      >
                        <option value="QI">📋 Quadros Informativos (QI)</option>
                        <option value="OCORRENCIA">⚠️ Ocorrências</option>
                        <option value="CONSOLIDADO">✨ Visão Consolidada (Geral)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[10px] font-mono font-bold uppercase text-neutral-500">Pesquisar Escola</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={chartSearch}
                          onChange={(e) => setChartSearch(e.target.value)}
                          placeholder="Buscar código, nome ou SRE..."
                          className="w-full text-xs border border-neutral-300 rounded pl-7 pr-2 py-1.5 bg-white text-neutral-800 focus:outline-none focus:border-[#1A73E8] font-medium"
                        />
                        <Search size={11} className="absolute left-2.5 top-2.5 text-neutral-400" />
                      </div>
                    </div>
                  </div>

                  {/* KPIs rápidas baseadas no filtro */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-[#E6F4EA] border border-[#CEEAD6] p-2.5 text-center rounded-lg shadow-2xs">
                      <div className="text-[9px] font-mono font-bold text-[#137333] uppercase">Aprovadas</div>
                      <div className="text-base font-bold font-mono text-[#137333] mt-0.5">{totalAprovadas}</div>
                    </div>
                    <div className="bg-[#FCE8E6] border border-[#FAD2CF] p-2.5 text-center rounded-lg shadow-2xs">
                      <div className="text-[9px] font-mono font-bold text-[#D93025] uppercase">Reprovadas</div>
                      <div className="text-base font-bold font-mono text-[#D93025] mt-0.5">{totalReprovadas}</div>
                    </div>
                    <div className="bg-[#FEF7E0] border border-[#FEEFC3] p-2.5 text-center rounded-lg shadow-2xs">
                      <div className="text-[9px] font-mono font-bold text-[#E08838] uppercase">Pendente</div>
                      <div className="text-base font-bold font-mono text-[#E08838] mt-0.5">{totalPendentes}</div>
                    </div>
                  </div>
                </div>

                {/* Lado Direito: Gráfico de Barras Recharts */}
                <div className="w-full lg:w-2/3 min-h-[280px] bg-white border border-[#E0E4EC] p-4 flex flex-col justify-between shadow-xs rounded-lg">
                  <div className="flex justify-between items-center border-b border-black/5 pb-2 mb-2">
                    <span className="text-[10px] font-mono font-bold text-neutral-600 uppercase">
                      Mostrando as {Math.min(15, filteredStats.length)} primeiras escolas filtradas
                    </span>
                    <span className="text-[10px] font-mono bg-[#E8F0FE] text-[#1A73E8] px-2 py-0.5 rounded font-bold border border-[#D2E3FC]">
                      {filteredStats.length} Escolas Totais
                    </span>
                  </div>

                  {chartData.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-neutral-400">
                      <p className="text-xs font-mono">Nenhum dado estatístico correspondente aos filtros aplicados.</p>
                    </div>
                  ) : (
                    <div className="w-full h-[240px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={chartData}
                          margin={{ top: 10, right: 10, left: -25, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                          <XAxis 
                            dataKey="name" 
                            stroke="#888888" 
                            fontSize={9} 
                            tickLine={false} 
                            axisLine={false}
                          />
                          <YAxis 
                            stroke="#888888" 
                            fontSize={9} 
                            tickLine={false} 
                            axisLine={false}
                            allowDecimals={false}
                          />
                          <Tooltip content={<CustomTooltip />} />
                          <Legend 
                            verticalAlign="top" 
                            height={32}
                            iconSize={8}
                            iconType="circle"
                            wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace' }}
                          />
                          <Bar dataKey="Aprovadas" fill="#137333" radius={[2, 2, 0, 0]} />
                          <Bar dataKey="Reprovadas" fill="#D93025" radius={[2, 2, 0, 0]} />
                          <Bar dataKey="Pendentes" fill="#E08838" radius={[2, 2, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-white border-b border-[#141414] font-mono text-xs">
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60">Código</th>
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60">Nome da Unidade Escolar</th>
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60">SRE / Município</th>
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60">E-mail Cadastrado</th>
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60 text-center">{t('label_sigla')} Concluídas</th>
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60 text-center">Situação (Acesso)</th>
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {escolas.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-xs opacity-65 font-mono">
                        Nenhuma escola cadastrada no banco de dados.
                      </td>
                    </tr>
                  ) : (
                    escolas.map(esc => (
                      <tr key={esc.id_escola} className="border-b border-black/5 hover:bg-gray-50 transition-colors text-xs">
                        <td className="p-4 font-mono font-bold text-slate-800">{esc.codigo_escola}</td>
                        <td className="p-4 font-medium">{esc.nome_escola}</td>
                        <td className="p-4 text-gray-600">{esc.municipio_sre}</td>
                        <td className="p-4 font-mono text-gray-500 text-[11px]">{esc.email_escola}</td>
                        <td className="p-4 text-center">
                          <span className="px-2 py-0.5 bg-gray-100 rounded-full font-mono font-bold text-slate-800">
                            {esc.total_qis}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[9px] font-mono font-bold border uppercase",
                            esc.status === "Ativo" ? "bg-emerald-100 text-emerald-800 border-emerald-200" : "bg-red-100 text-red-800 border-red-200"
                          )}>
                            {esc.status}
                          </span>
                        </td>
                        <td className="p-4 text-right whitespace-nowrap">
                          <button
                            onClick={() => {
                              setEditingEscolaId(esc.id_escola);
                              setCodigo(esc.codigo_escola);
                              setNome(esc.nome_escola);
                              const fullMuniSre = esc.municipio_sre || "";
                              setMunicipio(fullMuniSre);
                              const idx = fullMuniSre.indexOf(" - ");
                              if (idx !== -1) {
                                setMunicipioPart(fullMuniSre.substring(0, idx));
                                setSrePart(fullMuniSre.substring(idx + 3));
                              } else {
                                if (fullMuniSre.toUpperCase().includes("SRE")) {
                                  setSrePart(fullMuniSre);
                                  setMunicipioPart("");
                                } else {
                                  setMunicipioPart(fullMuniSre);
                                  setSrePart("");
                                }
                              }
                              setEmail(esc.email_escola);
                              setEscolaPassword(""); 
                              setErrorMessage("");
                              setSuccessBanner(null);
                              setActiveTab('CREATE');
                            }}
                            className="text-[10px] font-mono font-bold p-1 md:px-2 px-2.5 rounded inline-flex items-center gap-1 transition-colors cursor-pointer border bg-amber-50 border-amber-300 hover:bg-amber-100 text-amber-900 mr-1.5"
                          >
                            EDITAR
                          </button>
                          <button
                            onClick={() => handleToggleStatus(esc.id_escola, esc.status)}
                            className={cn(
                              "text-[10px] font-mono font-bold p-1 md:px-2.5 px-2.5 rounded  inline-flex items-center gap-1 transition-colors cursor-pointer border",
                              esc.status === "Ativo" 
                                ? "bg-red-50 border-red-300 hover:bg-red-100 text-red-700" 
                                : "bg-emerald-50 border-emerald-300 hover:bg-emerald-100 text-emerald-700"
                            )}
                          >
                            {esc.status === "Ativo" ? "DESATIVAR" : "ATIVAR"}
                          </button>
                          <button
                            onClick={() => {
                              setSchoolToDelete(esc);
                              setDeleteReason("");
                            }}
                            className="text-[10px] font-mono font-bold p-1 md:px-2 px-2.5 rounded inline-flex items-center gap-1 transition-colors cursor-pointer border bg-rose-50 border-rose-300 hover:bg-rose-100 text-rose-700 ml-1.5"
                          >
                            EXCLUIR
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            
            <div className="bg-[#fcfdfd] p-3.5 border-t border-black/15 flex justify-between items-center text-[10px] font-mono uppercase text-slate-500 font-bold">
              <span>Isolamento Lógico: ATIVADO</span>
              <span>Total de Escolas Ativas: {escolas.filter(e => e.status === 'Ativo').length}</span>
            </div>
          </motion.div>
        )}

        {activeTab === 'CREATE' && (
          <motion.div 
            key="create"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            <div className="md:col-span-2 bg-white border border-[#141414] shadow-sm p-6">
              <h3 className="text-xs font-mono font-bold uppercase border-b border-[#141414] pb-4 mb-6 flex justify-between items-center">
                <span className="flex items-center gap-2">
                  <Plus size={14} /> {editingEscolaId ? "EDITAR UNIDADE ESCOLAR" : "CADASTRAR NOVA UNIDADE ESCOLAR"}
                </span>
                {editingEscolaId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEscolaId(null);
                      setCodigo("");
                      setNome("");
                      setMunicipio(savedTempSre || "");
                      setMunicipioPart("");
                      setSrePart(savedTempSre ? (savedTempSre.toUpperCase().includes("SRE") ? savedTempSre : `SRE ${savedTempSre}`) : "");
                      setEmail("");
                      setEscolaPassword("");
                    }}
                    className="text-[9px] bg-neutral-200 hover:bg-neutral-300 text-neutral-800 font-mono px-2 py-1 uppercase rounded cursor-pointer"
                  >
                    Novo Cadastro
                  </button>
                )}
              </h3>

              <form onSubmit={handleCreateEscolaSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[9px] font-mono uppercase mb-1 opacity-60">Código da Escola (Chave Única)</label>
                    <input 
                      type="text"
                      value={codigo}
                      onChange={e => setCodigo(e.target.value)}
                      className="w-full bg-white border border-[#141414] p-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#141414]"
                      placeholder="Ex: 5097012"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-mono uppercase mb-1 opacity-60 font-bold text-gray-700">E-mail Oficial (Login)</label>
                    <input 
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className="w-full bg-white border border-[#141414] p-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#141414]"
                      placeholder="exemplo@educacao.mg.gov.br"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[9px] font-mono uppercase mb-1 opacity-60">Nome Completo da Unidade</label>
                  <input 
                    type="text"
                    value={nome}
                    onChange={e => setNome(e.target.value)}
                    className="w-full bg-white border border-[#141414] p-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#141414]"
                    placeholder="Ex: E.E. Emília Esteves Marques"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[9px] font-mono uppercase mb-1 opacity-60">
                      Município de Abrangência
                    </label>
                    <input 
                      type="text"
                      value={municipioPart}
                      onChange={e => setMunicipioPart(e.target.value)}
                      className="w-full bg-white border border-[#141414] p-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#141414]"
                      placeholder="Ex: Faria Lemos"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-mono uppercase mb-1 opacity-60">
                      SRE de Abrangência {savedTempSre && "(Pré-selecionado)"}
                    </label>
                    <input 
                      type="text"
                      value={srePart}
                      onChange={e => setSrePart(e.target.value)}
                      className="w-full disabled:bg-stone-100 bg-white border border-[#141414] p-3 font-mono text-sm focus:outline-none disabled:opacity-75 focus:ring-2 focus:ring-[#141414]"
                      placeholder="Ex: SRE Carangola"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-mono uppercase mb-1 opacity-60">
                      {editingEscolaId ? "Senha (Em branco para manter)" : "Senha (Opcional - Provisória Gerada)"}
                    </label>
                    <input 
                      type="password"
                      value={escolaPassword}
                      onChange={e => setEscolaPassword(e.target.value)}
                      className="w-full bg-white border border-[#141414] p-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#141414]"
                      placeholder={editingEscolaId ? "Sem alteração" : "Define uma senha própria de acesso"}
                    />
                  </div>
                </div>

                {errorMessage && (
                  <div className="bg-red-50 border border-red-200 p-3 text-red-700 text-xs font-mono font-bold">
                    ⚠️ {errorMessage}
                  </div>
                )}

                <button 
                  type="submit"
                  disabled={actionLoading}
                  className="bg-[#141414] text-white py-3 px-6 font-bold uppercase tracking-widest text-xs hover:bg-black transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading ? "PROCESSANDO CADASTRO..." : (editingEscolaId ? "SALVAR ALTERAÇÕES DA ESCOLA" : "CADASTRAR ESCOLA")}
                </button>
              </form>
            </div>

            <div className="bg-white border border-[#141414] p-6 shadow-sm flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-mono font-bold uppercase pb-3 border-b border-[#141414]/10 mb-4 flex items-center gap-1.5 text-slate-800">
                  <Key size={14} /> PROCESSAMENTO DE SEGURANÇA
                </h4>
                <p className="text-[11px] text-gray-500 leading-relaxed font-mono">
                  Ao cadastrar uma escola, o sistema gera dinamicamente uma credencial criptografada provisória (8 caracteres alfanuméricos com alternância de caixa).
                </p>
                <p className="text-[11px] text-gray-500 leading-relaxed font-mono mt-3">
                  Quando a escola realizar o seu primeiro acesso, o sistema exigirá de forma <strong>mandatória</strong> o cadastramento de uma senha própria por e-mail para validar a sua assinatura.
                </p>
              </div>

              <AnimatePresence>
                {successBanner && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-amber-50 border-2 border-amber-400 p-4 mt-6 text-slate-900 shadow-md font-mono rounded"
                  >
                    <div className="text-amber-800 text-xs font-bold uppercase flex items-center gap-1">
                      <CheckCircle size={15} /> CREDENCIAL CRIADA!
                    </div>
                    
                    <div className="text-[10px] mt-2 opacity-80 uppercase font-mono">
                      Unidade: <strong>{successBanner.nome}</strong>
                    </div>

                    <div className="text-[10px] mt-1 opacity-80 uppercase font-mono border-b border-amber-300 pb-2">
                      Código: <strong>{successBanner.codigo}</strong>
                    </div>

                    <div className="mt-3">
                      <div className="text-[9px] text-gray-500 uppercase">Senha Provisória de Acesso:</div>
                      <div className="text-lg font-bold tracking-widest text-slate-900 bg-white p-2.5 border border-amber-300 select-all select-text text-center mt-1 font-mono">
                        {successBanner.tempPass}
                      </div>
                    </div>

                    <p className="text-[8px] text-amber-850 uppercase mt-3">
                      ⚠️ Entregue esta chave para os gestores escolares para possibilitar o primeiro login.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {activeTab === 'TAXADORES' && (
          <motion.div 
            key="taxadores"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-6"
          >
            {/* Form de Cadastro */}
            <div className="lg:col-span-2 bg-white border border-[#141414] shadow-sm p-6">
              <h3 className="text-xs font-mono font-bold uppercase border-b border-[#141414] pb-4 mb-6 flex justify-between items-center">
                <span className="flex items-center gap-2">
                  <Plus size={14} /> {editingTaxadorId ? "EDITAR TAXADOR SRE" : "CADASTRAR NOVO TAXADOR SRE"}
                </span>
                {editingTaxadorId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTaxadorId(null);
                      setTaxadorNome("");
                      setTaxadorUsername("");
                      setTaxadorMunicipio(savedTempSre || "");
                      setTaxadorPassword("");
                    }}
                    className="text-[9px] bg-neutral-200 hover:bg-neutral-300 text-neutral-800 font-mono px-2 py-1 uppercase rounded cursor-pointer"
                  >
                    Novo Cadastro
                  </button>
                )}
              </h3>

              <form onSubmit={handleCreateTaxadorSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[9px] font-mono uppercase mb-1 opacity-60 font-bold text-gray-700">Nome do Taxador</label>
                    <input 
                      type="text"
                      value={taxadorNome}
                      onChange={e => setTaxadorNome(e.target.value)}
                      className="w-full bg-white border border-[#141414] p-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#141414]"
                      placeholder="Ex: Marcus Aurelius"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-mono uppercase mb-1 opacity-60 font-bold text-gray-700">E-mail Institucional (Login)</label>
                    <input 
                      type="email"
                      value={taxadorUsername}
                      onChange={e => setTaxadorUsername(e.target.value)}
                      className="w-full bg-white border border-[#141414] p-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#141414]"
                      placeholder="exemplo@educacao.mg.gov.br"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[9px] font-mono uppercase mb-1 opacity-60 font-bold text-gray-700">
                      SRE / Município de Responsabilidade {savedTempSre && "(Pré-selecionado)"}
                    </label>
                    <input 
                      type="text"
                      list="taxadores-municipios-list"
                      value={taxadorMunicipio}
                      onChange={e => setTaxadorMunicipio(e.target.value)}
                      className="w-full bg-[#fbfbfa] border border-[#141414] p-3 font-mono text-sm focus:outline-none disabled:opacity-75 focus:ring-2 focus:ring-[#141414]"
                      placeholder="Ex: Carangola - SRE Carangola"
                      required
                    />
                    <datalist id="taxadores-municipios-list">
                      {Array.from(new Set(escolas.map(e => e.municipio_sre).filter(Boolean))).map(m => (
                        <option key={m} value={m} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-[9px] font-mono uppercase mb-1 opacity-60 font-bold text-gray-700">
                      {editingTaxadorId ? "Senha (Em branco para manter)" : "Senha (Opcional - Senha Provisória Gerada por Padrão)"}
                    </label>
                    <input 
                      type="password"
                      value={taxadorPassword}
                      onChange={e => setTaxadorPassword(e.target.value)}
                      className="w-full bg-white border border-[#141414] p-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#141414]"
                      placeholder={editingTaxadorId ? "Sem alteração" : "Define uma senha própria de acesso"}
                    />
                  </div>
                </div>

                {taxadorErrorMsg && (
                  <div className="bg-red-50 border border-red-200 p-3 text-red-700 text-xs font-mono font-bold">
                    ⚠️ {taxadorErrorMsg}
                  </div>
                )}

                <button 
                  type="submit"
                  disabled={actionLoading}
                  className="bg-[#141414] text-white py-3 px-6 font-bold uppercase tracking-widest text-xs hover:bg-black transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading ? "PROCESSANDO CADASTRO..." : (editingTaxadorId ? "SALVAR ALTERAÇÕES DO TAXADOR" : "CADASTRAR TAXADOR")}
                </button>
              </form>

              {/* Listagem de Taxadores */}
              <div className="mt-10 border-t border-[#141414]/10 pt-6">
                <h4 className="text-[10px] font-mono font-bold uppercase text-slate-700 mb-4 tracking-wider">
                  Taxadores SRE Cadastrados no Sistema
                </h4>
                <div className="overflow-x-auto border border-[#141414]/10">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8F9FA] border-b border-[#141414]/10 font-mono text-[9px] text-gray-500 uppercase font-bold">
                        <th className="p-3">Nome</th>
                        <th className="p-3">Identificador / Email</th>
                        <th className="p-3">SRE de Responsabilidade</th>
                        <th className="p-3 text-center">Status</th>
                        <th className="p-3 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {taxadores.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-6 text-center text-xs opacity-60 font-mono bg-white">
                            Nenhum Taxador SRE cadastrado.
                          </td>
                        </tr>
                      ) : (
                        taxadores.map((tax, idx) => (
                          <tr key={tax.id} className={`text-xs font-mono border-b border-black/5 ${idx % 2 === 0 ? "bg-white" : "bg-[#F8F9FA]/30"}`}>
                            <td className="p-3 font-bold text-[#141414]">{tax.nome || "Não definido"}</td>
                            <td className="p-3 text-gray-650">{tax.username}</td>
                            <td className="p-3 text-blue-700 font-bold">{tax.municipio_sre || "Sem município"}</td>
                            <td className="p-3 text-center">
                              <span className={cn(
                                "px-1.5 py-0.5 rounded text-[8px] font-sans font-bold border uppercase",
                                (tax.status || "Ativo") === "Ativo" ? "bg-emerald-100 text-emerald-800 border-emerald-200" : "bg-red-100 text-red-800 border-red-200"
                              )}>
                                {tax.status || "Ativo"}
                              </span>
                            </td>
                            <td className="p-3 text-right whitespace-nowrap">
                              <button
                                onClick={() => {
                                  setEditingTaxadorId(tax.id);
                                  setTaxadorNome(tax.nome || "");
                                  setTaxadorUsername(tax.username);
                                  setTaxadorMunicipio(tax.municipio_sre || "");
                                  setTaxadorPassword("");
                                }}
                                className="text-amber-800 hover:text-amber-950 font-bold hover:underline cursor-pointer mr-3"
                              >
                                Editar
                              </button>
                              <button
                                onClick={() => handleToggleTaxadorStatus(tax.id, tax.status || "Ativo")}
                                className={cn(
                                  "font-bold hover:underline cursor-pointer mr-3",
                                  (tax.status || "Ativo") === "Ativo" ? "text-red-600 hover:text-red-950" : "text-emerald-600 hover:text-emerald-950"
                                )}
                              >
                                {(tax.status || "Ativo") === "Ativo" ? "Desativar" : "Ativar"}
                              </button>
                              <button 
                                onClick={() => handleDeleteTaxador(tax.id)}
                                className="text-slate-500 hover:text-slate-900 font-bold hover:underline cursor-pointer"
                              >
                                Excluir
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Banner de Credencial Criada */}
            <div className="bg-white border border-[#141414] p-6 shadow-sm flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-mono font-bold uppercase pb-3 border-b border-[#141414]/10 mb-4 flex items-center gap-1.5 text-slate-800">
                  <Key size={14} /> CERTIFICADO E CREDENCIAIS SRE
                </h4>
                <p className="text-[11px] text-gray-500 leading-relaxed font-mono">
                  Ao cadastrar um Taxador SRE, o sistema gera dinamicamente uma credencial criptografada provisória (8 caracteres alfanuméricos com alternância de caixa).
                </p>
                <p className="text-[11px] text-gray-500 leading-relaxed font-mono mt-3">
                  Quando o Taxador realizar o login, ele terá acesso direto às escolas sob a sua circunscrição selecionada.
                </p>
                <div className="bg-slate-50 border border-slate-200 p-3 mt-4 text-[10px] font-mono text-slate-600 rounded">
                  <strong>Nota:</strong> A exclusividade de jurisdição impede que um Taxador visualize ou interfira em Quadros Informativos de outras unidades regionais.
                </div>
              </div>

              <AnimatePresence>
                {taxadorSuccessBanner && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-amber-50 border-2 border-amber-400 p-4 mt-6 text-slate-900 shadow-md font-mono rounded"
                  >
                    <div className="text-amber-800 text-xs font-bold uppercase flex items-center gap-1">
                      <CheckCircle size={15} /> CREDENCIAL SRE CRIADA!
                    </div>
                    
                    <div className="text-[10px] mt-2 opacity-80 uppercase font-mono">
                      Taxador: <strong>{taxadorSuccessBanner.nome}</strong>
                    </div>

                    <div className="text-[10px] mt-1 opacity-80 uppercase font-mono border-b border-amber-300 pb-2">
                      Login: <strong>{taxadorSuccessBanner.username}</strong>
                    </div>

                    <div className="mt-3">
                      <div className="text-[9px] text-gray-500 uppercase">Senha Provisória de Acesso:</div>
                      <div className="text-lg font-bold tracking-widest text-[#141414] bg-white p-2.5 border border-amber-300 select-all select-text text-center mt-1 font-mono">
                        {taxadorSuccessBanner.tempPass}
                      </div>
                    </div>

                    <p className="text-[8px] text-amber-850 uppercase mt-3 animate-pulse">
                      ⚠️ Copie e envie esta senha provisória ao Taxador SRE para possibilitar o seu login no sistema.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {activeTab === 'AUDIT' && (
          <motion.div 
            key="audit"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="bg-white border border-[#141414] shadow-sm overflow-hidden"
          >
            <div className="p-4 border-b border-[#141414] flex justify-between items-center bg-[#F8F9FA]">
              <div>
                <h3 className="text-xs font-mono font-bold uppercase italic text-gray-800">TAXAÇÃO CONCENTRADORA INTEGRAL</h3>
                <p className="text-[10px] text-gray-500 font-mono mt-0.5">Rastreamento sistêmico de chamadas REST e privilégios</p>
              </div>
              <span className="text-[10px] font-mono opacity-50 uppercase tracking-widest font-bold">Sessões ativas rastreadas</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-white border-b border-[#141414] font-mono text-xs">
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60">Usuário Autenticado</th>
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60">Status de Privilégio (Role)</th>
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60">Endpoint Solicitado</th>
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60">Resposta REST</th>
                    <th className="p-4 text-[10px] font-bold uppercase opacity-60 text-right">Horário da Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-xs opacity-65 font-mono">
                        Nenhum registro de auditoria disponível.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map(log => (
                      <tr key={log.id} className="border-b border-black/5 hover:bg-gray-50 transition-colors font-mono text-xs">
                        <td className="p-4 font-bold text-slate-800">{log.username || 'ANÔNYMO / GUEST'}</td>
                        <td className="p-4">
                          <span className={cn(
                            "px-1.5 py-0.5 text-[9px] font-bold rounded uppercase font-mono",
                            log.role === 'ADMIN_SRE' ? "bg-amber-100 text-amber-700" :
                            log.role === 'TAXADOR' ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"
                          )}>
                            {log.role}
                          </span>
                        </td>
                        <td className="p-4 text-[11px]">
                          <span className="opacity-45 mr-1 font-bold">{log.method}</span> {log.endpoint}
                          {log.details && (
                            <div className="text-[10px] text-amber-700 font-sans mt-0.5 font-semibold">
                              Motivo/Detalhes: {log.details}
                            </div>
                          )}
                        </td>
                        <td className="p-4 text-[11px]">
                          <span className={cn(
                            "font-bold",
                            log.status_code >= 400 ? "text-red-500" : "text-green-600"
                          )}>
                            {log.status_code}
                          </span>
                        </td>
                        <td className="p-4 text-right text-[10px] opacity-60">
                          {new Date(log.timestamp).toLocaleString("pt-BR")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {activeTab === 'RELEASE' && (
          <motion.div 
            key="release"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="bg-white border border-[#141414] shadow-sm overflow-hidden text-[#141414]"
          >
            <div className="p-4 border-b border-[#141414] bg-[#F8F9FA] flex justify-between items-center flex-col sm:flex-row gap-2 font-mono">
              <div>
                <h3 className="text-xs font-bold uppercase italic text-gray-800">⏱ CONTROLE DE TEMPORALIDADE E CRONOGRAMAS INDEPENDENTES</h3>
                <p className="text-[10px] text-gray-500 mt-0.5">Defina chaves de bloqueio temporal e datas e horas oficiais do servidor (UTC) individualmente para os módulos de Guias de QI e de Ocorrências.</p>
              </div>
            </div>

            <div className="p-6 space-y-6 max-w-4xl font-sans text-stone-850">
              <div className="bg-amber-50 border-2 border-amber-200 p-4 text-xs space-y-2 rounded-md font-sans text-stone-850">
                <span className="font-bold text-amber-900 flex items-center gap-1 text-[11px] uppercase">
                  <Clock size={16} /> ENTENDENDO O BLOQUEIO DE SEGURANÇA JURÍDICA:
                </span>
                <p className="leading-relaxed text-amber-950">
                  Cada módulo de gerenciamento possui sua trava temporal <strong>absolutamente independente</strong>. O bloqueio ou liberação de um não interfere sobre o outro. A validação ocorre diretamente na API do servidor de forma robusta e imutável.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Form to update settings */}
                <form 
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setSavingSettings(true);
                    try {
                      const res = await fetch("/api/system-settings", {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json",
                          "Authorization": `Bearer ${token}`
                        },
                        body: JSON.stringify({
                          data_liberacao_qi: dataLiberacaoQiPicker,
                          data_liberacao_ocorrencia: dataLiberacaoOcorrenciaPicker
                        })
                      });
                      const data = await res.json();
                      if (res.ok && !data.error) {
                        customAlert("CRONOGRAMAS ATUALIZADOS", "Os cronogramas de liberação dos módulos independes foram atualizados no servidor com sucesso!");
                        fetchLiberacaoSettingsLocal();
                      } else {
                        customAlert("ERRO", data.error || "Erro ao atualizar cronograma de liberação.");
                      }
                    } catch (err) {
                      console.error(err);
                      customAlert("FALHA DE COMUNICAÇÃO", "Não foi possível se conectar ao servidor.");
                    } finally {
                      setSavingSettings(false);
                    }
                  }}
                  className="space-y-4 border-2 border-[#141414] p-4 bg-stone-50 shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] font-sans text-stone-850 h-full flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <h4 className="text-xs font-mono font-black uppercase text-[#141414] border-b border-stone-200 pb-2">
                      Alterar Cronômetros Oficiais
                    </h4>

                    {/* Módulo Guia de QI */}
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold uppercase text-stone-700 font-sans flex items-center gap-1">
                        <span className="inline-block w-1.5 h-1.5 bg-blue-600 rounded-full"></span>
                        Módulo Guia de QI (Fuso Local):
                      </label>
                      <input 
                        type="datetime-local" 
                        value={dataLiberacaoQiPicker}
                        onChange={(e) => setDataLiberacaoQiPicker(e.target.value)}
                        required
                        className="w-full text-xs font-mono p-2 border border-[#141414] bg-white outline-none focus:ring-1 focus:ring-blue-500 rounded text-[#141414]"
                      />
                    </div>

                    {/* Módulo Guia de Ocorrência */}
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold uppercase text-stone-700 font-sans flex items-center gap-1">
                        <span className="inline-block w-1.5 h-1.5 bg-emerald-600 rounded-full"></span>
                        Módulo Guia de Ocorrência (Fuso Local):
                      </label>
                      <input 
                        type="datetime-local" 
                        value={dataLiberacaoOcorrenciaPicker}
                        onChange={(e) => setDataLiberacaoOcorrenciaPicker(e.target.value)}
                        required
                        className="w-full text-xs font-mono p-2 border border-[#141414] bg-white outline-none focus:ring-1 focus:ring-blue-500 rounded text-[#141414]"
                      />
                    </div>

                    <p className="text-[10px] text-stone-500 leading-tight">
                      * Sincronização centralizada: As escolas visualizarão a contagem correspondente ao módulo em tempo real baseado no relógio oficial do servidor.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="w-full bg-[#141414] hover:bg-neutral-800 text-white font-bold text-xs uppercase p-3 transition-colors cursor-pointer flex items-center justify-center gap-2 mt-4"
                  >
                    {savingSettings ? "Enviando alteração..." : "Salvar Configuração e Recompilar"}
                  </button>
                </form>

                {/* Live values */}
                <div className="border border-[#141414] p-4 space-y-4 bg-white font-mono text-xs">
                  <h4 className="text-xs font-black uppercase text-[#141414] border-b border-stone-200 pb-2 flex items-center justify-between font-mono">
                    <span>Estado Atual de Cobertura</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  </h4>

                  {liberacaoSettingsLocal ? (
                    <div className="space-y-5">
                      {/* QI Panel info */}
                      <div className="border border-blue-200 bg-blue-50/10 p-2.5 rounded space-y-2">
                        <h5 className="font-sans text-[10.5px] font-extrabold text-[#141414] uppercase border-b border-blue-100 pb-1 flex justify-between items-center">
                          <span>1. Módulo Guia de QI</span>
                          <span className={cn(
                            "px-1.5 py-0.5 rounded text-[8px] font-bold uppercase",
                            liberacaoSettingsLocal.qi_released 
                              ? "bg-emerald-100 text-emerald-800" 
                              : "bg-amber-100 text-amber-800 animate-pulse"
                          )}>
                            {liberacaoSettingsLocal.qi_released ? "LIBERADO" : "BLOQUEADO"}
                          </span>
                        </h5>
                        <div className="grid grid-cols-2 gap-2 text-[10px] font-sans">
                          <div>
                            <span className="text-neutral-500 block">Abertura:</span>
                            <strong className="text-neutral-800 font-mono">
                              {liberacaoSettingsLocal.data_liberacao_qi 
                                ? new Date(liberacaoSettingsLocal.data_liberacao_qi).toLocaleString("pt-BR") 
                                : "Não definida"}
                            </strong>
                          </div>
                          <div>
                            <span className="text-neutral-500 block">Agendado por:</span>
                            <strong className="text-neutral-800 truncate block">
                              {liberacaoSettingsLocal.qi_updated_by || liberacaoSettingsLocal.updated_by || "Padrão"}
                            </strong>
                          </div>
                        </div>
                      </div>

                      {/* Ocorrencia Panel info */}
                      <div className="border border-emerald-200 bg-emerald-50/10 p-2.5 rounded space-y-2">
                        <h5 className="font-sans text-[10.5px] font-extrabold text-[#141414] uppercase border-b border-emerald-100 pb-1 flex justify-between items-center">
                          <span>2. Módulo Guia de Ocorrência</span>
                          <span className={cn(
                            "px-1.5 py-0.5 rounded text-[8px] font-bold uppercase",
                            liberacaoSettingsLocal.ocorrencia_released 
                              ? "bg-emerald-100 text-emerald-800" 
                              : "bg-amber-100 text-amber-800 animate-pulse"
                          )}>
                            {liberacaoSettingsLocal.ocorrencia_released ? "LIBERADO" : "BLOQUEADO"}
                          </span>
                        </h5>
                        <div className="grid grid-cols-2 gap-2 text-[10px] font-sans">
                          <div>
                            <span className="text-neutral-500 block">Abertura:</span>
                            <strong className="text-neutral-800 font-mono">
                              {liberacaoSettingsLocal.data_liberacao_ocorrencia 
                                ? new Date(liberacaoSettingsLocal.data_liberacao_ocorrencia).toLocaleString("pt-BR") 
                                : "Não definida"}
                            </strong>
                          </div>
                          <div>
                            <span className="text-neutral-500 block">Agendado por:</span>
                            <strong className="text-neutral-800 truncate block">
                              {liberacaoSettingsLocal.ocorrencia_updated_by || "Padrão"}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div className="flex justify-between items-center py-1.5 border-t border-stone-200 font-sans">
                        <span className="text-xs font-bold text-stone-700">Relógio Oficial SEE-MG (UTC):</span>
                        <span className="font-bold text-zinc-900 text-xs bg-zinc-100 px-2 py-1 rounded font-mono">
                          {liberacaoSettingsLocal.dataAtualServidor 
                            ? new Date(liberacaoSettingsLocal.dataAtualServidor).toLocaleTimeString("pt-BR") 
                            : new Date().toLocaleTimeString("pt-BR")}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 text-center text-stone-400 italic font-sans animate-pulse">
                      Carregando dados temporais...
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'RETENTION' && (
          <motion.div 
            key="retention"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="bg-white border border-[#141414] shadow-sm overflow-hidden text-[#141414]"
          >
            <div className="p-4 border-b border-[#141414] bg-[#F8F9FA] flex justify-between items-center flex-col sm:flex-row gap-4 font-mono font-mono">
              <div>
                <h3 className="text-xs font-bold uppercase italic text-gray-800 font-mono">POLÍTICA DE RETENÇÃO E AUDITORIA DE EXCLUSÃO (90 DIAS)</h3>
                <p className="text-[10px] text-gray-500 mt-0.5 font-mono">Visão unificada das políticas de descarte, logs de auditoria e ferramentas administrativas</p>
              </div>
              <div className="flex gap-2 flex-wrap">
                <button
                  id="admin-reset-training-btn"
                  type="button"
                  disabled={isResettingTraining}
                  onClick={executeResetTrainingEnvironment}
                  className="bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-extrabold text-[10px] px-3.5 py-1.5 uppercase tracking-wide cursor-pointer border border-[#141414] transition-colors flex items-center gap-1.5 shadow-sm"
                >
                  {isResettingTraining ? "RESTAURANDO..." : "🎓 Restaurar Treinamento (Escola 9999999)"}
                </button>
                <button
                  id="admin-manual-cleanup-btn"
                  onClick={triggerManualCleanup}
                  className="bg-blue-700 hover:bg-blue-800 text-white font-extrabold text-[10px] px-3.5 py-1.5 uppercase tracking-wide cursor-pointer border border-[#141414] transition-colors"
                >
                  ⚡ Executar Limpeza Manual (Testes)
                </button>
                <button
                  id="admin-reset-all-tests-btn"
                  onClick={() => {
                    setIsResetModalOpen(true);
                    setResetPassphraseInput("");
                    setResetError("");
                  }}
                  className="bg-red-650 hover:bg-red-700 text-white font-extrabold text-[10px] px-3.5 py-1.5 uppercase tracking-wide cursor-pointer border border-[#141414] transition-colors flex items-center gap-1.5 shadow-sm"
                >
                  🚨 REINICIAR AMBIENTE DE TESTES (RESET TOTAL DE UPLOADS)
                </button>

                <span className="text-[10px] bg-red-100 text-red-850 border border-red-300 font-bold uppercase tracking-widest px-2.5 py-1 flex items-center">
                  Base Ativa: Máx 90 Dias
                </span>
              </div>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono">
                <div className="border border-[#141414] p-4 bg-amber-50">
                  <span className="block text-[10px] uppercase text-stone-600">Alerta de Expiração:</span>
                  <strong className="text-2xl font-black block mt-1">{retentionStatus?.expiringCount || 0} arquivos</strong>
                  <span className="text-[10px] text-stone-500 block mt-1">Registros com idade de 80 a 90 dias pré-exclusão.</span>
                </div>
                <div className="border border-[#141414] p-4 bg-white">
                  <span className="block text-[10px] uppercase text-stone-600">Contagem Regressiva:</span>
                  <strong className="text-2xl font-black block mt-1 text-red-650">Restam {retentionStatus?.countdownDays || 0} dias</strong>
                  <span className="text-[10px] text-stone-500 block mt-1">Prazo para download de segurança / backup obrigatório.</span>
                </div>
                <div className="border border-[#141414] p-4 bg-white">
                  <span className="block text-[10px] uppercase text-stone-600">Total de Registros Ativos:</span>
                  <strong className="text-2xl font-black block mt-1">{retentionStatus?.totalFilesActive || 0} arquivos</strong>
                  <span className="text-[10px] text-stone-500 block mt-1">Soma unificada nas tabelas do banco regulamentada.</span>
                </div>
              </div>

              {retentionStatus && retentionStatus.expiringCount > 0 && (
                <div className="bg-red-50 border border-red-200 p-4 space-y-3 font-mono">
                  <h4 className="text-[11px] font-black text-red-800 uppercase flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-650 animate-ping"></span> Expirações Agendadas para este Ciclo
                  </h4>
                  <div className="overflow-x-auto border border-[#141414] text-[10px] bg-white">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-[#141414] text-white">
                          <th className="p-2">Origem da Guia</th>
                          <th className="p-2">Identificador do Arquivo</th>
                          <th className="p-2">Cadastrado em</th>
                          <th className="p-2 text-right">Idade Atual (Dias)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {retentionStatus.expiringData.map((item: any) => (
                          <tr key={item.id} className="border-b border-[#141414]/15">
                            <td className="p-2 font-bold uppercase">{item.origin_table === 'uploads' ? 'QI (Quadro)' : 'Ocorrência'}</td>
                            <td className="p-2">{item.filename}</td>
                            <td className="p-2">{new Date(item.created_at).toLocaleString("pt-BR")}</td>
                            <td className="p-2 text-right font-bold text-red-600">{Math.ceil(item.age_days)} dias</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
                    <p className="text-[10px] text-zinc-650 leading-tight max-w-xl">
                      Atenção: A execução da limpeza automática de 90 dias ocorre compulsoriamente às 02h00. É altamente recomendado realizar o download preventivo antes da exclusão.
                    </p>
                    <button
                      onClick={handleDownloadBackup}
                      className="bg-[#141414] hover:bg-neutral-800 text-white font-extrabold text-[10px] px-4 py-2.5 uppercase tracking-wider cursor-pointer border border-[#141414] transition-colors"
                    >
                      Fazer Download de Segurança / Backup
                    </button>
                  </div>
                </div>
              )}

              {/* Tabela de Devolutivos e Histórico de Exclusões */}
              <div className="space-y-3 font-mono">
                <h4 className="text-xs font-black uppercase text-gray-800 font-mono">
                  📋 Histórico de Execução de Limpeza Automatizada (Registro Geral de Conformidade)
                </h4>
                <div className="border border-[#141414] overflow-hidden">
                  <table className="w-full text-[11px] text-left">
                    <thead>
                      <tr className="bg-[#141414] text-white text-[10px] uppercase font-bold font-mono">
                        <th className="p-3">Horário de Limpeza</th>
                        <th className="p-3">Status da Ação</th>
                        <th className="p-3">Registros Deletados (Base Ativa)</th>
                        <th className="p-3 text-right">Backup Prévio Efetuado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {retentionStatus?.deletionLogs && retentionStatus.deletionLogs.length > 0 ? (
                        retentionStatus.deletionLogs.map((log: any) => (
                          <tr key={log.id} className="border-b border-[#141414]/15 hover:bg-gray-50">
                            <td className="p-3">{new Date(log.timestamp).toLocaleString("pt-BR")}</td>
                            <td className="p-3 font-bold text-green-700">✓ EXCLUSÃO FONTES CONCLUÍDA</td>
                            <td className="p-3 font-bold">{log.volume_deleted} registros apagados</td>
                            <td className="p-3 text-right">
                              {log.had_prior_backup === 1 ? (
                                <span className="bg-emerald-50 text-emerald-800 px-1.5 py-0.5 rounded border border-emerald-300 font-bold">SIM / RECOMPILADO</span>
                              ) : (
                                <span className="bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded border border-amber-300 font-bold">NÃO RECOMPILADO</span>
                              )}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="p-4 text-center text-gray-400 italic">
                            Nenhum registro de exclusão pendente. O ciclo diário executa na madrugada às 02:00 de forma automática.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'DIRECTORS' && (
          <motion.div 
            key="directors"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="bg-white border border-[#141414] shadow-sm p-6 overflow-hidden text-[#141414]"
          >
            <DelegacaoDiretor token={token} role={role} escolas={escolas} />
          </motion.div>
        )}

        {activeTab === 'SRES' && hasAdminSreAccess && (
          <motion.div 
            key="sres"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="bg-white border border-[#141414] shadow-sm overflow-hidden text-[#141414]"
          >
            <div className="p-4 border-b border-[#141414] bg-[#F8F9FA] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h3 className="text-xs font-mono font-black uppercase text-gray-800 flex items-center gap-2">
                  <Shield size={14} className="text-amber-500 animate-pulse" /> PROVISIONAMENTO MULTI-TENANT DE SUPERINTENDÊNCIAS (SREs)
                </h3>
                <p className="text-[10px] text-gray-500 font-mono mt-0.5">
                  Crie e desvincule superintendências descentralizadas no ecossistema da SEE-MG
                </p>
              </div>

              {hasAdminSreAccess && (
                <button
                  type="button"
                  onClick={() => setIsModalIngestaoOpen(true)}
                  className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-sans text-xs font-semibold shadow-xs border border-blue-500/40 flex items-center gap-2 cursor-pointer transition-all hover:scale-[1.02] active:scale-95"
                >
                  <span>📥 Ingestão de Componentes (.xlsx)</span>
                </button>
              )}
            </div>

            <div className="p-6 space-y-6">
              {sreError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-600 font-mono text-xs uppercase font-bold">
                  ⚠️ ERRO: {sreError}
                </div>
              )}
              {sreSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-xs uppercase font-bold">
                  ✓ SUCESSO: {sreSuccess}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 font-sans">
                {/* FORM COLUMN: ESTEIRA LINEAR EM CASCATA */}
                <div className="lg:col-span-1 border-2 border-[#141414] p-5 space-y-4 bg-[#FDFCFA] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)]">
                  {/* ESTEIRA STEPPER HEADER */}
                  <div className="border-b border-[#141414]/15 pb-3">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-mono font-black uppercase tracking-wider text-[#141414]">
                        {editingSreId ? "EDITAR REGIONAL (SRE)" : "ESTEIRA DE REGIONAIS (ADMIN SRE)"}
                      </span>
                      {(editingSreId || cascadeStep > 1) && (
                        <button
                          type="button"
                          onClick={resetSreCascadeFlow}
                          className="text-[9px] bg-neutral-200 hover:bg-neutral-300 text-neutral-800 font-mono px-2 py-1 uppercase rounded cursor-pointer font-bold"
                        >
                          Reiniciar
                        </button>
                      )}
                    </div>

                    {!editingSreId && (
                      <div className="grid grid-cols-3 gap-1 text-[9px] font-mono font-bold uppercase text-center mt-2">
                        <div className={`p-1.5 rounded border transition-all ${cascadeStep === 1 ? 'bg-[#141414] text-white border-[#141414]' : cascadeStep > 1 ? 'bg-emerald-100 text-emerald-900 border-emerald-300' : 'bg-gray-100 text-gray-400 border-gray-200'}`}>
                          1. Provisionar
                        </div>
                        <div className={`p-1.5 rounded border transition-all ${cascadeStep === 2 ? 'bg-[#141414] text-white border-[#141414]' : cascadeStep > 2 ? 'bg-emerald-100 text-emerald-900 border-emerald-300' : 'bg-gray-100 text-gray-400 border-gray-200'}`}>
                          2. Responsável
                        </div>
                        <div className={`p-1.5 rounded border transition-all ${cascadeStep === 3 ? 'bg-emerald-600 text-white border-emerald-700 font-black' : 'bg-gray-100 text-gray-400 border-gray-200'}`}>
                          3. Ativação
                        </div>
                      </div>
                    )}
                  </div>

                  {editingSreId ? (
                    /* FORM DE EDIÇÃO DIRETA */
                    <form onSubmit={handleCreateSre} className="space-y-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-stone-600 block">Superintendência (SRE):</label>
                        <input 
                          type="text"
                          value={sreNome}
                          onChange={(e) => setSreNome(e.target.value)}
                          className="w-full text-xs font-mono font-bold p-2.5 border border-[#141414] bg-white text-[#141414] rounded outline-none shadow-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-stone-600 block">Cidade Sede:</label>
                        <input 
                          type="text"
                          value={sreCidade}
                          onChange={(e) => setSreCidade(e.target.value)}
                          className="w-full text-xs font-mono font-bold p-2.5 border border-[#141414] bg-white text-[#141414] rounded outline-none shadow-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-stone-600 block">Superintendente Regional:</label>
                        <input 
                          type="text"
                          value={sreSuperintendente}
                          onChange={(e) => setSreSuperintendente(e.target.value)}
                          className="w-full text-xs font-mono font-bold p-2.5 border border-[#141414] bg-white text-[#141414] rounded outline-none shadow-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-stone-600 block">E-mail do Gestor Regional:</label>
                        <input 
                          type="text"
                          value={sreEmail}
                          onChange={(e) => setSreEmail(e.target.value)}
                          className="w-full text-xs font-mono font-bold p-2.5 border border-[#141414] bg-white text-[#141414] rounded outline-none shadow-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-stone-600 block">Senha do Gestor (Vazio para manter):</label>
                        <input 
                          type="password"
                          value={srePassword}
                          onChange={(e) => setSrePassword(e.target.value)}
                          className="w-full text-xs font-mono font-bold p-2.5 border border-[#141414] bg-white text-[#141414] rounded outline-none shadow-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full bg-[#141414] hover:bg-neutral-800 text-white font-extrabold text-[10px] py-3 uppercase tracking-wider transition-all duration-150 border border-[#141414] cursor-pointer shadow-sm rounded-sm"
                      >
                        SALVAR ALTERAÇÕES
                      </button>
                    </form>
                  ) : cascadeStep === 1 ? (
                    /* ETAPA 1: CRIAÇÃO DA SRE (PROVISIONAMENTO EM BRANCO) */
                    <form onSubmit={handleStep1Provision} className="space-y-4">
                      <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded text-[10px] font-mono leading-relaxed">
                        <strong className="block uppercase font-bold text-amber-950 mb-0.5">Etapa 1: Provisionamento Regional</strong>
                        Informe o nome e cidade polo da nova Superintendência. Instâncias existentes (ex: Carangola) possuem trava contra duplicidade.
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-stone-700 block">Nome da Superintendência (SRE) *</label>
                        <input 
                          type="text"
                          value={sreNome}
                          onChange={(e) => setSreNome(e.target.value)}
                          placeholder="Ex: Diamantina"
                          className="w-full text-xs font-mono font-bold p-2.5 border border-[#141414] bg-white text-[#141414] rounded outline-none shadow-xs"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-stone-700 block">Cidade Polo / Sede *</label>
                        <input 
                          type="text"
                          value={sreCidade}
                          onChange={(e) => setSreCidade(e.target.value)}
                          placeholder="Ex: Diamantina"
                          className="w-full text-xs font-mono font-bold p-2.5 border border-[#141414] bg-white text-[#141414] rounded outline-none shadow-xs"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-[#141414] hover:bg-neutral-800 text-white font-extrabold text-[10px] py-3 uppercase tracking-wider transition-all duration-150 border border-[#141414] cursor-pointer shadow-sm rounded-sm flex items-center justify-center gap-1.5"
                      >
                        <span>Salvar SRE (Etapa 1/3)</span>
                        <span>➔</span>
                      </button>
                    </form>
                  ) : cascadeStep === 2 ? (
                    /* ETAPA 2: CADASTRO DO RESPONSÁVEL */
                    <form onSubmit={handleStep2BindAdmin} className="space-y-4">
                      <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-950 rounded text-[10px] font-mono space-y-1">
                        <div className="font-bold uppercase text-emerald-800">✓ SRE Provisionada em Branco</div>
                        <div className="text-xs font-extrabold text-[#141414]">SRE {createdSreData?.nome_sre} (Sede: {createdSreData?.cidade})</div>
                        <div className="text-[9px] text-emerald-700">Avançando em cascata para cadastro do Administrador Regional.</div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-stone-700 block">Nome Completo do Responsável *</label>
                        <input 
                          type="text"
                          value={sreSuperintendente}
                          onChange={(e) => setSreSuperintendente(e.target.value)}
                          placeholder="Nome do Superintendente / Gestor"
                          className="w-full text-xs font-mono font-bold p-2.5 border border-[#141414] bg-white text-[#141414] rounded outline-none shadow-xs"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-stone-700 block">MASP do Responsável *</label>
                        <input 
                          type="text"
                          value={sreMasp}
                          onChange={(e) => setSreMasp(e.target.value)}
                          placeholder="Ex: 1234567-8"
                          className="w-full text-xs font-mono font-bold p-2.5 border border-[#141414] bg-white text-[#141414] rounded outline-none shadow-xs"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-stone-700 block">E-mail Institucional (@educacao.mg.gov.br) *</label>
                        <input 
                          type="text"
                          value={sreEmail}
                          onChange={(e) => setSreEmail(e.target.value)}
                          placeholder="sre.cidade@educacao.mg.gov.br"
                          className="w-full text-xs font-mono font-bold p-2.5 border border-[#141414] bg-white text-[#141414] rounded outline-none shadow-xs"
                        />
                        <span className="text-[8px] text-amber-700 font-mono block mt-0.5 uppercase tracking-wider">
                          * Requer domínio institucional oficial da SEE-MG
                        </span>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-stone-700 block">Senha Provisória de Acesso</label>
                        <input 
                          type="password"
                          value={srePassword}
                          onChange={(e) => setSrePassword(e.target.value)}
                          placeholder="Mínimo 6 caracteres (Opcional)"
                          className="w-full text-xs font-mono font-bold p-2.5 border border-[#141414] bg-white text-[#141414] rounded outline-none shadow-xs"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-[#141414] hover:bg-neutral-800 text-white font-extrabold text-[10px] py-3 uppercase tracking-wider transition-all duration-150 border border-[#141414] cursor-pointer shadow-sm rounded-sm flex items-center justify-center gap-1.5"
                      >
                        <span>Concluir Vínculo e Ativar Regional</span>
                        <span>➔</span>
                      </button>
                    </form>
                  ) : (
                    /* ETAPA 3: CONFIRMAÇÃO DA ATIVAÇÃO MULTI-TENANT */
                    <div className="space-y-4">
                      <div className="p-4 bg-emerald-100 border-2 border-emerald-500 text-emerald-950 rounded shadow-xs space-y-2 font-mono">
                        <div className="text-xs font-black uppercase text-emerald-900 flex items-center gap-1.5">
                          <span className="text-base">✓</span>
                          <span>Instância SRE {createdSreData?.nome_sre} Criada e Administrador Vinculado com Sucesso!</span>
                        </div>
                        <div className="text-[10px] space-y-1 text-emerald-800 border-t border-emerald-300 pt-2">
                          <div><strong>ID Regional (Tenant):</strong> {createdSreData?.sre_id}</div>
                          <div><strong>Superintendente:</strong> {sreSuperintendente}</div>
                          <div><strong>E-mail Ativo:</strong> {sreEmail}</div>
                          <div><strong>Isolamento Geográfico:</strong> Ativo (Trava RBAC Nível 2)</div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={resetSreCascadeFlow}
                        className="w-full bg-[#141414] hover:bg-neutral-800 text-white font-black text-[10px] py-3 uppercase tracking-wider transition-all border border-[#141414] cursor-pointer shadow-sm rounded-sm"
                      >
                        Nova Esteira de Provisionamento ↺
                      </button>
                    </div>
                  )}
                </div>

                {/* SRE LIST COLUMN */}
                <div className="lg:col-span-2 space-y-3 font-mono">
                  <h4 className="text-xs font-mono font-black uppercase text-[#141414]">
                    Superintendências Ativas no Sistema ({sresList.length})
                  </h4>

                  <div className="border border-[#141414] overflow-hidden bg-white">
                    <table className="w-full text-[11px] text-left font-sans">
                      <thead>
                        <tr className="bg-[#141414] text-white text-[10px] uppercase font-bold font-mono">
                          <th className="p-3">SRE / Sede</th>
                          <th className="p-3">Superintendente</th>
                          <th className="p-3">E-mail de Login</th>
                          <th className="p-3 text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sresList.length > 0 ? (
                          sresList.map((sre: any) => (
                            <tr key={sre.id_sre} className="border-b border-[#141414]/15 hover:bg-gray-50">
                              <td className="p-3 font-mono text-xs">
                                <div className="font-bold uppercase text-[#141414]">SRE {sre.nome_sre}</div>
                                <div className="text-[10px] text-stone-500 font-sans uppercase">Sede: {sre.cidade || "Não Configurada"}</div>
                              </td>
                              <td className="p-3 text-stone-850 font-bold uppercase text-xs">
                                {sre.superintendente || <span className="text-red-500 italic text-[10px]">Não Informado</span>}
                              </td>
                              <td className="p-3 text-zinc-600 font-mono text-xs">{sre.email_admin}</td>
                              <td className="p-3 text-right space-x-1 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSreId(sre.id_sre);
                                    setSreNome(sre.nome_sre);
                                    setSreEmail(sre.email_admin);
                                    setSreCidade(sre.cidade || "");
                                    setSreSuperintendente(sre.superintendente || "");
                                    setSrePassword("");
                                    setSreError("");
                                    setSreSuccess(null);
                                  }}
                                  className="px-2 py-1 bg-amber-50 hover:bg-amber-550 hover:text-stone-900 text-amber-800 transition-colors uppercase font-mono text-[9px] font-black border border-amber-300 cursor-pointer"
                                >
                                  EDITAR
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSre(sre.id_sre, sre.nome_sre)}
                                  className="px-2 py-1 bg-red-550 hover:bg-red-650 hover:text-white text-red-650 transition-colors uppercase font-mono text-[9px] font-black border border-red-250 cursor-pointer"
                                >
                                  REMOVER
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={4} className="p-4 text-center text-stone-400 italic">
                              Nenhuma superintendência cadastrada. Utilize o painel ao lado para provisionar a primeira SRE.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'MATRIZES' && (
          <motion.div
            key="matrizes"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <CentralMatrizesGlobais
              token={token}
              isAdminSre={hasAdminSreAccess}
              apiBase="/api"
            />
          </motion.div>
        )}

        {activeTab === 'REGIONAL_REPORTS' && hasAdminSreAccess && (
          <motion.div
            key="regional_reports"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <RegionalAuditReports token={token} isAdminSre={hasAdminSreAccess} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal de Ingestão de Componentes Curriculares (.xlsx) - Restrito ao Administrador SRE */}
      <ModalIngestaoComponentes
        isOpen={isModalIngestaoOpen}
        onClose={() => setIsModalIngestaoOpen(false)}
        token={token}
        apiBase="/api"
        isAdminSre={hasAdminSreAccess}
      />
    </div>
  );
}

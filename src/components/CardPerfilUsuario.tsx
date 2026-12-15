import React, { useState, useRef, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { Shield, Building, ChevronDown, Check } from "lucide-react";

export const CardPerfilUsuario: React.FC = () => {
  const { usuarioLogado, perfilAtivoContexto, alternarPerfil } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Iniciais do Usuário
  const getInitials = (name?: string) => {
    if (!name) return "FN";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return parts[0].substring(0, 2).toUpperCase();
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const resolveLabel = () => {
    if (!usuarioLogado) return "USUÁRIO";
    const role = String(usuarioLogado.role || "").toUpperCase();
    const profile = String((usuarioLogado as any).profile || (usuarioLogado as any).perfil || "").toUpperCase();

    if (role === "ADMIN_SRE" || usuarioLogado.is_super_admin) {
      if (perfilAtivoContexto === "TAXADOR") return "TAXADOR SRE";
      return "ADMINISTRADOR SRE";
    }
    if (role === "TAXADOR" || profile.includes("TAXADOR")) return "TAXADOR SRE";
    if (role === "DIRETOR" || profile.includes("DIRETOR")) return "DIRETOR DA ESCOLA";
    if (role === "SECRETARIO" || profile.includes("SECRETARIO")) return "SECRETÁRIO ESCOLAR";
    return "USUÁRIO";
  };

  const isAdminSreRole = perfilAtivoContexto === "ADMIN_SRE";
  const userRoleLabel = resolveLabel();
  const canSwitchProfiles = !!usuarioLogado?.is_super_admin || usuarioLogado?.role === "ADMIN_SRE";

  return (
    <div className="relative font-sans inline-block" ref={dropdownRef}>
      {/* Container Principal do Card de Perfil */}
      <div
        onClick={() => {
          if (canSwitchProfiles) {
            setIsOpen(!isOpen);
          }
        }}
        className={`flex items-center gap-3 bg-white border border-[#E0E4EC] px-4 py-2 rounded-full shadow-xs select-none transition-all duration-200 ${
          canSwitchProfiles ? "hover:border-blue-300 cursor-pointer group" : "cursor-default"
        }`}
      >
        {/* Avatar Redondo */}
        <div className="w-10 h-10 bg-[#18375B] rounded-full flex items-center justify-center text-white font-bold text-sm shadow-xs shrink-0 overflow-hidden">
          {usuarioLogado?.avatar_url ? (
            <img src={usuarioLogado.avatar_url} alt="Foto de Perfil" className="w-full h-full object-cover" />
          ) : (
            getInitials(usuarioLogado?.nome || "Usuário")
          )}
        </div>

        {/* Textos Dinâmicos e Sincronizados */}
        <div className="text-left font-sans">
          <h4 className="text-sm font-semibold text-[#131314] leading-tight group-hover:text-[#18375B] transition-colors">
            {usuarioLogado?.nome || "Usuário"}
          </h4>
          <p className="text-[10px] font-bold text-[#70757A] uppercase tracking-wider mt-0.5 flex items-center gap-1">
            <span className={`w-1.5 h-1.5 rounded-full ${isAdminSreRole ? "bg-[#18375B] animate-pulse" : "bg-emerald-600"}`} />
            {userRoleLabel}
          </p>
        </div>

        {/* Ícone de Seta para Baixo (Dropdown de Troca Rápida para Admins) */}
        {canSwitchProfiles && (
          <span className="text-[#5F6368] text-xs ml-1 transition-transform duration-200 group-hover:text-[#131314]">
            <ChevronDown size={14} className={isOpen ? "rotate-180" : ""} />
          </span>
        )}
      </div>

      {/* Menu Dropdown de Troca Rápida de Perfil */}
      {isOpen && canSwitchProfiles && (
        <div className="absolute right-0 mt-2 w-64 bg-white border border-[#E0E4EC] shadow-xl rounded-[20px] p-2 z-50 animate-fadeIn">
          <div className="px-3 py-2 border-b border-[#F1F3F4]">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#70757A] block">
              Alternar Perfil Ativo
            </span>
          </div>

          <div className="py-1 space-y-1">
            <button
              type="button"
              onClick={() => {
                alternarPerfil("ADMIN_SRE");
                setIsOpen(false);
              }}
              className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                isAdminSreRole ? "bg-blue-50 text-[#18375B] font-bold" : "hover:bg-gray-50 text-gray-700"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Shield size={16} className="text-[#18375B]" />
                <span>ADMINISTRADOR SRE</span>
              </div>
              {isAdminSreRole && <Check size={14} className="text-[#18375B]" />}
            </button>

            <button
              type="button"
              onClick={() => {
                alternarPerfil("TAXADOR");
                setIsOpen(false);
              }}
              className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                !isAdminSreRole ? "bg-emerald-50 text-emerald-800 font-bold" : "hover:bg-gray-50 text-gray-700"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Building size={16} className="text-emerald-700" />
                <span>TAXADOR SRE</span>
              </div>
              {!isAdminSreRole && <Check size={14} className="text-emerald-700 font-bold" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

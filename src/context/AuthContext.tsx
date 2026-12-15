import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";

export interface Usuario {
  id?: number | string;
  nome: string;
  email: string;
  is_super_admin?: boolean;
  role?: string;
  avatar_url?: string;
}

export type PerfilAtivoContexto = "ADMIN_SRE" | "TAXADOR" | "DIRETOR" | "SECRETARIO";

const normalizeCanonicalRole = (rawRole?: string, rawProfile?: string): PerfilAtivoContexto => {
  const r = String(rawRole || "").toUpperCase();
  const p = String(rawProfile || "").toUpperCase();
  if (r === "ADMIN_SRE" || r === "SUPER_ADMIN" || r === "ADMIN_CENTRAL" || r === "ADMIN" || r === "SRE_ADMIN" || p.includes("ADMIN") || p.includes("SUPERINTENDENTE")) {
    return "ADMIN_SRE";
  }
  if (r === "TAXADOR" || r === "TAXADOR_SRE" || r === "SRE" || p.includes("TAXADOR")) {
    return "TAXADOR";
  }
  if (r === "DIRETOR" || p.includes("DIRETOR")) {
    return "DIRETOR";
  }
  return "SECRETARIO";
};

interface AuthContextType {
  usuarioLogado: Usuario | null;
  perfilAtivoContexto: PerfilAtivoContexto;
  setPerfilAtivoContexto: (perfil: PerfilAtivoContexto) => void;
  setUsuarioLogado: (usuario: Usuario | null) => void;
  alternarPerfil: (perfil: PerfilAtivoContexto) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [usuarioLogado, setUsuarioLogado] = useState<Usuario | null>(() => {
    try {
      const saved = localStorage.getItem("user");
      if (saved) {
        const parsed = JSON.parse(saved);
        const canonical = normalizeCanonicalRole(parsed.role, parsed.profile || parsed.perfil);
        return {
          id: parsed.id,
          nome: parsed.name || parsed.nome || "Usuário",
          email: parsed.email || "",
          is_super_admin: canonical === "ADMIN_SRE",
          role: canonical,
          avatar_url: parsed.avatar_url || "",
        };
      }
    } catch (e) {}
    return null;
  });

  const [perfilAtivoContexto, setPerfilAtivoContextoState] = useState<PerfilAtivoContexto>(() => {
    const savedContext = localStorage.getItem("superAdminContext");
    if (savedContext === "TAXADOR" || savedContext === "TAXADOR_SRE") return "TAXADOR";
    if (savedContext === "ADMIN_SRE" || savedContext === "SRE_ADMIN" || savedContext === "SUPER_ADMIN") return "ADMIN_SRE";
    try {
      const saved = localStorage.getItem("user");
      if (saved) {
        const parsed = JSON.parse(saved);
        return normalizeCanonicalRole(parsed.role, parsed.profile || parsed.perfil);
      }
    } catch (e) {}
    return "ADMIN_SRE";
  });

  const alternarPerfil = (novoPerfil: PerfilAtivoContexto) => {
    const mapped: "ADMIN_SRE" | "TAXADOR" = novoPerfil === "TAXADOR" ? "TAXADOR" : "ADMIN_SRE";
    setPerfilAtivoContextoState(mapped);
    localStorage.setItem("superAdminContext", mapped);
    window.dispatchEvent(new Event("storage"));
  };

  useEffect(() => {
    const handleStorage = () => {
      const savedContext = localStorage.getItem("superAdminContext");
      if (savedContext === "TAXADOR" || savedContext === "TAXADOR_SRE") {
        setPerfilAtivoContextoState("TAXADOR");
      } else if (savedContext === "ADMIN_SRE" || savedContext === "SRE_ADMIN" || savedContext === "SUPER_ADMIN") {
        setPerfilAtivoContextoState("ADMIN_SRE");
      } else {
        try {
          const saved = localStorage.getItem("user");
          if (saved) {
            const parsed = JSON.parse(saved);
            setPerfilAtivoContextoState(normalizeCanonicalRole(parsed.role, parsed.profile || parsed.perfil));
            return;
          }
        } catch (e) {}
        setPerfilAtivoContextoState("ADMIN_SRE");
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        usuarioLogado,
        perfilAtivoContexto,
        setPerfilAtivoContexto: setPerfilAtivoContextoState,
        setUsuarioLogado,
        alternarPerfil,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    const savedContext = localStorage.getItem("superAdminContext");
    return {
      usuarioLogado: null,
      perfilAtivoContexto: savedContext === "TAXADOR" || savedContext === "TAXADOR_SRE" ? "TAXADOR" : "ADMIN_SRE",
      setPerfilAtivoContexto: () => {},
      setUsuarioLogado: () => {},
      alternarPerfil: (p) => {
        const mapped = p === "TAXADOR" ? "TAXADOR" : "ADMIN_SRE";
        localStorage.setItem("superAdminContext", mapped);
        window.dispatchEvent(new Event("storage"));
      },
    };
  }
  return context;
};

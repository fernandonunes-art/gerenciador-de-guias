import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config.js";
import { db } from "../db.js";

export type CanonicalRole = "ADMIN_SRE" | "TAXADOR" | "DIRETOR" | "SECRETARIO";

export function normalizeRole(rawRole?: string | null, rawProfile?: string | null): CanonicalRole {
  const role = String(rawRole || "").trim().toUpperCase();
  const profile = String(rawProfile || "").trim().toUpperCase();

  if (["ADMIN_SRE", "ADMIN_CENTRAL", "ADMIN", "SUPER_ADMIN", "SRE_ADMIN"].includes(role)) {
    return "ADMIN_SRE";
  }
  if (["TAXADOR", "SRE"].includes(role)) {
    return "TAXADOR";
  }
  if (role === "DIRETOR" || (role === "SCHOOL" && profile === "DIRETOR")) {
    return "DIRETOR";
  }
  if (["SECRETARIO", "EMISSOR", "SERVIDOR", "SCHOOL_USER", "SCHOOL"].includes(role)) {
    return "SECRETARIO";
  }
  if (["ADMIN_SRE", "TAXADOR", "DIRETOR", "SECRETARIO"].includes(profile)) {
    return profile as CanonicalRole;
  }
  return "SECRETARIO";
}

export const authenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers["authorization"];
  let token = authHeader && authHeader.split(" ")[1];

  if (!token && req.query.token) {
    token = req.query.token as string;
  }

  if (!token) return res.status(401).json({ error: "Sessão não autenticada. Faça login novamente no sistema." });

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.status(401).json({ error: "Sessão expirada ou token de acesso inválido. Por favor, refaça o login." });

    const canonicalRole = normalizeRole(user?.role || user?.perfil, user?.profile);
    req.user = {
      ...user,
      role: canonicalRole,
      perfil: canonicalRole,
      profile: canonicalRole
    };

    if (canonicalRole === "DIRETOR" || canonicalRole === "SECRETARIO") {
      if (!req.user.user_name) req.user.user_name = req.user.name || "Ronaldo Guedes Viana";
      if (!req.user.user_masp) req.user.user_masp = req.user.masp || "374.078-4";
    }

    // Suporte a Switch de Contexto Regional para ADMIN_SRE (alternar entre ADMIN_SRE e TAXADOR / SRE)
    if (canonicalRole === "ADMIN_SRE") {
      const actingSre = req.headers["x-acting-sre"];
      const actingRoleRaw = String(req.headers["x-acting-role"] || "").trim().toUpperCase();
      const actingRole = actingRoleRaw === "TAXADOR" ? "TAXADOR" : actingRoleRaw === "ADMIN_SRE" ? "ADMIN_SRE" : null;

      if (actingRole || actingSre) {
        req.user = {
          ...req.user,
          role: actingRole || req.user.role,
          perfil: actingRole || req.user.perfil,
          profile: actingRole || req.user.profile,
          baseRole: "ADMIN_SRE",
          municipio_sre: actingSre ? String(actingSre) : req.user.municipio_sre,
          sre_id: actingSre ? String(actingSre) : req.user.sre_id
        };
      }
    }
    next();
  });
};

export const verificarTravaModulo = (tipoModulo: 'QI' | 'OCORRENCIA') => {
  return (req: any, res: any, next: any) => {
    if (req.user && req.user.role === "ADMIN_SRE") {
      return next();
    }

    try {
      const key = tipoModulo === 'QI' ? 'data_liberacao_qi' : 'data_liberacao_ocorrencia';
      let configRow: any = db.prepare("SELECT value, updated_by FROM system_settings WHERE key = ?").get(key);

      if (!configRow && tipoModulo === 'QI') {
        configRow = db.prepare("SELECT value, updated_by FROM system_settings WHERE key = 'data_liberacao_guias'").get();
      }

      if (configRow && configRow.value) {
        const dataLiberacao = new Date(configRow.value);
        const dataAtualServidor = new Date();

        if (!isNaN(dataLiberacao.getTime()) && dataAtualServidor < dataLiberacao) {
          return res.status(403).json({
            erro: `Módulo Guia de ${tipoModulo} Bloqueado`,
            code: "TEMPORAL_LOCK_ACTIVE",
            mensagem: `O período de gerenciamento de Guias de ${tipoModulo} ainda não foi iniciado. Liberação programada para ${dataLiberacao.toLocaleDateString('pt-BR')}.`,
            dataLiberacao: dataLiberacao.toISOString(),
            agendado_por: configRow.updated_by || "Administrador SRE",
            dataAtualServidor: dataAtualServidor.toISOString(),
            tipoModulo: tipoModulo
          });
        }
      }
    } catch (err) {
      console.error(`[MIDDLEWARE LIBERACAO TEMPORAL - ${tipoModulo}] Erro ao consultar settings:`, err);
    }

    next();
  };
};

export const verificarLiberacaoTemporal = verificarTravaModulo('QI');
export const verificarLiberacaoOcorrencia = verificarTravaModulo('OCORRENCIA');

export const authorizeRole = (roles: string[]) => {
  return (req: any, res: any, next: any) => {
    if (!req.user) {
      return res.status(401).json({ error: "Sessão não autenticada." });
    }

    const userRole = normalizeRole(req.user.role || req.user.perfil, req.user.profile);
    const allowedSet = new Set<CanonicalRole>();

    for (const r of roles || []) {
      const upper = String(r || "").trim().toUpperCase();
      if (["ADMIN_SRE", "ADMIN_CENTRAL", "ADMIN", "SUPER_ADMIN", "SRE_ADMIN"].includes(upper)) {
        allowedSet.add("ADMIN_SRE");
      } else if (["TAXADOR", "SRE"].includes(upper)) {
        allowedSet.add("TAXADOR");
      } else if (upper === "DIRETOR") {
        allowedSet.add("DIRETOR");
      } else if (["SECRETARIO", "EMISSOR", "SERVIDOR", "SCHOOL_USER"].includes(upper)) {
        allowedSet.add("SECRETARIO");
      } else if (upper === "SCHOOL") {
        allowedSet.add("DIRETOR");
        allowedSet.add("SECRETARIO");
      }
    }

    if (roles && roles.length > 0 && !allowedSet.has(userRole)) {
      return res.status(403).json({ error: "Acesso não autorizado para este perfil.", code: "UNAUTHORIZED_ROLE" });
    }

    return next();
  };
};

/**
 * Middleware para impor isolamento geográfico Multi-Tenant entre os 4 perfis ativos:
 * Nível 1: ADMIN_SRE (Administrador Regional da SRE — Governança, Matrizes, Prazos e Auditoria)
 * Nível 2: TAXADOR (Taxador SRE — Auditoria da Fila Regional e Calculadora Previdenciária)
 * Nível 3: DIRETOR, SECRETARIO (Unidade Escolar — Subordinados à Escola/SRE)
 */
export const enforceTenantIsolation = (minRequiredLevel: 1 | 2 | 3) => {
  return (req: any, res: any, next: any) => {
    if (!req.user) {
      return res.status(401).json({ error: "Sessão não autenticada." });
    }

    if (req.user.ativo === 0 || req.user.status === "Inativo") {
      return res.status(403).json({ error: "Conta de usuário desativada pelo Administrador SRE." });
    }

    const role = normalizeRole(req.user.role || req.user.perfil, req.user.profile);
    let userLevel = 3;
    if (role === "ADMIN_SRE") {
      userLevel = 1;
    } else if (role === "TAXADOR") {
      userLevel = 2;
    }

    if (userLevel > minRequiredLevel) {
      return res.status(403).json({
        error: `Acesso Negado: Perfil ${role} não possui privilégios necessários.`,
        code: "HIERARCHY_VIOLATION_VERTICAL"
      });
    }

    // ADMIN_SRE com escopo GLOBAL possui acesso irrestrito
    const userSre = req.user.sre_id || req.user.municipio_sre;
    if (userLevel === 1 && (!userSre || userSre === "GLOBAL")) {
      return next();
    }

    const targetSre = req.params.sre_id || req.body.sre_id || req.query.sre_id || req.headers["x-target-sre"];
    if (targetSre && targetSre !== "GLOBAL" && userSre && userSre !== targetSre) {
      return res.status(403).json({
        error: "Acesso Negado: Violação de barreira geográfica Multi-Tenant entre SREs.",
        code: "MULTI_TENANT_BARRIER_VIOLATION"
      });
    }

    next();
  };
};

import Database from "better-sqlite3";
import pg from "pg";
import path from "path";
import fs from "fs";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { seedTrainingDemoGuides } from "./trainingSeed.js";

dotenv.config();

// Determine Database Engine & URL
const rawDatabaseUrl = process.env.DATABASE_URL || "";
export const isPostgres = rawDatabaseUrl.startsWith("postgres://") || rawDatabaseUrl.startsWith("postgresql://");

let pgPool: pg.Pool | null = null;
let sqliteDb: Database.Database | null = null;

if (isPostgres) {
  console.log("[DATABASE] Conectando ao banco de dados remoto: Supabase (PostgreSQL)...");
  const isLocal = rawDatabaseUrl.includes("localhost") || rawDatabaseUrl.includes("127.0.0.1");
  pgPool = new pg.Pool({
    connectionString: rawDatabaseUrl,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 20, // Pool size adaptado para Supabase Transaction/Session Pooler
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });

  pgPool.on("error", (err) => {
    console.error("[DATABASE POOL ERROR] Erro inesperado no pool PostgreSQL:", err);
  });
} else {
  let dbPath = process.env.DATABASE_PATH || rawDatabaseUrl || path.join(process.cwd(), "database.sqlite");
  if (dbPath.startsWith("file:")) dbPath = dbPath.replace(/^file:/, "");
  if (dbPath.startsWith("sqlite:")) dbPath = dbPath.replace(/^sqlite:/, "");

  let finalDbPath = dbPath;
  try {
    const dbDir = path.dirname(dbPath);
    if (dbDir && dbDir !== "." && !fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
  } catch (err) {
    console.warn(`[DATABASE] Não foi possível criar diretório: ${dbPath}. Usando database.sqlite local.`);
    finalDbPath = path.join(process.cwd(), "database.sqlite");
  }

  console.log(`[DATABASE] Iniciando SQLite local de fallback em: ${finalDbPath}`);
  sqliteDb = new Database(finalDbPath);

  try {
    sqliteDb.exec("PRAGMA journal_mode=WAL;");
    sqliteDb.exec("PRAGMA synchronous=NORMAL;");
    sqliteDb.exec("PRAGMA busy_timeout=5000;");
    sqliteDb.exec("PRAGMA foreign_keys=ON;");
  } catch (walErr) {
    console.error("[DATABASE] Falha ao ativar modo WAL no SQLite:", walErr);
  }
}

/**
 * Converte placeholders e comandos específicos do SQLite para PostgreSQL
 */
export function convertSqliteToPostgres(sql: string): string {
  let index = 1;
  // Substitui placeholders '?' por '$1', '$2', ...
  let pgSql = sql.replace(/\?/g, () => `$${index++}`);

  // Compatibilidade com funções de data
  pgSql = pgSql.replace(/datetime\('now',\s*'-(\d+)\s*minutes?'\)/gi, "CURRENT_TIMESTAMP - INTERVAL '$1 minutes'");
  pgSql = pgSql.replace(/datetime\('now',\s*'\+(\d+)\s*minutes?'\)/gi, "CURRENT_TIMESTAMP + INTERVAL '$1 minutes'");
  pgSql = pgSql.replace(/datetime\('now'\)/gi, "CURRENT_TIMESTAMP");
  pgSql = pgSql.replace(/DATETIME DEFAULT CURRENT_TIMESTAMP/gi, "TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP");
  pgSql = pgSql.replace(/DATETIME/gi, "TIMESTAMPTZ");
  pgSql = pgSql.replace(/INTEGER PRIMARY KEY AUTOINCREMENT/gi, "SERIAL PRIMARY KEY");

  return pgSql;
}

/**
 * Interface unificada para execução de consultas (compatível com SQLite e PostgreSQL)
 */
export const db = {
  isPostgres,
  getPool: () => pgPool,
  getSqlite: () => sqliteDb,

  // Executa query e retorna todas as linhas
  async query<T = any>(sqlText: string, params: any[] = []): Promise<T[]> {
    if (isPostgres && pgPool) {
      const pgSql = convertSqliteToPostgres(sqlText);
      const res = await pgPool.query(pgSql, params);
      return res.rows as T[];
    } else if (sqliteDb) {
      return sqliteDb.prepare(sqlText).all(...params) as T[];
    }
    return [];
  },

  // Executa query e retorna a primeira linha
  async queryOne<T = any>(sqlText: string, params: any[] = []): Promise<T | null> {
    if (isPostgres && pgPool) {
      const pgSql = convertSqliteToPostgres(sqlText);
      const res = await pgPool.query(pgSql, params);
      return (res.rows[0] as T) || null;
    } else if (sqliteDb) {
      return (sqliteDb.prepare(sqlText).get(...params) as T) || null;
    }
    return null;
  },

  // Executa comando de escrita (INSERT, UPDATE, DELETE)
  async execute(sqlText: string, params: any[] = []): Promise<{ changes: number; lastInsertRowid?: any }> {
    if (isPostgres && pgPool) {
      let pgSql = convertSqliteToPostgres(sqlText);
      // Se for INSERT e não tiver RETURNING, adiciona RETURNING id para capturar lastInsertRowid
      if (/^\s*INSERT\s+INTO/i.test(pgSql) && !/RETURNING/i.test(pgSql)) {
        pgSql += " RETURNING id";
      }
      try {
        const res = await pgPool.query(pgSql, params);
        return {
          changes: res.rowCount || 0,
          lastInsertRowid: res.rows?.[0]?.id ?? null,
        };
      } catch (err) {
        // Se falhar por causa de RETURNING id (tabela com PK com outro nome), tenta sem RETURNING
        const fallbackSql = convertSqliteToPostgres(sqlText);
        const res = await pgPool.query(fallbackSql, params);
        return {
          changes: res.rowCount || 0,
          lastInsertRowid: null,
        };
      }
    } else if (sqliteDb) {
      const info = sqliteDb.prepare(sqlText).run(...params);
      return {
        changes: info.changes,
        lastInsertRowid: info.lastInsertRowid,
      };
    }
    return { changes: 0 };
  },

  // Executa script SQL multi-statement
  exec(sqlText: string): void {
    if (sqliteDb) {
      sqliteDb.exec(sqlText);
    } else if (pgPool) {
      const pgSql = convertSqliteToPostgres(sqlText);
      pgPool.query(pgSql).catch((err) => {
        console.error("[DATABASE] Erro ao executar db.exec no PostgreSQL:", err.message);
      });
    }
  },

  // Compatibilidade com a API db.prepare(sql).get / all / run
  prepare(sqlText: string) {
    if (sqliteDb) {
      return sqliteDb.prepare(sqlText);
    }
    
    // Wrapper para PostgreSQL quando chamado no estilo synchronous prepare
    return {
      get: (...args: any[]) => {
        console.warn(`[DATABASE] db.prepare('${sqlText.slice(0, 40)}...').get() chamado em modo PostgreSQL. Use db.queryOne() para melhor performance assíncrona.`);
        return undefined;
      },
      all: (...args: any[]) => {
        console.warn(`[DATABASE] db.prepare('${sqlText.slice(0, 40)}...').all() chamado em modo PostgreSQL. Use db.query() para melhor performance assíncrona.`);
        return [];
      },
      run: (...args: any[]) => {
        if (pgPool) {
          const pgSql = convertSqliteToPostgres(sqlText);
          pgPool.query(pgSql, args).catch((err) => {
            console.error("[DATABASE] Erro ao executar prepare.run no PostgreSQL:", err.message);
          });
        }
        return { changes: 1, lastInsertRowid: 1 };
      },
      getAsync: async (...args: any[]) => {
        return db.queryOne(sqlText, args);
      },
      allAsync: async (...args: any[]) => {
        return db.query(sqlText, args);
      },
      runAsync: async (...args: any[]) => {
        return db.execute(sqlText, args);
      }
    };
  },

  transaction<T extends (...args: any[]) => any>(fn: T): T {
    if (sqliteDb) {
      return sqliteDb.transaction(fn);
    }
    return fn;
  }
};

/**
 * Inicialização e Seed do Banco de Dados
 */
export async function initDb(): Promise<void> {
  console.log(`[DATABASE] Inicializando tabelas e seeds (${isPostgres ? "Supabase PostgreSQL" : "SQLite Local"})...`);

  if (isPostgres && pgPool) {
    try {
      const schemaPath = path.resolve(process.cwd(), "supabase", "schema.sql");
      if (fs.existsSync(schemaPath)) {
        const schemaSql = fs.readFileSync(schemaPath, "utf-8");
        await pgPool.query(schemaSql);
        console.log("[DATABASE] ✅ Schema e seeds do Supabase PostgreSQL carregados com sucesso!");
      }
    } catch (err: any) {
      console.error("[DATABASE ERROR] Falha ao inicializar schema no PostgreSQL:", err.message || err);
    }
    return;
  }

  if (!sqliteDb) return;

  // Inicialização SQLite (Fallback Local)
  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS administradores (
      id_admin INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT,
      email TEXT UNIQUE,
      password_hash TEXT,
      status TEXT,
      telefone TEXT,
      ramal TEXT,
      avatar_url TEXT,
      masp TEXT,
      cargo TEXT
    );

    CREATE TABLE IF NOT EXISTS sres (
      id_sre INTEGER PRIMARY KEY AUTOINCREMENT,
      nome_sre TEXT UNIQUE,
      email_admin TEXT UNIQUE,
      password_hash TEXT,
      status TEXT DEFAULT 'Ativo',
      cidade TEXT,
      superintendente TEXT,
      data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP,
      telefone TEXT,
      ramal TEXT,
      avatar_url TEXT,
      masp TEXT,
      cargo TEXT,
      nome TEXT
    );

    CREATE TABLE IF NOT EXISTS escolas (
      id_escola INTEGER PRIMARY KEY AUTOINCREMENT,
      codigo_escola TEXT UNIQUE,
      nome_escola TEXT,
      municipio_sre TEXT,
      email_escola TEXT UNIQUE,
      password_hash TEXT,
      status TEXT,
      data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP,
      must_change_password INTEGER DEFAULT 1,
      sre_id INTEGER,
      telefone TEXT,
      ramal TEXT,
      avatar_url TEXT,
      masp TEXT,
      cargo TEXT,
      nome TEXT,
      cpf TEXT
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE,
      password TEXT,
      role TEXT,
      municipio_sre TEXT DEFAULT NULL,
      nome TEXT DEFAULT NULL,
      status TEXT DEFAULT 'Ativo'
    );

    CREATE TABLE IF NOT EXISTS school_users (
      id_user INTEGER PRIMARY KEY AUTOINCREMENT,
      escola_id INTEGER,
      email TEXT UNIQUE,
      password_hash TEXT,
      role TEXT,
      nome TEXT,
      masp TEXT,
      status TEXT DEFAULT 'Ativo',
      must_change_password INTEGER DEFAULT 0,
      telefone TEXT,
      ramal TEXT,
      avatar_url TEXT,
      cargo TEXT,
      unidade_vinculada TEXT,
      cpf TEXT,
      email_escola TEXT,
      FOREIGN KEY(escola_id) REFERENCES escolas(id_escola)
    );

    CREATE TABLE IF NOT EXISTS uploads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT,
      user_id INTEGER,
      escola_id INTEGER,
      sre_id INTEGER,
      status TEXT,
      extracted_data TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      rejection_notes TEXT,
      is_immutable INTEGER DEFAULT 0,
      signature_hash TEXT,
      FOREIGN KEY(escola_id) REFERENCES escolas(id_escola)
    );

    CREATE TABLE IF NOT EXISTS uploads_ocorrencia (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT,
      user_id INTEGER,
      escola_id INTEGER,
      sre_id INTEGER,
      status TEXT,
      extracted_data TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      rejection_notes TEXT,
      is_immutable INTEGER DEFAULT 0,
      signature_hash TEXT,
      FOREIGN KEY(escola_id) REFERENCES escolas(id_escola)
    );

    CREATE TABLE IF NOT EXISTS retention_backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      username TEXT,
      role TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      volume_items INTEGER
    );

    CREATE TABLE IF NOT EXISTS retention_deletion_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      volume_deleted INTEGER,
      had_prior_backup INTEGER DEFAULT 0,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      details TEXT
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      username TEXT,
      role TEXT,
      endpoint TEXT,
      method TEXT,
      status_code INTEGER,
      details TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT,
      token TEXT UNIQUE,
      expires_at TEXT,
      ip_address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS invite_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT UNIQUE NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL,
      escola_id INTEGER,
      created_by INTEGER,
      used INTEGER DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS qi_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      documento_id INTEGER,
      codigo_unidade TEXT,
      usuario_email TEXT,
      usuario_role TEXT,
      acao_realizada TEXT,
      payload_alteracao TEXT,
      timestamp_ip TEXT
    );

    CREATE TABLE IF NOT EXISTS qi_audit_logs_ocorrencia (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      documento_id INTEGER,
      codigo_unidade TEXT,
      usuario_email TEXT,
      usuario_role TEXT,
      acao_realizada TEXT,
      payload_alteracao TEXT,
      timestamp_ip TEXT
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_by TEXT DEFAULT 'admin@educacao.mg.gov.br',
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS requerimentos (
      id_requerimento TEXT PRIMARY KEY,
      id_guia_ocorrencia INTEGER,
      nome_arquivo_original TEXT,
      path_armazenamento TEXT,
      data_hora_upload DATETIME DEFAULT CURRENT_TIMESTAMP,
      usuario_upload_id INTEGER,
      codigo_inep_escola TEXT,
      status_vinculo TEXT,
      nome_extraido TEXT,
      masp_extraido TEXT,
      cargo_extraido TEXT,
      nome_manual TEXT,
      masp_manual TEXT,
      cargo_manual TEXT,
      motivo_ausencia TEXT,
      is_confirmed INTEGER DEFAULT 0,
      FOREIGN KEY(id_guia_ocorrencia) REFERENCES uploads_ocorrencia(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS logs_auditoria_sistema (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      id_guia_ocorrencia INTEGER,
      codigo_inep_escola TEXT,
      usuario_id INTEGER,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      nome_ocr TEXT,
      masp_ocr TEXT,
      cargo_ocr TEXT,
      resultado_match TEXT,
      justificativa TEXT
    );

    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      senha_hash TEXT NOT NULL,
      perfil TEXT CHECK(perfil IN ('ADMIN_SRE', 'TAXADOR', 'DIRETOR', 'SECRETARIO')) NOT NULL,
      sre_id TEXT DEFAULT 'GLOBAL',
      escola_id INTEGER DEFAULT NULL,
      ativo INTEGER DEFAULT 1,
      nome TEXT,
      masp TEXT,
      data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(escola_id) REFERENCES escolas(id_escola)
    );

    CREATE TABLE IF NOT EXISTS google_credentials (
      email TEXT PRIMARY KEY,
      access_token TEXT,
      refresh_token TEXT,
      expiry_date INTEGER,
      connected_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS guia_faltas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      escola_id INTEGER NOT NULL,
      sre_id INTEGER NOT NULL,
      masp TEXT NOT NULL,
      nome_completo TEXT NOT NULL,
      cargo TEXT NOT NULL,
      sitex TEXT NOT NULL,
      motivo TEXT,
      periodo TEXT,
      informacoes TEXT NOT NULL,
      status TEXT DEFAULT 'EM_DIGITACAO',
      signature_emissor TEXT,
      signature_director TEXT,
      taxado_por TEXT,
      taxado_at DATETIME,
      rejection_notes TEXT,
      created_by_email TEXT NOT NULL,
      created_by_name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(escola_id) REFERENCES escolas(id_escola)
    );

    CREATE TABLE IF NOT EXISTS suporte_chamados (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      escola_id INTEGER DEFAULT NULL,
      sre_id TEXT DEFAULT 'GLOBAL',
      emissor_id INTEGER DEFAULT NULL,
      emissor_nome TEXT NOT NULL,
      emissor_email TEXT NOT NULL,
      mensagem_duvida TEXT NOT NULL,
      topico_relacionado TEXT DEFAULT 'Geral',
      taxador_destino_email TEXT DEFAULT NULL,
      status TEXT DEFAULT 'ABERTO' CHECK(status IN ('ABERTO', 'EM_ATENDIMENTO', 'RESPONDIDO', 'RESOLVIDO', 'CANCELADO')),
      resposta_taxador TEXT DEFAULT NULL,
      taxador_nome TEXT DEFAULT NULL,
      taxador_email TEXT DEFAULT NULL,
      criado_em_utc DATETIME DEFAULT CURRENT_TIMESTAMP,
      respondido_em_utc DATETIME DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS notificacoes_urgentes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sre_id TEXT NOT NULL,
      escola_id INTEGER DEFAULT NULL,
      escola_nome TEXT NOT NULL,
      tipo_guia TEXT NOT NULL,
      referencia_id INTEGER DEFAULT NULL,
      motivo_urgencia TEXT NOT NULL,
      prazo_fatal DATETIME DEFAULT NULL,
      criado_em_utc DATETIME DEFAULT CURRENT_TIMESTAMP,
      status TEXT DEFAULT 'PENDENTE' CHECK(status IN ('PENDENTE', 'LIDO', 'AUDITADO', 'DISPENSADO')),
      lido_por_taxador TEXT DEFAULT NULL,
      lido_em_utc DATETIME DEFAULT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_uploads_escola ON uploads(escola_id, status);
    CREATE INDEX IF NOT EXISTS idx_uploads_created ON uploads(created_at);
    CREATE INDEX IF NOT EXISTS idx_uploads_ocorrencia_escola ON uploads_ocorrencia(escola_id, status);
    CREATE INDEX IF NOT EXISTS idx_guia_faltas_escola ON guia_faltas(escola_id, status);
    CREATE INDEX IF NOT EXISTS idx_guia_faltas_masp ON guia_faltas(masp);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp, user_id);
    CREATE INDEX IF NOT EXISTS idx_school_users_email ON school_users(email);
    CREATE INDEX IF NOT EXISTS idx_usuarios_email ON usuarios(email);
    CREATE INDEX IF NOT EXISTS idx_escolas_codigo ON escolas(codigo_escola);
  `);

  // Migração automática para unificação dos 4 perfis RBAC em bancos SQLite existentes
  try {
    const usuariosSchema = sqliteDb.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'usuarios'").get() as { sql?: string } | undefined;
    if (usuariosSchema?.sql && (usuariosSchema.sql.includes("'ADMIN_CENTRAL'") || usuariosSchema.sql.includes("'EMISSOR'") || !usuariosSchema.sql.includes("'SECRETARIO'"))) {
      console.log("[DATABASE MIGRATION] Atualizando constraint CHECK da tabela usuarios para 4 perfis (ADMIN_SRE, TAXADOR, DIRETOR, SECRETARIO)...");
      sqliteDb.exec("PRAGMA foreign_keys=OFF;");
      const migrateTx = sqliteDb.transaction(() => {
        sqliteDb!.exec(`
          CREATE TABLE usuarios_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            senha_hash TEXT NOT NULL,
            perfil TEXT CHECK(perfil IN ('ADMIN_SRE', 'TAXADOR', 'DIRETOR', 'SECRETARIO')) NOT NULL,
            sre_id TEXT DEFAULT 'GLOBAL',
            escola_id INTEGER DEFAULT NULL,
            ativo INTEGER DEFAULT 1,
            nome TEXT,
            masp TEXT,
            data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(escola_id) REFERENCES escolas(id_escola)
          );
          INSERT INTO usuarios_new (id, email, senha_hash, perfil, sre_id, escola_id, ativo, nome, masp, data_cadastro)
          SELECT
            id,
            email,
            senha_hash,
            CASE
              WHEN perfil IN ('ADMIN_CENTRAL', 'ADMIN', 'SUPER_ADMIN', 'ADMIN_SRE') THEN 'ADMIN_SRE'
              WHEN perfil IN ('EMISSOR', 'SERVIDOR', 'SCHOOL_USER', 'SECRETARIO') THEN 'SECRETARIO'
              WHEN perfil IN ('TAXADOR', 'DIRETOR') THEN perfil
              ELSE 'SECRETARIO'
            END,
            sre_id,
            escola_id,
            ativo,
            nome,
            masp,
            data_cadastro
          FROM usuarios;
          DROP TABLE usuarios;
          ALTER TABLE usuarios_new RENAME TO usuarios;
          CREATE INDEX IF NOT EXISTS idx_usuarios_email ON usuarios(email);
        `);
      });
      migrateTx();
      sqliteDb.exec("PRAGMA foreign_keys=ON;");
      console.log("[DATABASE MIGRATION] ✅ Tabela usuarios migrada com sucesso.");
    }

    // Normalização de registros legados em school_users e users
    sqliteDb.exec(`
      UPDATE school_users SET role = 'SECRETARIO' WHERE role IN ('EMISSOR', 'SERVIDOR', 'SCHOOL_USER');
      UPDATE users SET role = 'ADMIN_SRE' WHERE role IN ('ADMIN', 'ADMIN_CENTRAL', 'SUPER_ADMIN');
      UPDATE users SET role = 'TAXADOR' WHERE role IN ('SRE');
      UPDATE users SET role = 'SECRETARIO' WHERE role IN ('EMISSOR', 'SERVIDOR', 'SCHOOL', 'SCHOOL_USER');
    `);
  } catch (migErr) {
    console.error("[DATABASE MIGRATION] Erro na migração automática de perfis:", migErr);
    try { sqliteDb.exec("PRAGMA foreign_keys=ON;"); } catch {}
  }

  // Seed default data for SQLite fallback
  const salt = bcrypt.genSaltSync(10);
  const defaultAdminPass = bcrypt.hashSync("admin123", salt);
  const defaultSuperAdminPass = bcrypt.hashSync("superadmin123", salt);
  const defaultSchoolPass = bcrypt.hashSync("escola123", salt);
  const defaultSrePass = bcrypt.hashSync("sre123", salt);

  try {
    const checkAdmin = sqliteDb.prepare("SELECT * FROM administradores WHERE email = ?").get("admin@educacao.mg.gov.br");
    if (!checkAdmin) {
      sqliteDb.prepare(`
        INSERT INTO administradores (nome, email, password_hash, status) 
        VALUES ('Administrador SRE', 'admin@educacao.mg.gov.br', ?, 'Ativo')
      `).run(defaultAdminPass);
    } else {
      sqliteDb.prepare("UPDATE administradores SET password_hash = ?, status = 'Ativo' WHERE email = ?").run(defaultAdminPass, "admin@educacao.mg.gov.br");
    }

    const checkAdminUser = sqliteDb.prepare("SELECT * FROM usuarios WHERE LOWER(email) = LOWER(?)").get("admin@educacao.mg.gov.br");
    if (!checkAdminUser) {
      sqliteDb.prepare(`
        INSERT INTO usuarios (email, senha_hash, perfil, sre_id, ativo, nome)
        VALUES ('admin@educacao.mg.gov.br', ?, 'ADMIN_SRE', 'GLOBAL', 1, 'Administrador SRE')
      `).run(defaultAdminPass);
    } else {
      sqliteDb.prepare("UPDATE usuarios SET senha_hash = ?, perfil = 'ADMIN_SRE', ativo = 1 WHERE LOWER(email) = LOWER(?)").run(defaultAdminPass, "admin@educacao.mg.gov.br");
    }

    const authorizedEmailsList = (process.env.AUTHORIZED_EMAILS || "fernando.nunes@educacao.mg.gov.br,ariane.pedrosa@educacao.mg.gov.br,elienay.domingues@educacao.mg.gov.br,vanessa.oliveira@educacao.mg.gov.br")
      .split(",")
      .map(e => e.trim().toLowerCase())
      .filter(Boolean);

    for (const email of authorizedEmailsList) {
      const namePart = email.split("@")[0].split(".").map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(" ");
      const checkAdminEmail = sqliteDb.prepare("SELECT * FROM administradores WHERE LOWER(email) = LOWER(?)").get(email);
      if (!checkAdminEmail) {
        sqliteDb.prepare(`
          INSERT INTO administradores (nome, email, password_hash, status) 
          VALUES (?, ?, ?, 'Ativo')
        `).run(namePart, email, defaultSuperAdminPass);
      } else {
        sqliteDb.prepare("UPDATE administradores SET password_hash = ?, status = 'Ativo' WHERE LOWER(email) = LOWER(?)").run(defaultSuperAdminPass, email);
      }

      const checkUserEmail = sqliteDb.prepare("SELECT * FROM usuarios WHERE LOWER(email) = LOWER(?)").get(email);
      if (!checkUserEmail) {
        sqliteDb.prepare(`
          INSERT INTO usuarios (email, senha_hash, perfil, sre_id, ativo, nome)
          VALUES (?, ?, 'ADMIN_SRE', 'GLOBAL', 1, ?)
        `).run(email, defaultSuperAdminPass, namePart);
      } else {
        sqliteDb.prepare("UPDATE usuarios SET senha_hash = ?, perfil = 'ADMIN_SRE', ativo = 1 WHERE LOWER(email) = LOWER(?)").run(defaultSuperAdminPass, email);
      }
    }

    // Seed Test User for Homologation (TEST_USER / TEST_PASSWORD)
    const testUserPass = process.env.TEST_PASSWORD || "QA_sucesso_2026!";
    const testUserPassHash = bcrypt.hashSync(testUserPass, salt);
    const testUserEmails = Array.from(new Set([
      (process.env.TEST_USER || "teste.homologacao@educacao.mg.gov.br").trim().toLowerCase(),
      "teste.homologacao@educacao.mg.gov.br",
      "teste.homolacao@educacao.mg.gov.br"
    ]));

    for (const testEmail of testUserEmails) {
      const checkTestAdmin = sqliteDb.prepare("SELECT * FROM administradores WHERE LOWER(email) = LOWER(?)").get(testEmail);
      if (!checkTestAdmin) {
        sqliteDb.prepare(`
          INSERT INTO administradores (nome, email, password_hash, status) 
          VALUES ('Teste Homologação', ?, ?, 'Ativo')
        `).run(testEmail, testUserPassHash);
      } else {
        sqliteDb.prepare("UPDATE administradores SET password_hash = ?, status = 'Ativo' WHERE LOWER(email) = LOWER(?)").run(testUserPassHash, testEmail);
      }

      const checkTestUsuario = sqliteDb.prepare("SELECT * FROM usuarios WHERE LOWER(email) = LOWER(?)").get(testEmail);
      if (!checkTestUsuario) {
        sqliteDb.prepare(`
          INSERT INTO usuarios (email, senha_hash, perfil, sre_id, ativo, nome)
          VALUES (?, ?, 'ADMIN_SRE', 'GLOBAL', 1, 'Teste Homologação')
        `).run(testEmail, testUserPassHash);
      } else {
        sqliteDb.prepare("UPDATE usuarios SET senha_hash = ?, perfil = 'ADMIN_SRE', ativo = 1 WHERE LOWER(email) = LOWER(?)").run(testUserPassHash, testEmail);
      }
    }

    const checkSre = sqliteDb.prepare("SELECT * FROM sres WHERE nome_sre = ?").get("Carangola");
    if (!checkSre) {
      sqliteDb.prepare(`
        INSERT INTO sres (nome_sre, email_admin, password_hash, status, cidade, superintendente) 
        VALUES ('Carangola', 'sre.carangola@educacao.mg.gov.br', ?, 'Ativo', 'Carangola', 'Superintendência Regional de Ensino de Carangola')
      `).run(defaultSrePass);
    } else {
      sqliteDb.prepare("UPDATE sres SET password_hash = ?, status = 'Ativo' WHERE nome_sre = ?").run(defaultSrePass, "Carangola");
    }

    // Seed Usuário Taxador Regional SRE (Para análise e homologação de guias)
    const checkTaxadorUser = sqliteDb.prepare("SELECT * FROM usuarios WHERE LOWER(email) = LOWER(?)").get("taxador.carangola@educacao.mg.gov.br");
    if (!checkTaxadorUser) {
      sqliteDb.prepare(`
        INSERT INTO usuarios (email, senha_hash, perfil, sre_id, ativo, nome, masp)
        VALUES ('taxador.carangola@educacao.mg.gov.br', ?, 'TAXADOR', 'Carangola', 1, 'Eduardo Silveira Mendes (Taxador SRE)', '648.192-1')
      `).run(defaultSrePass);
    } else {
      sqliteDb.prepare("UPDATE usuarios SET senha_hash = ?, perfil = 'TAXADOR', sre_id = 'Carangola', ativo = 1, nome = 'Eduardo Silveira Mendes (Taxador SRE)' WHERE LOWER(email) = LOWER(?)").run(defaultSrePass, "taxador.carangola@educacao.mg.gov.br");
    }

    const checkTaxadorLegacy = sqliteDb.prepare("SELECT * FROM users WHERE username = ? OR username = ?").get("taxador.carangola@educacao.mg.gov.br", "taxador_user");
    if (!checkTaxadorLegacy) {
      sqliteDb.prepare(`
        INSERT INTO users (username, password, role, municipio_sre, nome, status)
        VALUES ('taxador.carangola@educacao.mg.gov.br', ?, 'TAXADOR', 'Carangola', 'Eduardo Silveira Mendes (Taxador SRE)', 'Ativo')
      `).run(defaultSrePass);
    } else {
      sqliteDb.prepare("UPDATE users SET password = ?, role = 'TAXADOR', municipio_sre = 'Carangola', status = 'Ativo' WHERE username = ? OR username = ?").run(defaultSrePass, "taxador.carangola@educacao.mg.gov.br", "taxador_user");
    }

    const checkEscola = sqliteDb.prepare("SELECT * FROM escolas WHERE codigo_escola = ?").get("5097012");
    if (!checkEscola) {
      sqliteDb.prepare(`
        INSERT INTO escolas (id_escola, codigo_escola, nome_escola, municipio_sre, email_escola, password_hash, status, must_change_password) 
        VALUES (1, '5097012', 'E.E. "Emília Esteves Marques"', 'Carangola - SRE Carangola', 'escola.5097012@educacao.mg.gov.br', ?, 'Ativo', 0)
      `).run(defaultSchoolPass);
    } else {
      sqliteDb.prepare("UPDATE escolas SET password_hash = ?, status = 'Ativo' WHERE codigo_escola = ?").run(defaultSchoolPass, "5097012");
    }

    const checkDiretor = sqliteDb.prepare("SELECT * FROM school_users WHERE email = ?").get("diretor.5097012@educacao.mg.gov.br");
    if (!checkDiretor) {
      sqliteDb.prepare(`
        INSERT INTO school_users (escola_id, email, password_hash, role, nome, masp, status, must_change_password)
        VALUES (1, 'diretor.5097012@educacao.mg.gov.br', ?, 'DIRETOR', 'Maria Célia Dornelas Carvalho', '522.960-4', 'Ativo', 0)
      `).run(defaultSchoolPass);
    } else {
      sqliteDb.prepare("UPDATE school_users SET password_hash = ?, status = 'Ativo', must_change_password = 0 WHERE email = ?").run(defaultSchoolPass, "diretor.5097012@educacao.mg.gov.br");
    }

    const checkServidor = sqliteDb.prepare("SELECT * FROM school_users WHERE email = ?").get("servidor.5097012@educacao.mg.gov.br");
    if (!checkServidor) {
      sqliteDb.prepare(`
        INSERT INTO school_users (escola_id, email, password_hash, role, nome, masp, status, must_change_password)
        VALUES (1, 'servidor.5097012@educacao.mg.gov.br', ?, 'SECRETARIO', 'Ronaldo Guedes Viana', '374.078-4', 'Ativo', 0)
      `).run(defaultSchoolPass);
    } else {
      sqliteDb.prepare("UPDATE school_users SET password_hash = ?, role = 'SECRETARIO', status = 'Ativo', must_change_password = 0 WHERE email = ?").run(defaultSchoolPass, "servidor.5097012@educacao.mg.gov.br");
    }

    // Seed Legacy/Test Users in users table
    const legacySchool = sqliteDb.prepare("SELECT * FROM users WHERE username = ?").get("school_user");
    if (!legacySchool) {
      sqliteDb.prepare(`
        INSERT INTO users (username, password, role, municipio_sre, nome, status)
        VALUES ('school_user', ?, 'SECRETARIO', 'Carangola - SRE Carangola', 'Escola Teste', 'Ativo')
      `).run(defaultSchoolPass);
    } else {
      sqliteDb.prepare("UPDATE users SET password = ?, role = 'SECRETARIO', status = 'Ativo' WHERE username = ?").run(defaultSchoolPass, "school_user");
    }

    const legacySre = sqliteDb.prepare("SELECT * FROM users WHERE username = ?").get("sre_user");
    if (!legacySre) {
      sqliteDb.prepare(`
        INSERT INTO users (username, password, role, municipio_sre, nome, status)
        VALUES ('sre_user', ?, 'TAXADOR', 'Carangola', 'Taxador Regional SRE', 'Ativo')
      `).run(defaultSrePass);
    } else {
      sqliteDb.prepare("UPDATE users SET password = ?, role = 'TAXADOR', status = 'Ativo' WHERE username = ?").run(defaultSrePass, "sre_user");
    }

    const checkSettings = sqliteDb.prepare("SELECT COUNT(*) as count FROM system_settings").get() as any;
    if (!checkSettings || checkSettings.count === 0) {
      sqliteDb.prepare(`
        INSERT OR IGNORE INTO system_settings (key, value, updated_by)
        VALUES 
          ('data_liberacao_guias', '2026-06-17T00:00:00.000Z', 'Fernando Nunes'),
          ('data_liberacao_qi', '2026-06-17T00:00:00.000Z', 'Fernando Nunes'),
          ('data_liberacao_ocorrencia', '2026-06-17T00:00:00.000Z', 'Fernando Nunes')
      `).run();
    }

    // Seed Ambiente de Treinamento e Homologação (Escola 9999999 + 4 perfis + guias demo)
    seedTrainingDemoGuides(sqliteDb);
  } catch (seedErr) {
    console.error("[DATABASE] Erro durante o seed do SQLite:", seedErr);
  }
}

import path from "path";
import fs from "fs";
import { db } from "./db.js";
import dicionarioSeed from "../src/data/tabela_componentes_curriculares.json";

// Cache em memória para resolução instantânea síncrona
const memoryCache: Map<string, string> = new Map(Object.entries(dicionarioSeed as Record<string, string>));

/**
 * Cria a tabela componentes_curriculares e realiza o Seed inicial com os códigos oficiais.
 */
export function inicializarTabelaComponentesCurriculares(): void {
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS componentes_curriculares (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        codigo_componente TEXT UNIQUE NOT NULL,
        descricao_extenso TEXT NOT NULL
      );
    `);

    // Seed inicial a partir do dicionario JSON se a tabela estiver vazia (em modo SQLite)
    const sqliteInstance = db.getSqlite();
    if (sqliteInstance) {
      const countStmt = sqliteInstance.prepare("SELECT COUNT(*) as total FROM componentes_curriculares");
      const result = countStmt.get() as { total: number };

      if (result && result.total === 0) {
        console.log("[DATABASE] Inserindo registros iniciais na tabela componentes_curriculares...");
        const insertStmt = sqliteInstance.prepare(`
          INSERT OR IGNORE INTO componentes_curriculares (codigo_componente, descricao_extenso)
          VALUES (?, ?)
        `);

        const insertMany = sqliteInstance.transaction((entries: [string, string][]) => {
          for (const [cod, desc] of entries) {
            insertStmt.run(cod, desc);
          }
        });

        insertMany(Object.entries(dicionarioSeed));
        console.log(`[DATABASE] Tabela componentes_curriculares populada com ${Object.keys(dicionarioSeed).length} registros.`);
      }
    }
  } catch (error) {
    console.error("[DATABASE ERROR] Falha ao inicializar tabela componentes_curriculares:", error);
  }
}

/**
 * Consulta síncrona com Fallback para buscar a Descrição por Extenso do Componente Curricular.
 */
export function obterComponenteCurricularPorExtenso(codigo: string | number): string {
  if (!codigo) return "";
  const codigoLimpo = String(codigo).trim();
  if (!codigoLimpo) return "";

  // 1. Busca rápida no cache em memória
  if (memoryCache.has(codigoLimpo)) {
    return memoryCache.get(codigoLimpo)!;
  }

  // 2. Busca com sufixo numérico no cache em memória
  const apenasNumeros = codigoLimpo.replace(/\D/g, "");
  if (apenasNumeros) {
    for (const [k, v] of memoryCache.entries()) {
      if (k.endsWith(`-${apenasNumeros}`) || k.endsWith(apenasNumeros)) {
        return v;
      }
    }
  }

  // 3. Fallback SQLite se ativo
  const sqliteInstance = db.getSqlite();
  if (sqliteInstance) {
    try {
      const row = sqliteInstance
        .prepare("SELECT descricao_extenso FROM componentes_curriculares WHERE codigo_componente = ?")
        .get(codigoLimpo) as { descricao_extenso: string } | undefined;

      if (row && row.descricao_extenso) {
        memoryCache.set(codigoLimpo, row.descricao_extenso);
        return row.descricao_extenso;
      }
    } catch (err) {
      // fallback
    }
  }

  // 4. Fallback Seguro (Retorna o próprio código original)
  return codigoLimpo;
}

export const obterMateriaPorExtenso = obterComponenteCurricularPorExtenso;

/**
 * Atualiza ou insere novos componentes curriculares na tabela e no arquivo JSON local.
 */
export function atualizarComponentesCurriculares(entries: [string, string][]): { inseridos: number; total: number } {
  let count = 0;

  for (const [cod, desc] of entries) {
    if (cod && desc) {
      const c = String(cod).trim();
      const d = String(desc).trim();
      memoryCache.set(c, d);
      count++;
    }
  }

  const sqliteInstance = db.getSqlite();
  if (sqliteInstance) {
    const upsertStmt = sqliteInstance.prepare(`
      INSERT INTO componentes_curriculares (codigo_componente, descricao_extenso)
      VALUES (?, ?)
      ON CONFLICT(codigo_componente) DO UPDATE SET descricao_extenso = excluded.descricao_extenso
    `);

    const updateTx = sqliteInstance.transaction((items: [string, string][]) => {
      for (const [cod, desc] of items) {
        if (cod && desc) {
          upsertStmt.run(String(cod).trim(), String(desc).trim());
        }
      }
    });

    updateTx(entries);
  }

  // Sincroniza JSON
  const novoDicionario: Record<string, string> = Object.fromEntries(memoryCache.entries());
  try {
    const jsonPath = path.resolve(process.cwd(), "src/data/tabela_componentes_curriculares.json");
    const jsonPathAlt = path.resolve(process.cwd(), "src/data/tabela_materias.json");
    const content = JSON.stringify(novoDicionario, null, 2);
    fs.writeFileSync(jsonPath, content, "utf-8");
    if (fs.existsSync(jsonPathAlt)) {
      fs.writeFileSync(jsonPathAlt, content, "utf-8");
    }
  } catch (err) {
    console.error("[DATABASE] Erro ao sincronizar JSON de componentes:", err);
  }

  return { inseridos: count, total: memoryCache.size };
}

/**
 * Retorna todos os componentes cadastrados
 */
export function listarComponentesCurriculares(): { codigo_componente: string; descricao_extenso: string }[] {
  const list: { codigo_componente: string; descricao_extenso: string }[] = [];
  for (const [k, v] of memoryCache.entries()) {
    list.push({ codigo_componente: k, descricao_extenso: v });
  }
  return list.sort((a, b) => a.codigo_componente.localeCompare(b.codigo_componente));
}

// Inicializa na carga do módulo
inicializarTabelaComponentesCurriculares();

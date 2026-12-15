import { db } from "./db.js";

export interface FaixaPrevidenciaria {
  id?: number;
  faixa_ordem: number;
  valor_min: number;
  valor_max: number;
  aliquota: number; // Porcentagem ex: 7.5 para 7.5%
  deducao: number;
}

export interface MatrizStatus {
  tipo_matriz: string;
  ultimo_upload: string;
  total_registros: number;
  nome_arquivo: string;
}

// Seed Inicial INSS (RGPS Oficial)
let faixasINSSCache: FaixaPrevidenciaria[] = [
  { faixa_ordem: 1, valor_min: 0.00, valor_max: 1412.00, aliquota: 7.5, deducao: 0.00 },
  { faixa_ordem: 2, valor_min: 1412.01, valor_max: 2666.68, aliquota: 9.0, deducao: 21.18 },
  { faixa_ordem: 3, valor_min: 2666.69, valor_max: 4000.03, aliquota: 12.0, deducao: 101.18 },
  { faixa_ordem: 4, valor_min: 4000.04, valor_max: 7786.02, aliquota: 14.0, deducao: 181.18 },
];

// Seed Inicial RPPS (Estado de Minas Gerais - LC 156/2020)
let faixasRPPSCache: FaixaPrevidenciaria[] = [
  { faixa_ordem: 1, valor_min: 0.00, valor_max: 1500.00, aliquota: 11.0, deducao: 0.00 },
  { faixa_ordem: 2, valor_min: 1500.01, valor_max: 3000.00, aliquota: 12.0, deducao: 15.00 },
  { faixa_ordem: 3, valor_min: 3000.01, valor_max: 6000.00, aliquota: 13.0, deducao: 45.00 },
  { faixa_ordem: 4, valor_min: 6000.01, valor_max: 999999.99, aliquota: 14.5, deducao: 135.00 },
];

let metadataCache: Record<string, MatrizStatus> = {
  inss: { tipo_matriz: "inss", ultimo_upload: new Date().toISOString(), total_registros: 4, nome_arquivo: "matriz_inss_oficial_padrao.xlsx" },
  rpps: { tipo_matriz: "rpps", ultimo_upload: new Date().toISOString(), total_registros: 4, nome_arquivo: "matriz_rpps_mg_padrao.xlsx" },
};

/**
 * Inicializa os schemas de tabela e insere o seed padrão de faixas previdenciárias se vazias.
 */
export function inicializarTabelasMatrizesGlobais(): void {
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS matrizes_upload_metadata (
        tipo_matriz TEXT PRIMARY KEY,
        ultimo_upload TEXT NOT NULL,
        total_registros INTEGER NOT NULL,
        nome_arquivo TEXT
      );

      CREATE TABLE IF NOT EXISTS calculadora_faixas_inss (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        faixa_ordem INTEGER NOT NULL,
        valor_min REAL NOT NULL,
        valor_max REAL NOT NULL,
        aliquota REAL NOT NULL,
        deducao REAL NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS calculadora_faixas_rpps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        faixa_ordem INTEGER NOT NULL,
        valor_min REAL NOT NULL,
        valor_max REAL NOT NULL,
        aliquota REAL NOT NULL,
        deducao REAL NOT NULL DEFAULT 0
      );
    `);

    const sqliteInstance = db.getSqlite();
    if (sqliteInstance) {
      const countInss = (sqliteInstance.prepare("SELECT COUNT(*) as total FROM calculadora_faixas_inss").get() as any)?.total || 0;
      if (countInss === 0) {
        const stmt = sqliteInstance.prepare("INSERT INTO calculadora_faixas_inss (faixa_ordem, valor_min, valor_max, aliquota, deducao) VALUES (?, ?, ?, ?, ?)");
        const tx = sqliteInstance.transaction((items) => {
          items.forEach((item: any) => stmt.run(item.faixa_ordem, item.valor_min, item.valor_max, item.aliquota, item.deducao));
        });
        tx(faixasINSSCache);
        atualizarMetadadoMatriz("inss", faixasINSSCache.length, "matriz_inss_oficial_padrao.xlsx");
      }

      const countRpps = (sqliteInstance.prepare("SELECT COUNT(*) as total FROM calculadora_faixas_rpps").get() as any)?.total || 0;
      if (countRpps === 0) {
        const stmt = sqliteInstance.prepare("INSERT INTO calculadora_faixas_rpps (faixa_ordem, valor_min, valor_max, aliquota, deducao) VALUES (?, ?, ?, ?, ?)");
        const tx = sqliteInstance.transaction((items) => {
          items.forEach((item: any) => stmt.run(item.faixa_ordem, item.valor_min, item.valor_max, item.aliquota, item.deducao));
        });
        tx(faixasRPPSCache);
        atualizarMetadadoMatriz("rpps", faixasRPPSCache.length, "matriz_rpps_mg_padrao.xlsx");
      }
    }
  } catch (error) {
    console.error("[DATABASE ERROR] Falha ao inicializar matrizes globais:", error);
  }
}

/**
 * Atualiza os metadados de auditoria do upload da matriz
 */
export function atualizarMetadadoMatriz(tipo: "componentes" | "inss" | "rpps", totalRegistros: number, nomeArquivo: string): void {
  const agora = new Date().toISOString();
  metadataCache[tipo] = {
    tipo_matriz: tipo,
    ultimo_upload: agora,
    total_registros: totalRegistros,
    nome_arquivo: nomeArquivo
  };

  const sqliteInstance = db.getSqlite();
  if (sqliteInstance) {
    try {
      sqliteInstance.prepare(`
        INSERT INTO matrizes_upload_metadata (tipo_matriz, ultimo_upload, total_registros, nome_arquivo)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(tipo_matriz) DO UPDATE SET
          ultimo_upload = excluded.ultimo_upload,
          total_registros = excluded.total_registros,
          nome_arquivo = excluded.nome_arquivo
      `).run(tipo, agora, totalRegistros, nomeArquivo);
    } catch (e) {}
  }
}

/**
 * Retorna os metadados de status de cada matriz cadastrada
 */
export function obterStatusMatrizes(): Record<string, MatrizStatus> {
  const sqliteInstance = db.getSqlite();
  if (sqliteInstance) {
    try {
      const rows = sqliteInstance.prepare("SELECT * FROM matrizes_upload_metadata").all() as MatrizStatus[];
      if (rows && rows.length > 0) {
        const result: Record<string, MatrizStatus> = {};
        for (const r of rows) {
          result[r.tipo_matriz] = r;
        }
        return result;
      }
    } catch (err) {}
  }
  return metadataCache;
}

/**
 * Substitui todas as faixas do INSS (Wipe + Reinsert)
 */
export function atualizarFaixasINSS(faixas: Omit<FaixaPrevidenciaria, "id">[], nomeArquivo: string = "componentes_inss.xlsx"): { inseridos: number } {
  faixasINSSCache = [...faixas];
  
  const sqliteInstance = db.getSqlite();
  if (sqliteInstance) {
    const tx = sqliteInstance.transaction((items: Omit<FaixaPrevidenciaria, "id">[]) => {
      sqliteInstance.prepare("DELETE FROM calculadora_faixas_inss").run();
      const stmt = sqliteInstance.prepare("INSERT INTO calculadora_faixas_inss (faixa_ordem, valor_min, valor_max, aliquota, deducao) VALUES (?, ?, ?, ?, ?)");
      let count = 0;
      items.forEach((item, index) => {
        stmt.run(item.faixa_ordem || index + 1, item.valor_min, item.valor_max, item.aliquota, item.deducao || 0);
        count++;
      });
      return count;
    });
    tx(faixas);
  }

  atualizarMetadadoMatriz("inss", faixas.length, nomeArquivo);
  return { inseridos: faixas.length };
}

/**
 * Substitui todas as faixas do RPPS (Wipe + Reinsert)
 */
export function atualizarFaixasRPPS(faixas: Omit<FaixaPrevidenciaria, "id">[], nomeArquivo: string = "componentes_rpps.xlsx"): { inseridos: number } {
  faixasRPPSCache = [...faixas];

  const sqliteInstance = db.getSqlite();
  if (sqliteInstance) {
    const tx = sqliteInstance.transaction((items: Omit<FaixaPrevidenciaria, "id">[]) => {
      sqliteInstance.prepare("DELETE FROM calculadora_faixas_rpps").run();
      const stmt = sqliteInstance.prepare("INSERT INTO calculadora_faixas_rpps (faixa_ordem, valor_min, valor_max, aliquota, deducao) VALUES (?, ?, ?, ?, ?)");
      let count = 0;
      items.forEach((item, index) => {
        stmt.run(item.faixa_ordem || index + 1, item.valor_min, item.valor_max, item.aliquota, item.deducao || 0);
        count++;
      });
      return count;
    });
    tx(faixas);
  }

  atualizarMetadadoMatriz("rpps", faixas.length, nomeArquivo);
  return { inseridos: faixas.length };
}

/**
 * Lista faixas INSS salvas
 */
export function listarFaixasINSS(): FaixaPrevidenciaria[] {
  const sqliteInstance = db.getSqlite();
  if (sqliteInstance) {
    try {
      const rows = sqliteInstance.prepare("SELECT * FROM calculadora_faixas_inss ORDER BY valor_min ASC").all() as FaixaPrevidenciaria[];
      if (rows && rows.length > 0) return rows;
    } catch {}
  }
  return faixasINSSCache;
}

/**
 * Lista faixas RPPS salvas
 */
export function listarFaixasRPPS(): FaixaPrevidenciaria[] {
  const sqliteInstance = db.getSqlite();
  if (sqliteInstance) {
    try {
      const rows = sqliteInstance.prepare("SELECT * FROM calculadora_faixas_rpps ORDER BY valor_min ASC").all() as FaixaPrevidenciaria[];
      if (rows && rows.length > 0) return rows;
    } catch {}
  }
  return faixasRPPSCache;
}

/**
 * Motor de Cálculo de Desconto Previdenciário do Servidor
 */
export function calcularDescontoPrevidenciario(salarioBruto: number, regime: "INSS" | "RPPS"): {
  salarioBruto: number;
  regime: string;
  descontoTotal: number;
  aliquotaEfetiva: number;
  detalhamentoFaixas: {
    faixa_ordem: number;
    baseCalculo: number;
    aliquota: number;
    descontoFaixa: number;
  }[];
} {
  const bruto = Math.max(0, Number(salarioBruto) || 0);
  const faixas = (regime === "INSS" ? listarFaixasINSS() : listarFaixasRPPS())
    .sort((a, b) => a.valor_min - b.valor_min);

  let descontoAcumulado = 0;
  const detalhamento: { faixa_ordem: number; baseCalculo: number; aliquota: number; descontoFaixa: number }[] = [];

  if (regime === "INSS") {
    // Cálculo Progressivo por Faixas INSS (com teto na última faixa)
    for (const f of faixas) {
      if (bruto > f.valor_min) {
        const tetoFaixa = f.valor_max;
        const pisoFaixa = f.valor_min;
        const valorNaFaixa = Math.min(bruto, tetoFaixa) - (pisoFaixa > 0 ? pisoFaixa - 0.01 : 0);
        const baseCalculo = Math.max(0, valorNaFaixa);
        const desconto = (baseCalculo * f.aliquota) / 100;

        descontoAcumulado += desconto;
        detalhamento.push({
          faixa_ordem: f.faixa_ordem,
          baseCalculo: Number(baseCalculo.toFixed(2)),
          aliquota: f.aliquota,
          descontoFaixa: Number(desconto.toFixed(2)),
        });

        if (bruto <= tetoFaixa) break;
      }
    }
  } else {
    // Cálculo Progressivo RPPS MG (LC 156/2020)
    for (const f of faixas) {
      if (bruto > f.valor_min) {
        const tetoFaixa = f.valor_max;
        const pisoFaixa = f.valor_min;
        const valorNaFaixa = Math.min(bruto, tetoFaixa) - (pisoFaixa > 0 ? pisoFaixa - 0.01 : 0);
        const baseCalculo = Math.max(0, valorNaFaixa);
        const desconto = (baseCalculo * f.aliquota) / 100;

        descontoAcumulado += desconto;
        detalhamento.push({
          faixa_ordem: f.faixa_ordem,
          baseCalculo: Number(baseCalculo.toFixed(2)),
          aliquota: f.aliquota,
          descontoFaixa: Number(desconto.toFixed(2)),
        });

        if (bruto <= tetoFaixa) break;
      }
    }
  }

  const aliquotaEfetiva = bruto > 0 ? (descontoAcumulado / bruto) * 100 : 0;

  return {
    salarioBruto: Number(bruto.toFixed(2)),
    regime,
    descontoTotal: Number(descontoAcumulado.toFixed(2)),
    aliquotaEfetiva: Number(aliquotaEfetiva.toFixed(2)),
    detalhamentoFaixas: detalhamento,
  };
}

// Inicializa na carga
inicializarTabelasMatrizesGlobais();

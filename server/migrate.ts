import pg from "pg";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";

dotenv.config();

async function runMigration() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl || (!databaseUrl.startsWith("postgres://") && !databaseUrl.startsWith("postgresql://"))) {
    console.error("\n❌ ERRO: A variável de ambiente DATABASE_URL não foi definida com uma URL válida do PostgreSQL/Supabase.");
    console.error("Exemplo: DATABASE_URL=\"postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres\"\n");
    process.exit(1);
  }

  console.log("\n========================================================");
  console.log("🚀 INICIANDO MIGRAÇÃO DO BANCO DE DADOS (SUPABASE POSTGRESQL)");
  console.log("========================================================");

  const isLocal = databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    connectionTimeoutMillis: 10000,
  });

  try {
    const client = await pool.connect();
    console.log("✅ Conexão com Supabase PostgreSQL estabelecida com sucesso!");

    const schemaPath = path.resolve(process.cwd(), "supabase", "schema.sql");
    if (!fs.existsSync(schemaPath)) {
      throw new Error(`Arquivo de schema não encontrado em: ${schemaPath}`);
    }

    const schemaSql = fs.readFileSync(schemaPath, "utf-8");
    console.log(`📄 Lendo arquivo de schema: ${schemaPath}`);
    console.log("⏳ Executando DDL, índices, constraints e seeds no Supabase...");

    await client.query(schemaSql);
    console.log("✅ Migração concluída com sucesso no Supabase PostgreSQL!\n");

    // Verificar contagem de tabelas criadas
    const res = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);

    console.log(`📊 Tabelas ativas no schema public (${res.rows.length}):`);
    res.rows.forEach((r, idx) => {
      console.log(`   ${idx + 1}. ${r.table_name}`);
    });

    client.release();
  } catch (err: any) {
    console.error("❌ Falha durante a execução da migração:", err.message || err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runMigration();

import pg from "pg";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

dotenv.config();

async function runSeed() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl || (!databaseUrl.startsWith("postgres://") && !databaseUrl.startsWith("postgresql://"))) {
    console.error("\n❌ ERRO: A variável de ambiente DATABASE_URL não foi definida com uma URL válida do PostgreSQL/Supabase.\n");
    process.exit(1);
  }

  console.log("\n========================================================");
  console.log("🌱 INICIANDO CARGA DE SEEDS NO SUPABASE POSTGRESQL");
  console.log("========================================================");

  const isLocal = databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    connectionTimeoutMillis: 10000,
  });

  try {
    const client = await pool.connect();
    console.log("✅ Conexão com Supabase PostgreSQL estabelecida!");

    const salt = bcrypt.genSaltSync(10);
    const defaultAdminPass = bcrypt.hashSync("admin123", salt);
    const defaultSuperAdminPass = bcrypt.hashSync("superadmin123", salt);
    const defaultSchoolPass = bcrypt.hashSync("escola123", salt);
    const defaultSrePass = bcrypt.hashSync("sre123", salt);

    // 1. SRE Carangola
    await client.query(`
      INSERT INTO sres (id_sre, nome_sre, email_admin, password_hash, status, cidade, superintendente)
      VALUES (1, 'Carangola', 'sre.carangola@educacao.mg.gov.br', $1, 'Ativo', 'Carangola', 'Superintendência Regional de Ensino de Carangola')
      ON CONFLICT (nome_sre) DO UPDATE SET 
        email_admin = EXCLUDED.email_admin,
        cidade = EXCLUDED.cidade,
        superintendente = EXCLUDED.superintendente;
    `, [defaultSrePass]);
    console.log("✅ Seed: SRE Carangola");

    // 2. Escola Padrão 5097012
    await client.query(`
      INSERT INTO escolas (id_escola, codigo_escola, nome_escola, municipio_sre, email_escola, password_hash, status, must_change_password, sre_id)
      VALUES (1, '5097012', 'E.E. "Emília Esteves Marques"', 'Carangola - SRE Carangola', 'escola.5097012@educacao.mg.gov.br', $1, 'Ativo', 0, 1)
      ON CONFLICT (codigo_escola) DO UPDATE SET 
        nome_escola = EXCLUDED.nome_escola,
        email_escola = EXCLUDED.email_escola;
    `, [defaultSchoolPass]);
    console.log("✅ Seed: Escola 5097012");

    // 3. Usuários da Escola
    await client.query(`
      INSERT INTO school_users (escola_id, email, password_hash, role, nome, masp, status)
      VALUES 
        (1, 'diretor.5097012@educacao.mg.gov.br', $1, 'DIRETOR', 'Maria Célia Dornelas Carvalho', '522.960-4', 'Ativo'),
        (1, 'servidor.5097012@educacao.mg.gov.br', $1, 'SECRETARIO', 'Ronaldo Guedes Viana', '374.078-4', 'Ativo'),
        (1, 'escola.5097012@educacao.mg.gov.br', $1, 'SECRETARIO', 'Ronaldo Guedes Viana', '374.078-4', 'Ativo')
      ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role;
    `, [defaultSchoolPass]);
    console.log("✅ Seed: Usuários Escolares (Diretor, Secretário)");

    // 4. Administrador Regional SRE Padrão
    await client.query(`
      INSERT INTO administradores (nome, email, password_hash, status)
      VALUES ('Fernando Nunes', 'admin@educacao.mg.gov.br', $1, 'Ativo')
      ON CONFLICT (email) DO NOTHING;
    `, [defaultAdminPass]);

    await client.query(`
      INSERT INTO usuarios (email, senha_hash, perfil, sre_id, ativo, nome)
      VALUES ('admin@educacao.mg.gov.br', $1, 'ADMIN_SRE', 'GLOBAL', 1, 'Fernando Nunes')
      ON CONFLICT (email) DO UPDATE SET perfil = 'ADMIN_SRE', ativo = 1;
    `, [defaultAdminPass]);
    console.log("✅ Seed: Administrador SRE (admin@educacao.mg.gov.br)");

    // 5. E-mails Autorizados Administrador SRE
    const authorizedEmailsList = (process.env.AUTHORIZED_EMAILS || "fernando.nunes@educacao.mg.gov.br,ariane.pedrosa@educacao.mg.gov.br,elienay.domingues@educacao.mg.gov.br,vanessa.oliveira@educacao.mg.gov.br")
      .split(",")
      .map(e => e.trim().toLowerCase())
      .filter(Boolean);

    for (const email of authorizedEmailsList) {
      const namePart = email.split("@")[0].split(".").map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(" ");
      
      await client.query(`
        INSERT INTO administradores (nome, email, password_hash, status)
        VALUES ($1, $2, $3, 'Ativo')
        ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash;
      `, [namePart, email, defaultSuperAdminPass]);

      await client.query(`
        INSERT INTO usuarios (email, senha_hash, perfil, sre_id, ativo, nome)
        VALUES ($1, $2, 'ADMIN_SRE', 'GLOBAL', 1, $3)
        ON CONFLICT (email) DO UPDATE SET senha_hash = EXCLUDED.senha_hash, perfil = 'ADMIN_SRE', ativo = 1;
      `, [email, defaultSuperAdminPass, namePart]);
    }
    console.log(`✅ Seed: ${authorizedEmailsList.length} Administradores SRE Autorizados`);

    // 6. Usuário de Teste / Homologação
    const testUserPass = process.env.TEST_PASSWORD || "QA_sucesso_2026!";
    const testUserPassHash = bcrypt.hashSync(testUserPass, salt);
    const testUserEmails = Array.from(new Set([
      (process.env.TEST_USER || "teste.homologacao@educacao.mg.gov.br").trim().toLowerCase(),
      "teste.homologacao@educacao.mg.gov.br",
      "teste.homolacao@educacao.mg.gov.br"
    ]));

    for (const testEmail of testUserEmails) {
      await client.query(`
        INSERT INTO administradores (nome, email, password_hash, status)
        VALUES ('Teste Homologação', $1, $2, 'Ativo')
        ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash;
      `, [testEmail, testUserPassHash]);

      await client.query(`
        INSERT INTO usuarios (email, senha_hash, perfil, sre_id, ativo, nome)
        VALUES ($1, $2, 'ADMIN_SRE', 'GLOBAL', 1, 'Teste Homologação')
        ON CONFLICT (email) DO UPDATE SET senha_hash = EXCLUDED.senha_hash, perfil = 'ADMIN_SRE', ativo = 1;
      `, [testEmail, testUserPassHash]);
    }
    console.log("✅ Seed: Usuário de Homologação / QA configurado com sucesso");

    // 7. Equipe Regional SRE Carangola
    const regionalStaff = [
      {
        email: "taxador.carangola@educacao.mg.gov.br",
        nome: "Eduardo Silveira Mendes (Auditor Previdenciário)",
        perfil: "TAXADOR",
        sre_id: "Carangola",
        masp: "648.192-1"
      },
      {
        email: "taxador2.carangola@educacao.mg.gov.br",
        nome: "Renata Albuquerque Castro (Taxadora de Quadros)",
        perfil: "TAXADOR",
        sre_id: "Carangola",
        masp: "753.841-9"
      },
      {
        email: "sre.carangola@educacao.mg.gov.br",
        nome: "Coordenação Regional de Ensino - SRE Carangola",
        perfil: "ADMIN_SRE",
        sre_id: "Carangola",
        masp: "312.445-0"
      }
    ];

    for (const staff of regionalStaff) {
      await client.query(`
        INSERT INTO usuarios (email, senha_hash, perfil, sre_id, ativo, nome, masp)
        VALUES ($1, $2, $3, $4, 1, $5, $6)
        ON CONFLICT (email) DO UPDATE SET 
          sre_id = EXCLUDED.sre_id,
          perfil = EXCLUDED.perfil,
          nome = EXCLUDED.nome,
          masp = EXCLUDED.masp,
          ativo = 1;
      `, [staff.email, defaultSrePass, staff.perfil, staff.sre_id, staff.nome, staff.masp]);
    }
    console.log("✅ Seed: Taxadores e Equipe Regional SRE Carangola");

    // 8. Ambiente de Treinamento e Homologação (Escola Teste 9999999 + 4 Perfis)
    const trainingPassword = process.env.TRAINING_DEFAULT_PASSWORD || "Treinamento_2026!";
    const trainingPassHash = bcrypt.hashSync(trainingPassword, salt);

    await client.query(`
      INSERT INTO escolas (
        id_escola, codigo_escola, nome_escola, municipio_sre, email_escola,
        password_hash, status, must_change_password, sre_id, nome, masp
      )
      VALUES (
        9999999, '9999999', 'Escola Estadual Modelo de Treinamento SEE-MG', 'SRE Carangola',
        'escola.treinamento@educacao.mg.gov.br', $1, 'Ativo', 0, 1, 'Diretor Modelo Treinamento', '599.999-2'
      )
      ON CONFLICT (codigo_escola) DO UPDATE SET
        nome_escola = EXCLUDED.nome_escola,
        municipio_sre = EXCLUDED.municipio_sre,
        email_escola = EXCLUDED.email_escola,
        status = 'Ativo',
        must_change_password = 0;
    `, [trainingPassHash]);

    const trainingAccounts = [
      { email: "admin.treinamento@educacao.mg.gov.br", perfil: "ADMIN_SRE", sre_id: "GLOBAL", escola_id: null, nome: "Administrador SRE Treinamento", masp: "199.999-0" },
      { email: "taxador.treinamento@educacao.mg.gov.br", perfil: "TAXADOR", sre_id: "Carangola", escola_id: null, nome: "Taxador SRE Treinamento", masp: "699.999-1" },
      { email: "diretor.treinamento@educacao.mg.gov.br", perfil: "DIRETOR", sre_id: "Carangola", escola_id: 9999999, nome: "Diretor Modelo Treinamento", masp: "599.999-2" },
      { email: "secretario.treinamento@educacao.mg.gov.br", perfil: "SECRETARIO", sre_id: "Carangola", escola_id: 9999999, nome: "Secretário Modelo Treinamento", masp: "399.999-3" }
    ];

    for (const acc of trainingAccounts) {
      await client.query(`
        INSERT INTO usuarios (email, senha_hash, perfil, sre_id, escola_id, ativo, nome, masp)
        VALUES ($1, $2, $3, $4, $5, 1, $6, $7)
        ON CONFLICT (email) DO UPDATE SET
          senha_hash = EXCLUDED.senha_hash,
          perfil = EXCLUDED.perfil,
          sre_id = EXCLUDED.sre_id,
          escola_id = EXCLUDED.escola_id,
          ativo = 1,
          nome = EXCLUDED.nome,
          masp = EXCLUDED.masp;
      `, [acc.email, trainingPassHash, acc.perfil, acc.sre_id, acc.escola_id, acc.nome, acc.masp]);

      if (acc.perfil === "DIRETOR" || acc.perfil === "SECRETARIO") {
        await client.query(`
          INSERT INTO school_users (escola_id, email, password_hash, role, nome, masp, status, must_change_password)
          VALUES ($1, $2, $3, $4, $5, $6, 'Ativo', 0)
          ON CONFLICT (email) DO UPDATE SET
            escola_id = EXCLUDED.escola_id,
            password_hash = EXCLUDED.password_hash,
            role = EXCLUDED.role,
            nome = EXCLUDED.nome,
            masp = EXCLUDED.masp,
            status = 'Ativo',
            must_change_password = 0;
        `, [9999999, acc.email, trainingPassHash, acc.perfil, acc.nome, acc.masp]);
      }

      if (acc.perfil === "ADMIN_SRE") {
        await client.query(`
          INSERT INTO administradores (nome, email, password_hash, status, masp, cargo)
          VALUES ($1, $2, $3, 'Ativo', $4, 'Administrador SRE Treinamento')
          ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, status = 'Ativo';
        `, [acc.nome, acc.email, trainingPassHash, acc.masp]);
      }
    }

    const existingDemoQi = await client.query(`SELECT COUNT(*)::int AS c FROM uploads WHERE escola_id = 9999999`);
    if ((existingDemoQi.rows[0]?.c || 0) === 0) {
      await client.query(`
        INSERT INTO uploads (filename, escola_id, sre_id, status, extracted_data, is_immutable)
        VALUES
          ('TRN-Guia_QI_01_Em_Preenchimento.pdf', 9999999, 1, 'EM_PREENCHIMENTO', '{"nome_escola":"Escola Estadual Modelo de Treinamento SEE-MG","codigo":"9999999","mes_referencia":"03/2026","tipo_guia":"QI","servidores":[{"masp":"745.390-2","adm":"1","nome":"MARCOS VINÍCIUS TEIXEIRA","cargo":"PEBD","cod_sit_ex":"02","cod_sit_af":"00","motivo_codigo":null,"is_caso1_error":true,"informacoes":"Erro na leitura do Motivo - Conferência Etapa 2"}]}', 0),
          ('TRN-Guia_QI_02_Aguardando_Assinatura.pdf', 9999999, 1, 'AGUARDANDO_ASSINATURA', '{"nome_escola":"Escola Estadual Modelo de Treinamento SEE-MG","codigo":"9999999","mes_referencia":"03/2026","tipo_guia":"QI","diretor_nome":"Diretor Modelo Treinamento","diretor_masp":"599.999-2","servidores":[{"masp":"623.110-4","adm":"1","nome":"FERNANDA CRISTINA BARBOSA","cargo":"PEBD","cod_sit_ex":"01","cod_sit_af":"00","motivo_codigo":1,"is_caso1_error":false,"informacoes":"Pronta para assinatura digital SHA-256"}]}', 0),
          ('TRN-Guia_QI_04_Aprovada_Imutavel.pdf', 9999999, 1, 'APROVADA', '{"nome_escola":"Escola Estadual Modelo de Treinamento SEE-MG","codigo":"9999999","mes_referencia":"02/2026","tipo_guia":"QI","status":"APROVADA","signature_director":{"signed":true,"signer_name":"Diretor Modelo Treinamento"},"signature_taxador":{"homologado":true,"status":"APROVADA"},"servidores":[{"masp":"334.812-6","adm":"1","nome":"LUCAS EDUARDO ROCHA","cargo":"PEBD","cod_sit_ex":"01","cod_sit_af":"00","motivo_codigo":1,"is_caso1_error":false,"informacoes":"Guia homologada para impressão PDF"}]}', 1);
      `);
    }

    const existingDemoOco = await client.query(`SELECT COUNT(*)::int AS c FROM uploads_ocorrencia WHERE escola_id = 9999999`);
    if ((existingDemoOco.rows[0]?.c || 0) === 0) {
      await client.query(`
        INSERT INTO uploads_ocorrencia (filename, escola_id, sre_id, status, extracted_data, is_immutable)
        VALUES (
          'TRN-Guia_Ocorrencia_03_Aguardando_Taxacao.pdf', 9999999, 1, 'AGUARDANDO_TAXACAO',
          '{"nome_escola":"Escola Estadual Modelo de Treinamento SEE-MG","codigo":"9999999","mes_referencia":"03/2026","tipo_guia":"OCORRENCIA","servidores":[{"masp":"409.552-7","adm":"1","nome":"PATRÍCIA ALVES NOGUEIRA","cargo":"PEBD","cod_sit_ex":"01","cod_sit_af":"21","motivo_codigo":4,"is_caso1_error":false,"informacoes":"Afastamento previdenciário para Calculadora e Parecer Técnico"}]}', 0
        );
      `);
    }

    const existingDemoFaltas = await client.query(`SELECT COUNT(*)::int AS c FROM guia_faltas WHERE escola_id = 9999999`);
    if ((existingDemoFaltas.rows[0]?.c || 0) === 0) {
      await client.query(`
        INSERT INTO guia_faltas (escola_id, sre_id, masp, nome_completo, cargo, sitex, motivo, periodo, informacoes, status, created_by_email, created_by_name)
        VALUES
          (9999999, 1, '884.210-1', 'GABRIELA SANTOS OLIVEIRA', 'PEBD', '01', 'Falta Injustificada (Demonstração)', '10/03/2026 a 11/03/2026', 'Registro em digitação para treinamento escolar.', 'EM_DIGITACAO', 'secretario.treinamento@educacao.mg.gov.br', 'Secretário Modelo Treinamento'),
          (9999999, 1, '551.309-4', 'BRUNO HENRIQUE COSTA', 'ATB', '01', 'Falta Não Justificada em Folha', '04/03/2026 a 05/03/2026', 'Lote aguardando análise e homologação do Taxador SRE.', 'AGUARDANDO_TAXACAO', 'secretario.treinamento@educacao.mg.gov.br', 'Secretário Modelo Treinamento');
      `);
    }
    console.log("✅ Seed: Ambiente de Treinamento e Homologação (Escola 9999999)");

    client.release();
    console.log("\n✨ Todos os seeds foram aplicados com sucesso no Supabase PostgreSQL!\n");
  } catch (err: any) {
    console.error("❌ Falha durante o seed:", err.message || err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runSeed();

import bcrypt from "bcryptjs";
import crypto from "crypto";
import Database from "better-sqlite3";
import { db } from "./db.js";

export const TRAINING_SCHOOL_ID = 9999999;
export const TRAINING_SCHOOL_CODE = "9999999";
export const TRAINING_SCHOOL_NAME = "Escola Estadual Modelo de Treinamento SEE-MG";
export const TRAINING_SCHOOL_SRE = "SRE Carangola";
export const TRAINING_SCHOOL_EMAIL = "escola.treinamento@educacao.mg.gov.br";
export const TRAINING_DEFAULT_PASSWORD = process.env.TRAINING_DEFAULT_PASSWORD || "Treinamento_2026!";

export const TRAINING_ACCOUNTS = [
  {
    email: "admin.treinamento@educacao.mg.gov.br",
    perfil: "ADMIN_SRE",
    sre_id: "GLOBAL",
    escola_id: null as number | null,
    nome: "Administrador SRE Treinamento",
    masp: "199.999-0"
  },
  {
    email: "taxador.treinamento@educacao.mg.gov.br",
    perfil: "TAXADOR",
    sre_id: "Carangola",
    escola_id: null as number | null,
    nome: "Taxador SRE Treinamento",
    masp: "699.999-1"
  },
  {
    email: "diretor.treinamento@educacao.mg.gov.br",
    perfil: "DIRETOR",
    sre_id: "Carangola",
    escola_id: TRAINING_SCHOOL_ID,
    nome: "Diretor Modelo Treinamento",
    masp: "599.999-2"
  },
  {
    email: "secretario.treinamento@educacao.mg.gov.br",
    perfil: "SECRETARIO",
    sre_id: "Carangola",
    escola_id: TRAINING_SCHOOL_ID,
    nome: "Secretário Modelo Treinamento",
    masp: "399.999-3"
  }
] as const;

function buildTrainingPayloadQiEmPreenchimento() {
  return {
    nome_escola: TRAINING_SCHOOL_NAME,
    codigo: TRAINING_SCHOOL_CODE,
    municipio: "Carangola - SRE Carangola - MG",
    mes_referencia: "03/2026",
    tipo_guia: "QI",
    diretor_nome: "Diretor Modelo Treinamento",
    diretor_masp: "599.999-2",
    responsavel_nome: "Secretário Modelo Treinamento",
    responsavel_masp: "399.999-3",
    servidores: [
      {
        masp: "811.204-5",
        adm: "1",
        nome: "CARLA MENDONÇA ALMEIDA",
        cargo: "PEBD",
        campo12_cargo_simbolo: "PEBD",
        cod_sit_ex: "01",
        cod_sit_af: "00",
        motivo_codigo: 1,
        is_caso1_error: false,
        periodo_inicio: "01/03/2026",
        periodo_fim: "31/12/2026",
        informacoes:
          "SUBSTITUIÇÃO EM REGÊNCIA DE CLASSE (MATEMÁTICA - 24h) | Vigência: 01/03/2026 a 31/12/2026 | Substituído: MASP 402.118-3 (Licença Saúde)"
      },
      {
        masp: "745.390-2",
        adm: "1",
        nome: "MARCOS VINÍCIUS TEIXEIRA",
        cargo: "PEBD",
        campo12_cargo_simbolo: "PEBD",
        cod_sit_ex: "02",
        cod_sit_af: "00",
        motivo_codigo: null,
        is_caso1_error: true,
        periodo_inicio: "02/03/2026",
        periodo_fim: "20/12/2026",
        informacoes:
          "Erro na leitura do Motivo - Aguardando conferência manual na Etapa 2 (Língua Portuguesa - 18h)"
      },
      {
        masp: "912.660-8",
        adm: "2",
        nome: "SANDRA REGINA GOMES LIMA",
        cargo: "ASB",
        campo12_cargo_simbolo: "ASB",
        cod_sit_ex: "01",
        cod_sit_af: "15",
        motivo_codigo: 2,
        is_caso1_error: false,
        periodo_inicio: "05/03/2026",
        periodo_fim: "30/06/2026",
        informacoes:
          "REGISTRO EXEMPLO PARA DEMONSTRAÇÃO DE EXPURGO POR CHECKBOX NA ETAPA 3 (Apoio Escolar) | Vigência: 05/03/2026 a 30/06/2026"
      }
    ]
  };
}

function buildTrainingPayloadQiAguardandoAssinatura() {
  const now = new Date();
  const dateStr = now.toLocaleDateString("pt-BR");
  const dateTimeStr = `${dateStr} às ${now.toLocaleTimeString("pt-BR")}`;

  return {
    nome_escola: TRAINING_SCHOOL_NAME,
    codigo: TRAINING_SCHOOL_CODE,
    municipio: "Carangola - SRE Carangola - MG",
    mes_referencia: "03/2026",
    tipo_guia: "QI",
    diretor_nome: "Diretor Modelo Treinamento",
    diretor_masp: "599.999-2",
    responsavel_nome: "Secretário Modelo Treinamento",
    responsavel_masp: "399.999-3",
    data_responsavel: dateStr,
    taxador_nome: "Taxador SRE Treinamento",
    taxador_masp: "699.999-1",
    taxado_em: dateTimeStr,
    signature_emissor: {
      signed: true,
      signer_name: "Secretário Modelo Treinamento",
      signer_masp: "399.999-3",
      signer_cpf: "399.***.***-03",
      signed_at: now.toISOString(),
      signed_at_formatted: dateTimeStr,
      signature_hash: crypto.createHash("sha256").update("TRN-QI-02-EMISSOR").digest("hex"),
      pades_standard: "PAdES-B-LT (ICP-Edu / SEE-MG)",
      pin_verified: true,
      serial_number: "TRN-SEE-MG-0002"
    },
    signature_taxador: {
      homologado: true,
      taxador_nome: "Taxador SRE Treinamento",
      taxador_masp: "699.999-1",
      taxador_email: "taxador.treinamento@educacao.mg.gov.br",
      taxador_sre: "Carangola",
      homologado_em: dateStr,
      homologado_em_hora: dateTimeStr,
      signed_at: now.toISOString(),
      signed_at_formatted: dateTimeStr,
      hash_homologacao: crypto.createHash("sha256").update("TRN-QI-02-TAXADOR").digest("hex"),
      status: "AGUARDANDO_ASSINATURA"
    },
    servidores: [
      {
        masp: "623.110-4",
        adm: "1",
        nome: "FERNANDA CRISTINA BARBOSA",
        cargo: "PEBD",
        campo12_cargo_simbolo: "PEBD",
        cod_sit_ex: "01",
        cod_sit_af: "00",
        motivo_codigo: 1,
        is_caso1_error: false,
        periodo_inicio: "01/03/2026",
        periodo_fim: "18/12/2026",
        informacoes:
          "SUBSTITUIÇÃO REGULAR (HISTÓRIA - 20h) | Pronta na gaveta da Diretoria para assinatura digital SHA-256 via Token | Vigência: 01/03/2026 a 18/12/2026"
      },
      {
        masp: "518.904-1",
        adm: "1",
        nome: "JOSÉ AUGUSTO FERREIRA",
        cargo: "ATB",
        campo12_cargo_simbolo: "ATB",
        cod_sit_ex: "01",
        cod_sit_af: "00",
        motivo_codigo: 3,
        is_caso1_error: false,
        periodo_inicio: "01/03/2026",
        periodo_fim: "31/12/2026",
        informacoes:
          "SUBSTITUIÇÃO SECRETARIA ESCOLAR (ATB - 30h) | Conferida pelo Secretário e Taxador SRE | Vigência: 01/03/2026 a 31/12/2026"
      }
    ]
  };
}

function buildTrainingPayloadOcorrenciaAguardandoTaxacao() {
  const now = new Date();
  const dateStr = now.toLocaleDateString("pt-BR");
  const dateTimeStr = `${dateStr} às ${now.toLocaleTimeString("pt-BR")}`;

  return {
    nome_escola: TRAINING_SCHOOL_NAME,
    codigo: TRAINING_SCHOOL_CODE,
    municipio: "Carangola - SRE Carangola - MG",
    mes_referencia: "03/2026",
    tipo_guia: "OCORRENCIA",
    diretor_nome: "Diretor Modelo Treinamento",
    diretor_masp: "599.999-2",
    responsavel_nome: "Secretário Modelo Treinamento",
    responsavel_masp: "399.999-3",
    data_responsavel: dateStr,
    signature_emissor: {
      signed: true,
      signer_name: "Secretário Modelo Treinamento",
      signer_masp: "399.999-3",
      signer_cpf: "399.***.***-03",
      signed_at: now.toISOString(),
      signed_at_formatted: dateTimeStr,
      signature_hash: crypto.createHash("sha256").update("TRN-OCO-03-EMISSOR").digest("hex"),
      pades_standard: "PAdES-B-LT (ICP-Edu / SEE-MG)",
      pin_verified: true,
      serial_number: "TRN-SEE-MG-0003"
    },
    servidores: [
      {
        masp: "409.552-7",
        adm: "1",
        nome: "PATRÍCIA ALVES NOGUEIRA",
        cargo: "PEBD",
        campo12_cargo_simbolo: "PEBD",
        cod_sit_ex: "01",
        cod_sit_af: "21",
        motivo_codigo: 4,
        is_caso1_error: false,
        periodo_inicio: "03/03/2026",
        periodo_fim: "01/04/2026",
        informacoes:
          "AFASTAMENTO PREVIDENCIÁRIO (LICENÇA PARA TRATAMENTO DE SAÚDE - 30 DIAS) | Disponível na fila SRE para simulação da Calculadora Previdenciária e Parecer Técnico"
      },
      {
        masp: "778.103-9",
        adm: "2",
        nome: "RICARDO HENRIQUE MORAIS",
        cargo: "EEB",
        campo12_cargo_simbolo: "EEB",
        cod_sit_ex: "01",
        cod_sit_af: "15",
        motivo_codigo: 2,
        is_caso1_error: false,
        periodo_inicio: "10/03/2026",
        periodo_fim: "24/03/2026",
        informacoes:
          "OCORRÊNCIA FUNCIONAL (LICENÇA MATERNIDADE / PRORROGAÇÃO PARCIAL) | Base para conferência de cálculo previdenciário INSS/RPPS"
      }
    ]
  };
}

function buildTrainingPayloadQiAprovada() {
  const now = new Date();
  const dateStr = now.toLocaleDateString("pt-BR");
  const dateTimeStr = `${dateStr} às ${now.toLocaleTimeString("pt-BR")}`;
  const docHash = crypto.createHash("sha256").update("TRN-QI-04-APROVADA-FINAL").digest("hex");

  return {
    payload: {
      nome_escola: TRAINING_SCHOOL_NAME,
      codigo: TRAINING_SCHOOL_CODE,
      municipio: "Carangola - SRE Carangola - MG",
      mes_referencia: "02/2026",
      tipo_guia: "QI",
      status: "APROVADA",
      diretor_nome: "Diretor Modelo Treinamento",
      diretor_masp: "599.999-2",
      data_diretor: dateStr,
      responsavel_nome: "Secretário Modelo Treinamento",
      responsavel_masp: "399.999-3",
      data_responsavel: dateStr,
      taxador_nome: "Taxador SRE Treinamento",
      taxador_masp: "699.999-1",
      taxador_email: "taxador.treinamento@educacao.mg.gov.br",
      taxador_sre: "Carangola",
      taxado_por: "Taxador SRE Treinamento",
      taxado_em: dateTimeStr,
      taxado_at: now.toISOString(),
      signature_emissor: {
        signed: true,
        signer_name: "Secretário Modelo Treinamento",
        signer_masp: "399.999-3",
        signer_cpf: "399.***.***-03",
        signed_at: now.toISOString(),
        signed_at_formatted: dateTimeStr,
        signature_hash: crypto.createHash("sha256").update("TRN-QI-04-EMISSOR").digest("hex"),
        pades_standard: "PAdES-B-LT (ICP-Edu / SEE-MG)",
        pin_verified: true,
        serial_number: "TRN-SEE-MG-0004-E"
      },
      signature_director: {
        signed: true,
        signer_name: "Diretor Modelo Treinamento",
        signer_masp: "599.999-2",
        signer_cpf: "599.***.***-02",
        signed_at: now.toISOString(),
        signed_at_formatted: dateTimeStr,
        signature_hash: docHash,
        pades_standard: "PAdES-B-LT (ICP-Brasil / Certificado A3)",
        certificate_serial: "ICP-BR-TRN-9999999",
        pin_verified: true,
        serial_number: "TRN-SEE-MG-0004-D"
      },
      signature_taxador: {
        homologado: true,
        taxador_nome: "Taxador SRE Treinamento",
        taxador_masp: "699.999-1",
        taxador_email: "taxador.treinamento@educacao.mg.gov.br",
        taxador_sre: "Carangola",
        homologado_em: dateStr,
        homologado_em_hora: dateTimeStr,
        signed_at: now.toISOString(),
        signed_at_formatted: dateTimeStr,
        hash_homologacao: crypto.createHash("sha256").update("TRN-QI-04-TAXADOR").digest("hex"),
        status: "APROVADA"
      },
      taxador_homologacao: {
        homologado: true,
        taxador_nome: "Taxador SRE Treinamento",
        taxador_masp: "699.999-1",
        taxador_email: "taxador.treinamento@educacao.mg.gov.br",
        taxador_sre: "Carangola",
        homologado_em: dateStr,
        homologado_em_hora: dateTimeStr,
        signed_at: now.toISOString(),
        signed_at_formatted: dateTimeStr,
        hash_homologacao: crypto.createHash("sha256").update("TRN-QI-04-TAXADOR").digest("hex"),
        status: "APROVADA"
      },
      servidores: [
        {
          masp: "334.812-6",
          adm: "1",
          nome: "LUCAS EDUARDO ROCHA",
          cargo: "PEBD",
          campo12_cargo_simbolo: "PEBD",
          cod_sit_ex: "01",
          cod_sit_af: "00",
          motivo_codigo: 1,
          is_caso1_error: false,
          periodo_inicio: "01/02/2026",
          periodo_fim: "31/12/2026",
          informacoes:
            "GUIA HOMOLOGADA E ASSINADA (BIOLOGIA - 16h) | Pronta para demonstração de impressão em PDF com cadeado liberado | Vigência: 01/02/2026 a 31/12/2026"
        }
      ]
    },
    docHash
  };
}

function getSqliteConn(sqliteDbInstance?: Database.Database): Database.Database {
  if (sqliteDbInstance) return sqliteDbInstance;
  if (!db.isPostgres) {
    const sqliteConn = db.getSqlite();
    if (sqliteConn) return sqliteConn;
  }
  throw new Error("Instância SQLite não disponível para seed de treinamento.");
}

export function ensureTrainingSchoolAndUsers(sqliteDbInstance?: Database.Database) {
  const conn = getSqliteConn(sqliteDbInstance);
  const salt = bcrypt.genSaltSync(10);
  const trainingPassHash = bcrypt.hashSync(TRAINING_DEFAULT_PASSWORD, salt);

  const tx = conn.transaction(() => {
    // Garantir SRE Carangola (id_sre = 1)
    const sreRow = conn.prepare("SELECT id_sre FROM sres WHERE nome_sre = ? OR id_sre = 1").get("Carangola") as any;
    if (!sreRow) {
      const srePassHash = bcrypt.hashSync("sre123", salt);
      conn.prepare(`
        INSERT INTO sres (id_sre, nome_sre, email_admin, password_hash, status, cidade, superintendente)
        VALUES (1, 'Carangola', 'sre.carangola@educacao.mg.gov.br', ?, 'Ativo', 'Carangola', 'Superintendência Regional de Ensino de Carangola')
      `).run(srePassHash);
    }

    // Garantir Escola Teste Oficial (Código 9999999)
    const existingEscola = conn
      .prepare("SELECT id_escola FROM escolas WHERE id_escola = ? OR codigo_escola = ?")
      .get(TRAINING_SCHOOL_ID, TRAINING_SCHOOL_CODE) as any;

    if (!existingEscola) {
      conn.prepare(`
        INSERT INTO escolas (
          id_escola, codigo_escola, nome_escola, municipio_sre, email_escola,
          password_hash, status, must_change_password, sre_id, nome, masp
        ) VALUES (?, ?, ?, ?, ?, ?, 'Ativo', 0, 1, 'Diretor Modelo Treinamento', '599.999-2')
      `).run(
        TRAINING_SCHOOL_ID,
        TRAINING_SCHOOL_CODE,
        TRAINING_SCHOOL_NAME,
        TRAINING_SCHOOL_SRE,
        TRAINING_SCHOOL_EMAIL,
        trainingPassHash
      );
    } else {
      conn.prepare(`
        UPDATE escolas
        SET codigo_escola = ?, nome_escola = ?, municipio_sre = ?, email_escola = ?,
            password_hash = ?, status = 'Ativo', must_change_password = 0, sre_id = 1
        WHERE id_escola = ?
      `).run(
        TRAINING_SCHOOL_CODE,
        TRAINING_SCHOOL_NAME,
        TRAINING_SCHOOL_SRE,
        TRAINING_SCHOOL_EMAIL,
        trainingPassHash,
        existingEscola.id_escola
      );
    }

    // Garantir os 4 perfis oficiais de treinamento na tabela usuarios (+ school_users / administradores / users)
    for (const acc of TRAINING_ACCOUNTS) {
      const existingUsuario = conn
        .prepare("SELECT id FROM usuarios WHERE LOWER(email) = LOWER(?)")
        .get(acc.email) as any;

      if (!existingUsuario) {
        conn.prepare(`
          INSERT INTO usuarios (email, senha_hash, perfil, sre_id, escola_id, ativo, nome, masp)
          VALUES (?, ?, ?, ?, ?, 1, ?, ?)
        `).run(acc.email, trainingPassHash, acc.perfil, acc.sre_id, acc.escola_id, acc.nome, acc.masp);
      } else {
        conn.prepare(`
          UPDATE usuarios
          SET senha_hash = ?, perfil = ?, sre_id = ?, escola_id = ?, ativo = 1, nome = ?, masp = ?
          WHERE id = ?
        `).run(trainingPassHash, acc.perfil, acc.sre_id, acc.escola_id, acc.nome, acc.masp, existingUsuario.id);
      }

      if (acc.perfil === "ADMIN_SRE") {
        const existingAdmin = conn
          .prepare("SELECT id_admin FROM administradores WHERE LOWER(email) = LOWER(?)")
          .get(acc.email) as any;
        if (!existingAdmin) {
          conn.prepare(`
            INSERT INTO administradores (nome, email, password_hash, status, masp, cargo)
            VALUES (?, ?, ?, 'Ativo', ?, 'Administrador SRE Treinamento')
          `).run(acc.nome, acc.email, trainingPassHash, acc.masp);
        } else {
          conn.prepare(`
            UPDATE administradores
            SET nome = ?, password_hash = ?, status = 'Ativo', masp = ?
            WHERE id_admin = ?
          `).run(acc.nome, trainingPassHash, acc.masp, existingAdmin.id_admin);
        }
      }

      if (acc.perfil === "TAXADOR") {
        const existingTaxador = conn
          .prepare("SELECT id FROM users WHERE LOWER(username) = LOWER(?)")
          .get(acc.email) as any;
        if (!existingTaxador) {
          conn.prepare(`
            INSERT INTO users (username, password, role, municipio_sre, nome, status)
            VALUES (?, ?, 'TAXADOR', 'Carangola', ?, 'Ativo')
          `).run(acc.email, trainingPassHash, acc.nome);
        } else {
          conn.prepare(`
            UPDATE users
            SET password = ?, role = 'TAXADOR', municipio_sre = 'Carangola', nome = ?, status = 'Ativo'
            WHERE id = ?
          `).run(trainingPassHash, acc.nome, existingTaxador.id);
        }
      }

      if (acc.perfil === "DIRETOR" || acc.perfil === "SECRETARIO") {
        const existingSu = conn
          .prepare("SELECT id_user FROM school_users WHERE LOWER(email) = LOWER(?)")
          .get(acc.email) as any;
        if (!existingSu) {
          conn.prepare(`
            INSERT INTO school_users (
              escola_id, email, password_hash, role, nome, masp, status, must_change_password, unidade_vinculada, email_escola
            ) VALUES (?, ?, ?, ?, ?, ?, 'Ativo', 0, ?, ?)
          `).run(
            TRAINING_SCHOOL_ID,
            acc.email,
            trainingPassHash,
            acc.perfil,
            acc.nome,
            acc.masp,
            TRAINING_SCHOOL_NAME,
            TRAINING_SCHOOL_EMAIL
          );
        } else {
          conn.prepare(`
            UPDATE school_users
            SET escola_id = ?, password_hash = ?, role = ?, nome = ?, masp = ?, status = 'Ativo', must_change_password = 0
            WHERE id_user = ?
          `).run(TRAINING_SCHOOL_ID, trainingPassHash, acc.perfil, acc.nome, acc.masp, existingSu.id_user);
        }
      }
    }
  });

  tx();
}

function insertDemoBatches(conn: Database.Database) {
  const secUser = conn
    .prepare("SELECT id_user FROM school_users WHERE LOWER(email) = LOWER(?)")
    .get("secretario.treinamento@educacao.mg.gov.br") as any;
  const userId = secUser?.id_user || TRAINING_SCHOOL_ID;

  // 1. Guia de QI em EM_PREENCHIMENTO (Etapa 2 conferência + Etapa 3 expurgo)
  conn.prepare(`
    INSERT INTO uploads (
      filename, user_id, escola_id, sre_id, status, extracted_data, timestamp, created_at, is_immutable
    ) VALUES (?, ?, ?, 1, 'EM_PREENCHIMENTO', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0)
  `).run(
    "TRN-Guia_QI_01_Em_Preenchimento.pdf",
    userId,
    TRAINING_SCHOOL_ID,
    JSON.stringify(buildTrainingPayloadQiEmPreenchimento())
  );

  // 2. Guia de QI em AGUARDANDO_ASSINATURA (Gaveta do Diretor para Assinatura SHA-256)
  conn.prepare(`
    INSERT INTO uploads (
      filename, user_id, escola_id, sre_id, status, extracted_data, timestamp, created_at, is_immutable
    ) VALUES (?, ?, ?, 1, 'AGUARDANDO_ASSINATURA', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0)
  `).run(
    "TRN-Guia_QI_02_Aguardando_Assinatura.pdf",
    userId,
    TRAINING_SCHOOL_ID,
    JSON.stringify(buildTrainingPayloadQiAguardandoAssinatura())
  );

  // 3. Guia de QI em APROVADA (Imutável, botão de impressão PDF desbloqueado)
  const aprovada = buildTrainingPayloadQiAprovada();
  conn.prepare(`
    INSERT INTO uploads (
      filename, user_id, escola_id, sre_id, status, extracted_data, timestamp, created_at, is_immutable, signature_hash
    ) VALUES (?, ?, ?, 1, 'APROVADA', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 1, ?)
  `).run(
    "TRN-Guia_QI_04_Aprovada_Imutavel.pdf",
    userId,
    TRAINING_SCHOOL_ID,
    JSON.stringify(aprovada.payload),
    aprovada.docHash
  );

  // 4. Guia de Ocorrência em AGUARDANDO_TAXACAO (Fila SRE para Calculadora Previdenciária e Parecer Técnico)
  const ocoInsert = conn.prepare(`
    INSERT INTO uploads_ocorrencia (
      filename, user_id, escola_id, sre_id, status, extracted_data, timestamp, created_at, is_immutable
    ) VALUES (?, ?, ?, 1, 'AGUARDANDO_TAXACAO', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0)
  `).run(
    "TRN-Guia_Ocorrencia_03_Aguardando_Taxacao.pdf",
    userId,
    TRAINING_SCHOOL_ID,
    JSON.stringify(buildTrainingPayloadOcorrenciaAguardandoTaxacao())
  );

  // Notificação urgente para o Taxador sobre a Guia de Ocorrência de Treinamento
  conn.prepare(`
    INSERT INTO notificacoes_urgentes (
      sre_id, escola_id, escola_nome, tipo_guia, referencia_id, motivo_urgencia, status, criado_em_utc
    ) VALUES (?, ?, ?, 'Guia de Ocorrência', ?, ?, 'PENDENTE', CURRENT_TIMESTAMP)
  `).run(
    "Carangola",
    TRAINING_SCHOOL_ID,
    `${TRAINING_SCHOOL_NAME} (${TRAINING_SCHOOL_CODE})`,
    Number(ocoInsert.lastInsertRowid),
    "Treinamento SRE: Guia de Ocorrência aguardando Calculadora Previdenciária e Parecer Técnico."
  );

  // 5. Registros de Guia de Faltas para a Escola Modelo 9999999
  conn.prepare(`
    INSERT INTO guia_faltas (
      escola_id, sre_id, masp, nome_completo, cargo, sitex, motivo, periodo, informacoes,
      status, created_by_email, created_by_name
    ) VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    TRAINING_SCHOOL_ID,
    "884.210-1",
    "GABRIELA SANTOS OLIVEIRA",
    "PEBD",
    "01",
    "Falta Injustificada (Demonstração)",
    "10/03/2026 a 11/03/2026",
    "Registro demonstrativo em digitação para prática do Secretário e Diretor escolar.",
    "EM_DIGITACAO",
    "secretario.treinamento@educacao.mg.gov.br",
    "Secretário Modelo Treinamento"
  );

  conn.prepare(`
    INSERT INTO guia_faltas (
      escola_id, sre_id, masp, nome_completo, cargo, sitex, motivo, periodo, informacoes,
      status, created_by_email, created_by_name
    ) VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    TRAINING_SCHOOL_ID,
    "551.309-4",
    "BRUNO HENRIQUE COSTA",
    "ATB",
    "01",
    "Falta Não Justificada em Folha",
    "04/03/2026 a 05/03/2026",
    "Lote demonstrativo aguardando análise e homologação do Taxador SRE.",
    "AGUARDANDO_TAXACAO",
    "secretario.treinamento@educacao.mg.gov.br",
    "Secretário Modelo Treinamento"
  );

  return {
    escola_id: TRAINING_SCHOOL_ID,
    codigo_escola: TRAINING_SCHOOL_CODE,
    qi_guides: 3,
    ocorrencia_guides: 1,
    faltas_records: 2
  };
}

export function seedTrainingDemoGuides(sqliteDbInstance?: Database.Database) {
  const conn = getSqliteConn(sqliteDbInstance);
  ensureTrainingSchoolAndUsers(conn);

  const countQi = (conn.prepare("SELECT COUNT(*) as c FROM uploads WHERE escola_id = ?").get(TRAINING_SCHOOL_ID) as any)?.c || 0;
  const countOco = (conn.prepare("SELECT COUNT(*) as c FROM uploads_ocorrencia WHERE escola_id = ?").get(TRAINING_SCHOOL_ID) as any)?.c || 0;
  const countFaltas = (conn.prepare("SELECT COUNT(*) as c FROM guia_faltas WHERE escola_id = ?").get(TRAINING_SCHOOL_ID) as any)?.c || 0;

  if (countQi === 0 && countOco === 0 && countFaltas === 0) {
    const tx = conn.transaction(() => insertDemoBatches(conn));
    return tx();
  }
  return null;
}

export function resetTrainingEnvironment(sqliteDbInstance?: Database.Database) {
  const conn = getSqliteConn(sqliteDbInstance);
  ensureTrainingSchoolAndUsers(conn);

  const tx = conn.transaction(() => {
    conn.prepare("DELETE FROM notificacoes_urgentes WHERE escola_id = ?").run(TRAINING_SCHOOL_ID);
    conn.prepare("DELETE FROM qi_audit_logs WHERE codigo_unidade = ?").run(TRAINING_SCHOOL_CODE);
    conn.prepare("DELETE FROM qi_audit_logs_ocorrencia WHERE codigo_unidade = ?").run(TRAINING_SCHOOL_CODE);
    conn.prepare("DELETE FROM guia_faltas WHERE escola_id = ?").run(TRAINING_SCHOOL_ID);
    conn.prepare("DELETE FROM uploads_ocorrencia WHERE escola_id = ?").run(TRAINING_SCHOOL_ID);
    conn.prepare("DELETE FROM uploads WHERE escola_id = ?").run(TRAINING_SCHOOL_ID);

    return insertDemoBatches(conn);
  });

  return tx();
}

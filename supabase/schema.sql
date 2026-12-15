-- ==============================================================================
-- PROJETO: Portal de Guias SEE-MG (Quadro Informativo, Ocorrência, Faltas)
-- DEFINITIVE DATABASE SCHEMA: Supabase (PostgreSQL 15+)
-- DESCRIÇÃO: Schema DDL completo, índices, constraints e seeds de homologação.
-- ==============================================================================

-- Habilita extensão para geração de UUIDs e funções criptográficas se necessário
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. TABELAS DE AUTENTICAÇÃO, ORGANIZAÇÃO E HIERARQUIA MULTI-TENANT (RBAC)
-- ==============================================================================

-- Tabela de Superintendências Regionais de Ensino (SREs)
CREATE TABLE IF NOT EXISTS sres (
    id_sre SERIAL PRIMARY KEY,
    nome_sre VARCHAR(255) UNIQUE NOT NULL,
    email_admin VARCHAR(255) UNIQUE,
    password_hash VARCHAR(255),
    status VARCHAR(50) DEFAULT 'Ativo',
    cidade VARCHAR(255),
    superintendente VARCHAR(255),
    data_cadastro TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    telefone VARCHAR(50),
    ramal VARCHAR(20),
    avatar_url TEXT,
    masp VARCHAR(50),
    cargo VARCHAR(100),
    nome VARCHAR(255)
);

-- Tabela de Escolas / Unidades Escolares
CREATE TABLE IF NOT EXISTS escolas (
    id_escola SERIAL PRIMARY KEY,
    codigo_escola VARCHAR(50) UNIQUE NOT NULL,
    nome_escola VARCHAR(255) NOT NULL,
    municipio_sre VARCHAR(255),
    email_escola VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    status VARCHAR(50) DEFAULT 'Ativo',
    data_cadastro TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    must_change_password INTEGER DEFAULT 1,
    sre_id INTEGER REFERENCES sres(id_sre) ON DELETE SET NULL,
    telefone VARCHAR(50),
    ramal VARCHAR(20),
    avatar_url TEXT,
    masp VARCHAR(50),
    cargo VARCHAR(100),
    nome VARCHAR(255),
    cpf VARCHAR(20)
);

-- Tabela Unificada de Usuários (RBAC Multi-Tenant: ADMIN_SRE, TAXADOR, DIRETOR, SECRETARIO)
CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    senha_hash VARCHAR(255) NOT NULL,
    perfil VARCHAR(50) NOT NULL CHECK(perfil IN ('ADMIN_SRE', 'TAXADOR', 'DIRETOR', 'SECRETARIO')),
    sre_id VARCHAR(100) DEFAULT 'GLOBAL',
    escola_id INTEGER REFERENCES escolas(id_escola) ON DELETE SET NULL,
    ativo INTEGER DEFAULT 1,
    nome VARCHAR(255),
    masp VARCHAR(50),
    data_cadastro TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Tabela Administradores Regionais (Legado/Compatibilidade)
CREATE TABLE IF NOT EXISTS administradores (
    id_admin SERIAL PRIMARY KEY,
    nome VARCHAR(255),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    status VARCHAR(50) DEFAULT 'Ativo',
    telefone VARCHAR(50),
    ramal VARCHAR(20),
    avatar_url TEXT,
    masp VARCHAR(50),
    cargo VARCHAR(100)
);

-- Tabela de Usuários por Unidade Escolar (DIRETOR, SECRETARIO)
CREATE TABLE IF NOT EXISTS school_users (
    id_user SERIAL PRIMARY KEY,
    escola_id INTEGER REFERENCES escolas(id_escola) ON DELETE SET NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    role VARCHAR(50) DEFAULT 'SECRETARIO' CHECK(role IN ('DIRETOR', 'SECRETARIO')),
    nome VARCHAR(255),
    masp VARCHAR(50),
    status VARCHAR(50) DEFAULT 'Ativo',
    must_change_password INTEGER DEFAULT 0,
    telefone VARCHAR(50),
    ramal VARCHAR(20),
    avatar_url TEXT,
    cargo VARCHAR(100),
    unidade_vinculada VARCHAR(255),
    cpf VARCHAR(20),
    email_escola VARCHAR(255)
);

-- Tabela de Usuários Legados (Compatibilidade)
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255),
    role VARCHAR(50),
    municipio_sre VARCHAR(255) DEFAULT NULL,
    nome VARCHAR(255) DEFAULT NULL,
    status VARCHAR(50) DEFAULT 'Ativo'
);

-- Recuperação e Redefinição de Senhas
CREATE TABLE IF NOT EXISTS password_resets (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    token VARCHAR(255) UNIQUE NOT NULL,
    expires_at VARCHAR(100),
    ip_address VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Tokens de Convite para novos usuários
CREATE TABLE IF NOT EXISTS invite_tokens (
    id SERIAL PRIMARY KEY,
    token VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    escola_id INTEGER REFERENCES escolas(id_escola) ON DELETE SET NULL,
    created_by INTEGER,
    used INTEGER DEFAULT 0,
    expires_at VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 2. TABELAS DE GUIAS, LOTES, UPLOADS E PROCESSAMENTO OCR
-- ==============================================================================

-- Tabela de Uploads / Lotes de Guia de QI
CREATE TABLE IF NOT EXISTS uploads (
    id SERIAL PRIMARY KEY,
    filename VARCHAR(255),
    user_id INTEGER,
    escola_id INTEGER REFERENCES escolas(id_escola) ON DELETE SET NULL,
    sre_id INTEGER,
    status VARCHAR(50),
    extracted_data JSONB,
    timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    rejection_notes TEXT,
    is_immutable INTEGER DEFAULT 0,
    signature_hash TEXT
);

-- Tabela de Uploads / Lotes de Guia de Ocorrência
CREATE TABLE IF NOT EXISTS uploads_ocorrencia (
    id SERIAL PRIMARY KEY,
    filename VARCHAR(255),
    user_id INTEGER,
    escola_id INTEGER REFERENCES escolas(id_escola) ON DELETE SET NULL,
    sre_id INTEGER,
    status VARCHAR(50),
    extracted_data JSONB,
    timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    rejection_notes TEXT,
    is_immutable INTEGER DEFAULT 0,
    signature_hash TEXT
);

-- Tabela de Requerimentos e Anexos de Guia de Ocorrência
CREATE TABLE IF NOT EXISTS requerimentos (
    id_requerimento VARCHAR(100) PRIMARY KEY,
    id_guia_ocorrencia INTEGER REFERENCES uploads_ocorrencia(id) ON DELETE CASCADE,
    nome_arquivo_original VARCHAR(255),
    path_armazenamento TEXT,
    data_hora_upload TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    usuario_upload_id INTEGER,
    codigo_inep_escola VARCHAR(50),
    status_vinculo VARCHAR(50),
    nome_extraido VARCHAR(255),
    masp_extraido VARCHAR(50),
    cargo_extraido VARCHAR(100),
    nome_manual VARCHAR(255),
    masp_manual VARCHAR(50),
    cargo_manual VARCHAR(100),
    motivo_ausencia TEXT,
    is_confirmed INTEGER DEFAULT 0
);

-- Tabela de Guia de Faltas (Módulo Faltas e Débito Funcional)
CREATE TABLE IF NOT EXISTS guia_faltas (
    id SERIAL PRIMARY KEY,
    escola_id INTEGER NOT NULL REFERENCES escolas(id_escola) ON DELETE CASCADE,
    sre_id INTEGER NOT NULL,
    masp VARCHAR(50) NOT NULL,
    nome_completo VARCHAR(255) NOT NULL,
    cargo VARCHAR(100) NOT NULL,
    sitex VARCHAR(50) NOT NULL,
    motivo TEXT,
    periodo VARCHAR(100),
    informacoes TEXT NOT NULL,
    status VARCHAR(50) DEFAULT 'EM_DIGITACAO',
    signature_emissor TEXT,
    signature_director TEXT,
    taxado_por VARCHAR(255),
    taxado_at TIMESTAMPTZ,
    rejection_notes TEXT,
    created_by_email VARCHAR(255) NOT NULL,
    created_by_name VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 3. AUDITORIA, SUPORTE, NOTIFICAÇÕES E CONFIGURAÇÕES
-- ==============================================================================

-- Logs de Auditoria Geral da API
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER,
    username VARCHAR(255),
    role VARCHAR(50),
    endpoint VARCHAR(255),
    method VARCHAR(20),
    status_code INTEGER,
    details TEXT,
    timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Logs de Auditoria Específicos do Módulo Guia de QI
CREATE TABLE IF NOT EXISTS qi_audit_logs (
    id SERIAL PRIMARY KEY,
    documento_id INTEGER,
    codigo_unidade VARCHAR(50),
    usuario_email VARCHAR(255),
    usuario_role VARCHAR(50),
    acao_realizada VARCHAR(100),
    payload_alteracao JSONB,
    timestamp_ip VARCHAR(100)
);

-- Logs de Auditoria Específicos do Módulo Guia de Ocorrência
CREATE TABLE IF NOT EXISTS qi_audit_logs_ocorrencia (
    id SERIAL PRIMARY KEY,
    documento_id INTEGER,
    codigo_unidade VARCHAR(50),
    usuario_email VARCHAR(255),
    usuario_role VARCHAR(50),
    acao_realizada VARCHAR(100),
    payload_alteracao JSONB,
    timestamp_ip VARCHAR(100)
);

-- Logs de Auditoria de Comparação OCR vs Requerimentos
CREATE TABLE IF NOT EXISTS logs_auditoria_sistema (
    id SERIAL PRIMARY KEY,
    id_guia_ocorrencia INTEGER,
    codigo_inep_escola VARCHAR(50),
    usuario_id INTEGER,
    timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    nome_ocr VARCHAR(255),
    masp_ocr VARCHAR(50),
    cargo_ocr VARCHAR(100),
    resultado_match VARCHAR(100),
    justificativa TEXT
);

-- Configurações Globais do Sistema (Prazos, Datas de Liberação, Travas)
CREATE TABLE IF NOT EXISTS system_settings (
    key VARCHAR(100) PRIMARY KEY,
    value TEXT,
    updated_by VARCHAR(255) DEFAULT 'admin@educacao.mg.gov.br',
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Notificações Urgentes para Taxadores SRE
CREATE TABLE IF NOT EXISTS notificacoes_urgentes (
    id SERIAL PRIMARY KEY,
    sre_id VARCHAR(100) NOT NULL,
    escola_id INTEGER REFERENCES escolas(id_escola) ON DELETE SET NULL,
    escola_nome VARCHAR(255) NOT NULL,
    tipo_guia VARCHAR(50) NOT NULL,
    referencia_id INTEGER DEFAULT NULL,
    motivo_urgencia TEXT NOT NULL,
    prazo_fatal TIMESTAMPTZ DEFAULT NULL,
    criado_em_utc TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(50) DEFAULT 'PENDENTE' CHECK(status IN ('PENDENTE', 'LIDO', 'AUDITADO', 'DISPENSADO')),
    lido_por_taxador VARCHAR(255) DEFAULT NULL,
    lido_em_utc TIMESTAMPTZ DEFAULT NULL
);

-- Chamados de Suporte Técnico / Escalonamento Regional
CREATE TABLE IF NOT EXISTS suporte_chamados (
    id SERIAL PRIMARY KEY,
    escola_id INTEGER REFERENCES escolas(id_escola) ON DELETE SET NULL,
    sre_id VARCHAR(100) DEFAULT 'GLOBAL',
    emissor_id INTEGER DEFAULT NULL,
    emissor_nome VARCHAR(255) NOT NULL,
    emissor_email VARCHAR(255) NOT NULL,
    mensagem_duvida TEXT NOT NULL,
    topico_relacionado VARCHAR(100) DEFAULT 'Geral',
    taxador_destino_email VARCHAR(255) DEFAULT NULL,
    status VARCHAR(50) DEFAULT 'ABERTO' CHECK(status IN ('ABERTO', 'EM_ATENDIMENTO', 'RESPONDIDO', 'RESOLVIDO', 'CANCELADO')),
    resposta_taxador TEXT DEFAULT NULL,
    taxador_nome VARCHAR(255) DEFAULT NULL,
    taxador_email VARCHAR(255) DEFAULT NULL,
    criado_em_utc TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    respondido_em_utc TIMESTAMPTZ DEFAULT NULL
);

-- Retenção e Backups
CREATE TABLE IF NOT EXISTS retention_backups (
    id SERIAL PRIMARY KEY,
    user_id INTEGER,
    username VARCHAR(255),
    role VARCHAR(50),
    timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    volume_items INTEGER
);

CREATE TABLE IF NOT EXISTS retention_deletion_logs (
    id SERIAL PRIMARY KEY,
    volume_deleted INTEGER,
    had_prior_backup INTEGER DEFAULT 0,
    timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    details TEXT
);

-- Credenciais OAuth Google Workspace
CREATE TABLE IF NOT EXISTS google_credentials (
    email VARCHAR(255) PRIMARY KEY,
    access_token TEXT,
    refresh_token TEXT,
    expiry_date BIGINT,
    connected_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 4. MATRIZES GLOBAIS, COMPONENTES CURRICULARES E CÁLCULO PREVIDENCIÁRIO
-- ==============================================================================

-- Tabela Oficial de Componentes Curriculares
CREATE TABLE IF NOT EXISTS componentes_curriculares (
    id SERIAL PRIMARY KEY,
    codigo_componente VARCHAR(50) UNIQUE NOT NULL,
    descricao_extenso TEXT NOT NULL
);

-- Metadados de Upload das Matrizes Globais
CREATE TABLE IF NOT EXISTS matrizes_upload_metadata (
    tipo_matriz VARCHAR(100) PRIMARY KEY,
    ultimo_upload VARCHAR(100) NOT NULL,
    total_registros INTEGER NOT NULL,
    nome_arquivo VARCHAR(255)
);

-- Faixas INSS (RGPS Oficial)
CREATE TABLE IF NOT EXISTS calculadora_faixas_inss (
    id SERIAL PRIMARY KEY,
    faixa_ordem INTEGER NOT NULL,
    valor_min NUMERIC(12,2) NOT NULL,
    valor_max NUMERIC(12,2) NOT NULL,
    aliquota NUMERIC(5,2) NOT NULL,
    deducao NUMERIC(12,2) NOT NULL DEFAULT 0
);

-- Faixas RPPS (Regime Próprio de Previdência dos Servidores de MG)
CREATE TABLE IF NOT EXISTS calculadora_faixas_rpps (
    id SERIAL PRIMARY KEY,
    faixa_ordem INTEGER NOT NULL,
    valor_min NUMERIC(12,2) NOT NULL,
    valor_max NUMERIC(12,2) NOT NULL,
    aliquota NUMERIC(5,2) NOT NULL,
    deducao NUMERIC(12,2) NOT NULL DEFAULT 0
);

-- ==============================================================================
-- 5. ÍNDICES DE PERFORMANCE E INTEGRIDADE
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_usuarios_email ON usuarios(email);
CREATE INDEX IF NOT EXISTS idx_usuarios_sre ON usuarios(sre_id);
CREATE INDEX IF NOT EXISTS idx_usuarios_escola ON usuarios(escola_id);
CREATE INDEX IF NOT EXISTS idx_escolas_codigo ON escolas(codigo_escola);
CREATE INDEX IF NOT EXISTS idx_escolas_sre_id ON escolas(sre_id);
CREATE INDEX IF NOT EXISTS idx_school_users_email ON school_users(email);
CREATE INDEX IF NOT EXISTS idx_school_users_escola ON school_users(escola_id);
CREATE INDEX IF NOT EXISTS idx_uploads_escola ON uploads(escola_id);
CREATE INDEX IF NOT EXISTS idx_uploads_sre ON uploads(sre_id);
CREATE INDEX IF NOT EXISTS idx_uploads_status ON uploads(status);
CREATE INDEX IF NOT EXISTS idx_uploads_ocorrencia_escola ON uploads_ocorrencia(escola_id);
CREATE INDEX IF NOT EXISTS idx_uploads_ocorrencia_sre ON uploads_ocorrencia(sre_id);
CREATE INDEX IF NOT EXISTS idx_guia_faltas_escola ON guia_faltas(escola_id);
CREATE INDEX IF NOT EXISTS idx_guia_faltas_sre ON guia_faltas(sre_id);
CREATE INDEX IF NOT EXISTS idx_guia_faltas_status ON guia_faltas(status);
CREATE INDEX IF NOT EXISTS idx_notificacoes_urgentes_sre ON notificacoes_urgentes(sre_id);
CREATE INDEX IF NOT EXISTS idx_suporte_chamados_sre ON suporte_chamados(sre_id);
CREATE INDEX IF NOT EXISTS idx_componentes_codigo ON componentes_curriculares(codigo_componente);

-- ==============================================================================
-- 6. SEED ESSENCIAL (CARGA INICIAL DE DADOS & USUÁRIOS DE HOMOLOGAÇÃO)
-- ==============================================================================

-- SRE Carangola Padrão
INSERT INTO sres (id_sre, nome_sre, email_admin, password_hash, status, cidade, superintendente)
VALUES (1, 'Carangola', 'sre.carangola@educacao.mg.gov.br', '$2a$10$f9vN5B2Fq6H8XwJ0k1y2Zu3e4r5t6y7u8i9o0p1a2s3d4f5g6h7j', 'Ativo', 'Carangola', 'Superintendência Regional de Ensino de Carangola')
ON CONFLICT (nome_sre) DO UPDATE SET 
    email_admin = EXCLUDED.email_admin,
    cidade = EXCLUDED.cidade,
    superintendente = EXCLUDED.superintendente;

-- Escola Padrão (5097012)
INSERT INTO escolas (id_escola, codigo_escola, nome_escola, municipio_sre, email_escola, password_hash, status, must_change_password, sre_id)
VALUES (1, '5097012', 'E.E. "Emília Esteves Marques"', 'Carangola - SRE Carangola', 'escola.5097012@educacao.mg.gov.br', '$2a$10$f9vN5B2Fq6H8XwJ0k1y2Zu3e4r5t6y7u8i9o0p1a2s3d4f5g6h7j', 'Ativo', 0, 1)
ON CONFLICT (codigo_escola) DO UPDATE SET 
    nome_escola = EXCLUDED.nome_escola,
    email_escola = EXCLUDED.email_escola;

-- Configurações Padrão do Sistema
INSERT INTO system_settings (key, value, updated_by)
VALUES 
    ('data_liberacao_guias', '2026-06-17T00:00:00.000Z', 'Fernando Nunes'),
    ('data_liberacao_qi', '2026-06-17T00:00:00.000Z', 'Fernando Nunes'),
    ('data_liberacao_ocorrencia', '2026-06-17T00:00:00.000Z', 'Fernando Nunes')
ON CONFLICT (key) DO NOTHING;

-- Faixas INSS Padrão
INSERT INTO calculadora_faixas_inss (faixa_ordem, valor_min, valor_max, aliquota, deducao)
VALUES
    (1, 0.00, 1412.00, 7.5, 0.00),
    (2, 1412.01, 2666.68, 9.0, 21.18),
    (3, 2666.69, 4000.03, 12.0, 101.18),
    (4, 4000.04, 7786.02, 14.0, 181.18)
ON CONFLICT DO NOTHING;

-- Faixas RPPS Padrão (MG)
INSERT INTO calculadora_faixas_rpps (faixa_ordem, valor_min, valor_max, aliquota, deducao)
VALUES
    (1, 0.00, 1500.00, 11.0, 0.00),
    (2, 1500.01, 3000.00, 12.0, 15.00),
    (3, 3000.01, 6000.00, 13.0, 45.00),
    (4, 6000.01, 999999.99, 14.5, 135.00)
ON CONFLICT DO NOTHING;

-- Notificações Urgentes Iniciais para Taxadores
INSERT INTO notificacoes_urgentes (
    sre_id, escola_id, escola_nome, tipo_guia, referencia_id, motivo_urgencia, status, criado_em_utc
) VALUES 
(
    'Carangola', 1, 'E.E. "Emília Esteves Marques" (5097012)', 'Guia de QI', 1,
    'Substituição Emergencial de Professor PEBD (Afastamento Médico 60 dias) - Fechamento de Folha',
    'PENDENTE', CURRENT_TIMESTAMP
),
(
    'Carangola', 1, 'E.E. "Emília Esteves Marques" (5097012)', 'Guia de Faltas', 1,
    'Lote de Faltas com Débito Funcional Crítico para Auditoria Previdenciária',
    'PENDENTE', CURRENT_TIMESTAMP - INTERVAL '15 minutes'
) ON CONFLICT DO NOTHING;

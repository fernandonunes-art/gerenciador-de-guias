-- ==============================================================================
-- MIGRATION: Unificação de Perfis RBAC SEE-MG (4 Perfis Ativos)
-- Perfis Ativos: ADMIN_SRE, TAXADOR, DIRETOR, SECRETARIO
-- ==============================================================================

-- 1. Normalização de credenciais legadas na tabela usuarios
UPDATE usuarios
SET perfil = 'ADMIN_SRE'
WHERE perfil IN ('ADMIN_CENTRAL', 'ADMIN', 'SUPER_ADMIN');

UPDATE usuarios
SET perfil = 'SECRETARIO'
WHERE perfil IN ('EMISSOR', 'SERVIDOR', 'SCHOOL_USER');

-- 2. Normalização de credenciais legadas na tabela school_users
UPDATE school_users
SET role = 'SECRETARIO'
WHERE role IN ('EMISSOR', 'SERVIDOR', 'SCHOOL_USER');

-- 3. Normalização de credenciais legadas na tabela users
UPDATE users
SET role = 'ADMIN_SRE'
WHERE role IN ('ADMIN', 'ADMIN_CENTRAL', 'SUPER_ADMIN');

UPDATE users
SET role = 'TAXADOR'
WHERE role IN ('SRE');

UPDATE users
SET role = 'SECRETARIO'
WHERE role IN ('EMISSOR', 'SERVIDOR', 'SCHOOL', 'SCHOOL_USER');

-- 4. Atualização da constraint CHECK em PostgreSQL (Supabase)
-- ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_perfil_check;
-- ALTER TABLE usuarios ADD CONSTRAINT usuarios_perfil_check CHECK (perfil IN ('ADMIN_SRE', 'TAXADOR', 'DIRETOR', 'SECRETARIO'));

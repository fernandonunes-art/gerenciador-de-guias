# Documentação Oficial — Sistema de Gerenciamento de Guias (SEE-MG)

Bem-vindo à central de **Documentação Viva** do **Sistema de Gerenciamento de Guias** da Secretaria de Estado de Educação de Minas Gerais (SEE-MG).

Esta documentação serve como a fonte da verdade (*Single Source of Truth*) funcional, arquitetural e técnica do sistema, acompanhando rigorosamente a evolução da base de código.

---

## 📌 Regra Fundamental da Documentação Viva

> ⚠️ **REGRA PERMANENTE DO PROJETO:**  
> **Nenhuma alteração funcional deve ser considerada concluída sem a atualização correspondente nesta pasta `/docs`.**  
>  
> O ciclo obrigatório de desenvolvimento é:  
> `ANALISAR` ➔ `ALTERAR` ➔ `TESTAR` ➔ `DOCUMENTAR` ➔ `ATUALIZAR HISTÓRICO` ➔ `REVISAR` ➔ `COMMIT`

---

## 📂 Estrutura de Documentos

A documentação está dividida e organizada nos seguintes manuais e módulos:

| Arquivo / Diretório | Conteúdo & Finalidade |
| :--- | :--- |
| [`manual-do-sistema.md`](./manual-do-sistema.md) | **Manual Oficial de Utilização**: Guia completo de uso passo a passo cobrindo todos os perfis, telas, fluxos e funcionalidades do sistema. |
| [`arquitetura.md`](./arquitetura.md) | **Arquitetura & Engenharia de Software**: Visão geral das camadas, tecnologias (React, Node.js/Express, SQLite, PDF Parser), estrutura de pastas e servidor full-stack. |
| [`perfis-e-permissoes.md`](./perfis-e-permissoes.md) | **Matriz RBAC & Segurança**: Detalhamento dos perfis (Super Admin, SRE, Taxador, Diretor, Emissor/Servidor), fluxos de convites, tokens e acessos. |
| [`historico-de-alteracoes.md`](./historico-de-alteracoes.md) | **Changelog Vivo**: Registro histórico auditável das versões, melhorias, correções e alterações funcionais do sistema. |
| [`/modulos/`](./modulos/) | **Manuais Específicos dos Módulos**: |
| ├── [`qi.md`](./modulos/qi.md) | Módulo da Guia de QI (Quadro Informativo - Admissão e Dispensa). |
| ├── [`ocorrencias.md`](./modulos/ocorrencias.md) | Módulo da Guia de Ocorrência, Faltas e Requerimentos. |
| ├── [`taxacao.md`](./modulos/taxacao.md) | Módulo de Taxação, Análise e Homologação na SRE Regional. |
| ├── [`tramitacao.md`](./modulos/tramitacao.md) | Máquina de estados e ciclo de vida da tramitação de guias. |
| ├── [`assinaturas.md`](./modulos/assinaturas.md) | Assinatura eletrônica e hashes SHA-256 de validação. |
| ├── [`matrizes-e-componentes.md`](./modulos/matrizes-e-componentes.md) | Matrizes curriculares, componentes, códigos e tabelas INSS/RPPS. |
| └── [`google-workspace.md`](./modulos/google-workspace.md) | Integração com Google Drive, Gmail e OAuth. |
| [`/regras-de-negocio/regras.md`](./regras-de-negocio/regras.md) | Catálogo consolidado de regras de negócio, validações e restrições. |
| [`/banco-de-dados/esquema.md`](./banco-de-dados/esquema.md) | Mapeamento relacional de tabelas SQLite, índices e colunas. |
| [`/fluxos/fluxogramas.md`](./fluxos/fluxogramas.md) | Diagramas e fluxogramas textuais dos processos do sistema. |

---

## 🛠️ Como Manter esta Documentação Atualizada

1. **Alteração em Regras ou Lógica**: Ao modificar qualquer regra no código (ex: validação de lote ou limite de linhas de ocorrência), atualize o arquivo correspondente no módulo e o catálogo de regras.
2. **Nova Funcionalidade**: Crie ou atualize o documento na pasta `/docs/modulos/`, reflita os passos no `manual-do-sistema.md` e adicione a entrada no `historico-de-alteracoes.md`.
3. **Novas Tabelas / Colunas**: Atualize `/docs/banco-de-dados/esquema.md`.
4. **Alteraçoes de Permissões/Roles**: Atualize `/docs/perfis-e-permissoes.md`.

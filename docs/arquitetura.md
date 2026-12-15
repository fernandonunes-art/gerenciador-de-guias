# Arquitetura e Engenharia de Software — Sistema de Gerenciamento de Guias

Este documento descreve a arquitetura técnica, decisões de engenharia, pilha tecnológica e organização estrutural do **Sistema de Gerenciamento de Guias** da Secretaria de Estado de Educação de Minas Gerais (SEE-MG).

---

## 1. Pilha Tecnológica (Tech Stack)

A aplicação adota uma arquitetura **Full-Stack Monolítica Unificada** com servidor Node.js/Express e cliente React SPA empacotado via Vite.

```
+-----------------------------------------------------------------------+
|                            NAVEGADOR (CLIENTE)                        |
|   React 18 + TypeScript + Tailwind CSS + Lucide Icons + Canvas API    |
+-----------------------------------------------------------------------+
                                  |
                   HTTP / REST API / Express Middleware
                                  v
+-----------------------------------------------------------------------+
|                            SERVIDOR (NODE.JS)                         |
|   Express v4 + TypeScript (tsx em dev / esbuild em prod)               |
|   Middlewares: JWT Auth, RBAC, Multer (PDF/Excel), Audit Logger       |
|   Parser Engine: PDF Extraction (server/parser.ts) & XLSX Ingestion   |
+-----------------------------------------------------------------------+
                                  |
                          SQLite3 Native Driver
                                  v
+-----------------------------------------------------------------------+
|                           BANCO DE DADOS                              |
|   SQLite3 (guias_database.db) com WAL Mode & Transações Atômicas      |
+-----------------------------------------------------------------------+
```

### Tecnologias do Front-end:
- **Framework**: React 18 (TypeScript)
- **Empacotador & Dev Server**: Vite
- **Estilização**: Tailwind CSS com fontes corporativas da SEE-MG
- **Ícones**: `lucide-react`
- **Animações / Modal**: Lucide & utilitários React
- **Processamento de Imagem**: HTML5 Canvas API para compressão client-side de avatares/fotos de perfil.

### Tecnologias do Back-end:
- **Runtime**: Node.js
- **Servidor HTTP**: Express.js
- **Parser de PDF**: Engine customizada baseada em expressões regulares e decodificação textual em `server/parser.ts`.
- **Upload de Arquivos**: `multer` (armazenamento temporário em disco e parsing na memória/disco).
- **Processamento de Planilhas**: `xlsx` (SheetJS) para ingestão rápida de componentes curriculares e matrizes INSS/RPPS.
- **Autenticação & Segurança**: `jsonwebtoken` (JWT), `bcryptjs` para hash de senhas, UUID v4 para identificadores.

### Banco de Dados:
- **Motor**: SQLite3 via driver nativo
- **Arquivo**: `guias_database.db`
- **Modo de Operação**: WAL (Write-Ahead Logging) habilitado para alta performance em leituras/escritas concorrentes.

---

## 2. Estrutura de Diretórios do Projeto

```
/
├── .env.example                 # Template de variáveis de ambiente
├── metadata.json                # Configurações de metadados da aplicação na nuvem
├── server.ts                    # Servidor principal (Rotas, Express, JWT, RBAC, DB SQLite)
├── index.html                   # HTML entry point da SPA React
├── vite.config.ts               # Configurações do Vite
├── tsconfig.json                # Configurações do TypeScript
├── package.json                 # Manifesto de dependências e scripts de build/dev
├── guias_database.db            # Banco de dados relacional SQLite (auto-gerado)
│
├── docs/                        # DOCUMENTAÇÃO VIVA DO SISTEMA
│   ├── README.md                # Índice e regras da documentação
│   ├── manual-do-sistema.md     # Manual oficial de uso
│   ├── arquitetura.md           # Este documento
│   ├── perfis-e-permissoes.md   # Matriz RBAC
│   ├── historico-de-alteracoes.md # Changelog
│   ├── modulos/                 # Documentação por módulo
│   ├── regras-de-negocio/       # Catálogo de regras
│   ├── banco-de-dados/          # Esquema do BD
│   └── fluxos/                  # Fluxogramas
│
├── server/                      # MÓDULOS ESPECÍFICOS DO SERVIDOR
│   ├── parser.ts                # Engine de extração e parsing de PDFs de QI
│   ├── sortServidores.ts        # Ordenação alfabética e regras de agrupamento de servidores
│   ├── dbComponentesCurriculares.ts # Helpers de matrizes e componentes
│   ├── dbMaterias.ts            # Tabela de disciplinas e matérias
│   └── dbMatrizesGlobais.ts     # Ingestão e cálculo de INSS / RPPS
│
├── src/                         # CÓDIGO FONTE DO FRONT-END (REACT)
│   ├── main.tsx                 # Entry point do React
│   ├── App.tsx                  # Aplicação principal, gerenciamento de abas, modais e estado global
│   ├── index.css                # CSS Global e Tailwind
│   │
│   ├── components/              # COMPONENTES VISUAIS REUTILIZÁVEIS
│   │   ├── GuiaDeQiDocument.tsx # Componente de renderização da Guia de QI / Ocorrência
│   │   ├── GuiaPreviewModal.tsx  # Modal de conferência e assinatura de Guias
│   │   ├── GuiaFaltasManager.tsx # Gerenciador de ocorrências e lançamento de faltas
│   │   ├── GuiaFaltasPreviewModal.tsx # Modal de prévia da Guia de Ocorrência
│   │   ├── CardPerfilUsuario.tsx # Card de perfil e atalhos no header
│   │   ├── CentralMatrizesGlobais.tsx # Gestão de matrizes INSS/RPPS (Admin)
│   │   ├── DelegacaoDiretor.tsx  # Atribuição e convites de Diretores (SRE/Admin)
│   │   ├── DelegacaoEmissor.tsx  # Atribuição e convites de Emissores (Diretor)
│   │   ├── GoogleWorkspaceControl.tsx # Integração Google Drive/Gmail
│   │   ├── ModalIngestaoComponentes.tsx # Importação rápida de matrizes por Excel
│   │   └── ErrorBoundary.tsx     # Capturador de exceções React
│   │
│   ├── context/                 # CONTEXTOS REACT
│   │   └── AuthContext.tsx      # Contexto global de autenticação e sessão JWT
│   │
│   ├── data/                    # DADOS ESTÁTICOS DE FALLBACK
│   │   ├── tabela_componentes_curriculares.json
│   │   └── tabela_materias.json
│   │
│   ├── utils/                   # UTILITÁRIOS E HELPERS DO CLIENTE
│   │   ├── sortServidores.ts    # Espelho de ordenação client-side
│   │   ├── componentesCurricularesLookup.ts
│   │   └── materiasLookup.ts
│   │
│   └── pages/                   # PÁGINAS DEDICADAS
│       └── GuiaConferenciaPage.tsx # Página de conferência e edição individual de QI
│
├── scripts/                     # SCRIPTS AUXILIARES DE CONVERSÃO
│   ├── convert_componentes_curriculares.py
│   └── convert_materias.py
│
└── temp_uploads/                # Diretório temporário de uploads de PDF e Excel
```

---

## 3. Middlewares e Camada de Segurança

O servidor Express em `server.ts` utiliza uma pilha robusta de middlewares:

1. **`authenticateToken`**: Decodifica o cabeçalho `Authorization: Bearer <token>`, valida a assinatura JWT com `JWT_SECRET` e injeta `req.user` na requisição.
2. **`authorizeRole(rolesAllowed)`**: Intercepta a requisição e verifica se `req.user.role` ou sub-papéis correspondem à lista autorizada. Retorna HTTP 403 em caso de violação.
3. **`verificarLiberacaoTemporal`**: Bloqueia ações de tramitação e envio de QI se o período temporal configurado pelo Administrador estiver fechado.
4. **`verificarLiberacaoOcorrencia`**: Bloqueia ações de tramitação e envio de Guia de Ocorrência se a janela temporal de Ocorrências estiver fechada.
5. **`auditLog`**: Registra no banco de dados (`audit_logs`) todas as ações administrativas, uploads, edições, assinaturas e devoluções para rastreabilidade LGPD/SEE-MG.

---

## 4. Pipeline de Extração de Dados de QI (`server/parser.ts`)

A engine de extração de PDF analisa os documentos de QI emitidos pelo sistema da SEE-MG:

1. **Upload**: O arquivo PDF é recebido via `multer` e salvo em `temp_uploads/`.
2. **Text Parsing**: O conteúdo do PDF é extraído para string pura.
3. **Classificação do Documento**:
   - `QI_DISPENSA`: Identificado quando contém termos como "DISPENSA", "MOTIVO 2", "DISTRAÇÃO", etc.
   - `QI_CONTRATO`: Identificado quando contém termos como "CONTRATAÇÃO", "DESIGNAÇÃO", "MOTIVO 1", "INÍCIO DE EXERCÍCIO".
4. **Regex Matching**: Varredura sequencial para capturar:
   - MASP e Número de Admissão (ADM).
   - Nome Completo e Cargo (ex: PEB, EEB, ATB).
   - Situação Exercício (`cod_sit_ex`) e Situação Afastamento (`cod_sit_af`).
   - Campo 5 (Motivo/Descrição do QI), Campo 17 (Início do Período), Campo 18 (Fim do Período).
   - Informações Adicionais de Recursos Humanos.
5. **Normalização e Estruturação**: Montagem do objeto JSON padronizado e salvamento no registro do banco SQLite (`uploads`).

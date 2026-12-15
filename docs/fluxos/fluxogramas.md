# Fluxogramas e Diagramas de Processos — SEE-MG

Este documento fornece a representação em diagramas textuais dos fluxos de trabalho do **Sistema de Gerenciamento de Guias**.

---

## 1. Fluxograma Geral do Sistema

```
                        [ LOGIN ]
                            |
                 (Autenticação JWT OK?)
                     /           \
                 (Sim)          (Não) ──> Exibir Erro de Credenciais
                   |
         [ SELEÇÃO DE PERFIL / ESCOPO ]
                   |
    +--------------+--------------+------------------+
    |                             |                  |
    v                             v                  v
[ ESCOLA / EMISSOR ]       [ TAXADOR SRE ]    [ SUPER ADMIN / SRE_ADMIN ]
    |                             |                  |
    ├─> Upload PDF (QI)           ├─> Fila de Guias  ├─> Gerenciar Escolas/SREs
    ├─> Lançar Faltas             ├─> Calculadora    ├─> Liberador Temporal
    ├─> Conferência               ├─> Homologar      ├─> Matrizes Curriculares
    ├─> Declaração Lote           └─> Devolver       └─> Relatórios & Auditoria
    v
[ ENVIAR PARA DIREÇÃO ]
    |
    v
( Status: AGUARDANDO_ASSINATURA )
    |
    v
[ DIRETO DE ESCOLA ]
    |
 ┌──┴──────────────────────────┐
 │ Conferir Guia               │
 │ Assinar Eletronicamente     │
 │ (Gera Hash SHA-256)         │
 └──┬──────────────────────────┘
    |
    v
( Status: AGUARDANDO_TAXACAO )
    |
    v
[ TAXADOR SRE (SRE) ]
    |
 ┌──┴─────────────────────────────────────────┐
 │ Analisar Registros e Requerimentos         │
 │ Executar Calculadora Previdenciária        │
 └──┬─────────────────────────────────────────┬┘
    |                                         |
 (Aprovado?)                               (Incorreções?)
    |                                         |
    v                                         v
 [ HOMOLOGAR GUIA ]                        [ DEVOLVER COM PARECER ]
 ( Status: APROVADA )                      ( Status: REPROVADA )
    |                                         |
    v                                         v
 [ HISTÓRICO CONCLUÍDO ]                   [ EM_PREENCHIMENTO na Escola ]
```

---

## 2. Fluxograma do Convite e Pré-Cadastro de Diretores

```
[ ADMIN / SRE_ADMIN ]
       |
       v
 Preencher E-mail, Nome e Escola
       |
       v
 POST /api/admin/pre-register-director
       |
       v
 Criar Token de 24h (invite_tokens) ──> Enviar E-mail com Link
                                              |
                                              v
                                  [ DIRETOR CLICA NO LINK ]
                                              |
                                              v
                                  Informar CPF, MASP, Telefone e Senha
                                              |
                                              v
                                  POST /api/director/complete-registration
                                              |
                                              v
                                  Status: PENDENTE_APROVACAO
                                              |
                                              v
                                  [ SRE REVISA E APROVA ]
                                              |
                                              v
                                  POST /api/admin/approve-director/:id
                                              |
                                              v
                                  Status: Ativo (Liberado para Login)
```

---

## 3. Fluxograma da Calculadora Previdenciária e Taxação

```
[ TAXADOR RECEBE GUIA AGUARDANDO_TAXACAO ]
                   |
                   v
   [ ABRIR MODAL PREVIEW DA GUIA ]
                   |
                   v
 [ CLICAR EM "CALCULAR PREVIDÊNCIA" ]
                   |
                   v
 API /api/v1/sre/calculadora/previdencia
                   |
                   v
 Cruzar Matrizes Globais (INSS e RPPS)
                   |
                   v
 Exibir Tabela com Alíquotas e Valores Proporcionais
                   |
                   v
 Validar Proventos/Descontos da Folha
```

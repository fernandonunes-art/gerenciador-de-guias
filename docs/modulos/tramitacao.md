# Módulo: Tramitação e Máquina de Estados de Guias — SEE-MG

Este documento mapeia todas as etapas do ciclo de vida e a máquina de estados que rege a tramitação de documentos no **Sistema de Gerenciamento de Guias**.

---

## 1. Estados do Ciclo de Vida do Documento (`UploadEntry['status']`)

| Nome do Status | Significado | Quando é Criado |
| :--- | :--- | :--- |
| `EM_PREENCHIMENTO` | Rascunho inicial da guia na Unidade Escolar. Permite ajustes e correções pelo Emissor. | Logo após o processamento inicial do upload do PDF ou na criação de uma Guia de Ocorrência. |
| `AGUARDANDO_ASSINATURA` | Guia finalizada pelo Emissor e enviada para a Gaveta do Diretor para conferência e assinatura eletrônica. | Quando o Emissor aciona a ação "Enviar para Revisão/Assinatura da Direção". |
| `AGUARDANDO_TAXACAO` | Guia devidamente assinada eletronicamente pelo Diretor (ou enviada direto pelo emissor delegado) e tramitada para a SRE. | Quando o Diretor assina a guia ou confirma o envio para a SRE Regional. |
| `APROVADA` | Guia homologada com sucesso pelo Taxador da SRE. Concluída legalmente. | Quando o Taxador aprova a guia na SRE. |
| `REPROVADA` | Guia recusada pela SRE devido a inconsistências. Retorna ao estado operacional na escola. | Quando o Taxador devolve a guia com Parecer Técnico de Rejeição. |
| `FAILED` | Falha crítica no processamento ou arquivo corrompido. | Ocorre em erros irrecuperáveis durante o upload ou parsing. |

---

## 2. Tabela Completa de Tramitação e Próximas Ações

| Perfil Origem | Ação Executada | Status Resultante | Perfil Destino | Próxima Ação |
| :--- | :--- | :--- | :--- | :--- |
| **Servidor Emissor** | Upload do PDF ou Criação de Faltas | `EM_PREENCHIMENTO` | Servidor Emissor | Conferir dados e preencher informações adicionais. |
| **Servidor Emissor** | Enviar para Revisão da Direção | `AGUARDANDO_ASSINATURA` | Diretor de Escola | Conferir a guia e assinar digitalmente. |
| **Servidor Emissor** (com delegação) | Transmitir diretamente para a SRE | `AGUARDANDO_TAXACAO` | Taxador SRE | Analisar, calcular previdência e homologar. |
| **Diretor de Escola** | Assinar e Tramitar para a SRE | `AGUARDANDO_TAXACAO` | Taxador SRE | Realizar a taxação técnica regional. |
| **Diretor de Escola** | Recusar / Devolver ao Emissor | `EM_PREENCHIMENTO` | Servidor Emissor | Corrigir apontamentos internos e reenviar. |
| **Taxador SRE** | Homologar / Aprovar Guia | `APROVADA` | Arquivo / Histórico | Armazenamento e liquidação em folha. |
| **Taxador SRE** | Devolver Guia com Parecer Técnico | `REPROVADA` | Servidor Emissor | Realizar acertos indicados pelo parecer. |

---

## 3. Endpoints de Transição de Estado

- **Enviar para Revisão Interna**: `PUT /api/v1/qi/:id/enviar-revisao` (Muda para `AGUARDANDO_ASSINATURA`).
- **Assinar Eletronicamente**: `PUT /api/v1/qi/:id/assinar` ou `POST /api/v1/qi/:id/assinar-emissor` (Registra o hash e altera o estado).
- **Confirmar Envio para a SRE**: `PUT /api/v1/qi/:id/confirmar-envio` (Muda para `AGUARDANDO_TAXACAO`).
- **Devolver Guia**: `PUT /api/v1/qi/:id/devolver` ou `POST /api/sre/uploads/:id/review` (Muda para `REPROVADA` ou `EM_PREENCHIMENTO`).

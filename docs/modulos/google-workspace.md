# Módulo: Integração Google Workspace (Drive e Gmail) — SEE-MG

Este documento especifica os recursos opcionais de integração com os serviços **Google Workspace (Google Drive e Gmail)** para exportação, armazenamento e envio de guias por e-mail.

---

## 1. Visão Geral

O componente `GoogleWorkspaceControl.tsx` disponibiliza aos usuários uma ponte de sincronização com o Google Drive e Gmail institucional da SEE-MG.

---

## 2. Recursos Disponíveis

1. **Autenticação OAuth2**:
   - Rota: `/api/auth/google/url` e `/api/auth/google/callback`
   - O usuário conecta sua conta corporativa Google `@educacao.mg.gov.br`.

2. **Sincronização com Google Drive**:
   - **Importação**: Busca arquivos PDF de guias diretamente do Google Drive do usuário (`/api/google/drive/files`).
   - **Exportação**: Envia o PDF gerado da Guia de QI ou de Ocorrência diretamente para uma pasta dedicada no Google Drive (`/api/google/drive/export`).

3. **Envio de Notificações via Gmail**:
   - Rota: `/api/google/gmail/send`
   - Permite enviar alertas de tramitação e devolução de guias com o PDF em anexo via API oficial do Gmail.

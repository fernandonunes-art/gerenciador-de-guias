# Módulo: Assinaturas Eletrônicas e Conformidade Digital — SEE-MG

Este documento especifica o funcionamento do mecanismo de **Assinatura Eletrônica**, rastreabilidade de integridade e validação por Hash Criptográfico SHA-256 no Sistema de Gerenciamento de Guias.

---

## 1. Regras da Assinatura Eletrônica

A assinatura eletrônica é a etapa legal de homologação interna da Unidade Escolar antes da transmissão da guia para a SRE Regional.

### 1.1. Quem Pode Assinar?
- **Diretor de Escola (`SCHOOL` / `DIRETOR`)**: É o assinante primário legal de todas as guias da Unidade Escolar.
- **Servidor Emissor Delegado (`SCHOOL` / `SERVIDOR`)**: Pode assinar nos casos em que houver delegação formal cadastrada no sistema (`DelegacaoEmissor.tsx`).

### 1.2. Qual Documento é Assinado?
- A **Guia de QI (Quadro Informativo)** em formato consolidado.
- A **Guia de Ocorrência e Faltas**.

---

## 2. Algoritmo e Geração do Hash SHA-256

Quando o assinante clica no botão **ASSINAR E TRAMITAR GUIA**, a aplicação executa o seguinte protocolo de segurança:

1. **Montagem da Carga Útil (Payload)**: O sistema gera uma representação canônica em string contendo:
   - ID da Guia
   - Código da Escola e Nome da Escola
   - MASP e CPF do Assinante
   - Lista ordenada de Servidores e Registros contidos na Guia
   - Timestamp UTC da Assinatura
   - Endereço IP do dispositivo do assinante

2. **Cálculo da Hash**:
   - O payload passa pela função de hash criptográfico `SHA-256`.
   - Exemplo de Hash resultante: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`.

3. **Gravação no Banco de Dados**:
   - Os dados da assinatura (`assinatura_diretor_data`, `assinatura_diretor_ip`, `assinatura_diretor_hash`, `assinatura_diretor_nome`) são persistidos de forma imutável no registro do banco SQLite.

---

## 3. Renderização Visual no Documento Impresso / PDF

A assinatura eletrônica é estampada no rodapé da Guia Oficial no seguinte formato visual:

```
+-----------------------------------------------------------------------------------------+
| ASSINADO ELETRONICAMENTE EM: 30/07/2026 ÀS 19:15:22 UTC                                |
| ASSINANTE: MARIA DA SILVA SANTOS (DIRETOR DE ESCOLA) - MASP: 1234567-8                   |
| UNIDADE ESCOLAR: EE UNIDADE DE ENSINO - CÓDIGO: 5097012 - SRE: SRE CARANGOLA            |
| ENDEREÇO IP: 187.12.34.56                                                               |
| HASH DE VALIDAÇÃO SHA-256: 8f4a2b9e1c3d5f7a6b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0  |
+-----------------------------------------------------------------------------------------+
```

---

## 4. Validações Impeditivas
- A assinatura é obrigatoriamente bloqueada se a guia contiver erros graves de validação ou se faltarem requerimentos em ocorrências de faltas.
- Uma vez assinada e tramitada, a guia não pode ser alterada a menos que seja devolvida pelo Taxador SRE.

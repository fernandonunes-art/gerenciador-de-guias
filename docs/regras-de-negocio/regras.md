# Catálogo de Regras de Negócio — SEE-MG

Este catálogo reúne todas as **Regras de Negócio** consolidadas e implementadas no **Sistema de Gerenciamento de Guias**.

---

## Catálogo Estruturado de Regras

### REGRA 01: Trava de Limite de Linhas em Guia de Ocorrência
- **CONDIÇÃO**: Usuário tenta incluir a 16ª ocorrência/linha em uma mesma Guia de Faltas/Ocorrência.
- **AÇÃO**: O sistema interrompe o formulário e bloqueia a inserção.
- **PERFIL ENVOLVIDO**: Servidor Emissor / Diretor de Escola.
- **RESULTADO**: Exibição de mensagem de alerta impeditiva: "Limite máximo de 15 ocorrências atingido por guia".

---

### REGRA 02: Prevenção de Duplicidade de Lançamento de Ocorrências
- **CONDIÇÃO**: Usuário tenta cadastrar uma nova falta para um servidor (mesmo MASP) com o mesmo código de motivo e mesmo período (Data Início e Data Fim) já existente na guia.
- **AÇÃO**: O sistema valida os campos antes da inclusão no estado local e no banco de dados.
- **PERFIL ENVOLVIDO**: Servidor Emissor / Diretor de Escola.
- **RESULTADO**: Bloqueio de inserção com mensagem de erro informando que a falta já está lançada.

---

### REGRA 03: Arredondamento Proporcional de Carga Horária / Faltas
- **CONDIÇÃO**: Apuração de faltas por número de aulas convertidas em dias corridos.
- **AÇÃO**: Aplicação da matriz de arredondamento: se a fração for `<= 0,5`, arredonda para baixo; se for `>= 0,6`, arredonda para cima.
- **PERFIL ENVOLVIDO**: Servidor Emissor / Taxador SRE.
- **RESULTADO**: Cálculo exato do desconto de dias de folha.

---

### REGRA 04: Restrição de Edição na Guia de QI vs Guia de Ocorrência
- **CONDIÇÃO**: Visualização de uma Guia de QI (extraída do PDF oficial da SEE-MG).
- **AÇÃO**: O sistema oculta os botões "+ ADICIONAR NOVO SERVIDOR", "+ ADICIONAR AFASTAMENTO" e "+ REGISTRAR AFASTAMENTO".
- **PERFIL ENVOLVIDO**: Todos os perfis.
- **RESULTADO**: Proteção da integridade dos dados originais extraídos do PDF oficial da SEE-MG. Os botões de edição de servidores são visíveis estritamente na Guia de Ocorrência.

---

### REGRA 05: Bloqueio Temporal de Envios (Liberador Temporal)
- **CONDIÇÃO**: Data atual está fora da janela de liberação configurada pelo Administrador (`verificarLiberacaoTemporal` ou `verificarLiberacaoOcorrencia`).
- **AÇÃO**: O middleware intercepta as chamadas de envio e tramitação (`PUT /api/v1/qi/:id/enviar-revisao`, etc.).
- **PERFIL ENVOLVIDO**: Servidor Emissor / Diretor.
- **RESULTADO**: Retorno de HTTP 403 Forbidden com mensagem "Período temporal para transmissão de guias encontra-se fechado".

---

### REGRA 06: Obrigatoriedade de Parecer Técnico em Caso de Devolução
- **CONDIÇÃO**: Taxador SRE seleciona a opção de devolver/reprovar uma guia.
- **AÇÃO**: O sistema torna o campo "Parecer Técnico de Rejeição" obrigatório antes de permitir o envio.
- **PERFIL ENVOLVIDO**: Taxador SRE.
- **RESULTADO**: O parecer é gravado e disponibilizado para visualização pelo Emissor da escola para devida correção.

---

### REGRA 07: Expiração de Token de Convite (Invite Token)
- **CONDIÇÃO**: Transcorridas mais de 24 horas da geração do convite de pré-cadastro de Diretor/Servidor.
- **AÇÃO**: O sistema invalida o token ao receber a requisição de conclusão.
- **PERFIL ENVOLVIDO**: Diretor de Escola / Servidor.
- **RESULTADO**: Erro "Token expirado ou inválido. Solicite um novo convite à SRE/Direção".

---

### REGRA 08: Assinatura Eletrônica Obrigatória do Diretor
- **CONDIÇÃO**: Guia prestes a ser transmitida para a SRE Regional.
- **AÇÃO**: Exigência de confirmação eletrônica que calcula a Hash SHA-256 e insere o carimbo digital.
- **PERFIL ENVOLVIDO**: Diretor de Escola (ou Emissor Delegado).
- **RESULTADO**: Documento autenticado e liberado para tramitação com a SRE.

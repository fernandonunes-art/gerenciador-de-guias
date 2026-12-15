/**
 * E2E Security Test Suite
 * Validating 4-Profile RBAC (ADMIN_SRE, TAXADOR, DIRETOR, SECRETARIO) and Audit Traceability
 */

async function runTests() {
  let BASE_URL = process.env.APP_URL || "http://localhost:3000";
  if (BASE_URL.includes("run.app") || BASE_URL.includes("aistudio")) {
    BASE_URL = "http://localhost:3000";
  }
  console.log("--- STARTING E2E 4-PROFILE RBAC VALIDATION ---");

  // 1. LOGIN AS SECRETARIO (school_user)
  console.log("Step 1: Authenticating as SECRETARIO...");
  const schoolLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "school_user", password: "school123" })
  });
  const schoolData = await schoolLogin.json();
  const schoolToken = schoolData.token;
  if (!schoolToken) throw new Error("SECRETARIO login failed");
  if (schoolData.role !== "SECRETARIO") {
    throw new Error(`Expected SECRETARIO role, got ${schoolData.role}`);
  }
  console.log("✓ SECRETARIO Authenticated");

  // 2. TEST RBAC: SECRETARIO TRYING TO ACCESS TAXADOR/ADMIN_SRE ENDPOINTS
  console.log("Step 2: Testing RBAC (SECRETARIO -> /api/sre/status)...");
  const forbiddenSreAccess = await fetch(`${BASE_URL}/api/sre/status`, {
    headers: { Authorization: `Bearer ${schoolToken}` }
  });
  if (forbiddenSreAccess.status === 403) {
    console.log("✓ RBAC Blocked SECRETARIO access to /api/sre/status (Status 403)");
  } else {
    throw new Error(`RBAC Failure: SECRETARIO accessed SRE endpoint with status ${forbiddenSreAccess.status}`);
  }

  // 3. LOGIN AS TAXADOR (sre_user)
  console.log("Step 3: Authenticating as TAXADOR...");
  const taxadorLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "sre_user", password: "sre123" })
  });
  const taxadorData = await taxadorLogin.json();
  const taxadorToken = taxadorData.token;
  if (!taxadorToken) throw new Error("TAXADOR login failed");
  if (taxadorData.role !== "TAXADOR") {
    throw new Error(`Expected TAXADOR role, got ${taxadorData.role}`);
  }
  console.log("✓ TAXADOR Authenticated");

  // 4. VALIDATE TAXADOR ACCESS TO /api/sre/status & BLOCKING ON ADMIN_SRE ROUTES
  console.log("Step 4: Validating Audit Ledger and TAXADOR restrictions...");
  const statusRes = await fetch(`${BASE_URL}/api/sre/status`, {
    headers: { Authorization: `Bearer ${taxadorToken}` }
  });
  if (!statusRes.ok) {
    throw new Error(`TAXADOR failed to access /api/sre/status (Status ${statusRes.status})`);
  }
  const { auditLogs } = await statusRes.json();
  if (!Array.isArray(auditLogs) || auditLogs.length === 0) {
    throw new Error("Audit failure: No logs recorded");
  }
  console.log(`✓ Traceability confirmed in Audit Logs (${auditLogs.length} entries)`);

  const taxadorBlockedMatrizes = await fetch(`${BASE_URL}/api/v1/admin/matrizes/status`, {
    headers: { Authorization: `Bearer ${taxadorToken}` }
  });
  if (taxadorBlockedMatrizes.status !== 403) {
    throw new Error(`RBAC Failure: TAXADOR accessed /api/v1/admin/matrizes/status with ${taxadorBlockedMatrizes.status}`);
  }

  const taxadorBlockedCalendario = await fetch(`${BASE_URL}/api/admin/parametros/calendario`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${taxadorToken}`
    },
    body: JSON.stringify({ dataLiberacao: new Date().toISOString() })
  });
  if (taxadorBlockedCalendario.status !== 403) {
    throw new Error(`RBAC Failure: TAXADOR accessed /api/admin/parametros/calendario with ${taxadorBlockedCalendario.status}`);
  }

  const taxadorBlockedApprove = await fetch(`${BASE_URL}/api/admin/approve-director/1`, {
    method: "POST",
    headers: { Authorization: `Bearer ${taxadorToken}` }
  });
  if (taxadorBlockedApprove.status !== 403) {
    throw new Error(`RBAC Failure: TAXADOR accessed /api/admin/approve-director/1 with ${taxadorBlockedApprove.status}`);
  }
  console.log("✓ RBAC Blocked TAXADOR from ADMIN_SRE endpoints (Status 403)");

  // 5. LOGIN AS ADMIN_SRE & TEST PRIVILEGED ENDPOINTS + DIRECTOR APPROVAL FLOW
  console.log("Step 5: Authenticating as ADMIN_SRE & testing privileged workflow...");
  const adminLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "admin@educacao.mg.gov.br", password: "admin123" })
  });
  const adminData = await adminLogin.json();
  const adminToken = adminData.token;
  if (!adminToken) throw new Error("ADMIN_SRE login failed");
  if (adminData.role !== "ADMIN_SRE") {
    throw new Error(`Expected ADMIN_SRE role, got ${adminData.role}`);
  }
  console.log("✓ ADMIN_SRE Authenticated");

  const adminMatrizesRes = await fetch(`${BASE_URL}/api/v1/admin/matrizes/status`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  if (!adminMatrizesRes.ok) {
    throw new Error(`ADMIN_SRE failed to access /api/v1/admin/matrizes/status (Status ${adminMatrizesRes.status})`);
  }
  console.log("✓ ADMIN_SRE accessed Matrizes Globais");

  const testDirectorEmail = `diretor.teste.${Date.now()}@educacao.mg.gov.br`;
  const preRegRes = await fetch(`${BASE_URL}/api/admin/pre-register-director`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`
    },
    body: JSON.stringify({
      email: testDirectorEmail,
      nome: "Diretor Teste QA",
      masp: "999.888-7"
    })
  });
  const preRegData = await preRegRes.json();
  if (!preRegData.success || !preRegData.token) {
    throw new Error(`Failed to pre-register director: ${JSON.stringify(preRegData)}`);
  }
  console.log("✓ Director pre-registered & invite token generated");

  const completeRes = await fetch(`${BASE_URL}/api/director/complete-registration`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      token: preRegData.token,
      nome: "Diretor Teste QA",
      cpf: "123.456.789-00",
      email: testDirectorEmail,
      password: "password123"
    })
  });
  const completeData = await completeRes.json();
  if (completeData.status !== "PENDENTE_APROVACAO") {
    throw new Error("Director registration completion did not set status PENDENTE_APROVACAO");
  }
  console.log("✓ Director registration completed -> PENDENTE_APROVACAO");

  const approveRes = await fetch(`${BASE_URL}/api/admin/approve-director/${preRegData.id_user}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const approveData = await approveRes.json();
  if (!approveData.success || approveData.user?.status !== "Ativo") {
    throw new Error(`Failed to approve director: ${JSON.stringify(approveData)}`);
  }
  console.log("✓ Director approved by ADMIN_SRE and status set to Ativo");

  // 6. VALIDATE TRAINING ENVIRONMENT (SCHOOL 9999999, 4 ACCOUNTS, DEMO GUIDES, RESET RBAC)
  console.log("Step 6: Validating Training & Homologation Environment (Escola 9999999)...");
  const trainingPass = process.env.TRAINING_DEFAULT_PASSWORD || "Treinamento_2026!";
  const trainingRoles = [
    { email: "admin.treinamento@educacao.mg.gov.br", expectedRole: "ADMIN_SRE", expectedSchool: null },
    { email: "taxador.treinamento@educacao.mg.gov.br", expectedRole: "TAXADOR", expectedSchool: null },
    { email: "diretor.treinamento@educacao.mg.gov.br", expectedRole: "DIRETOR", expectedSchool: 9999999 },
    { email: "secretario.treinamento@educacao.mg.gov.br", expectedRole: "SECRETARIO", expectedSchool: 9999999 }
  ];

  const trainingTokens: Record<string, string> = {};
  for (const acc of trainingRoles) {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: acc.email, password: trainingPass })
    });
    const data = await res.json();
    if (!res.ok || !data.token) {
      throw new Error(`Training login failed for ${acc.email}: ${JSON.stringify(data)}`);
    }
    if (data.role !== acc.expectedRole) {
      throw new Error(`Training role mismatch for ${acc.email}: expected ${acc.expectedRole}, got ${data.role}`);
    }
    if (acc.expectedSchool && data.escola_id !== acc.expectedSchool) {
      throw new Error(`Training escola_id mismatch for ${acc.email}: expected ${acc.expectedSchool}, got ${data.escola_id}`);
    }
    trainingTokens[acc.expectedRole] = data.token;
  }
  console.log("✓ All 4 training accounts authenticated cleanly");

  const forbiddenResetSec = await fetch(`${BASE_URL}/api/v1/test/reset-training-environment`, {
    method: "POST",
    headers: { Authorization: `Bearer ${trainingTokens.SECRETARIO}` }
  });
  if (forbiddenResetSec.status !== 403) {
    throw new Error(`RBAC Failure: SECRETARIO accessed reset-training-environment with ${forbiddenResetSec.status}`);
  }

  const forbiddenResetTax = await fetch(`${BASE_URL}/api/v1/test/reset-training-environment`, {
    method: "POST",
    headers: { Authorization: `Bearer ${trainingTokens.TAXADOR}` }
  });
  if (forbiddenResetTax.status !== 403) {
    throw new Error(`RBAC Failure: TAXADOR accessed reset-training-environment with ${forbiddenResetTax.status}`);
  }
  console.log("✓ Reset endpoint blocked non-ADMIN_SRE roles (Status 403)");

  const resetRes = await fetch(`${BASE_URL}/api/v1/test/reset-training-environment`, {
    method: "POST",
    headers: { Authorization: `Bearer ${trainingTokens.ADMIN_SRE}` }
  });
  const resetData = await resetRes.json();
  if (!resetRes.ok || !resetData.success) {
    throw new Error(`ADMIN_SRE failed to reset training environment: ${JSON.stringify(resetData)}`);
  }
  console.log("✓ ADMIN_SRE reset training environment cleanly");

  const qiSchoolRes = await fetch(`${BASE_URL}/api/school/uploads`, {
    headers: { Authorization: `Bearer ${trainingTokens.SECRETARIO}` }
  });
  const qiSchoolData = await qiSchoolRes.json();
  const qiStatuses = new Set((qiSchoolData || []).map((u: any) => u.status));
  for (const requiredStatus of ["EM_PREENCHIMENTO", "AGUARDANDO_ASSINATURA", "APROVADA"]) {
    if (!qiStatuses.has(requiredStatus)) {
      throw new Error(`Missing training QI demo guide with status ${requiredStatus}`);
    }
  }

  const ocoSreRes = await fetch(`${BASE_URL}/api/ocorrencia/sre/status`, {
    headers: { Authorization: `Bearer ${trainingTokens.TAXADOR}` }
  });
  const ocoSreData = await ocoSreRes.json();
  const hasTrainingOco = (ocoSreData.uploads || []).some(
    (u: any) => u.escola_id === 9999999 && u.status === "AGUARDANDO_TAXACAO"
  );
  if (!hasTrainingOco) {
    throw new Error("Missing training Guia de Ocorrência AGUARDANDO_TAXACAO in SRE queue");
  }

  const faltasRes = await fetch(`${BASE_URL}/api/faltas/school/records`, {
    headers: { Authorization: `Bearer ${trainingTokens.DIRETOR}` }
  });
  const faltasData = await faltasRes.json();
  if (!Array.isArray(faltasData) || faltasData.length < 2) {
    throw new Error("Missing training guia_faltas demo records for school 9999999");
  }
  console.log("✓ Training demo guides verified across QI, Ocorrência, and Faltas");

  console.log("--- E2E 4-PROFILE RBAC & TRAINING ENVIRONMENT VALIDATION COMPLETE: ALL PASS ---");
}

runTests().catch(err => {
  console.error("FAIL:", err.message);
  process.exit(1);
});

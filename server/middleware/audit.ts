import { db } from "../db.js";

export const auditLog = (req: any, res: any, next: any) => {
  res.on("finish", () => {
    const userId = req.user?.id || null;
    const role = req.user?.role || "GUEST";
    const username = req.user?.username || req.user?.email || "GUEST";
    const status = res.statusCode;
    const details = req.auditDetails || null;

    try {
      db.prepare(
        "INSERT INTO audit_logs (user_id, username, role, endpoint, method, status_code, details) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).run(userId, username, role, req.originalUrl, req.method, status, details);
    } catch (err) {
      console.error("[AUDIT LOG ERROR]", err);
    }
  });
  next();
};

export function addQiAuditLog(
  documento_id: number,
  codigo_unidade: string,
  usuario_email: string,
  usuario_role: string,
  acao_realizada: string,
  payload_alteracao: any,
  ip: string
) {
  const timestamp_ip = `${new Date().toISOString()} | IP: ${ip}`;
  try {
    db.prepare(`
      INSERT INTO qi_audit_logs (
        documento_id, codigo_unidade, usuario_email, usuario_role, acao_realizada, payload_alteracao, timestamp_ip
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      documento_id,
      codigo_unidade,
      usuario_email,
      usuario_role,
      acao_realizada,
      JSON.stringify(payload_alteracao || {}),
      timestamp_ip
    );
    console.log(`[AUDIT LOGGED] Doc: ${documento_id} | Unit: ${codigo_unidade} | User: ${usuario_email} | Action: ${acao_realizada}`);
  } catch (err) {
    console.error("[AUDIT LOG ERROR] Failed to record audit log:", err);
  }
}

export function addOcorrenciaAuditLog(
  documento_id: number,
  codigo_unidade: string,
  usuario_email: string,
  usuario_role: string,
  acao_realizada: string,
  payload_alteracao: any,
  ip: string
) {
  const timestamp_ip = `${new Date().toISOString()} | IP: ${ip}`;
  try {
    db.prepare(`
      INSERT INTO qi_audit_logs_ocorrencia (
        documento_id, codigo_unidade, usuario_email, usuario_role, acao_realizada, payload_alteracao, timestamp_ip
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      documento_id,
      codigo_unidade,
      usuario_email,
      usuario_role,
      acao_realizada,
      JSON.stringify(payload_alteracao || {}),
      timestamp_ip
    );
    console.log(`[OCORRENCIA AUDIT LOGGED] Doc: ${documento_id} | Unit: ${codigo_unidade} | User: ${usuario_email} | Action: ${acao_realizada}`);
  } catch (err) {
    console.error("[OCORRENCIA AUDIT LOG ERROR] Failed to record audit log:", err);
  }
}

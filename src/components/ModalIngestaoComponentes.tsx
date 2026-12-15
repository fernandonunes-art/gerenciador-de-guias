import React, { useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Upload, FileSpreadsheet, CheckCircle2, X, AlertCircle, Loader2, Sparkles } from "lucide-react";
import * as XLSX from "xlsx";

interface ModalIngestaoComponentesProps {
  isOpen: boolean;
  onClose: () => void;
  token: string;
  apiBase?: string;
  isAdminSre?: boolean;
}

export const ModalIngestaoComponentes: React.FC<ModalIngestaoComponentesProps> = ({
  isOpen,
  onClose,
  token,
  apiBase = "/api",
  isAdminSre = false,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [stats, setStats] = useState<{ inseridos: number; total: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Trava de segurança no front-end: se não for ADMIN_SRE, bloqueia renderização
  if (!isAdminSre || !isOpen) return null;

  const handleReset = () => {
    setSelectedFile(null);
    setIsUploading(false);
    setProgress(0);
    setSuccessMessage(null);
    setErrorMessage(null);
    setStats(null);
  };

  const handleClose = () => {
    handleReset();
    onClose();
  };

  const validateAndProcessFile = (file: File) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const isXlsx = file.name.toLowerCase().endsWith(".xlsx") || file.name.toLowerCase().endsWith(".xls");
    if (!isXlsx) {
      setErrorMessage("Formato inválido! Por favor selecione exclusivamente o arquivo oficial 'componentes curriculares.xlsx'.");
      return;
    }

    setSelectedFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      validateAndProcessFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndProcessFile(e.target.files[0]);
    }
  };

  const handleUploadSubmit = async () => {
    if (!selectedFile) return;

    setIsUploading(true);
    setProgress(15);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      // Leitura prévia da planilha no client via SheetJS para simulação fluida e envio resiliente
      const arrayBuffer = await selectedFile.arrayBuffer();
      setProgress(35);

      const workbook = XLSX.read(arrayBuffer, { type: "array" });
      setProgress(55);

      const colunasCodigo = ["codigo", "código", "cod", "cd_componente", "cod_componente", "codigo_materia", "cd_materia"];
      const colunasDescricao = ["descricao", "descrição", "componente", "materia", "matéria", "nome", "ds_componente"];

      const entries: [string, string][] = [];

      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        const jsonRows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: "" });

        for (const row of jsonRows) {
          const keys = Object.keys(row);
          let valCod = "";
          let valDesc = "";

          for (const k of keys) {
            const kNorm = String(k).trim().toLowerCase();
            if (!valCod && colunasCodigo.some((c) => kNorm.includes(c))) {
              valCod = String(row[k]).trim();
            }
            if (!valDesc && colunasDescricao.some((c) => kNorm.includes(c))) {
              valDesc = String(row[k]).trim();
            }
          }

          if (!valCod && keys.length >= 1) valCod = String(row[keys[0]]).trim();
          if (!valDesc && keys.length >= 2) valDesc = String(row[keys[1]]).trim();

          if (valCod && valDesc && !valCod.toLowerCase().includes("código") && !valCod.toLowerCase().includes("codigo")) {
            entries.push([valCod, valDesc]);
          }
        }
      }

      setProgress(75);

      // Envia os dados parseados via API para o SQLite do servidor
      const response = await fetch(`${apiBase}/admin/componentes-curriculares/upload`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ entries }),
      });

      setProgress(95);

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erro ao processar a matriz de componentes no servidor.");
      }

      setProgress(100);
      setSuccessMessage("✓ Matriz de Componentes Curriculares Sincronizada com Sucesso");
      setStats({
        inseridos: data.inseridos || entries.length,
        total: data.total || entries.length,
      });
    } catch (err: any) {
      console.error("[ERRO UPLOAD COMPONENTES]", err);
      // Contingência: Tenta upload via FormData multipart
      try {
        const formData = new FormData();
        formData.append("excel", selectedFile);

        const responseAlt = await fetch(`${apiBase}/admin/componentes-curriculares/upload`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        });

        const dataAlt = await responseAlt.json();
        if (responseAlt.ok) {
          setProgress(100);
          setSuccessMessage("✓ Matriz de Componentes Curriculares Sincronizada com Sucesso");
          setStats({
            inseridos: dataAlt.inseridos || 0,
            total: dataAlt.total || 0,
          });
          return;
        }
      } catch (eAlt) {
        // Ignora
      }

      setErrorMessage(err.message || "Erro de conexão ao sincronizar a matriz de componentes curriculares.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="relative w-full max-w-xl bg-white border border-[#E0E4EC] shadow-2xl rounded-[28px] overflow-hidden text-[#131314] font-sans"
        >
          {/* Header do Modal */}
          <div className="flex items-center justify-between p-6 border-b border-[#F1F3F4] bg-[#F8F9FA]/60">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-[#E8F0FE] text-[#1A73E8] rounded-2xl">
                <FileSpreadsheet size={24} />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#70757A] flex items-center gap-1">
                  <Sparkles size={12} className="text-amber-500" />
                  Módulo de Ingestão do Administrador SRE (ADMIN_SRE)
                </span>
                <h3 className="text-lg font-semibold text-[#131314]">
                  Atualizar Matriz de Componentes Curriculares
                </h3>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="p-2 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
              title="Fechar"
            >
              <X size={20} />
            </button>
          </div>

          {/* Corpo do Modal */}
          <div className="p-6 space-y-6">
            <p className="text-xs text-[#5F6368] leading-relaxed">
              Selecione o arquivo oficial <strong className="text-[#131314]">'componentes curriculares.xlsx'</strong> para atualizar o dicionário de matérias por extenso de todo o estado.
            </p>

            {/* Area de Drag and Drop */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`relative border-2 border-dashed rounded-[24px] p-8 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-3 ${
                isDragging
                  ? "border-[#1A73E8] bg-[#E8F0FE]/40 scale-[0.99]"
                  : selectedFile
                  ? "border-emerald-500 bg-emerald-50/30"
                  : "border-[#DADCE0] hover:border-[#1A73E8] bg-[#F8F9FA]/40 hover:bg-[#F0F4F9]"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .xls"
                onChange={handleFileChange}
                className="hidden"
              />

              {selectedFile ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="p-3 bg-emerald-100 text-emerald-700 rounded-full">
                    <FileSpreadsheet size={28} />
                  </div>
                  <span className="text-sm font-medium text-[#131314] break-all">
                    {selectedFile.name}
                  </span>
                  <span className="text-[11px] text-gray-500 font-mono">
                    {(selectedFile.size / 1024).toFixed(1)} KB
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleReset();
                    }}
                    className="text-xs text-red-600 hover:underline mt-1 font-medium"
                  >
                    Trocar arquivo
                  </button>
                </div>
              ) : (
                <>
                  <div className="p-4 bg-[#E8F0FE] text-[#1A73E8] rounded-full">
                    <Upload size={28} />
                  </div>
                  <div className="space-y-1">
                    <span className="text-sm font-semibold text-[#131314] block">
                      Arraste e solte a planilha aqui
                    </span>
                    <span className="text-xs text-[#70757A] block">
                      ou clique para navegar no seu computador (.xlsx)
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Barra de Progresso Linear */}
            {isUploading && (
              <div className="space-y-2 animate-fadeIn">
                <div className="flex justify-between items-center text-xs font-medium text-[#3C4043]">
                  <span className="flex items-center gap-1.5">
                    <Loader2 size={14} className="animate-spin text-[#1A73E8]" />
                    Sincronizando matriz com banco SQLite...
                  </span>
                  <span className="font-mono text-[#1A73E8] font-bold">{progress}%</span>
                </div>
                <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-[#1A73E8] h-full transition-all duration-300 ease-out rounded-full"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Carimbo Verde de Sucesso */}
            {successMessage && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-emerald-50 border border-emerald-200 rounded-[20px] text-emerald-900 flex items-start gap-3 shadow-xs"
              >
                <CheckCircle2 size={22} className="text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <span className="font-bold text-sm text-emerald-800 block">
                    {successMessage}
                  </span>
                  {stats && (
                    <p className="text-emerald-700">
                      Foram mapeados e atualizados <strong className="font-bold">{stats.inseridos}</strong> componentes curriculares. Total na matriz estadual: <strong className="font-bold">{stats.total}</strong> registros.
                    </p>
                  )}
                  <p className="text-[11px] text-emerald-600">
                    A varredura nativa do OCR de Guia de QI já passará a traduzir os novos códigos automaticamente em todo o ecossistema SEE-MG.
                  </p>
                </div>
              </motion.div>
            )}

            {/* Mensagem de Erro */}
            {errorMessage && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-[20px] text-red-800 flex items-start gap-3 text-xs">
                <AlertCircle size={20} className="text-red-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">Erro no Processamento:</span>
                  <span>{errorMessage}</span>
                </div>
              </div>
            )}
          </div>

          {/* Rodapé do Modal */}
          <div className="p-6 border-t border-[#F1F3F4] bg-[#F8F9FA]/40 flex justify-end gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-2.5 rounded-full text-xs font-semibold text-[#5F6368] hover:bg-gray-100 transition-colors"
            >
              {successMessage ? "Concluir" : "Cancelar"}
            </button>

            {!successMessage && (
              <button
                type="button"
                onClick={handleUploadSubmit}
                disabled={!selectedFile || isUploading}
                className={`px-6 py-2.5 rounded-full text-xs font-semibold flex items-center gap-2 transition-all shadow-xs ${
                  !selectedFile || isUploading
                    ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                    : "bg-[#1A73E8] hover:bg-[#1557B0] text-white cursor-pointer active:scale-95"
                }`}
              >
                {isUploading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Processando...
                  </>
                ) : (
                  <>
                    <Upload size={16} />
                    Sincronizar Planilha
                  </>
                )}
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

import path from "path";
import fs from "fs";
import multer from "multer";
import { GoogleGenAI } from "@google/genai";

function getSecret(name: string, defaultValue: string): string {
  const secretPath = `/run/secrets/${name}`;
  if (fs.existsSync(secretPath)) {
    return fs.readFileSync(secretPath, "utf8").trim();
  }
  return process.env[name] || defaultValue;
}

export const JWT_SECRET = getSecret("JWT_SECRET", "super-secret-default");
export const GEMINI_API_KEY = getSecret("GEMINI_API_KEY", process.env.GEMINI_API_KEY || "");

export const ai = new GoogleGenAI({
  apiKey: GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

export const uploadDir = path.join(process.cwd(), "temp_uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  },
});

export const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const allowedExtensions = [".pdf", ".xlsx", ".xls", ".csv", ".png", ".jpg", ".jpeg", ".doc", ".docx"];
    if (allowedExtensions.includes(ext) || file.mimetype === "application/pdf" || file.mimetype.includes("spreadsheet") || file.mimetype.includes("excel")) {
      cb(null, true);
    } else {
      cb(null, true); // Permissivo para evitar falsos negativos em navegadores diversos
    }
  }
});

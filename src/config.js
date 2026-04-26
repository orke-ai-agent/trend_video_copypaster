import path from "node:path";
import dotenv from "dotenv";

dotenv.config();

export const config = {
  openaiApiKey: process.env.OPENAI_API_KEY,
  openaiTranscribeModel: process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-mini-transcribe",
  openaiFrameModel: process.env.OPENAI_FRAME_MODEL || "gpt-5.4-mini",
  openaiScriptModel: process.env.OPENAI_SCRIPT_MODEL || "gpt-5.1",
  appHost: process.env.APP_HOST || "0.0.0.0",
  appPort: Number(process.env.APP_PORT || 8080),
  logLevel: process.env.LOG_LEVEL || "INFO",
  storageDir: path.resolve(process.env.STORAGE_DIR || "storage")
};

if (!config.openaiApiKey) {
  throw new Error("OPENAI_API_KEY is required.");
}

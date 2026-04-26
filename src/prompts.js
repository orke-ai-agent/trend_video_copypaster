import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const promptsDir = path.resolve(__dirname, "..", "prompts");

export function loadPrompt(name) {
  return fs.readFileSync(path.join(promptsDir, name), "utf8");
}

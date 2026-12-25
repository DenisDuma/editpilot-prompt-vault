import { open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import type { PromptItem } from "../types/prompt";
import { parseUserImport } from "./validation";

export async function exportPrompts(prompts: PromptItem[]): Promise<boolean> {
  const path = await save({
    defaultPath: "editpilot-my-prompts.json",
    filters: [{ name: "JSON", extensions: ["json"] }]
  });
  if (!path) return false;
  await writeTextFile(path, JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), prompts }, null, 2));
  return true;
}

export async function importPrompts(): Promise<PromptItem[] | null> {
  const path = await open({ multiple: false, directory: false, filters: [{ name: "JSON", extensions: ["json"] }] });
  if (!path) return null;
  const raw = await readTextFile(path);
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error("Fișierul selectat nu conține JSON valid."); }
  return parseUserImport(value);
}

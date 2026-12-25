import { LazyStore } from "@tauri-apps/plugin-store";
import { BaseDirectory, copyFile, exists, mkdir } from "@tauri-apps/plugin-fs";
import defaultPrompts from "../../public/prompts.json";
import { DEFAULT_SETTINGS, type PromptDocument, type UserData } from "../types/prompt";
import { parsePromptDocument } from "./validation";

const store = new LazyStore("user-data.json", { autoSave: 250 });
const INITIAL_USER_DATA: UserData = { favorites: [], customPrompts: [], settings: DEFAULT_SETTINGS };

export async function loadUserData(): Promise<UserData> {
  const saved = await store.get<UserData>("data");
  if (!saved) return structuredClone(INITIAL_USER_DATA);
  return {
    favorites: Array.isArray(saved.favorites) ? saved.favorites : [],
    customPrompts: Array.isArray(saved.customPrompts) ? saved.customPrompts : [],
    settings: { ...DEFAULT_SETTINGS, ...(saved.settings ?? {}) }
  };
}

export async function saveUserData(data: UserData): Promise<void> {
  await store.set("data", data);
  await store.save();
  await createBackup();
}

export async function loadBuiltins(): Promise<PromptDocument> {
  const cached = await store.get<PromptDocument>("builtins");
  if (cached) {
    try { return parsePromptDocument(cached); } catch { /* use bundled defaults */ }
  }
  const bundled = parsePromptDocument(defaultPrompts);
  await saveBuiltins(bundled);
  return bundled;
}

export async function saveBuiltins(document: PromptDocument): Promise<void> {
  await store.set("builtins", document);
  await store.save();
}

export async function createBackup(): Promise<void> {
  try {
    if (!(await exists("backups", { baseDir: BaseDirectory.AppData }))) {
      await mkdir("backups", { baseDir: BaseDirectory.AppData, recursive: true });
    }
    if (await exists("user-data.json", { baseDir: BaseDirectory.AppData })) {
      await copyFile("user-data.json", "backups/user-data.backup.json", {
        fromPathBaseDir: BaseDirectory.AppData,
        toPathBaseDir: BaseDirectory.AppData
      });
    }
  } catch (error) {
    console.warn("Backup skipped", error);
  }
}

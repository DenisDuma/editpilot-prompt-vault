import { LazyStore } from "@tauri-apps/plugin-store";
import { BaseDirectory, copyFile, exists, mkdir } from "@tauri-apps/plugin-fs";
import defaultPrompts from "../public/prompts.json";
import { DEFAULT_SETTINGS, type PromptDocument, type UserData } from "../types/prompt";
import { parsePromptDocument } from "./validation";
import { createStoreQueue } from "./serial-store";

export type ManagedUserData = UserData & { deletedPromptIds?: string[] };
export type UserMutation = (current: ManagedUserData) => ManagedUserData;
const store = new LazyStore("user-data.json", { defaults: {}, autoSave: false });
const queue = createStoreQueue(store);
let urlRevision = 0;

async function readUser(): Promise<ManagedUserData> {
  const saved = await store.get<ManagedUserData>("data");
  return structuredClone({
    ...(saved ?? {}),
    favorites: Array.isArray(saved?.favorites) ? saved.favorites : [],
    customPrompts: Array.isArray(saved?.customPrompts) ? saved.customPrompts : [],
    deletedPromptIds: Array.isArray(saved?.deletedPromptIds) ? saved.deletedPromptIds.filter((id) => typeof id === "string") : [],
    settings: { ...DEFAULT_SETTINGS, ...(saved?.settings ?? {}) }
  });
}

async function readBuiltins(): Promise<PromptDocument> {
  const cached = await store.get<PromptDocument>("builtins");
  if (cached) {
    try { return parsePromptDocument(cached); } catch { /* use bundled defaults */ }
  }
  return parsePromptDocument(defaultPrompts);
}

async function backupUnlocked(): Promise<void> {
  try {
    if (!(await exists("backups", { baseDir: BaseDirectory.AppData }))) {
      await mkdir("backups", { baseDir: BaseDirectory.AppData, recursive: true });
    }
    if (await exists("user-data.json", { baseDir: BaseDirectory.AppData })) {
      await copyFile("user-data.json", "backups/user-data.backup.json", {
        fromPathBaseDir: BaseDirectory.AppData, toPathBaseDir: BaseDirectory.AppData
      });
    }
  } catch (error) { console.warn("Backup skipped", error); }
}

export function loadUserData(): Promise<ManagedUserData> {
  return queue.run(() => readUser());
}

export function saveUserData(update: UserMutation): Promise<ManagedUserData> {
  return queue.run(async (commit) => {
    const current = await readUser();
    const next = structuredClone(update(structuredClone(current)));
    await commit([["data", next]]);
    if (current.settings.promptsUrl !== next.settings.promptsUrl) urlRevision++;
    await backupUnlocked();
    return next;
  });
}

export function loadBuiltins(): Promise<PromptDocument> {
  return queue.run(async (commit) => {
    const document = await readBuiltins();
    await commit([["builtins", document]]);
    return document;
  });
}

export function saveBuiltins(document: PromptDocument): Promise<void> {
  const snapshot = structuredClone(parsePromptDocument(document));
  return queue.run(async (commit) => {
    await commit([["builtins", snapshot]]);
    await backupUnlocked();
  });
}

export function createBackup(): Promise<void> {
  return queue.run(() => backupUnlocked());
}

export function beginSync() {
  return queue.run(async () => ({
    url: (await readUser()).settings.promptsUrl,
    revision: urlRevision,
    document: structuredClone(await readBuiltins())
  }));
}

export function applySync(source: { url: string; revision: number }, document: PromptDocument) {
  const snapshot = structuredClone(parsePromptDocument(document));
  return queue.run(async (commit) => {
    const current = await readUser();
    if (source.revision !== urlRevision || source.url !== current.settings.promptsUrl) return null;
    const next = { ...current, settings: { ...current.settings, lastSynced: new Date().toISOString() } };
    await commit([["builtins", snapshot], ["data", next]]);
    await backupUnlocked();
    return { user: next, document: snapshot };
  });
}

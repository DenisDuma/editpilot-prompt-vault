import { fetch } from "@tauri-apps/plugin-http";
import type { PromptDocument } from "../types/prompt";
import { parsePromptDocument } from "./validation";

export interface SyncResult { document: PromptDocument; added: number; updated: number; }

export async function syncPrompts(url: string, current: PromptDocument): Promise<SyncResult> {
  let parsedUrl: URL;
  try { parsedUrl = new URL(url); } catch { throw new Error("URL-ul prompturilor nu este valid."); }
  if (parsedUrl.protocol !== "https:") throw new Error("Folosește un URL HTTPS.");

  const response = await fetch(parsedUrl.toString(), { method: "GET", connectTimeout: 12_000 });
  if (!response.ok) throw new Error(`Serverul a răspuns cu status ${response.status}.`);
  let remote: PromptDocument;
  try { remote = parsePromptDocument(await response.json()); }
  catch (error) { throw new Error(error instanceof Error ? error.message : "JSON invalid."); }

  const merged = new Map(current.prompts.map((item) => [item.id, item]));
  let added = 0;
  let updated = 0;
  for (const incoming of remote.prompts) {
    const existing = merged.get(incoming.id);
    if (!existing) {
      merged.set(incoming.id, incoming);
      added++;
    } else if (Date.parse(incoming.updatedAt) > Date.parse(existing.updatedAt)) {
      merged.set(incoming.id, incoming);
      updated++;
    }
  }
  return {
    added,
    updated,
    document: { version: 1, updatedAt: remote.updatedAt, prompts: [...merged.values()] }
  };
}

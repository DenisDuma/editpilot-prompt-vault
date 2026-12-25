import type { PromptDocument, PromptItem } from "../types/prompt";

const isText = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;

export function isPrompt(value: unknown): value is PromptItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return isText(item.id) && isText(item.title) && isText(item.category) &&
    isText(item.description) && isText(item.prompt) && isText(item.fix) &&
    Array.isArray(item.tags) && item.tags.every(isText) && isText(item.updatedAt) &&
    !Number.isNaN(Date.parse(item.updatedAt));
}

export function parsePromptDocument(value: unknown): PromptDocument {
  if (!value || typeof value !== "object") throw new Error("Documentul JSON trebuie să fie un obiect.");
  const doc = value as Record<string, unknown>;
  if (doc.version !== 1 || !isText(doc.updatedAt) || !Array.isArray(doc.prompts) || !doc.prompts.every(isPrompt)) {
    throw new Error("Structura prompts.json nu este validă sau versiunea nu este suportată.");
  }
  const ids = new Set<string>();
  for (const prompt of doc.prompts) {
    if (ids.has(prompt.id)) throw new Error(`ID duplicat: ${prompt.id}`);
    ids.add(prompt.id);
  }
  return doc as unknown as PromptDocument;
}

export function parseUserImport(value: unknown): PromptItem[] {
  if (Array.isArray(value) && value.every(isPrompt)) return value;
  if (value && typeof value === "object" && Array.isArray((value as { prompts?: unknown }).prompts)) {
    const prompts = (value as { prompts: unknown[] }).prompts;
    if (prompts.every(isPrompt)) return prompts;
  }
  throw new Error("Fișierul trebuie să conțină o listă validă de prompturi.");
}

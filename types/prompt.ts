export interface PromptItem {
  id: string;
  title: string;
  category: string;
  description: string;
  prompt: string;
  fix: string;
  tags: string[];
  updatedAt: string;
}
export interface PromptDocument {
  version: 1;
  updatedAt: string;
  prompts: PromptItem[];
}
export interface Settings {
  theme: "light" | "dark";
  promptsUrl: string;
  autoSync: boolean;
  alwaysOnTop: boolean;
  lastSynced?: string;
}
export interface UserData {
  favorites: string[];
  customPrompts: PromptItem[];
  settings: Settings;
}
export type ViewCategory = "Audio" | "Video" | "Text/Subtitles" | "SFX" | "Color" | "Favorites" | "My Prompts";
export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  promptsUrl: "https://raw.githubusercontent.com/DenisDuma/editpilot-prompt-vault/main/public/prompts.json",
  autoSync: false,
  alwaysOnTop: false
};

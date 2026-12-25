import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { PromptItem } from "../types/prompt";

interface Props { initial?: PromptItem | null; onClose: () => void; onSave: (item: PromptItem) => void; }

const blank = (): PromptItem => ({
  id: `custom-${crypto.randomUUID()}`,
  title: "",
  category: "My Prompts",
  description: "",
  prompt: "",
  fix: "",
  tags: [],
  updatedAt: new Date().toISOString().slice(0, 10)
});

export function PromptEditor({ initial, onClose, onSave }: Props) {
  const [form, setForm] = useState<PromptItem>(() => initial ? structuredClone(initial) : blank());
  const [tags, setTags] = useState(initial?.tags.join(", ") ?? "");
  useEffect(() => { setForm(initial ? structuredClone(initial) : blank()); setTags(initial?.tags.join(", ") ?? ""); }, [initial]);
  const set = (key: keyof PromptItem, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    onSave({ ...form, category: form.category.trim() || "My Prompts", tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean), updatedAt: new Date().toISOString().slice(0, 10) });
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="editor-title">
        <header><div><span className="eyebrow">Prompt personal</span><h2 id="editor-title">{initial ? "Editează promptul" : "Prompt nou"}</h2></div><button className="icon-button" onClick={onClose} aria-label="Închide"><X /></button></header>
        <form onSubmit={submit}>
          <div className="form-grid">
            <label>Titlu<input autoFocus required value={form.title} onChange={(e) => set("title", e.target.value)} /></label>
            <label>Categorie<input required value={form.category} onChange={(e) => set("category", e.target.value)} /></label>
          </div>
          <label>Descriere scurtă<input required maxLength={100} value={form.description} onChange={(e) => set("description", e.target.value)} /></label>
          <label>Prompt<textarea required rows={5} value={form.prompt} onChange={(e) => set("prompt", e.target.value)} /></label>
          <label>Fix<textarea required rows={3} value={form.fix} onChange={(e) => set("fix", e.target.value)} /></label>
          <label>Etichete <span>(separate prin virgulă)</span><input value={tags} onChange={(e) => setTags(e.target.value)} /></label>
          <footer><button type="button" className="secondary-button" onClick={onClose}>Anulează</button><button className="primary-button" type="submit">Salvează promptul</button></footer>
        </form>
      </section>
    </div>
  );
}

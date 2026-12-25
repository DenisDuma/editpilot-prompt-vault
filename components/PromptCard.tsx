import { Copy, Pencil, Star, Trash2, CopyPlus, Wrench } from "lucide-react";
import type { PromptItem } from "../types/prompt";

interface Props {
  item: PromptItem;
  favorite: boolean;
  selected: boolean;
  onSelect: () => void;
  onCopy: (text: string, kind: "prompt" | "fix") => void;
  onFavorite: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function PromptCard(props: Props) {
  const { item } = props;
  return (
    <article
      className={`prompt-card ${props.selected ? "selected" : ""}`}
      tabIndex={0}
      aria-label={`${item.title}. Apasă Enter pentru copiere.`}
      onFocus={props.onSelect}
      onMouseEnter={props.onSelect}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("button")) return;
        props.onCopy(item.prompt, "prompt");
      }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter") { event.preventDefault(); props.onCopy(item.prompt, "prompt"); }
      }}
    >
      <header className="card-header">
        <div>
          <span className="category-label">{item.category}</span>
          <h2>{item.title}</h2>
        </div>
        <button className={`icon-button star ${props.favorite ? "active" : ""}`} onClick={props.onFavorite} aria-label={props.favorite ? "Elimină din favorite" : "Adaugă la favorite"} title="Favorite">
          <Star size={17} fill={props.favorite ? "currentColor" : "none"} />
        </button>
      </header>
      <p className="description">{item.description}</p>
      <div className="tags" aria-label="Etichete">
        {item.tags.map((tag) => <span key={tag}>{tag}</span>)}
      </div>
      <footer className="card-actions">
        <button className="primary-button" onClick={() => props.onCopy(item.prompt, "prompt")}><Copy size={16} /> Copiază promptul</button>
        <button className="secondary-button" onClick={() => props.onCopy(item.fix, "fix")} title={item.fix}><Wrench size={16} /> Copiază fix</button>
        <div className="card-menu">
          <button className="icon-button" onClick={props.onDuplicate} aria-label="Duplică în Prompturile mele" title="Duplică"><CopyPlus size={17} /></button>
          <button className="icon-button" onClick={props.onEdit} aria-label="Editează" title="Editează"><Pencil size={17} /></button>
          <button className="icon-button danger" onClick={props.onDelete} aria-label="Șterge" title="Șterge"><Trash2 size={17} /></button>
        </div>
      </footer>
    </article>
  );
}

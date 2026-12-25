import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { check } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { AudioLines, Captions, Film, FolderHeart, Heart, Palette, Plus, Search, Settings as SettingsIcon, Sparkles, Volume2 } from "lucide-react";
import { Logo } from "./components/Logo";
import { PromptCard } from "./components/PromptCard";
import { PromptEditor } from "./components/PromptEditor";
import { Settings } from "./components/Settings";
import { applySync, beginSync, createBackup, loadBuiltins, loadUserData, saveUserData, type ManagedUserData, type UserMutation } from "./lib/storage";
import { exportPrompts, importPrompts } from "./lib/files";
import { syncPrompts } from "./lib/sync";
import { type PromptDocument, type PromptItem, type UserData, type ViewCategory } from "./types/prompt";

const categories: { name: ViewCategory; label: string; icon: React.ReactNode }[] = [
  { name: "Audio", label: "Audio", icon: <AudioLines /> },
  { name: "Video", label: "Video", icon: <Film /> },
  { name: "Text/Subtitles", label: "Text/Subtitrări", icon: <Captions /> },
  { name: "SFX", label: "SFX", icon: <Volume2 /> },
  { name: "Color", label: "Culoare", icon: <Palette /> },
  { name: "Favorites", label: "Favorite", icon: <Heart /> },
  { name: "My Prompts", label: "Prompturile mele", icon: <FolderHeart /> }
];

export default function App() {
  const [builtins, setBuiltins] = useState<PromptDocument | null>(null);
  const [user, setUser] = useState<ManagedUserData | null>(null);
  const [category, setCategory] = useState<ViewCategory>("Audio");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [editor, setEditor] = useState<PromptItem | "new" | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");
  const syncLock = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2200);
  }, []);

  const persist = useCallback(async (update: UserMutation) => {
    const next = await saveUserData(update);
    setUser(next);
    return next;
  }, []);

  const reportError = (error: unknown) => notify(error instanceof Error ? error.message : String(error));

  const runSync = useCallback(async (quiet = false) => {
    if (syncLock.current) return;
    syncLock.current = true;
    setSyncing(true);
    setSyncMessage("");
    try {
      const source = await beginSync();
      const result = await syncPrompts(source.url, source.document);
      const committed = await applySync(source, result.document);
      if (!committed) {
        setSyncMessage("Rezultat ignorat: URL-ul de sincronizare s-a schimbat.");
        return;
      }
      setBuiltins(committed.document);
      setUser(committed.user);
      setSyncMessage(`${result.added} noi, ${result.updated} actualizate`);
      if (!quiet) notify("Sincronizare finalizată");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Sincronizarea a eșuat.";
      setSyncMessage(`Eroare: ${message}`);
      if (!quiet) notify(message);
    } finally { syncLock.current = false; setSyncing(false); }
  }, [notify]);

  useEffect(() => {
    Promise.all([loadBuiltins(), loadUserData()]).then(([loadedBuiltins, loadedUser]) => {
      document.documentElement.dataset.theme = loadedUser.settings.theme;
      setBuiltins(loadedBuiltins);
      setUser(loadedUser);
      getCurrentWindow().setAlwaysOnTop(loadedUser.settings.alwaysOnTop).catch(console.error);
      void createBackup().catch(reportError);
      if (loadedUser.settings.autoSync) window.setTimeout(() => runSync(true), 250);
    }).catch((error) => notify(`Eroare la încărcare: ${String(error)}`));
  }, []); // initialization only

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key.toLowerCase() === "k") { event.preventDefault(); searchRef.current?.focus(); }
      if (event.key === "Escape") { setEditor(null); setSettingsOpen(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const allPrompts = useMemo(() => {
    const merged = new Map((builtins?.prompts ?? []).map((item) => [item.id, item]));
    for (const item of user?.customPrompts ?? []) merged.set(item.id, item);
    const deleted = new Set(user?.deletedPromptIds ?? []);
    return [...merged.values()].filter((item) => !deleted.has(item.id));
  }, [builtins, user]);
  const visible = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return allPrompts.filter((item) => {
      const categoryMatch = category === "Favorites" ? user?.favorites.includes(item.id) : category === "My Prompts" ? user?.customPrompts.some((custom) => custom.id === item.id) : item.category === category;
      const searchMatch = !normalized || [item.title, item.prompt, item.fix, item.description, ...item.tags].join(" ").toLocaleLowerCase().includes(normalized);
      return categoryMatch && searchMatch;
    });
  }, [allPrompts, category, query, user]);

  useEffect(() => setSelected(0), [category, query]);

  const copy = async (text: string, kind: "prompt" | "fix") => {
    try { await writeText(text); notify(kind === "fix" ? "Fix copiat" : "Prompt copiat"); }
    catch { notify("Clipboardul nu este disponibil"); }
  };

  useEffect(() => {
    const copySelected = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key !== "Enter" || target.closest("button, input, textarea, .prompt-card") || editor || settingsOpen) return;
      const item = visible[selected];
      if (item) { event.preventDefault(); void copy(item.prompt, "prompt"); }
    };
    window.addEventListener("keydown", copySelected);
    return () => window.removeEventListener("keydown", copySelected);
  }, [visible, selected, editor, settingsOpen]);

  const updateSettings = async (patch: Partial<UserData["settings"]>) => {
    try {
      const next = await persist((current) => ({ ...current, settings: { ...current.settings, ...patch } }));
      document.documentElement.dataset.theme = next.settings.theme;
      await getCurrentWindow().setAlwaysOnTop(next.settings.alwaysOnTop);
    } catch (error) { reportError(error); }
  };

  const toggleFavorite = async (id: string) => {
    try {
      await persist((current) => {
        if (current.deletedPromptIds?.includes(id)) return current;
        return { ...current, favorites: current.favorites.includes(id)
          ? current.favorites.filter((item) => item !== id) : [...current.favorites, id] };
      });
    } catch (error) { reportError(error); }
  };

  const saveCustom = async (item: PromptItem) => {
    const snapshot = structuredClone(item);
    try {
      await persist((current) => {
        if (current.deletedPromptIds?.includes(snapshot.id)) {
          throw new Error("Promptul a fost eliminat între timp. Salvarea a fost oprită.");
        }
        const map = new Map(current.customPrompts.map((prompt) => [prompt.id, prompt]));
        map.set(snapshot.id, snapshot);
        return { ...current, customPrompts: [...map.values()] };
      });
      setEditor(null); setCategory("My Prompts"); notify("Prompt salvat");
    } catch (error) { reportError(error); }
  };

  const duplicate = async (item: PromptItem) => {
    const copyItem = { ...structuredClone(item), id: `custom-${crypto.randomUUID()}`, title: `${item.title} — copie`, category: "My Prompts", updatedAt: new Date().toISOString().slice(0, 10) };
    try {
      await persist((current) => ({ ...current, customPrompts: [copyItem, ...current.customPrompts] }));
      setCategory("My Prompts"); notify("Duplicat în Prompturile mele");
    } catch (error) { reportError(error); }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Elimini acest prompt din bibliotecă? Nu va reapărea la sincronizare.")) return;
    try {
      await persist((current) => ({ ...current,
        customPrompts: current.customPrompts.filter((item) => item.id !== id),
        favorites: current.favorites.filter((item) => item !== id),
        deletedPromptIds: [...new Set([...(current.deletedPromptIds ?? []), id])]
      }));
      notify("Prompt eliminat");
    } catch (error) { reportError(error); }
  };

  const doImport = async () => {
    try {
      const imported = await importPrompts();
      if (!imported) return;
      await persist((current) => {
        const map = new Map(current.customPrompts.map((item) => [item.id, item]));
        imported.forEach((item) => map.set(item.id, { ...item, category: item.category || "My Prompts" }));
        const ids = new Set(imported.map((item) => item.id));
        return { ...current, customPrompts: [...map.values()], deletedPromptIds: (current.deletedPromptIds ?? []).filter((id) => !ids.has(id)) };
      });
      notify(`${imported.length} prompturi importate`);
    } catch (error) { reportError(error); }
  };

  const doExport = async () => {
    if (!user) return;
    try { if (await exportPrompts(user.customPrompts)) notify("Prompturi personale exportate; nu este un backup complet"); }
    catch { notify("Exportul a eșuat"); }
  };

  const checkUpdates = async () => {
    try {
      const update = await check();
      if (!update) return notify("Ai deja cea mai nouă versiune");
      if (window.confirm(`Versiunea ${update.version} este disponibilă. O instalezi acum?`)) {
        await update.downloadAndInstall();
        await relaunch();
      }
    } catch (error) { notify(`Verificarea a eșuat: ${error instanceof Error ? error.message : "eroare necunoscută"}`); }
  };

  if (!builtins || !user) return <main className="loading"><Logo /><div className="loading-bar" /></main>;
  const activeLabel = categories.find((item) => item.name === category)?.label ?? category;

  return (
    <div className="app-shell">
      <a href="#content" className="skip-link">Sari la conținut</a>
      <aside className="sidebar">
        <Logo />
        <nav aria-label="Categorii">
          <span className="nav-heading">Bibliotecă</span>
          {categories.map((item) => {
            const count = item.name === "Favorites" ? allPrompts.filter((prompt) => user.favorites.includes(prompt.id)).length : item.name === "My Prompts" ? allPrompts.filter((prompt) => user.customPrompts.some((custom) => custom.id === prompt.id)).length : allPrompts.filter((prompt) => prompt.category === item.name).length;
            return <button key={item.name} className={category === item.name ? "active" : ""} onClick={() => setCategory(item.name)}>{item.icon}<span>{item.label}</span><small>{count}</small></button>;
          })}
        </nav>
        <div className="sidebar-footer"><button onClick={() => setSettingsOpen(true)}><SettingsIcon /><span>Setări</span></button><div className="offline-badge"><span /> Offline-first</div></div>
      </aside>
      <main className="workspace" id="content">
        <header className="topbar">
          <div><span className="eyebrow">{visible.length} prompturi</span><h1>{activeLabel}</h1></div>
          <div className="top-actions">
            <label className="search"><Search size={18} /><span className="sr-only">Caută prompturi</span><input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Caută titlu, tag sau text…" /><kbd>Ctrl K</kbd></label>
            <button className="primary-button new-button" onClick={() => setEditor("new")}><Plus size={17} /> Prompt nou</button>
          </div>
        </header>
        <section className="prompt-grid" aria-live="polite">
          {visible.map((item, index) => {
            return <PromptCard key={item.id} item={item} favorite={user.favorites.includes(item.id)} selected={selected === index} onSelect={() => setSelected(index)} onCopy={copy} onFavorite={() => toggleFavorite(item.id)} onEdit={() => setEditor(item)} onDuplicate={() => duplicate(item)} onDelete={() => remove(item.id)} />;
          })}
          {!visible.length && <div className="empty-state"><Sparkles /><h2>Niciun prompt aici</h2><p>Schimbă filtrul sau creează un prompt adaptat fluxului tău din CapCut.</p><button className="primary-button" onClick={() => setEditor("new")}><Plus size={17} /> Creează primul prompt</button></div>}
        </section>
      </main>
      {editor && <PromptEditor initial={editor === "new" ? null : editor} onClose={() => setEditor(null)} onSave={saveCustom} />}
      {settingsOpen && <Settings settings={user.settings} syncing={syncing} syncMessage={syncMessage} onChange={updateSettings} onSync={() => runSync(false)} onUpdate={checkUpdates} onImport={doImport} onExport={doExport} onClose={() => setSettingsOpen(false)} />}
      <div className={`toast ${toast ? "show" : ""}`} role="status">{toast}</div>
    </div>
  );
}

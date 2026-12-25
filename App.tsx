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
import { createBackup, loadBuiltins, loadUserData, saveBuiltins, saveUserData } from "./lib/storage";
import { exportPrompts, importPrompts } from "./lib/files";
import { syncPrompts } from "./lib/sync";
import { BUILTIN_CATEGORIES, type PromptDocument, type PromptItem, type UserData, type ViewCategory } from "./types/prompt";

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
  const [user, setUser] = useState<UserData | null>(null);
  const [category, setCategory] = useState<ViewCategory>("Audio");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [editor, setEditor] = useState<PromptItem | "new" | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2200);
  }, []);

  const persist = useCallback(async (next: UserData) => {
    setUser(next);
    await saveUserData(next);
  }, []);

  const runSync = useCallback(async (quiet = false, sourceUser?: UserData, sourceBuiltins?: PromptDocument) => {
    const currentUser = sourceUser ?? user;
    const currentBuiltins = sourceBuiltins ?? builtins;
    if (!currentUser || !currentBuiltins || syncing) return;
    setSyncing(true);
    setSyncMessage("");
    try {
      const result = await syncPrompts(currentUser.settings.promptsUrl, currentBuiltins);
      const now = new Date().toISOString();
      const nextUser = { ...currentUser, settings: { ...currentUser.settings, lastSynced: now } };
      setBuiltins(result.document);
      await saveBuiltins(result.document);
      await persist(nextUser);
      setSyncMessage(`${result.added} noi, ${result.updated} actualizate`);
      if (!quiet) notify("Sincronizare finalizată");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Sincronizarea a eșuat.";
      setSyncMessage(`Offline sau eroare: ${message} Copia locală este disponibilă.`);
      if (!quiet) notify("Nu s-a putut sincroniza. Folosim copia locală.");
    } finally { setSyncing(false); }
  }, [user, builtins, syncing, persist, notify]);

  useEffect(() => {
    Promise.all([loadBuiltins(), loadUserData()]).then(([loadedBuiltins, loadedUser]) => {
      document.documentElement.dataset.theme = loadedUser.settings.theme;
      setBuiltins(loadedBuiltins);
      setUser(loadedUser);
      getCurrentWindow().setAlwaysOnTop(loadedUser.settings.alwaysOnTop).catch(console.error);
      createBackup();
      if (loadedUser.settings.autoSync) window.setTimeout(() => runSync(true, loadedUser, loadedBuiltins), 250);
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

  const allPrompts = useMemo(() => [...(builtins?.prompts ?? []), ...(user?.customPrompts ?? [])], [builtins, user]);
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

  const updateSettings = async (settings: UserData["settings"]) => {
    if (!user) return;
    document.documentElement.dataset.theme = settings.theme;
    await getCurrentWindow().setAlwaysOnTop(settings.alwaysOnTop);
    await persist({ ...user, settings });
  };

  const toggleFavorite = async (id: string) => {
    if (!user) return;
    const favorites = user.favorites.includes(id) ? user.favorites.filter((item) => item !== id) : [...user.favorites, id];
    await persist({ ...user, favorites });
  };

  const saveCustom = async (item: PromptItem) => {
    if (!user) return;
    const exists = user.customPrompts.some((prompt) => prompt.id === item.id);
    const customPrompts = exists ? user.customPrompts.map((prompt) => prompt.id === item.id ? item : prompt) : [item, ...user.customPrompts];
    await persist({ ...user, customPrompts });
    setEditor(null); setCategory("My Prompts"); notify(exists ? "Prompt actualizat" : "Prompt creat");
  };

  const duplicate = async (item: PromptItem) => {
    if (!user) return;
    const copyItem = { ...item, id: `custom-${crypto.randomUUID()}`, title: `${item.title} — copie`, category: "My Prompts", updatedAt: new Date().toISOString().slice(0, 10) };
    await persist({ ...user, customPrompts: [copyItem, ...user.customPrompts] });
    setCategory("My Prompts"); notify("Duplicat în Prompturile mele");
  };

  const remove = async (id: string) => {
    if (!user || !window.confirm("Ștergi definitiv acest prompt personal?")) return;
    await persist({ ...user, customPrompts: user.customPrompts.filter((item) => item.id !== id), favorites: user.favorites.filter((item) => item !== id) });
    notify("Prompt șters");
  };

  const doImport = async () => {
    if (!user) return;
    try {
      const imported = await importPrompts();
      if (!imported) return;
      const map = new Map(user.customPrompts.map((item) => [item.id, item]));
      imported.forEach((item) => map.set(item.id, { ...item, category: item.category || "My Prompts" }));
      await persist({ ...user, customPrompts: [...map.values()] });
      notify(`${imported.length} prompturi importate`);
    } catch (error) { notify(error instanceof Error ? error.message : "Import eșuat"); }
  };

  const doExport = async () => {
    if (!user) return;
    try { if (await exportPrompts(user.customPrompts)) notify("Export finalizat"); }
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
            const count = item.name === "Favorites" ? user.favorites.length : item.name === "My Prompts" ? user.customPrompts.length : allPrompts.filter((prompt) => prompt.category === item.name).length;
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
            const custom = user.customPrompts.some((prompt) => prompt.id === item.id);
            return <PromptCard key={item.id} item={item} custom={custom} favorite={user.favorites.includes(item.id)} selected={selected === index} onSelect={() => setSelected(index)} onCopy={copy} onFavorite={() => toggleFavorite(item.id)} onEdit={() => setEditor(item)} onDuplicate={() => duplicate(item)} onDelete={() => remove(item.id)} />;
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

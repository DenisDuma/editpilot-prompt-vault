import { Download, RefreshCw, Upload, X } from "lucide-react";
import type { Settings as SettingsType } from "../types/prompt";

interface Props {
  settings: SettingsType;
  syncing: boolean;
  syncMessage: string;
  onChange: (patch: Partial<SettingsType>) => void;
  onSync: () => void;
  onUpdate: () => void;
  onImport: () => void;
  onExport: () => void;
  onClose: () => void;
}

export function Settings(props: Props) {
  const set = <K extends keyof SettingsType>(key: K, value: SettingsType[K]) => props.onChange({ [key]: value } as Pick<SettingsType, K>);
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && props.onClose()}>
      <section className="modal settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header><div><span className="eyebrow">Configurare locală</span><h2 id="settings-title">Setări</h2></div><button className="icon-button" onClick={props.onClose} aria-label="Închide"><X /></button></header>
        <div className="settings-section">
          <h3>Sincronizare prompturi</h3>
          <label>Prompts URL<input type="url" value={props.settings.promptsUrl} onChange={(e) => set("promptsUrl", e.target.value)} /></label>
          <div className="setting-row"><div><strong>Sincronizare la pornire</strong><p>Dacă nu există internet, rămâne activă copia locală.</p></div><input className="toggle" type="checkbox" checked={props.settings.autoSync} onChange={(e) => set("autoSync", e.target.checked)} /></div>
          <div className="button-row"><button className="primary-button" disabled={props.syncing} onClick={props.onSync}><RefreshCw size={16} className={props.syncing ? "spin" : ""} /> {props.syncing ? "Se sincronizează" : "Sincronizează"}</button><span className="status-text">{props.syncMessage || (props.settings.lastSynced ? `Ultima sincronizare: ${new Date(props.settings.lastSynced).toLocaleString("ro-RO")}` : "Nesincronizat")}</span></div>
        </div>
        <div className="settings-section">
          <h3>Date locale</h3>
          <p>Favoritele, setările și prompturile tale sunt separate de biblioteca inclusă și primesc backup local automat.</p>
          <p>Exportul JSON include numai prompturile personale și personalizate, nu eliminările, favoritele sau setările.</p>
          <div className="button-row"><button className="secondary-button" onClick={props.onImport}><Upload size={16} /> Importă JSON</button><button className="secondary-button" onClick={props.onExport}><Download size={16} /> Exportă prompturile personale</button></div>
        </div>
        <div className="settings-section">
          <h3>Fereastră și actualizări</h3>
          <div className="setting-row"><div><strong>Mereu deasupra</strong><p>Păstrează aplicația lângă CapCut.</p></div><input className="toggle" type="checkbox" checked={props.settings.alwaysOnTop} onChange={(e) => set("alwaysOnTop", e.target.checked)} /></div>
          <div className="button-row"><button className="secondary-button" onClick={props.onUpdate}>Verifică actualizările</button></div>
        </div>
      </section>
    </div>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="brand" aria-label="EditPilot Prompt Vault">
      <svg className="brand-mark" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M7 8.5A3.5 3.5 0 0 1 10.5 5h11A3.5 3.5 0 0 1 25 8.5v15a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 7 23.5v-15Z" stroke="currentColor" strokeWidth="2" />
        <path d="m13 11 8 5-8 5V11Z" fill="currentColor" />
        <path d="M4 11v10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {!compact && <div><strong>EditPilot</strong><span>Prompt Vault</span></div>}
    </div>
  );
}

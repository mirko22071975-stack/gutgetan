import { useEffect, useRef, type ReactNode } from 'react';

export function Meldung({ art = 'info', children }: { art?: 'info' | 'hinweis' | 'fehler' | 'erfolg'; children: ReactNode }) {
  return (
    <div className={`meldung ${art}`} role={art === 'fehler' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

export function Laden({ text = 'Wird geladen …' }: { text?: string }) {
  return <p className="leise" role="status" aria-live="polite">{text}</p>;
}

export function Dialog({ titel, onClose, children }: { titel: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus(); };
  }, [onClose]);
  return (
    <div className="dialog-hintergrund" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-titel" tabIndex={-1} ref={ref}>
        <div className="zeile zwischen">
          <h2 id="dialog-titel" style={{ margin: 0 }}>{titel}</h2>
          <button className="knopf leise-knopf" onClick={onClose} aria-label="Schließen">✕</button>
        </div>
        <div style={{ marginTop: '0.75rem' }}>{children}</div>
      </div>
    </div>
  );
}

export function Seitentitel({ children, zusatz }: { children: ReactNode; zusatz?: ReactNode }) {
  useEffect(() => {
    if (typeof children === 'string') document.title = `${children} – Gemeinsam Stark`;
  }, [children]);
  return (
    <div className="zeile zwischen" style={{ marginBottom: '0.75rem' }}>
      <h1 style={{ margin: 0 }}>{children}</h1>
      {zusatz}
    </div>
  );
}

export function Initialen({ name, bild, gross = false }: { name: string; bild?: string | null; gross?: boolean }) {
  const t = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
  return (
    <span className={gross ? 'avatar gross' : 'avatar'} aria-hidden="true">
      {bild ? <img src={bild} alt="" loading="lazy" decoding="async" /> : (t || '•')}
    </span>
  );
}

export function zeit(iso: string) {
  const d = new Date(iso);
  const heute = new Date();
  const gleicherTag = d.toDateString() === heute.toDateString();
  return gleicherTag
    ? d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}

// Nachgebildete Echtzeit-Verbindung für die Demo (spricht das Phoenix-Protokoll von Supabase Realtime).
// Es wird keine Netzwerkverbindung aufgebaut.
import type { Row } from './daten';

interface Abo { topic: string; joinRef: string; bindungen: { id: number; table: string; filter?: string }[] }

const sockets = new Set<DemoSocket>();
let naechsteId = 1;

export class DemoSocket {
  static CONNECTING = 0; static OPEN = 1; static CLOSING = 2; static CLOSED = 3;
  readyState = 0;
  binaryType = 'arraybuffer';
  url: string;
  protocol = '';
  onopen: ((e: unknown) => void) | null = null;
  onclose: ((e: unknown) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  private abos: Abo[] = [];

  constructor(url: string) {
    this.url = url;
    sockets.add(this);
    setTimeout(() => { this.readyState = 1; this.onopen?.({ type: 'open' }); }, 30);
  }

  private senden(nachricht: unknown[]) {
    setTimeout(() => { if (this.readyState === 1) this.onmessage?.({ data: JSON.stringify(nachricht) }); }, 20);
  }

  send(daten: string) {
    let m: [string | null, string | null, string, string, Row];
    try { m = JSON.parse(daten); } catch { return; }
    const [joinRef, ref, topic, event, payload] = m;
    if (event === 'heartbeat') return this.senden([null, ref, 'phoenix', 'phx_reply', { status: 'ok', response: {} }]);
    if (event === 'phx_join') {
      const pc: Row[] = ((payload?.config?.postgres_changes ?? []) as Row[]).map((c) => ({ ...c, id: naechsteId++ }));
      this.abos = this.abos.filter((a) => a.topic !== topic);
      this.abos.push({ topic, joinRef: joinRef ?? '', bindungen: pc.map((c) => ({ id: c.id, table: c.table, filter: c.filter })) });
      this.senden([joinRef, ref, topic, 'phx_reply', { status: 'ok', response: { postgres_changes: pc } }]);
      this.senden([joinRef, null, topic, 'system', { message: 'Subscribed to PostgreSQL', status: 'ok', extension: 'postgres_changes', channel: topic.replace(/^realtime:/, '') }]);
      return;
    }
    if (event === 'phx_leave') {
      this.abos = this.abos.filter((a) => a.topic !== topic);
      return this.senden([joinRef, ref, topic, 'phx_reply', { status: 'ok', response: {} }]);
    }
    if (ref) this.senden([joinRef, ref, topic, 'phx_reply', { status: 'ok', response: {} }]);
  }

  close() {
    this.readyState = 3;
    sockets.delete(this);
    this.onclose?.({ code: 1000, reason: '', wasClean: true });
  }

  liefere(table: string, typ: 'INSERT' | 'UPDATE' | 'DELETE', neu: Row | null, alt: Row | null) {
    for (const abo of this.abos) {
      const ids = abo.bindungen.filter((b) => {
        if (b.table !== table && b.table !== '*') return false;
        if (!b.filter) return true;
        const [spalte, ausdruck] = b.filter.split('=');
        const wert = ausdruck?.replace(/^eq\./, '');
        return String((neu ?? alt ?? {})[spalte]) === wert;
      }).map((b) => b.id);
      if (!ids.length) continue;
      this.senden([null, null, abo.topic, 'postgres_changes', {
        ids,
        data: { schema: 'public', table, type: typ, commit_timestamp: new Date().toISOString(), columns: [], errors: null, record: neu, old_record: alt },
      }]);
    }
  }
}

export function sendeAenderung(table: string, typ: 'INSERT' | 'UPDATE' | 'DELETE', neu: Row | null, alt: Row | null = null) {
  sockets.forEach((s) => s.liefere(table, typ, neu, alt));
}

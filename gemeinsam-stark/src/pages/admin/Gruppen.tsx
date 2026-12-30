import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { rpc, supabase } from '../../lib/supabase';
import { useCan } from '../../lib/auth';
import { fehlertext } from '../../lib/errors';
import { BUNDESLAENDER } from '../../lib/types';
import { Dialog, Laden, Meldung, Seitentitel, zeit } from '../../components/ui';
import { ZweiFaktorHinweis } from './Uebersicht';
import { bildVerkleinern } from '../../lib/gruppenbilder';

interface Kategorie { id: string; name: string; description: string | null; sort: number; is_regional: boolean }
interface Gruppe {
  id: string; category_id: string; name: string; short_description: string; info_text: string; rules: string;
  access: string; posting: string; status: string; searchable: boolean; show_member_count: boolean;
  announcement_receive: string; bundesland: string | null; sort: number; texts_are_placeholders: boolean;
  is_youth_protected: boolean; logo_path: string | null;
}

export default function Gruppen() {
  const [kats, setKats] = useState<Kategorie[]>([]);
  const [gruppen, setGruppen] = useState<Gruppe[] | null>(null);
  const [edit, setEdit] = useState<Partial<Gruppe> | null>(null);
  const [katEdit, setKatEdit] = useState<Partial<Kategorie> | null>(null);
  const [merge, setMerge] = useState<Gruppe | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'erfolg' | 'fehler'; text: string } | null>(null);

  async function laden() {
    const [k, g] = await Promise.all([
      supabase.from('group_categories').select('*').order('sort'),
      supabase.from('groups').select('*').order('sort'),
    ]);
    setKats((k.data as Kategorie[]) ?? []);
    setGruppen((g.data as Gruppe[]) ?? []);
  }
  useEffect(() => { laden(); }, []);

  async function tun(fn: () => Promise<unknown>, ok: string) {
    setMeldung(null);
    try { await fn(); setMeldung({ art: 'erfolg', text: ok }); setEdit(null); setKatEdit(null); setMerge(null); await laden(); }
    catch (e) { setMeldung({ art: 'fehler', text: fehlertext(e) }); }
  }

  return (
    <>
      <Seitentitel zusatz={<button className="knopf" onClick={() => setEdit({ access: 'open', posting: 'all', status: 'active', searchable: true, show_member_count: true, announcement_receive: 'all', category_id: kats[0]?.id })}>Neue Gruppe</button>}>Gruppen</Seitentitel>
      <ZweiFaktorHinweis />
      {meldung && <Meldung art={meldung.art}>{meldung.text}</Meldung>}
      {gruppen === null ? <Laden /> : kats.map((k) => (
        <section key={k.id} className="karte">
          <div className="zeile zwischen">
            <h2 style={{ margin: 0 }}>{k.name}{k.is_regional ? ' (regional)' : ''}</h2>
            <button className="knopf leise-knopf" onClick={() => setKatEdit(k)}>Kategorie bearbeiten</button>
          </div>
          <ul className="liste">
            {gruppen.filter((g) => g.category_id === k.id).map((g) => (
              <li key={g.id} className="listeneintrag">
                <div className="wachsen">
                  <strong>{g.name}</strong>
                  <div className="klein leise">
                    {g.status === 'active' ? 'aktiv' : g.status === 'archived' ? 'archiviert' : 'geschlossen'} ·{' '}
                    {g.access === 'open' ? 'offen' : g.access === 'approval' ? 'mit Freigabe' : 'nur Einladung'}
                    {g.texts_are_placeholders ? ' · Platzhaltertexte' : ''}{g.is_youth_protected ? ' · Jugendschutz' : ''}
                  </div>
                </div>
                <Link className="knopf leise-knopf" to={`../gruppe/${g.id}`}>Mitglieder</Link>
                <button className="knopf zweit" onClick={() => setEdit(g)}>Bearbeiten</button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <button className="knopf zweit" onClick={() => setKatEdit({ sort: (kats.at(-1)?.sort ?? 0) + 10, is_regional: false })}>Neue Kategorie</button>

      {edit && (
        <Dialog titel={edit.id ? `„${edit.name}“ bearbeiten` : 'Neue Gruppe'} onClose={() => setEdit(null)}>
          <GruppenFormular g={edit} kats={kats} onChange={setEdit}
            onSave={() => tun(() => rpc('admin_save_group', { p: { ...edit, texts_are_placeholders: false } }), 'Gruppe gespeichert.')}
            onMerge={() => edit.id && setMerge(edit as Gruppe)} />
        </Dialog>
      )}
      {merge && gruppen && (
        <Dialog titel={`„${merge.name}“ zusammenführen`} onClose={() => setMerge(null)}>
          <p>Die aktiven Mitglieder werden in die Zielgruppe übernommen, „{merge.name}“ wird archiviert. Bisherige Beiträge bleiben in der archivierten Gruppe und werden <strong>nicht</strong> verschoben – damit private Inhalte nicht unbeabsichtigt einem anderen Personenkreis sichtbar werden.</p>
          <label htmlFor="ziel">Zielgruppe</label>
          <select id="ziel" onChange={(e) => e.target.value && confirm('Jetzt zusammenführen?') && tun(() => rpc('admin_merge_groups', { p_source: merge.id, p_target: e.target.value }), 'Gruppen zusammengeführt.')}>
            <option value="">Bitte wählen …</option>
            {gruppen.filter((g) => g.id !== merge.id && g.status === 'active').map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </Dialog>
      )}
      {katEdit && (
        <Dialog titel={katEdit.id ? 'Kategorie bearbeiten' : 'Neue Kategorie'} onClose={() => setKatEdit(null)}>
          <div className="feld"><label htmlFor="k-name">Name</label><input id="k-name" type="text" value={katEdit.name ?? ''} onChange={(e) => setKatEdit({ ...katEdit, name: e.target.value })} /></div>
          <div className="feld"><label htmlFor="k-desc">Beschreibung</label><textarea id="k-desc" value={katEdit.description ?? ''} onChange={(e) => setKatEdit({ ...katEdit, description: e.target.value })} /></div>
          <div className="feld"><label htmlFor="k-sort">Reihenfolge</label><input id="k-sort" type="number" value={katEdit.sort ?? 0} onChange={(e) => setKatEdit({ ...katEdit, sort: Number(e.target.value) })} /></div>
          <label className="auswahl"><input type="checkbox" checked={katEdit.is_regional ?? false} onChange={(e) => setKatEdit({ ...katEdit, is_regional: e.target.checked })} /> Regionale Kategorie</label>
          <button className="knopf" onClick={() => tun(() => rpc('admin_save_category', { p_id: katEdit.id ?? null, p_name: katEdit.name, p_description: katEdit.description ?? null, p_sort: katEdit.sort ?? 0, p_regional: katEdit.is_regional ?? false }), 'Kategorie gespeichert.')}>Speichern</button>
        </Dialog>
      )}
    </>
  );
}

function GruppenFormular({ g, kats, onChange, onSave, onMerge }: { g: Partial<Gruppe>; kats: Kategorie[]; onChange: (g: Partial<Gruppe>) => void; onSave: () => void; onMerge: () => void }) {
  const [logoFehler, setLogoFehler] = useState('');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  useEffect(() => {
    if (g.logo_path?.startsWith('app:')) setLogoUrl(`${import.meta.env.BASE_URL}${g.logo_path.slice(4)}`);
    else if (g.logo_path) supabase.storage.from('gruppenlogos').createSignedUrl(g.logo_path, 600).then(({ data }) => setLogoUrl(data?.signedUrl ?? null));
  }, [g.logo_path]);

  async function logoHochladen(f: File) {
    setLogoFehler('');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) { setLogoFehler('Bitte PNG, JPG oder WebP verwenden.'); return; }
    if (f.size > 20 * 1024 * 1024) { setLogoFehler('Das Bild ist zu groß (höchstens 20 MB).'); return; }
    if (!g.id) { setLogoFehler('Bitte die Gruppe zuerst speichern.'); return; }
    // Handyfotos vorher verkleinern: 512 × 512 Pixel, quadratisch – bleibt deutlich unter 1 MB.
    let blob: Blob;
    try { blob = await bildVerkleinern(f); } catch { setLogoFehler('Das Bild konnte nicht gelesen werden.'); return; }
    if (blob.size > 1024 * 1024) { setLogoFehler('Das Logo ist auch verkleinert noch größer als 1 MB.'); return; }
    const pfad = `${g.id}/${Date.now()}.${blob.type === 'image/webp' ? 'webp' : 'png'}`;
    const { error } = await supabase.storage.from('gruppenlogos').upload(pfad, blob, { contentType: blob.type, upsert: false });
    if (error) { setLogoFehler(fehlertext(error)); return; }
    onChange({ ...g, logo_path: pfad });
  }

  const feld = (k: keyof Gruppe, label: string, mehrzeilig = false) => (
    <div className="feld">
      <label htmlFor={`g-${k}`}>{label}</label>
      {mehrzeilig ? <textarea id={`g-${k}`} value={String(g[k] ?? '')} onChange={(e) => onChange({ ...g, [k]: e.target.value })} />
        : <input id={`g-${k}`} type="text" value={String(g[k] ?? '')} onChange={(e) => onChange({ ...g, [k]: e.target.value })} />}
    </div>
  );
  return (
    <>
      {g.texts_are_placeholders && <Meldung art="hinweis">Diese Texte sind noch Platzhalter. Beim Speichern gelten sie als Originaltexte.</Meldung>}
      {feld('name', 'Gruppenname')}
      <div className="feld"><label htmlFor="g-kat">Kategorie</label>
        <select id="g-kat" value={g.category_id} onChange={(e) => onChange({ ...g, category_id: e.target.value })}>{kats.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select></div>
      {feld('short_description', 'Kurzbeschreibung', true)}
      {feld('info_text', 'Ausführlicher Infotext', true)}
      {feld('rules', 'Gruppenregeln', true)}
      <div className="feld"><label htmlFor="g-logo">Gruppenbild (PNG/JPG/WebP – wird automatisch verkleinert)</label>
        {logoUrl && <img src={logoUrl} alt="Aktuelles Logo" width={64} height={64} style={{ borderRadius: 12, display: 'block', marginBottom: 6 }} />}
        <input id="g-logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => e.target.files?.[0] && logoHochladen(e.target.files[0])} />
        {logoFehler && <Meldung art="fehler">{logoFehler}</Meldung>}</div>
      <div className="feld"><label htmlFor="g-zugang">Zugang</label>
        <select id="g-zugang" value={g.access} onChange={(e) => onChange({ ...g, access: e.target.value })}>
          <option value="open">Offen für alle freigeschalteten Mitglieder</option>
          <option value="approval">Beitritt nur mit Freigabe der Gruppenleitung</option>
          <option value="invite_only">Nur durch Verwaltung hinzufügen</option>
        </select></div>
      <div className="feld"><label htmlFor="g-status">Status</label>
        <select id="g-status" value={g.status} onChange={(e) => onChange({ ...g, status: e.target.value })}>
          <option value="active">Aktiv</option><option value="archived">Archiviert (nur lesen)</option><option value="closed">Geschlossen</option>
        </select></div>
      <div className="feld"><label htmlFor="g-posting">Wer darf schreiben?</label>
        <select id="g-posting" value={g.posting} onChange={(e) => onChange({ ...g, posting: e.target.value })}>
          <option value="all">Alle Mitglieder</option><option value="admins">Nur Gruppenleitung/Verwaltung</option>
        </select></div>
      <div className="feld"><label htmlFor="g-ank">Zentrale Ankündigungen</label>
        <select id="g-ank" value={g.announcement_receive} onChange={(e) => onChange({ ...g, announcement_receive: e.target.value })}>
          <option value="all">Empfängt Ankündigungen an „alle Gruppen“</option><option value="explicit">Nur bei ausdrücklicher Auswahl</option>
        </select></div>
      <div className="feld"><label htmlFor="g-land">Bundesland (regionale Gruppen)</label>
        <select id="g-land" value={g.bundesland ?? ''} onChange={(e) => onChange({ ...g, bundesland: e.target.value || null })}>
          <option value="">–</option>{BUNDESLAENDER.map((b) => <option key={b}>{b}</option>)}
        </select></div>
      <div className="feld"><label htmlFor="g-sort">Reihenfolge</label><input id="g-sort" type="number" value={g.sort ?? 0} onChange={(e) => onChange({ ...g, sort: Number(e.target.value) })} /></div>
      <label className="auswahl"><input type="checkbox" checked={g.searchable ?? true} onChange={(e) => onChange({ ...g, searchable: e.target.checked })} /> In der Suche berücksichtigen</label>
      <label className="auswahl"><input type="checkbox" checked={g.show_member_count ?? true} onChange={(e) => onChange({ ...g, show_member_count: e.target.checked })} /> Mitgliederanzahl anzeigen</label>
      <label className="auswahl"><input type="checkbox" checked={g.is_youth_protected ?? false} onChange={(e) => onChange({ ...g, is_youth_protected: e.target.checked })} /> Jugendschutz-Gruppe (bleibt ohne freigegebenes Konzept geschlossen)</label>
      <div className="zeile" style={{ marginTop: '0.75rem' }}>
        <button className="knopf" onClick={onSave} disabled={!g.name?.trim() || !g.category_id}>Speichern</button>
        {g.id && <button className="knopf zweit" onClick={onMerge}>Mit anderer Gruppe zusammenführen …</button>}
      </div>
    </>
  );
}

/** Seite für Gruppen-Admins (und Verwaltung): Texte, Beitrittsanfragen, Mitglieder. */
export function GruppeVerwalten() {
  const { id = '' } = useParams();
  const can = useCan();
  const [g, setG] = useState<Gruppe | null>(null);
  const [anfragen, setAnfragen] = useState<{ user_id: string; display_name: string; requested_at: string }[]>([]);
  const [mitglieder, setMitglieder] = useState<{ user_id: string; role: string; status: string; name: string }[] | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'erfolg' | 'fehler'; text: string } | null>(null);

  async function laden() {
    const { data } = await supabase.from('groups').select('*').eq('id', id).maybeSingle();
    setG(data as Gruppe);
    try {
      const a = await rpc<{ group_id: string; user_id: string; display_name: string; requested_at: string }[]>('my_join_requests');
      setAnfragen(a.filter((x) => x.group_id === id));
    } catch { setAnfragen([]); }
    const m = await supabase.from('group_members').select('user_id,role,status').eq('group_id', id).in('status', ['active']);
    const ids = (m.data ?? []).map((x: { user_id: string }) => x.user_id);
    const p = ids.length ? await supabase.from('member_profiles').select('id,display_name').in('id', ids) : { data: [] };
    const namen = new Map((p.data ?? []).map((x: { id: string; display_name: string }) => [x.id, x.display_name]));
    setMitglieder((m.data ?? []).map((x: { user_id: string; role: string; status: string }) => ({ ...x, name: namen.get(x.user_id) ?? 'Mitglied' })));
  }
  useEffect(() => { laden(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);

  async function tun(fn: () => Promise<unknown>, ok: string) {
    setMeldung(null);
    try { await fn(); setMeldung({ art: 'erfolg', text: ok }); await laden(); } catch (e) { setMeldung({ art: 'fehler', text: fehlertext(e) }); }
  }

  if (!g) return <Laden />;
  return (
    <>
      <Seitentitel>{g.name}</Seitentitel>
      <ZweiFaktorHinweis />
      {meldung && <Meldung art={meldung.art}>{meldung.text}</Meldung>}
      <section className="karte">
        <h2>Beitrittsanfragen</h2>
        {anfragen.length === 0 ? <p className="leise">Keine offenen Anfragen.</p> : (
          <ul className="liste">{anfragen.map((a) => (
            <li key={a.user_id} className="listeneintrag">
              <div className="wachsen"><strong>{a.display_name}</strong><div className="klein leise">{zeit(a.requested_at)}</div></div>
              <button className="knopf" onClick={() => tun(() => rpc('decide_join_request', { p_group: id, p_user: a.user_id, p_approve: true }), 'Freigegeben.')}>Freigeben</button>
              <button className="knopf zweit" onClick={() => tun(() => rpc('decide_join_request', { p_group: id, p_user: a.user_id, p_approve: false }), 'Abgelehnt.')}>Ablehnen</button>
            </li>
          ))}</ul>
        )}
      </section>
      <TexteFormular g={g} onSave={(t) => tun(() => rpc('update_group_texts', { p_group: id, p_short: t.short_description, p_info: t.info_text, p_rules: t.rules }), 'Texte gespeichert.')} />
      <section className="karte">
        <h2>Mitglieder</h2>
        {mitglieder === null ? <Laden /> : (
          <ul className="liste">{mitglieder.map((m) => (
            <li key={m.user_id} className="listeneintrag">
              <div className="wachsen"><strong>{m.name}</strong><div className="klein leise">{m.role === 'group_admin' ? 'Gruppen-Admin' : m.role === 'moderator' ? 'Moderation' : 'Mitglied'}</div></div>
              {m.role !== 'group_admin' && (
                <button className="knopf leise-knopf" onClick={() => tun(() => rpc('set_group_role', { p_group: id, p_user: m.user_id, p_role: m.role === 'moderator' ? 'member' : 'moderator' }), 'Rolle geändert.')}>
                  {m.role === 'moderator' ? 'Moderation entziehen' : 'Zur Moderation ernennen'}
                </button>
              )}
              {can('groups.manage') && m.role !== 'group_admin' && (
                <button className="knopf leise-knopf" onClick={() => tun(() => rpc('set_group_role', { p_group: id, p_user: m.user_id, p_role: 'group_admin' }), 'Zum Gruppen-Admin ernannt.')}>Gruppen-Admin</button>
              )}
              {m.role !== 'group_admin' && (
                <button className="knopf leise-knopf" onClick={() => {
                  const grund = prompt('Begründung für die Entfernung aus der Gruppe:');
                  if (grund && grund.trim().length >= 3) tun(() => rpc('issue_sanction', { p_user: m.user_id, p_type: 'group_removal', p_group: id, p_reason: grund, p_hours: null }), 'Aus der Gruppe entfernt.');
                }}>Entfernen</button>
              )}
            </li>
          ))}</ul>
        )}
      </section>
    </>
  );
}

function TexteFormular({ g, onSave }: { g: Gruppe; onSave: (t: Pick<Gruppe, 'short_description' | 'info_text' | 'rules'>) => void }) {
  const [t, setT] = useState({ short_description: g.short_description, info_text: g.info_text, rules: g.rules });
  return (
    <section className="karte">
      <h2>Beschreibung &amp; Regeln</h2>
      {g.texts_are_placeholders && <Meldung art="hinweis">Platzhaltertexte – bitte durch die Originaltexte ersetzen.</Meldung>}
      <div className="feld"><label htmlFor="t-kurz">Kurzbeschreibung</label><textarea id="t-kurz" value={t.short_description} onChange={(e) => setT({ ...t, short_description: e.target.value })} /></div>
      <div className="feld"><label htmlFor="t-info">Infotext</label><textarea id="t-info" value={t.info_text} onChange={(e) => setT({ ...t, info_text: e.target.value })} /></div>
      <div className="feld"><label htmlFor="t-regeln">Gruppenregeln</label><textarea id="t-regeln" value={t.rules} onChange={(e) => setT({ ...t, rules: e.target.value })} /></div>
      <button className="knopf" onClick={() => onSave(t)}>Speichern</button>
    </section>
  );
}

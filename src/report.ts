import { addDays, dateKey, LEVEL_LABEL, MOOD_LABEL, sum, waterTotal } from './calc';
import { Diary, Logs } from './types';
import { caffeineCutoff, hhmm, lateCaffeine } from './sleep';

/** Wochenbericht als Text – z. B. zum Teilen mit Coach, Ärztin oder Arzt. */
export function buildReport(diary: Diary, logs: Logs, days = 7): string {
  const today = new Date();
  const lines: string[] = [];
  const energies: number[] = [];
  let pemDays = 0;
  const symptomCount: Record<string, number> = {};

  for (let i = days - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    const k = dateKey(d);
    const log = logs[k] ?? {};
    const entries = diary[k] ?? [];
    const parts: string[] = [];
    if (log.energy !== undefined) {
      parts.push(`Energie ${log.energy}/10`);
      energies.push(log.energy);
    }
    if (log.mood) parts.push(`Befinden ${MOOD_LABEL[log.mood]}`);
    if (log.sleep) parts.push(`Schlaf ${log.sleep}/5`);
    if (log.bedTime !== undefined || log.wakeTime !== undefined)
      parts.push(`Bett ${log.bedTime !== undefined ? hhmm(log.bedTime) : '?'}–${log.wakeTime !== undefined ? hhmm(log.wakeTime) : '?'}`);
    if (log.pauses) parts.push(`Pausen ${log.pauses}`);
    const strain = [
      log.strainPhysical !== undefined ? `körperl. ${LEVEL_LABEL[log.strainPhysical]}` : '',
      log.strainCognitive !== undefined ? `geistig ${LEVEL_LABEL[log.strainCognitive]}` : '',
      log.strainEmotional !== undefined ? `emot. ${LEVEL_LABEL[log.strainEmotional]}` : '',
    ].filter(Boolean);
    if (strain.length) parts.push(`Belastung: ${strain.join(', ')}`);
    if (log.pem) {
      parts.push('PEM: ja');
      pemDays++;
    } else if (log.pem === false) parts.push('PEM: nein');
    if (log.symptoms?.length) {
      parts.push(`Beschwerden: ${log.symptoms.join(', ')}`);
      log.symptoms.forEach((s) => (symptomCount[s] = (symptomCount[s] ?? 0) + 1));
    } else if (log.noSymptoms) parts.push('Beschwerden: keine');
    const water = waterTotal(log, entries);
    if (water) parts.push(`Trinken ${(water / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })} l`);
    if (entries.length) parts.push(`${Math.round(sum(entries).kcal)} kcal`);
    const h = log.health;
    if (h?.steps) parts.push(`${h.steps.toLocaleString('de-DE')} Schritte`);
    if (h?.restingHr) parts.push(`Ruhepuls ${h.restingHr}/min`);
    if (h?.sleepMin) parts.push(`Schlafdauer ${Math.floor(h.sleepMin / 60)}:${String(h.sleepMin % 60).padStart(2, '0')} h`);

    const wd = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()];
    lines.push(`${wd} ${d.getDate()}.${d.getMonth() + 1}.: ${parts.length ? parts.join(' · ') : 'keine Angaben'}`);
    if (log.routine?.length) lines.push(`   Abend: ${log.routine.join(', ')}`);
    const late = lateCaffeine(entries, caffeineCutoff(logs, d), d);
    if (late.length) lines.push(`   Koffein spät: ${late.map((c) => `${c.name} ${hhmm(c.time)}`).join(', ')}`);
    if (log.good?.trim()) lines.push(`   Gutgetan: ${log.good.trim()}`);
    if (log.note?.trim()) lines.push(`   Notiz: ${log.note.trim()}`);
  }

  const head: string[] = [`Wochenbericht (${days} Tage bis ${today.toLocaleDateString('de-DE')})`, ''];
  if (energies.length) {
    const avg = energies.reduce((a, b) => a + b, 0) / energies.length;
    head.push(`Ø Energie: ${avg.toLocaleString('de-DE', { maximumFractionDigits: 1 })}/10 (${energies.length} Tage erfasst)`);
  }
  head.push(`Tage mit PEM: ${pemDays}`);
  const top = Object.entries(symptomCount).sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (top.length) head.push(`Häufigste Beschwerden: ${top.map(([s, n]) => `${s} (${n}×)`).join(', ')}`);
  head.push('');
  return [...head, ...lines, '', 'Selbstbeobachtung – keine medizinische Bewertung.'].join('\n');
}

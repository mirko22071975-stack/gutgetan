import { addDays, dateKey, LEVEL_LABEL, MOOD_LABEL, sum, waterTotal } from './calc';
import { Diary, Logs, SPECIAL_DAYS } from './types';
import { caffeineCutoff, hhmm, lateCaffeine } from './sleep';
import { locale, t } from './i18n';

/** Wochenbericht als Text – z. B. zum Teilen mit Coach, Ärztin oder Arzt. */
/** caffeine: spätes Koffein aus dem Tagebuch nur zeigen, wenn der Baustein „Koffein-Hinweis“ gewählt ist. */
export function buildReport(diary: Diary, logs: Logs, days = 7, caffeine = false): string {
  const today = new Date();
  const { lines, energies, pemDays, specialDays, symptomCount } = reportDays(diary, logs, days, caffeine);
  const head: string[] = [t("Wochenbericht ({0} Tage bis {1})", days, today.toLocaleDateString(locale())), ''];
  if (energies.length) {
    const avg = energies.reduce((a, b) => a + b, 0) / energies.length;
    head.push(t(energies.length === 1 ? "Ø Energie: {0}/10 ({1} Tag erfasst)" : "Ø Energie: {0}/10 ({1} Tage erfasst)", avg.toLocaleString(locale(), { maximumFractionDigits: 1 }), energies.length));
  }
  head.push(t("Tage mit PEM: {0}", pemDays));
  if (specialDays) head.push(t("Besondere Tage (z. B. akut krank, Krankenhaus): {0}", specialDays));
  const top = Object.entries(symptomCount).sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (top.length) head.push(t("Häufigste Beschwerden: {0}", top.map(([s, n]) => `${t(s)} (${n}×)`).join(', ')));
  head.push('');
  return [...head, ...lines, '', t("Selbstbeobachtung – keine medizinische Bewertung.")].join('\n');
}

/** Tageszeilen der letzten `days` Tage plus Zählwerte – für Wochenbericht und Arztgespräch. */
export function reportDays(diary: Diary, logs: Logs, days: number, caffeine = false) {
  const today = new Date();
  const lines: string[] = [];
  const energies: number[] = [];
  let pemDays = 0;
  let specialDays = 0;
  const symptomCount: Record<string, number> = {};

  for (let i = days - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    const k = dateKey(d);
    const log = logs[k] ?? {};
    const entries = diary[k] ?? [];
    const parts: string[] = [];
    if (log.special?.length) {
      parts.push(t("Besonderer Tag: {0}", log.special.map((k) => t(SPECIAL_DAYS.find((s) => s.key === k)?.label ?? k)).join(', ')));
      specialDays++;
    }
    if (log.energy !== undefined) {
      parts.push(t("Energie {0}/10", log.energy));
      energies.push(log.energy);
    }
    if (log.mood) parts.push(t("Befinden {0}", t(MOOD_LABEL[log.mood])));
    if (log.sleep) parts.push(t("Schlaf {0}/5", log.sleep));
    if (log.bedTime !== undefined || log.wakeTime !== undefined)
      parts.push(t("Bett {0}–{1}", log.bedTime !== undefined ? hhmm(log.bedTime) : '?', log.wakeTime !== undefined ? hhmm(log.wakeTime) : '?'));
    if (log.pauses) parts.push(t("Pausen {0}", log.pauses));
    const strain = [
      log.strainPhysical !== undefined ? t("körperl. {0}", t(LEVEL_LABEL[log.strainPhysical])) : '',
      log.strainCognitive !== undefined ? t('geistig {0}', t(LEVEL_LABEL[log.strainCognitive])) : '',
      log.strainEmotional !== undefined ? t('emot. {0}', t(LEVEL_LABEL[log.strainEmotional])) : '',
    ].filter(Boolean);
    if (strain.length) parts.push(t("Belastung: {0}", strain.join(', ')));
    if (log.pem) {
      parts.push(t("PEM: ja"));
      pemDays++;
    } else if (log.pem === false) parts.push(t("PEM: nein"));
    if (log.symptoms?.length) {
      parts.push(t("Beschwerden: {0}", log.symptoms.map((x) => t(x)).join(', ')) + (log.symptomNote?.trim() ? ` (${log.symptomNote.trim()})` : ''));
      log.symptoms.forEach((s) => (symptomCount[s] = (symptomCount[s] ?? 0) + 1));
    } else if (log.noSymptoms) parts.push(t("Beschwerden: keine"));
    const water = waterTotal(log, entries);
    if (water) parts.push(t("Trinken {0} l", (water / 1000).toLocaleString(locale(), { maximumFractionDigits: 2 })));
    if (entries.length) parts.push(`${Math.round(sum(entries).kcal)} kcal`);
    const h = log.health;
    if (h?.steps) parts.push(t("{0} Schritte", h.steps.toLocaleString(locale())));
    if (h?.restingHr) parts.push(t("Ruhepuls {0}/min", h.restingHr));
    if (h?.sleepMin) parts.push(t("Schlafdauer {0}:{1} h", Math.floor(h.sleepMin / 60), String(h.sleepMin % 60).padStart(2, '0')));

    const wd = [t("So"), t("Mo"), t("Di"), t("Mi"), t("Do"), t("Fr"), t("Sa")][d.getDay()];
    lines.push(`${wd} ${d.getDate()}.${d.getMonth() + 1}.: ${parts.length ? parts.join(' · ') : t("keine Angaben")}`);
    if (log.routine?.length) lines.push('   ' + t('Abend: {0}', log.routine.map((x) => t(x)).join(', ')));
    const late = caffeine ? lateCaffeine(entries, caffeineCutoff(logs, d), d) : [];
    if (late.length) lines.push('   ' + t('Koffein spät: {0}', late.map((c) => `${c.name} ${hhmm(c.time)}`).join(', ')));
    if (log.good?.trim()) lines.push('   ' + t('Gutgetan: {0}', log.good.trim()));
    if (log.note?.trim()) lines.push('   ' + t('Notiz: {0}', log.note.trim()));
  }

  return { lines, energies, pemDays, specialDays, symptomCount };
}

import { addDays, dateKey, MOOD_LABEL } from './calc';
import { Diary, DayLog, Logs, SPECIAL_DAYS } from './types';
import { reportDays } from './report';
import { locale, t } from './i18n';

/**
 * „Arztgespräch vorbereiten“: kurze Übersicht der Selbstbeobachtung über 14/30/90 Tage
 * plus eigene Fragen – als Text oder PDF. Bewusst beschreibend, keine Bewertung.
 */
export interface DoctorSummary {
  days: number;
  from: Date;
  to: Date;
  recorded: number;
  energyAvg?: number;
  energyMin?: number;
  energyMax?: number;
  /** -1 gesunken · 0 etwa gleich · 1 gestiegen (erste vs. zweite Hälfte), nur bei genug Werten */
  energyTrend?: -1 | 0 | 1;
  energyFirst?: number;
  energySecond?: number;
  pemDays: number;
  pemAnswered: number;
  highStrainDays: number;
  moodAvg?: number;
  sleepAvg?: number;
  pausesAvg?: number;
  restingHrAvg?: number;
  symptoms: [string, number][];
  noSymptomDays: number;
  special: { date: Date; labels: string[] }[];
  good: string[];
  dayLines: string[];
}

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : undefined);
const recordedDay = (l: DayLog) =>
  l.energy !== undefined ||
  l.mood !== undefined ||
  l.sleep !== undefined ||
  l.strainPhysical !== undefined ||
  l.strainCognitive !== undefined ||
  l.strainEmotional !== undefined ||
  l.pem !== undefined ||
  !!l.symptoms?.length ||
  !!l.noSymptoms ||
  !!l.special?.length;

export function doctorSummary(diary: Diary, logs: Logs, days: number): DoctorSummary {
  const to = new Date();
  const from = addDays(to, -(days - 1));
  const energies: number[] = [];
  const firstHalf: number[] = [];
  const secondHalf: number[] = [];
  const moods: number[] = [];
  const sleeps: number[] = [];
  const pauses: number[] = [];
  const hr: number[] = [];
  const sym: Record<string, number> = {};
  const special: DoctorSummary['special'] = [];
  const good: string[] = [];
  let recorded = 0, pemDays = 0, pemAnswered = 0, highStrain = 0, noSym = 0;

  for (let i = 0; i < days; i++) {
    const d = addDays(from, i);
    const l = logs[dateKey(d)];
    if (!l) continue;
    if (recordedDay(l)) recorded++;
    if (l.energy !== undefined) {
      energies.push(l.energy);
      (i < days / 2 ? firstHalf : secondHalf).push(l.energy);
    }
    if (l.mood) moods.push(l.mood);
    if (l.sleep) sleeps.push(l.sleep);
    if (l.pauses) pauses.push(l.pauses);
    if (l.health?.restingHr) hr.push(l.health.restingHr);
    if (l.pem !== undefined) {
      pemAnswered++;
      if (l.pem) pemDays++;
    }
    const strain = [l.strainPhysical, l.strainCognitive, l.strainEmotional].filter((x) => x !== undefined) as number[];
    if (strain.length && strain.reduce((a, b) => a + b, 0) >= 4) highStrain++;
    if (l.symptoms?.length) l.symptoms.forEach((s) => (sym[s] = (sym[s] ?? 0) + 1));
    else if (l.noSymptoms) noSym++;
    if (l.special?.length)
      special.push({ date: d, labels: l.special.map((k) => t(SPECIAL_DAYS.find((s) => s.key === k)?.label ?? k)) });
    if (l.good?.trim()) good.unshift(l.good.trim());
  }

  const f = avg(firstHalf), s = avg(secondHalf);
  let energyTrend: DoctorSummary['energyTrend'];
  if (f !== undefined && s !== undefined && firstHalf.length >= 3 && secondHalf.length >= 3)
    energyTrend = s - f >= 0.5 ? 1 : f - s >= 0.5 ? -1 : 0;

  const { lines } = reportDays(diary, logs, days);
  const none = t("keine Angaben");
  return {
    days,
    from,
    to,
    recorded,
    energyAvg: avg(energies),
    energyMin: energies.length ? Math.min(...energies) : undefined,
    energyMax: energies.length ? Math.max(...energies) : undefined,
    energyTrend,
    energyFirst: f,
    energySecond: s,
    pemDays,
    pemAnswered,
    highStrainDays: highStrain,
    moodAvg: avg(moods),
    sleepAvg: avg(sleeps),
    pausesAvg: avg(pauses),
    restingHrAvg: avg(hr),
    symptoms: Object.entries(sym).sort((a, b) => b[1] - a[1]).slice(0, 8),
    noSymptomDays: noSym,
    special,
    good: [...new Set(good)].slice(0, 5),
    // Tage ohne Angaben weglassen (Unterzeilen hängen an ihrem Tag)
    dayLines: lines.filter((x) => !x.endsWith(': ' + none)),
  };
}

const n1 = (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 1 });
const dshort = (d: Date) => d.toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' });

/** Überblick als Liste von [Bezeichnung, Wert] – gemeinsame Grundlage für Bildschirm, Text und PDF. */
export function summaryRows(s: DoctorSummary): [string, string][] {
  const rows: [string, string][] = [];
  rows.push([t("Erfasste Tage"), t("{0} von {1}", s.recorded, s.days)]);
  if (s.energyAvg !== undefined) {
    let v = t("Ø {0} von 10 (niedrigster Wert {1}, höchster {2})", n1(s.energyAvg), s.energyMin!, s.energyMax!);
    if (s.energyTrend !== undefined) {
      const trend = s.energyTrend > 0 ? t("eher gestiegen") : s.energyTrend < 0 ? t("eher gesunken") : t("etwa gleich geblieben");
      v += '\n' + t("Verlauf: {0} (erste Hälfte Ø {1}, zweite Hälfte Ø {2})", trend, n1(s.energyFirst!), n1(s.energySecond!));
    }
    rows.push([t("Energie"), v]);
  }
  if (s.pemAnswered) rows.push([t("PEM (Verschlechterung nach Belastung)"), t("an {0} von {1} Tagen mit Angabe", s.pemDays, s.pemAnswered)]);
  if (s.highStrainDays) rows.push([t("Tage mit hoher Belastung"), String(s.highStrainDays)]);
  if (s.moodAvg !== undefined) rows.push([t("Befinden"), t("Ø „{0}“", t(MOOD_LABEL[Math.round(s.moodAvg)]))]);
  if (s.sleepAvg !== undefined) rows.push([t("Schlaf erholsam"), t("Ø {0} von 5", n1(s.sleepAvg))]);
  if (s.pausesAvg !== undefined) rows.push([t("Bewusste Pausen"), t("Ø {0} pro Tag (an Tagen mit Eintrag)", n1(s.pausesAvg))]);
  if (s.restingHrAvg !== undefined) rows.push([t("Ruhepuls"), t("Ø {0}/min", Math.round(s.restingHrAvg))]);
  if (s.symptoms.length)
    rows.push([t("Häufigste Beschwerden"), s.symptoms.map(([k, c]) => (c === 1 ? t("{0} (1 Tag)", t(k)) : t("{0} ({1} Tage)", t(k), c))).join(', ')]);
  if (s.noSymptomDays) rows.push([t("Tage ohne Beschwerden"), String(s.noSymptomDays)]);
  if (s.special.length) rows.push([t("Besondere Tage"), s.special.map((x) => `${x.date.getDate()}.${x.date.getMonth() + 1}.: ${x.labels.join(', ')}`).join('; ')]);
  return rows;
}

export function doctorText(s: DoctorSummary, questions: string[], withDays: boolean): string {
  const out: string[] = [];
  out.push(t("Vorbereitung Arztgespräch"));
  out.push(t("Zeitraum: {0} – {1} ({2} Tage)", dshort(s.from), dshort(s.to), s.days));
  out.push('');
  out.push(t("Überblick").toLocaleUpperCase(locale()));
  summaryRows(s).forEach(([k, v]) => out.push(`• ${k}: ${v.replace(/\n/g, '\n  ')}`));
  const q = questions.map((x) => x.trim()).filter(Boolean);
  if (q.length) {
    out.push('', t("Meine Fragen und Anliegen").toLocaleUpperCase(locale()));
    q.forEach((x, i) => out.push(`${i + 1}. ${x}`));
  }
  if (s.good.length) {
    out.push('', t("Was mir gutgetan hat").toLocaleUpperCase(locale()));
    s.good.forEach((x) => out.push(`• ${x}`));
  }
  if (withDays && s.dayLines.length) {
    out.push('', t("Einzelne Tage").toLocaleUpperCase(locale()));
    out.push(...s.dayLines);
  }
  out.push('', t("Selbstbeobachtung mit der App Gutgetan – keine medizinische Bewertung."));
  return out.join('\n');
}

const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function doctorHtml(s: DoctorSummary, questions: string[], withDays: boolean): string {
  const q = questions.map((x) => x.trim()).filter(Boolean);
  const rows = summaryRows(s)
    .map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v).replace(/\n/g, '<br>')}</td></tr>`)
    .join('');
  return `<!DOCTYPE html><html lang="${locale()}"><head><meta charset="utf-8"><title>${esc(t("Vorbereitung Arztgespräch"))}</title>
<style>
@page{size:A4;margin:16mm 16mm 18mm}
html{color-scheme:light;background:#fff}
@media screen{body{padding:24px;max-width:760px}}
body{font-family:-apple-system,Roboto,"Segoe UI",Helvetica,Arial,sans-serif;color:#1d2733;font-size:11pt;line-height:1.45;margin:0}
h1{font-size:18pt;margin:0 0 2pt}
.sub{color:#5b6773;margin:0 0 14pt}
h2{font-size:12pt;margin:16pt 0 6pt;padding-bottom:3pt;border-bottom:1.5pt solid #e8b84a}
table{border-collapse:collapse;width:100%}
th{text-align:left;vertical-align:top;width:34%;padding:5pt 8pt 5pt 0;font-weight:600;color:#33404d}
td{padding:5pt 0;vertical-align:top}
tr{border-bottom:0.5pt solid #dde3e8}
ol{margin:0;padding-left:16pt} ol li{margin:0 0 10pt;padding-bottom:16pt;border-bottom:0.5pt dashed #c9d1d8}
ul{margin:0;padding-left:16pt}
.days{font-size:9pt;color:#33404d;white-space:pre-wrap;font-family:inherit}
.foot{margin-top:18pt;font-size:9pt;color:#5b6773}
</style></head><body>
<h1>${esc(t("Vorbereitung Arztgespräch"))}</h1>
<p class="sub">${esc(t("Zeitraum: {0} – {1} ({2} Tage)", dshort(s.from), dshort(s.to), s.days))}</p>
<h2>${esc(t("Überblick"))}</h2>
<table>${rows}</table>
${q.length ? `<h2>${esc(t("Meine Fragen und Anliegen"))}</h2><ol>${q.map((x) => `<li>${esc(x)}</li>`).join('')}</ol><p class="foot" style="margin-top:4pt">${esc(t("Platz für Notizen während des Gesprächs"))}</p>` : ''}
${s.good.length ? `<h2>${esc(t("Was mir gutgetan hat"))}</h2><ul>${s.good.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
${withDays && s.dayLines.length ? `<h2>${esc(t("Einzelne Tage"))}</h2><div class="days">${esc(s.dayLines.join('\n'))}</div>` : ''}
<p class="foot">${esc(t("Selbstbeobachtung mit der App Gutgetan – keine medizinische Bewertung."))}</p>
</body></html>`;
}

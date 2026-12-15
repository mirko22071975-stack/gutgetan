import React from 'react';
import { Text, View } from 'react-native';
import { de } from '../calc';
import type { WeekSummary } from '../insights';
import { useTheme } from '../theme';
import { Card } from './ui';
import { t } from '../i18n';

const short = (d: Date) => `${d.getDate()}.${d.getMonth() + 1}.`;

function Line({ children }: { children: React.ReactNode }) {
  const { styles, colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
      <Text style={{ color: colors.gold, fontWeight: '700' }}>•</Text>
      <Text style={[styles.text, { flex: 1 }]}>{children}</Text>
    </View>
  );
}

/** Wertschätzender Wochenrückblick – beschreibend, ohne Bewertung. */
export function WeeklyReview({
  summary,
  title,
  onClose,
}: {
  summary: WeekSummary;
  title: string;
  onClose?: () => void;
}) {
  const { styles, colors } = useTheme();
  const s = summary;
  return (
    <Card
      title={title}
      icon="sparkles"
      accent="gold"
      right={
        onClose ? (
          <Text onPress={onClose} accessibilityRole="button" style={{ color: colors.primary, fontWeight: '600' }}>
            {t("Schließen")}
          </Text>
        ) : undefined
      }
    >
      <Text style={[styles.muted, { marginBottom: 10 }]}>
        {short(s.start)} – {short(s.end)}
      </Text>
      {s.daysWithEntries === 0 ? (
        <Text style={styles.muted}>{t("Für diese Woche gibt es noch keine Einträge zum Befinden.")}</Text>
      ) : (
        <>
          <Line>{t('An {0} von 7 Tagen hast du etwas eingetragen.', s.daysWithEntries)}</Line>
          {s.goodDays > 0 && (
            <Line>
              {s.goodDays === 1
                ? t('1 guter Tag – schön, dass es ihn gab.')
                : t('{0} gute Tage – schön, dass es sie gab.', s.goodDays)}
            </Line>
          )}
          {s.avgEnergy !== undefined && <Line>{t('Deine Energie lag im Schnitt bei {0}/10.', de(s.avgEnergy))}</Line>}
          <Line>
            {s.pemDays > 0
              ? s.pemDays === 1
                ? t('PEM an 1 Tag – vielleicht ein Thema fürs nächste Gespräch.')
                : t('PEM an {0} Tagen – vielleicht ein Thema fürs nächste Gespräch.', s.pemDays)
              : t("Keine PEM-Tage eingetragen.")}
          </Line>
          {s.specialDays > 0 && (
            <Line>
              {s.specialDays === 1
                ? t('1 besonderer Tag markiert (z. B. akut krank) – niedrigere Werte sind dann gut erklärbar.')
                : t('{0} besondere Tage markiert (z. B. akut krank) – niedrigere Werte sind dann gut erklärbar.', s.specialDays)}
            </Line>
          )}
          {s.plans
            .filter((p) => p.done > 0)
            .map((p) => (
              <Line key={p.plan.id}>
                {p.done === 1
                  ? t('Vorhaben „{0}“: an 1 Tag umgesetzt.', p.plan.text)
                  : t('Vorhaben „{0}“: an {1} Tagen umgesetzt.', p.plan.text, p.done)}
              </Line>
            ))}
          {s.goods.length > 0 && (
            <View style={{ marginTop: 6, padding: 12, borderRadius: 12, backgroundColor: colors.goldSoft }}>
              <Text style={[styles.text, { fontWeight: '700', marginBottom: 4 }]}>{t("Das hat dir gutgetan")}</Text>
              {s.goods.slice(0, 3).map((g, i) => (
                <Text key={i} style={styles.text}>
                  „{g}“
                </Text>
              ))}
            </View>
          )}
        </>
      )}
      <Text style={[styles.muted, { marginTop: 10 }]}>{t("Jeder Eintrag hilft dir, deine Muster besser kennenzulernen.")}</Text>
    </Card>
  );
}

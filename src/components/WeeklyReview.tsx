import React from 'react';
import { Text, View } from 'react-native';
import { de } from '../calc';
import type { WeekSummary } from '../insights';
import { useTheme } from '../theme';
import { Card } from './ui';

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
            Schließen
          </Text>
        ) : undefined
      }
    >
      <Text style={[styles.muted, { marginBottom: 10 }]}>
        {short(s.start)} – {short(s.end)}
      </Text>
      {s.daysWithEntries === 0 ? (
        <Text style={styles.muted}>Für diese Woche gibt es noch keine Einträge zum Befinden.</Text>
      ) : (
        <>
          <Line>
            An <Text style={{ fontWeight: '700' }}>{s.daysWithEntries} von 7 Tagen</Text> hast du etwas eingetragen.
          </Line>
          {s.goodDays > 0 && (
            <Line>
              <Text style={{ fontWeight: '700' }}>
                {s.goodDays} {s.goodDays === 1 ? 'guter Tag' : 'gute Tage'}
              </Text>{' '}
              – schön, dass es sie gab.
            </Line>
          )}
          {s.avgEnergy !== undefined && (
            <Line>
              Deine Energie lag im Schnitt bei <Text style={{ fontWeight: '700' }}>{de(s.avgEnergy)}/10</Text>.
            </Line>
          )}
          <Line>
            {s.pemDays > 0
              ? `PEM an ${s.pemDays} ${s.pemDays === 1 ? 'Tag' : 'Tagen'} – vielleicht ein Thema fürs nächste Gespräch.`
              : 'Keine PEM-Tage eingetragen.'}
          </Line>
          {s.plans
            .filter((p) => p.done > 0)
            .map((p) => (
              <Line key={p.plan.id}>
                Vorhaben „{p.plan.text}“: an <Text style={{ fontWeight: '700' }}>{p.done}</Text>{' '}
                {p.done === 1 ? 'Tag' : 'Tagen'} umgesetzt.
              </Line>
            ))}
          {s.goods.length > 0 && (
            <View style={{ marginTop: 6, padding: 12, borderRadius: 12, backgroundColor: colors.goldSoft }}>
              <Text style={[styles.text, { fontWeight: '700', marginBottom: 4 }]}>Das hat dir gutgetan</Text>
              {s.goods.slice(0, 3).map((g, i) => (
                <Text key={i} style={styles.text}>
                  „{g}“
                </Text>
              ))}
            </View>
          )}
        </>
      )}
      <Text style={[styles.muted, { marginTop: 10 }]}>Jeder Eintrag hilft dir, deine Muster besser kennenzulernen.</Text>
    </Card>
  );
}

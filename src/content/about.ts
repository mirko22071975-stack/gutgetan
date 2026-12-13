/**
 * Texte der Willkommensseite „Über Gutgetan“.
 * Hier lassen sich alle Inhalte anpassen, ohne den Bildschirm-Code zu ändern.
 */
import type Ionicons from '@expo/vector-icons/Ionicons';
import type React from 'react';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const APP = {
  name: 'Gutgetan',
  tagline: 'Dein Energiekompass',
  intro:
    'Gutgetan hilft dir, Essen, Trinken und deine Energie im Alltag im Blick zu behalten – ohne Leistungsdruck und in deinem Tempo.',
};

export const FEATURES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'restaurant-outline',
    title: 'Essen & Trinken festhalten',
    text: 'Mahlzeiten und Getränke mit wenigen Fingertipps eintragen – mit Vorschlägen und Barcode-Scanner.',
  },
  {
    icon: 'partly-sunny-outline',
    title: 'Energie & Befinden notieren',
    text: 'Ein kurzer Check-in am Abend: Energie, Belastung, Schlaf und wie es dir geht.',
  },
  {
    icon: 'stats-chart-outline',
    title: 'Muster erkennen',
    text: 'Der Verlauf zeigt, wie Belastung und Energie zusammenhängen – eine gute Grundlage fürs Pacing.',
  },
  {
    icon: 'heart-outline',
    title: 'Was dir guttut',
    text: 'Kleine Dinge, die gutgetan haben, bekommen bewusst ihren Platz. Ressourcen statt Defizite.',
  },
];

export const PRINCIPLES: { icon: IconName; text: string }[] = [
  { icon: 'lock-closed-outline', text: 'Deine Daten bleiben auf deinem Gerät. Kein Konto, keine Werbung.' },
  { icon: 'leaf-outline', text: 'Alles ist freiwillig – auch ein einzelner Eintrag am Tag hilft.' },
  { icon: 'medkit-outline', text: 'Gutgetan unterstützt die Selbstbeobachtung und ersetzt keine ärztliche Beratung.' },
];

export const ABOUT_ME = {
  name: 'Mirko Niederprüm',
  initials: 'MN',
  title: 'Zertifizierter Gesundheitscoach & zertifizierter Ernährungsberater',
  paragraphs: [
    'Ich begleite Menschen dabei, ihre persönlichen Ressourcen zu entdecken, eigene Ziele zu entwickeln und ihre Gesundheitskompetenz zu stärken.',
    'Mit Gutgetan möchte ich einen einfachen, freundlichen Begleiter für den Alltag anbieten – realistisch, alltagstauglich und in kleinen Schritten.',
  ],
  values: ['Wissen statt Mythen', 'Begleitung statt Bevormundung', 'Lebensqualität statt Leistungsdruck'],
};

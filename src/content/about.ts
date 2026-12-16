/**
 * Texte der Willkommensseite „Über Gutgetan“.
 * Hier lassen sich alle Inhalte anpassen, ohne den Bildschirm-Code zu ändern.
 */
import type Ionicons from '@expo/vector-icons/Ionicons';
import type React from 'react';
import { tk } from '../i18n';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const APP = {
  name: 'Gutgetan',
  tagline: tk("Dein Energiekompass"),
  intro:
    tk("Gutgetan hilft dir, Essen, Trinken und deine Energie im Alltag im Blick zu behalten – ohne Leistungsdruck und in deinem Tempo."),
};

/** color: Schlüssel einer Theme-Farbe für das Symbol */
export const FEATURES: { icon: IconName; title: string; text: string; color: 'protein' | 'energy' | 'water' | 'accent' | 'gold' }[] = [
  {
    icon: 'restaurant-outline',
    title: tk("Essen & Trinken festhalten"),
    color: 'protein',
    text: tk("Mahlzeiten und Getränke mit wenigen Fingertipps eintragen – mit Vorschlägen und Barcode-Scanner."),
  },
  {
    icon: 'partly-sunny-outline',
    title: tk("Energie & Befinden notieren"),
    color: 'energy',
    text: tk("Ein kurzer Check-in am Abend: Energie, Belastung, Schlaf und wie es dir geht."),
  },
  {
    icon: 'notifications-outline',
    title: tk("Sanfte Erinnerungen"),
    color: 'water',
    text: tk("Auf Wunsch erinnert dich die App ans Trinken, an Ruhepausen und abends an den kurzen Check-in. Uhrzeit und Abstand stellst du selbst ein – in der Handy-App für iPhone und Android."),
  },
  {
    icon: 'stats-chart-outline',
    title: tk("Muster erkennen"),
    color: 'accent',
    text: tk("Der Verlauf zeigt, wie Belastung und Energie zusammenhängen – eine gute Grundlage fürs Pacing."),
  },
  {
    icon: 'heart-outline',
    title: tk("Was dir guttut"),
    color: 'gold',
    text: tk("Kleine Dinge, die gutgetan haben, bekommen bewusst ihren Platz. Ressourcen statt Defizite."),
  },
];

export const PRINCIPLES: { icon: IconName; text: string }[] = [
  { icon: 'lock-closed-outline', text: tk("Deine Daten bleiben auf deinem Gerät. Kein Konto, keine Werbung.") },
  { icon: 'leaf-outline', text: tk("Alles ist freiwillig – auch ein einzelner Eintrag am Tag hilft.") },
  { icon: 'medkit-outline', text: tk("Gutgetan unterstützt die Selbstbeobachtung und ersetzt keine ärztliche Beratung.") },
];

export const ABOUT_ME = {
  name: 'Mirko Niederprüm',
  initials: 'MN',
  title: tk("Zertifizierter Gesundheitscoach & zertifizierter Ernährungsberater"),
  paragraphs: [
    tk("Ich begleite Menschen dabei, ihre persönlichen Ressourcen zu entdecken, eigene Ziele zu entwickeln und ihre Gesundheitskompetenz zu stärken."),
    tk("Mit Gutgetan möchte ich einen einfachen, freundlichen Begleiter für den Alltag anbieten – realistisch, alltagstauglich und in kleinen Schritten."),
  ],
  values: [tk("Wissen statt Mythen"), tk("Begleitung statt Bevormundung"), tk("Lebensqualität statt Leistungsdruck")],
};

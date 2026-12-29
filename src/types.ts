import type { HealthDay } from './health/types';
import { tk } from './i18n';
export type Meal = 'fruehstueck' | 'mittag' | 'nachmittag' | 'abend' | 'snack';

export const MEALS: { key: Meal; label: string }[] = [
  { key: 'fruehstueck', label: tk("Frühstück") },
  { key: 'mittag', label: tk("Mittagessen") },
  { key: 'nachmittag', label: tk("Nachmittag") },
  { key: 'abend', label: tk("Abendessen") },
  { key: 'snack', label: tk("Snacks") },
];

/** speise = Essen, getraenk = Getränk, beides = z. B. Milch */
export type FoodKind = 'speise' | 'getraenk' | 'beides';

/** Nährwerte pro 100 g bzw. 100 ml */
export interface Food {
  id: string;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** übliche Portion in g/ml (optional) */
  portion?: number;
  portionLabel?: string;
  custom?: boolean;
  barcode?: string;
  kind?: FoodKind; // Standard: speise
  group?: string;
  /** Mahlzeiten, bei denen das Lebensmittel vorgeschlagen wird */
  meals?: Meal[];
  brand?: string;
}

export interface Entry {
  id: string;
  meal: Meal;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** bei Getränken: Menge in ml, zählt zur Trinkmenge */
  drinkMl?: number;
  /** Anzeige der Menge, z. B. „2 Scheiben“ */
  amountLabel?: string;
  createdAt: number;
}

export type Sex = 'm' | 'w' | 'd';
export type Activity = 1.2 | 1.375 | 1.55 | 1.725;
export type GoalMode = 'halten' | 'reduzieren' | 'aufbauen';

export interface DrinkReminder {
  enabled: boolean;
  /** erste Erinnerung (volle Stunde) */
  from: number;
  /** letzte mögliche Erinnerung (volle Stunde) */
  to: number;
  /** Abstand in Minuten */
  every: number;
}

/** Pausen-Timer für eine Tätigkeit, bewusst gestartet (Zeiten in Millisekunden). */
export interface PauseTimer {
  /** Tätigkeit, z. B. 'bildschirm' */
  activity: string;
  /** Abstand in Minuten */
  every: number;
  start: number;
  until: number;
}

export interface EveningReminder {
  enabled: boolean;
  /** Tageszusammenfassung in der Abend-Erinnerung zeigen */
  summary?: boolean;
  /** Uhrzeit (volle Stunde) */
  hour: number;
}

export interface Plan {
  id: string;
  text: string;
  createdAt: number;
}

export interface Profile {
  age?: number;
  sex?: Sex;
  heightCm?: number;
  weightKg?: number;
  activity: Activity;
  goalMode: GoalMode;
  /** manuell gesetztes Ziel, überschreibt die Berechnung */
  manualGoal?: number;
  /** Trinkziel in ml */
  waterGoal?: number;
  /** Darstellung: System, hell oder dunkel */
  themeMode?: 'system' | 'light' | 'dark';
  /** Willkommensseite schon gesehen */
  welcomeSeen?: boolean;
  /** Gesundheitsdaten vom Handy einlesen */
  healthEnabled?: boolean;
  /** Trink-Erinnerung als Benachrichtigung */
  drinkReminder?: DrinkReminder;
  /** sanfte Abend-Erinnerung zum Check-in */
  eveningReminder?: EveningReminder;
  /** kleine, selbst gewählte Vorhaben */
  plans?: Plan[];
  /** letzter Tag, an dem die App geöffnet wurde (YYYY-MM-DD) */
  lastOpen?: string;
  /** Wochenrückblick dieser Woche schon geschlossen (Montag als YYYY-MM-DD) */
  weekReviewSeen?: string;
  /** Schriftgröße: 1 normal, 1.15 groß, 1.3 sehr groß */
  fontScale?: 1 | 1.15 | 1.3;
  /** Ruhiger Modus: keine Kalorienzahlen und -ziele anzeigen */
  quiet?: boolean;
  /** Sprache der App */
  language?: 'de' | 'en' | 'uk' | 'ru';
  /** gewählte Beobachtungs-Bausteine */
  modules?: ObsModule[];
  /** selbst angelegte Beschwerden (erscheinen zusätzlich zur festen Auswahl) */
  customSymptoms?: string[];
  /** anonyme Nutzungszählung der Web-Version ausgeschaltet */
  analyticsOff?: boolean;
  /** Erinnerung an bewusste Pausen */
  pauseReminder?: DrinkReminder;
  /** laufender Pausen-Timer für eine Tätigkeit */
  pauseTimer?: PauseTimer;
  /** Länge der Pause im Android-Widget in Minuten (Standard 15) */
  widgetPause?: number;
  /** tonlose Mitteilung am Ende der Widget-Pause, z. B. für die Smartwatch */
  widgetNotify?: boolean;
  /** Tag der letzten Datensicherung (YYYY-MM-DD) */
  lastBackup?: string;
  /** Sicherungs-Hinweis bis zu diesem Tag ausgeblendet (YYYY-MM-DD) */
  backupSnooze?: string;
  /** eigene Fragen fürs Arztgespräch */
  doctorQuestions?: string[];
}

/** Wählbare Bausteine unter „Meine Beobachtungen“ */
export type ObsModule = 'schlafzeiten' | 'pausen' | 'abendroutine' | 'koffein';

export const ROUTINE_OPTIONS = [
  tk("Tee"),
  tk("Warme Dusche / Bad"),
  tk("Muskelentspannung"),
  tk("Sanftes Dehnen / Yoga"),
  tk("Atemübung"),
  tk("Bildschirm früh aus"),
  tk("Lesen"),
  tk("Musik / Hörbuch"),
] as const;

export type Diary = Record<string, Entry[]>; // Schlüssel: YYYY-MM-DD

export type Level = 0 | 1 | 2; // gering / mittel / hoch

export const SYMPTOMS = [
  tk("Fatigue"),
  tk("Brain Fog"),
  tk("Schmerzen"),
  tk("Kopfschmerzen"),
  tk("Schwindel"),
  tk("Herzrasen"),
  tk('Kribbeln/Taubheit'),
  tk("Reizempfindlichkeit"),
  tk("Verdauung"),
] as const;

/** Ein Tipp im Android-Widget, mit Uhrzeit */
export interface WidgetEntry {
  id: string;
  at: number;
  kind: 'glas' | 'pause' | 'energie';
  /** nur bei Energie */
  value?: 'gut' | 'mittel' | 'wenig';
}

/** Tagesprotokoll für Trinkmenge, Energie und Befinden */
export interface DayLog {
  water?: number; // ml
  energy?: number; // 0–10
  mood?: number; // 1–5
  sleep?: number; // 1–5 (wie erholsam)
  strainPhysical?: Level;
  strainCognitive?: Level;
  strainEmotional?: Level;
  pem?: boolean; // Verschlechterung nach Belastung
  symptoms?: string[];
  /** ausdrücklich „keine Beschwerden“ angegeben */
  noSymptoms?: boolean;
  /** Freitext zu den Beschwerden, z. B. „Knie links, nach dem Einkaufen“ */
  symptomNote?: string;
  /** an diesem Tag erledigte Vorhaben (IDs) */
  plansDone?: string[];
  good?: string; // Was hat heute gutgetan?
  note?: string;
  /** Werte aus Apple Health / Health Connect (nur lesend übernommen) */
  health?: HealthDay;
  /** Baustein Schlafzeiten: letzte Nacht ins Bett (Minuten ab Mitternacht, z. B. 23:15 = 1395) */
  bedTime?: number;
  /** Baustein Schlafzeiten: heute aufgestanden (Minuten ab Mitternacht) */
  wakeTime?: number;
  /** Baustein Pausen: bewusste Pausen an diesem Tag */
  pauses?: number;
  /** Baustein Abendroutine: was am Abend dieses Tages gemacht wurde */
  routine?: string[];
  /** Besonderer Tag: akut krank, Krankenhaus … – hilft, niedrige Werte einzuordnen */
  special?: SpecialDay[];
  /** aus dem Android-Widget übernommene Einträge */
  widget?: WidgetEntry[];
  /** `energy` stammt aus dem Widget und wurde nicht in der App eingetragen */
  energyFromWidget?: boolean;
}

export type SpecialDay = 'akut' | 'klinik' | 'behandlung' | 'anderes';
export const SPECIAL_DAYS: { key: SpecialDay; label: string }[] = [
  { key: 'akut', label: tk("Akut krank (z. B. Infekt, Fieber)") },
  { key: 'klinik', label: tk("Im Krankenhaus") },
  { key: 'behandlung', label: tk("Arzttermin / Behandlung") },
  { key: 'anderes', label: tk("Anderes besonderes Ereignis") },
];

export type Logs = Record<string, DayLog>;

/** Vorlage zum schnellen Wieder-Eintragen (Favoriten, zuletzt gegessen). */
export type QuickItem = Omit<Entry, 'id' | 'meal' | 'createdAt'>;


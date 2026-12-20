// Platzhalter für die normale App: Die Demo (src/demo) wird hier NICHT mitgebaut.
export const DEMO_URL = '';
export const DEMO_SPEICHER = '';
export const demoSpeicher = undefined;
export type DemoRolle = 'gruender' | 'mitglied' | 'neu' | 'abgemeldet';
export function bereiteDemoVor() {}
export const demoFetch = (...a: Parameters<typeof fetch>) => fetch(...a);
export const demoRolle = (): DemoRolle => 'abgemeldet';
export function setzeDemoRolle(_r: DemoRolle) {}

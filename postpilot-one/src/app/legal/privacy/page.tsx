export const metadata = { title: "Datenschutzinformationen (Vorlage)" };

export default function Privacy() {
  return (
    <>
      <h1>Datenschutzinformationen für PostPilot One</h1>
      <h2>1. Verantwortliche Stelle</h2>
      <p>[Name, Anschrift, E-Mail]. [Ggf. Datenschutzbeauftragte/r]</p>
      <h2>2. Welche Daten wir verarbeiten</h2>
      <ul>
        <li>Kontodaten: E-Mail-Adresse, Name, Passwort (nur als sicherer Hash gespeichert), Spracheinstellung.</li>
        <li>Inhalte: Projekte, Texte, Medien (Videos, Bilder, Audio, Dokumente), Content-Gedächtnis, Entwürfe.</li>
        <li>Plattformverbindungen: Zugangstoken der verbundenen Dienste (verschlüsselt, AES-256-GCM), Kontoname, Kontokennung.</li>
        <li>Technische Daten: Sitzungs-Cookie (erforderlich für die Anmeldung), Sicherheitsprotokoll (Anmeldungen, Verbindungen – ohne Inhalte).</li>
      </ul>
      <h2>3. Zwecke und Rechtsgrundlagen</h2>
      <ul>
        <li>Bereitstellung der App und Veröffentlichung auf deinen Wunsch: Art. 6 Abs. 1 lit. b DSGVO.</li>
        <li>KI-gestützte Texterstellung und Medienanalyse nur mit Einwilligung: Art. 6 Abs. 1 lit. a DSGVO. Widerruf jederzeit in den Einstellungen.</li>
        <li>Sicherheit (Missbrauchsschutz, Protokollierung): Art. 6 Abs. 1 lit. f DSGVO.</li>
      </ul>
      <h2>4. Empfänger</h2>
      <ul>
        <li>Hosting-Anbieter: [Anbieter, Sitz, Auftragsverarbeitungsvertrag].</li>
        <li>KI-Anbieter (nur mit Einwilligung): Anthropic PBC, USA – [Rechtsgrundlage für Drittlandübermittlung, z. B. EU-US Data Privacy Framework/Standardvertragsklauseln prüfen].</li>
        <li>Soziale Netzwerke, die du verbindest (z. B. Google/YouTube, Pinterest): Übermittlung der zur Veröffentlichung ausgewählten Inhalte. Es gelten zusätzlich deren Datenschutzbestimmungen.</li>
      </ul>
      <h2>5. Speicherdauer</h2>
      <p>Daten werden gespeichert, solange dein Konto besteht. Bei Kontolöschung werden alle Inhalte, Medien und Token gelöscht. [Fristen für Backups und Protokolle ergänzen.]</p>
      <h2>6. Keine Nutzung zum Modelltraining</h2>
      <p>Deine Inhalte werden nicht zum allgemeinen Training von KI-Modellen verwendet. [Angaben des KI-Anbieters zur Datennutzung prüfen und verlinken.]</p>
      <h2>7. Deine Rechte</h2>
      <p>Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit (Export in den Einstellungen), Widerspruch, Widerruf von Einwilligungen sowie Beschwerde bei einer Aufsichtsbehörde.</p>
      <h2>8. Cookies</h2>
      <p>Es wird nur ein technisch notwendiges Sitzungs-Cookie verwendet. Kein Tracking, keine Werbe-Cookies.</p>
    </>
  );
}

export const metadata = { title: "Impressum (Vorlage)" };

export default function Imprint() {
  return (
    <>
      <h1>Impressum</h1>
      <p>Angaben gemäß § 5 Digitale-Dienste-Gesetz (DDG)</p>
      <p>[Name bzw. Firma]<br />[Straße Hausnummer]<br />[PLZ Ort]</p>
      <h2>Kontakt</h2>
      <p>E-Mail: [E-Mail-Adresse]<br />Telefon: [optional]</p>
      <h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
      <p>[Name, Anschrift]</p>
      <h2>Umsatzsteuer-ID / Register</h2>
      <p>[falls vorhanden]</p>
      <h2>Verbraucherstreitbeilegung</h2>
      <p>[Angabe, ob Bereitschaft/Verpflichtung zur Teilnahme an Streitbeilegungsverfahren besteht – rechtlich prüfen]</p>
    </>
  );
}

export const metadata = { title: "Kooperationen" };

export default function PartnersPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="page-title">Kooperationen</h1>
      <div className="card space-y-3">
        <span className="badge badge-grey">Geplant für Phase 2</span>
        <p>Der Kooperationsmanager verwaltet Sponsorings, Produkttests und Firmenkooperationen: Unternehmen, Ansprechpartner, vereinbarte Beiträge, Fristen, Vergütung, Affiliate-Links, Rabattcodes, Nutzungsrechte, Freigaben und offene Zahlungen – inklusive optionalem PDF-Bericht.</p>
        <p className="text-muted">Bis dahin: Kooperationspartner und Affiliate-Links im jeweiligen Projekt hinterlegen. Der Content-Check prüft Beiträge mit diesen Links bereits auf eine Werbekennzeichnung.</p>
      </div>
    </div>
  );
}

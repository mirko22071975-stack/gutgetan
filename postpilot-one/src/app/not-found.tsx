import Link from "next/link";
export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-5 py-20 text-center">
      <h1 className="text-2xl font-bold">Nicht gefunden</h1>
      <p className="mt-2 text-muted">Diese Seite gibt es nicht oder sie gehört zu einem anderen Konto.</p>
      <Link href="/" className="btn btn-primary mt-6">Zur Übersicht</Link>
    </main>
  );
}

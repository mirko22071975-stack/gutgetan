import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-5 py-8">
      <Link href="/"><Logo /></Link>
      <div className="mt-4 rounded-xl bg-warn-bg p-3 text-sm font-semibold text-warn">VORLAGE – vor dem öffentlichen Betrieb fachlich/juristisch prüfen und vervollständigen. Platzhalter stehen in [eckigen Klammern].</div>
      <article className="prose-sm mt-6 space-y-4 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:ml-5 [&_ul]:list-disc">{children}</article>
    </main>
  );
}

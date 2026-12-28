import { Logo } from "@/components/Logo";
import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8 flex flex-col items-center gap-2 text-center">
        <Logo />
        <p className="text-muted">Einmal erstellen. Überall veröffentlichen.</p>
      </div>
      <div className="card">{children}</div>
      <p className="mt-6 text-center text-sm text-muted">
        <Link className="link" href="/legal/privacy">Datenschutz</Link> · <Link className="link" href="/legal/imprint">Impressum</Link>
      </p>
    </main>
  );
}

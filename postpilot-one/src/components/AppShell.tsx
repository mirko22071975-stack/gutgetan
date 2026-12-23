import Link from "next/link";
import { Logo } from "./Logo";
import { Icon } from "./Icon";
import { NavLink } from "./NavLink";
import { t, type Locale } from "@/lib/i18n";
import { logoutAction } from "@/app/actions/auth";

export const NAV = [
  { href: "/", icon: "home", key: "nav.dashboard" },
  { href: "/create", icon: "plus", key: "nav.create" },
  { href: "/calendar", icon: "calendar", key: "nav.calendar" },
  { href: "/projects", icon: "folder", key: "nav.projects" },
  { href: "/media", icon: "image", key: "nav.media" },
  { href: "/partners", icon: "handshake", key: "nav.partners" },
  { href: "/stats", icon: "chart", key: "nav.stats" },
  { href: "/settings", icon: "settings", key: "nav.settings" },
];

export function AppShell({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 btn">Zum Inhalt springen</a>
      {/* Seitenleiste (Desktop) */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-1 border-r border-border bg-surface p-4 lg:flex">
        <Link href="/" className="mb-6 px-2 pt-1"><Logo /></Link>
        <nav aria-label="Hauptnavigation" className="flex flex-col gap-1">
          {NAV.map((n) => <NavLink key={n.href} href={n.href} icon={n.icon} label={t(locale, n.key)} />)}
          <NavLink href="/content" icon="list" label={t(locale, "nav.content")} />
        </nav>
        <form action={logoutAction} className="mt-auto">
          <button className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 font-semibold text-muted hover:bg-surface-2"><Icon name="logout" />{t(locale, "nav.logout")}</button>
        </form>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        {/* Kopfzeile (Mobil) */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-surface/95 px-4 py-2.5 backdrop-blur lg:hidden">
          <Link href="/"><Logo /></Link>
          <Link href="/create?mode=quick" className="btn btn-primary btn-small"><Icon name="bolt" size={18} />Schnellmodus</Link>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 sm:px-6 lg:pb-10 lg:pt-8">{children}</main>

        {/* Untere Navigation (Mobil): vier Hauptbereiche + „Mehr“ */}
        <nav aria-label="Hauptnavigation mobil" className="fixed inset-x-0 bottom-0 z-30 flex items-stretch gap-1 border-t border-border bg-surface px-2 pb-[max(env(safe-area-inset-bottom),0.4rem)] pt-1 lg:hidden">
          {NAV.slice(0, 4).map((n) => <NavLink key={n.href} variant="bottom" href={n.href} icon={n.icon} label={t(locale, n.key)} />)}
          <details className="group relative flex flex-1">
            <summary className="flex min-h-14 flex-1 cursor-pointer list-none flex-col items-center justify-center gap-0.5 rounded-xl text-[0.7rem] font-semibold text-muted [&::-webkit-details-marker]:hidden">
              <Icon name="more" size={24} />{t(locale, "nav.more")}
            </summary>
            <div className="absolute bottom-16 right-0 w-60 rounded-2xl border border-border bg-surface p-2 shadow-xl">
              {[...NAV.slice(4), { href: "/content", icon: "list", key: "nav.content" }].map((n) => <NavLink key={n.href} variant="menu" href={n.href} icon={n.icon} label={t(locale, n.key)} />)}
              <form action={logoutAction}>
                <button className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 font-semibold text-muted hover:bg-surface-2"><Icon name="logout" />{t(locale, "nav.logout")}</button>
              </form>
            </div>
          </details>
        </nav>
      </div>
    </div>
  );
}

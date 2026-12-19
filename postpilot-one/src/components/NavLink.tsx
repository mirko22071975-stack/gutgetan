"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";

export function NavLink({ href, icon, label, variant = "side" }: { href: string; icon: string; label: string; variant?: "side" | "bottom" | "menu" }) {
  const path = usePathname();
  const active = href === "/" ? path === "/" : path.startsWith(href);
  if (variant === "bottom") {
    return (
      <Link href={href} aria-current={active ? "page" : undefined} className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[0.7rem] font-semibold ${active ? "text-accent" : "text-muted"}`}>
        <Icon name={icon} size={24} />
        {label}
      </Link>
    );
  }
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={`flex min-h-12 items-center gap-3 rounded-xl px-3 font-semibold ${active ? "bg-surface-2 text-accent" : "text-text hover:bg-surface-2"}`}>
      <Icon name={icon} />
      {label}
    </Link>
  );
}

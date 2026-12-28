"use client";
import { useActionState } from "react";
import Link from "next/link";
import type { FormState } from "@/app/actions/auth";

export function AuthForm({ mode, action }: { mode: "login" | "register"; action: (s: FormState, f: FormData) => Promise<FormState> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-4">
      {mode === "register" && (
        <div>
          <label className="label" htmlFor="name">Dein Name (für die Begrüßung)</label>
          <input id="name" name="name" className="input" autoComplete="name" />
        </div>
      )}
      <div>
        <label className="label" htmlFor="email">E-Mail-Adresse</label>
        <input id="email" name="email" type="email" required className="input" autoComplete="email" />
      </div>
      <div>
        <label className="label" htmlFor="password">Passwort</label>
        <input id="password" name="password" type="password" required minLength={mode === "register" ? 10 : 1} className="input" autoComplete={mode === "register" ? "new-password" : "current-password"} />
        {mode === "register" && <p className="hint">Mindestens 10 Zeichen. Ein Satz aus mehreren Wörtern ist gut merkbar und sicher.</p>}
      </div>
      {mode === "register" && (
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="privacy" required className="mt-1 size-5" />
          <span>Ich habe die <Link className="link" href="/legal/privacy" target="_blank">Datenschutzinformationen</Link> gelesen.</span>
        </label>
      )}
      {state?.error && <p role="alert" className="rounded-xl bg-bad-bg p-3 text-sm font-semibold text-bad">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Bitte warten …" : mode === "login" ? "Anmelden" : "Konto erstellen"}</button>
    </form>
  );
}

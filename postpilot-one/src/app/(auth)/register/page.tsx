import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { registerAction } from "@/app/actions/auth";
import { env } from "@/lib/env";

export const metadata = { title: "Registrieren" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="mb-5 text-xl font-bold">Konto erstellen</h1>
      {env.allowRegistration ? <AuthForm mode="register" action={registerAction} /> : <p>Die Registrierung ist derzeit geschlossen.</p>}
      <p className="mt-5 text-center text-sm">Schon registriert? <Link className="link" href="/login">Anmelden</Link></p>
    </>
  );
}

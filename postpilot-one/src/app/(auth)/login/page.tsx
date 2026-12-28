import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { loginAction } from "@/app/actions/auth";
import { currentUser } from "@/lib/auth";

export const metadata = { title: "Anmelden" };

export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  return (
    <>
      <h1 className="mb-5 text-xl font-bold">Anmelden</h1>
      <AuthForm mode="login" action={loginAction} />
      <p className="mt-5 text-center text-sm">Noch kein Konto? <Link className="link" href="/register">Jetzt registrieren</Link></p>
    </>
  );
}

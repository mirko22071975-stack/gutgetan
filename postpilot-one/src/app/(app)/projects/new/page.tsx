import { ProjectForm } from "@/components/ProjectForm";
import { createProjectAction } from "@/app/actions/projects";

export const metadata = { title: "Neues Projekt" };

export default async function NewProject({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {sp.welcome && (
        <div className="card border-accent">
          <h2 className="card-title">Willkommen bei PostPilot One!</h2>
          <p className="mt-1 text-muted">Lege zuerst ein Projekt an. Nur der Name ist Pflicht – alles andere kannst du später ergänzen.</p>
        </div>
      )}
      <h1 className="page-title">Neues Projekt</h1>
      <ProjectForm action={createProjectAction} submitLabel="Projekt anlegen" />
    </div>
  );
}

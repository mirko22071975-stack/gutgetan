/** Fehler einer Plattform-API, ohne Token in der Meldung. */
export class PlatformError extends Error {
  constructor(message: string, public status?: number, public retryable = false) {
    super(message);
  }
}

export async function readError(res: Response): Promise<string> {
  const text = await res.text().catch(() => "");
  try {
    const j = JSON.parse(text);
    return String(j.error?.message ?? j.message ?? j.error_description ?? j.error ?? text).slice(0, 300);
  } catch {
    return text.slice(0, 300) || res.statusText;
  }
}

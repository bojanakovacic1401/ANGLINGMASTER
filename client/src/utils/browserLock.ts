/** Browser-managed locks are released on tab closure; no unsafe expiring localStorage leases. */
export async function withBrowserLock<T>(name: string, work: () => Promise<T> | T): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks?.request) {
    throw new Error("Za ovu radnju otvori sajt preko HTTPS-a u ažuriranom pregledaču.");
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    return await navigator.locks.request(`angling-master:${name}`, { signal: controller.signal }, async () => {
      clearTimeout(timer);
      return work();
    });
  } catch (error) {
    if (controller.signal.aborted) throw new Error("Drugi tab još obrađuje zahtev. Sačekaj i pokušaj ponovo.");
    throw error;
  } finally { clearTimeout(timer); }
}

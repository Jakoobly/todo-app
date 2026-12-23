import { useEffect, useState } from 'react';

const checkInterval = 5 * 60_000;

async function isOutdated(): Promise<boolean> {
  try {
    const response = await fetch('/version.txt', { cache: 'no-store' });
    return response.ok && (await response.text()).trim() !== APP_VERSION;
  } catch {
    return false; // Without a connection there is nothing to update to.
  }
}

/** True once the server delivers a newer build than the one that is running. */
export function useNewVersion(): boolean {
  const [outdated, setOutdated] = useState(false);

  useEffect(() => {
    if (!import.meta.env.PROD || outdated) return;
    const check = async () => {
      if (document.visibilityState === 'visible' && (await isOutdated())) setOutdated(true);
    };
    void check();
    const timer = setInterval(check, checkInterval);
    // Installed apps stay open for days, so returning to the app is the most important moment.
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [outdated]);

  return outdated;
}

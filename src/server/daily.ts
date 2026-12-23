const day = 24 * 60 * 60_000;

/** Runs a job now and then every 24 hours. A failure is logged and does not stop the server. */
export function runDaily(job: () => void, logError: (errorId: string, error: Error) => void) {
  const run = () => {
    try {
      job();
    } catch (error) {
      logError('daily-job', error instanceof Error ? error : new Error(String(error)));
    }
  };
  run();
  setInterval(run, day).unref();
}

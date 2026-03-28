let startupPromise: Promise<void> | null = null;

export async function runMeetingStartupSingleFlight(
  task: () => Promise<void>
): Promise<void> {
  // Meeting shell remounts and rapid role/context changes can trigger startup
  // more than once. Keep one in-flight start across component instances.
  if (startupPromise) {
    return startupPromise;
  }

  startupPromise = (async () => {
    try {
      await task();
    } finally {
      startupPromise = null;
    }
  })();

  return startupPromise;
}

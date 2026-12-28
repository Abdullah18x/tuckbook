import { useCallback, useState } from 'react';

/** For changes made straight from a list. `run` says whether it worked, and `failed` is for the message. */
export function useAttempt() {
  const [failed, setFailed] = useState(false);
  const run = useCallback(async (action: () => Promise<unknown>) => {
    try {
      await action();
      setFailed(false);
      return true;
    } catch {
      setFailed(true);
      return false;
    }
  }, []);
  return { run, problem: failed ? 'That change could not be saved. Please try again.' : undefined };
}

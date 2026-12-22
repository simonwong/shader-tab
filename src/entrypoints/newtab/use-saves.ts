import { useCallback, useState } from 'react';
import { asError, type MessageError } from '../../i18n/core';

/**
 * Runs saves without blocking the UI. `busy` counts saves in flight (so an
 * early finisher does not clear it for a later one); `run` resolves false and
 * records the error when a save fails.
 */
export function useSaveQueue() {
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<MessageError>();
  const run = useCallback(async (task: () => Promise<void>) => {
    setBusy(count => count + 1);
    setError(undefined);
    try {
      await task();
      return true;
    } catch (cause) {
      setError(asError(cause, 'saveFailed'));
      return false;
    } finally {
      setBusy(count => count - 1);
    }
  }, []);
  return { busy: busy > 0, error, setError, run };
}

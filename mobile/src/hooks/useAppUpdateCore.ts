export interface AppUpdateCheckResult {
  isAvailable: boolean;
}

export interface AppUpdateFetchResult {
  isNew?: boolean;
}

export interface AppUpdateClient {
  checkForUpdateAsync: () => Promise<AppUpdateCheckResult>;
  fetchUpdateAsync: () => Promise<AppUpdateFetchResult>;
  reloadAsync: () => Promise<void>;
}

export type AppUpdateOutcome =
  | 'unsupported'
  | 'already-ready'
  | 'up-to-date'
  | 'downloaded'
  | 'error';

export interface CreateAppUpdateControllerDeps {
  isSupported: () => boolean;
  client: AppUpdateClient;
  onUpdateReady: (reload: () => Promise<void>) => void;
}

export function isAppUpdateSupported({
  isDev,
  platformOS,
  isEnabled,
}: {
  isDev: boolean;
  platformOS: string;
  isEnabled?: boolean;
}): boolean {
  if (isDev || platformOS === 'web' || isEnabled === false) {
    return false;
  }
  return true;
}

export function createAppUpdateController(deps: CreateAppUpdateControllerDeps) {
  let updateReady = false;
  let inFlight: Promise<AppUpdateOutcome> | null = null;

  const safeReload = async (): Promise<void> => {
    try {
      await deps.client.reloadAsync();
    } catch {
      // Ignore reload errors so user interaction never triggers an unhandled rejection.
    }
  };

  const runCheckAndFetch = async (): Promise<AppUpdateOutcome> => {
    try {
      const check = await deps.client.checkForUpdateAsync();
      if (!check.isAvailable) {
        return 'up-to-date';
      }

      const fetchResult = await deps.client.fetchUpdateAsync();
      if (fetchResult.isNew === false) {
        return 'up-to-date';
      }

      updateReady = true;
      deps.onUpdateReady(safeReload);
      return 'downloaded';
    } catch {
      return 'error';
    } finally {
      inFlight = null;
    }
  };

  return {
    checkAndFetch(): Promise<AppUpdateOutcome> {
      if (!deps.isSupported()) {
        return Promise.resolve('unsupported');
      }
      if (updateReady) {
        return Promise.resolve('already-ready');
      }
      if (inFlight !== null) {
        return inFlight;
      }

      inFlight = runCheckAndFetch();
      return inFlight;
    },
  };
}

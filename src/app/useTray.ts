import { useEffect } from 'react';
import { isCloud } from '../cloud/config';
import { flush as flushCloud } from '../cloud/sync';
import { flush } from '../db/client';
import { isTauri, onTray, quitApp } from '../lib/platform';

/**
 * The tray menu's Quit: whatever is pending is written first (to the account, or to the
 * file), then the app leaves (Rust leaves anyway after a moment if the page cannot
 * answer). Mounted once, in `App`.
 */
export function useTray(): void {
  useEffect(() => {
    if (!isTauri()) return;
    const off = onTray((id) => {
      if (id === 'quit') void (isCloud() ? flushCloud() : flush()).then(quitApp);
    });
    return () => void off.then((f) => f());
  }, []);
}

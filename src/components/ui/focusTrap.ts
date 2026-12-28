const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input:not([type=hidden]), select, [tabindex]:not([tabindex="-1"])';

/** Whether `container` is (or is inside) the dialog opened last, the one on top. */
export function onTop(container: HTMLElement): boolean {
  const dialogs = document.querySelectorAll('[role="dialog"]');
  const top = dialogs[dialogs.length - 1];
  return !top || top === container || top.contains(container);
}

/**
 * Keeps Tab inside a dialog while it is the one on top: from its last control to its first
 * and back, and into it from anywhere outside. For a sheet (`Panel`) and a meditation,
 * which covers the window: without it Tab walks out into the page underneath.
 *
 * Only the dialog opened last traps: a meditation can cover the window while something else
 * is open, and two traps would pull focus between them.
 */
export function trapTab(e: KeyboardEvent, container: HTMLElement): void {
  if (e.key !== 'Tab' || !onTop(container)) return;
  const focusable = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (n) => n.offsetParent !== null,
  );
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const at = document.activeElement;
  if (!at || !container.contains(at)) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  } else if (e.shiftKey && at === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && at === last) {
    e.preventDefault();
    first.focus();
  }
}

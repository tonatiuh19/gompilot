const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
/** Tab cycles inside a dialog instead of walking into the page behind it. */
export function trapTab(e: KeyboardEvent, panel: HTMLElement | null) {
  const all = panel?.querySelectorAll<HTMLElement>(FOCUSABLE);
  if (!panel || !all?.length) return;
  const [first, last] = [all[0], all[all.length - 1]];
  const at = document.activeElement;
  if (e.shiftKey ? at === first || !panel.contains(at) || at === panel : at === last || !panel.contains(at)) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}

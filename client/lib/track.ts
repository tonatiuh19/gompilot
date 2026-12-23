export function track(event: string, props: Record<string, unknown> = {}) {
  window.dispatchEvent(
    new CustomEvent("gompilot:track", { detail: { event, ...props } }),
  );
}

/**
 * Asks before something that cannot be undone. The preview (an artifact in a
 * sandboxed frame) cannot show the browser's dialog, so there it goes ahead.
 */
export function ask(question: string): boolean {
  if (import.meta.env.MODE === 'demo') return true;
  return window.confirm(question);
}

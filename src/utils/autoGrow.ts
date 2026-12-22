/**
 * Fits a textarea to its text. Measuring means collapsing it for a moment, which can pull
 * the page up when the field is near the bottom, so the scroll position is put back.
 */
export function fitTextareaHeight(element: HTMLTextAreaElement, minHeight: number): void {
  const { scrollY } = window;
  element.style.height = 'auto';
  element.style.height = `${Math.max(minHeight, element.scrollHeight)}px`;
  if (window.scrollY !== scrollY) window.scrollTo({ top: scrollY, behavior: 'auto' });
}

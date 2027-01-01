export function scrollBehavior(): ScrollBehavior {
  return matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "instant"
    : "smooth";
}

// The header collapses and the editor resizes as the results appear.
export async function afterLayout(target: HTMLElement) {
  const notebook = target.closest("main") ?? target;
  const transitions = notebook
    .getAnimations({ subtree: true })
    .filter((animation) => animation instanceof CSSTransition);
  await Promise.allSettled(transitions.map((animation) => animation.finished));
  return document.activeElement === target;
}

// Textareas have no DOM range for their selected text. Measure the same
// wrapping at the field's inner width, including any scrollbar gutter.
function selectionTop(field: HTMLTextAreaElement) {
  const mirror = document.createElement("div");
  const marker = document.createElement("span");
  const style = getComputedStyle(field);
  mirror.className = field.className;
  Object.assign(mirror.style, {
    position: "fixed",
    visibility: "hidden",
    inset: "0 auto auto 0",
    width: field.clientWidth + "px",
    height: "auto",
    whiteSpace: style.whiteSpace,
    overflowWrap: style.overflowWrap,
  });
  const { value, selectionStart, selectionEnd } = field;
  marker.textContent = value.slice(selectionStart, selectionEnd);
  mirror.append(
    value.slice(0, selectionStart),
    marker,
    value.slice(selectionEnd),
  );
  field.after(mirror);
  const { top, height } = marker.getBoundingClientRect();
  const offset = top - mirror.getBoundingClientRect().top;
  mirror.remove();
  // Keep the first line readable even for excerpts taller than the editor.
  return offset - Math.max(12, (field.clientHeight - height) / 2);
}

export async function highlightQuote(
  field: HTMLTextAreaElement,
  quote: string,
  position?: number,
) {
  const start = position ?? field.value.indexOf(quote);
  if (start < 0 || !field.value.startsWith(quote, start)) return;
  field.focus({ preventScroll: true });
  field.setSelectionRange(start, start + quote.length);
  if (!(await afterLayout(field)) || field.selectionStart !== start) return;
  field.scrollTop = selectionTop(field);
  field.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
}

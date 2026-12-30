// What a screen or a section shows when it has nothing: one heading and one message, in the middle (styles.css).
export function emptyState(heading: string, message: string) {
  const box = document.createElement("div");
  box.className = "empty-state";
  const h = document.createElement("b"), p = document.createElement("p");
  h.textContent = heading;
  p.textContent = message;
  box.append(h, p);
  return box;
}

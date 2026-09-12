const MODAL_CLOSE_DURATION_MS = 180;

export function closeModalAnimated(target: Element, onClose?: () => void) {
  if (!onClose) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    onClose();
    return;
  }
  const modal = target.closest<HTMLElement>('[aria-modal="true"][role="dialog"]');
  if (!modal || modal.dataset.closing === "true") return;

  modal.dataset.closing = "true";
  modal.classList.add("app-modal-closing");
  window.setTimeout(onClose, MODAL_CLOSE_DURATION_MS);
}

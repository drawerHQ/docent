function isHidden(el: Element): boolean {
  return el.hasAttribute("hidden") || el.getAttribute("aria-hidden") === "true";
}

function isComboboxPopup(el: Element): boolean {
  const id = el.id;
  if (!id || isHidden(el)) return false;
  const owners = el.ownerDocument.querySelectorAll(
    '[role="combobox"][aria-expanded="true"]',
  );
  for (const owner of owners) {
    const controls = owner.getAttribute("aria-controls");
    if (!controls) continue;
    if (controls.split(/\s+/).includes(id)) return true;
  }
  return false;
}

function ownsEscape(el: Element): boolean {
  if (isHidden(el)) return false;
  const role = el.getAttribute("role");
  if (role === "menu" || role === "listbox") return true;
  if (el instanceof HTMLDialogElement && el.matches(":modal")) return true;
  if (
    (role === "dialog" || role === "alertdialog") &&
    el.getAttribute("aria-modal") === "true"
  ) {
    return true;
  }
  return isComboboxPopup(el);
}

/**
 * True when focus is inside an open menu, listbox, combobox popup, or modal
 * dialog that is not docent's own UI. Docent roots are skipped so a scope
 * index inside an app dialog still counts as the dialog.
 */
export function focusOwnsEscape(node: Element | null): boolean {
  let current: Element | null = node;
  while (current) {
    if (current.hasAttribute("data-docent-ui")) {
      current = current.parentElement;
      continue;
    }
    if (ownsEscape(current)) return true;
    current = current.parentElement;
  }
  return false;
}

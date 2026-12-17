import type { JlButton } from '@syware/jlib';

// The dock's and the panes' jl-buttons slot their icon, to give it their own size: their text is slotted too, in a
// `.name` span, shown, or read only where the button shows its icon alone.

/** Writes a button's slotted name. */
export const nameButton = (button: JlButton, name: string): void => {
  const text = button.querySelector('.name');
  if (!text) {
    return;
  }
  text.textContent = name;
};

/** The name of a button that shows, or may show, its icon alone: read by screen readers, and its tooltip. */
export const nameIconButton = (button: JlButton, name: string): void => {
  nameButton(button, name);
  button.hint.set(name);
};

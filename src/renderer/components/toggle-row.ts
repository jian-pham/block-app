import { el } from '../dom.ts';

/** A labelled row with a control on the right (a checkbox or a select). */
export function toggleRow(control: HTMLElement): {
  element: HTMLLabelElement;
  setText(title: string, note?: string): void;
} {
  const title = el('strong');
  const note = el('small');
  return {
    element: el('label', { className: 'switch-row' }, [el('span', {}, [title, note]), control]),
    setText(titleText, noteText = '') {
      title.textContent = titleText;
      note.textContent = noteText;
      note.hidden = noteText === '';
    },
  };
}

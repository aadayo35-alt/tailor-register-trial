// App ke theme wale popup: window.alert / confirm / prompt ki jagah.
import { tr } from './lang';

function open(message, { cancel = false, input = false } = {}) {
  return new Promise((resolve) => {
    const make = (tag, className, text) => {
      const el = document.createElement(tag);
      el.className = className;
      if (text) el.textContent = text;
      return el;
    };
    const back = make('div', 'dlg-back');
    const box = make('div', 'dlg-box');
    box.setAttribute('role', 'dialog');
    box.appendChild(make('p', 'dlg-text', message));
    const field = input ? box.appendChild(make('input', 'dlg-input')) : null;
    const row = box.appendChild(make('div', 'dlg-row'));
    const close = (ok) => {
      back.remove();
      if (input) resolve(ok ? field.value : null);
      else resolve(ok);
    };
    const button = (text, className, ok) => {
      const b = row.appendChild(make('button', className, text));
      b.type = 'button';
      b.onclick = () => close(ok);
    };
    if (cancel) button(tr('Cancel'), 'dlg-no', false);
    button(tr('OK'), 'dlg-yes', true);
    back.appendChild(box);
    document.body.appendChild(back);
    field?.focus();
  });
}

export const showAlert = (message) => open(message);
export const askConfirm = (message) => open(message, { cancel: true });
export const askText = (message) => open(message, { cancel: true, input: true });

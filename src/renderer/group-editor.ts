import type { GroupEditorApi } from '../shared/types';

declare global {
  interface Window {
    groupEditor: GroupEditorApi;
  }
}

const api = window.groupEditor;
const input = document.querySelector('input')!;
const error = document.getElementById('error')!;
const save = document.getElementById('save') as HTMLButtonElement;

function changed(): void {
  document.getElementById('count')!.textContent = `${input.value.trim().length} / 100`;
  input.removeAttribute('aria-invalid');
  error.textContent = '';
}

api.onOpen((name) => {
  document.title = document.querySelector('h1')!.textContent = name === null ? 'Create New Group' : 'Rename Group';
  save.textContent = name === null ? 'Create' : 'Save';
  input.value = name ?? '';
  changed();
  input.focus();
  input.select();
});
api.onError((message) => {
  error.textContent = message;
  input.setAttribute('aria-invalid', 'true');
  save.disabled = false;
  input.focus();
});
input.addEventListener('input', changed);
document.querySelector('form')!.addEventListener('submit', (event) => {
  event.preventDefault();
  if (save.disabled) return;
  save.disabled = true;
  api.submit(input.value);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !event.isComposing) api.cancel();
});
for (const id of ['cancel', 'close']) document.getElementById(id)!.addEventListener('click', () => api.cancel());

// key-preload.cjs — the preload of the window a source's key is entered in (key.ts): it names the field by the
// setting's name, and hands what is typed to the development start once (its one message), emptying the field.
// Cancel closes the window, which keeps nothing.
const { ipcRenderer } = require('electron');

window.addEventListener('DOMContentLoaded', () => {
  const asked = new URLSearchParams(location.search);
  const form = document.querySelector('form');
  const field = document.getElementById('key');
  document.querySelector('label').textContent = asked.get('label') || 'Key';
  document.title = asked.get('title') || '';
  document.getElementById('cancel').addEventListener('click', () => window.close());
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const key = field.value.trim();
    field.value = '';
    if (key) ipcRenderer.send('shiori-develop:key', key);
  });
});

'use strict';

const root = document.documentElement;
const modeButton = document.querySelector('.mode');
const panel = document.querySelector('.access-panel');
const sizes = [...panel.querySelectorAll('[data-scale]')];
let mode = false;
let scale = '1';

try {
  mode = localStorage.getItem('forest-access') === 'true';
  const saved = localStorage.getItem('forest-size');
  if (sizes.some(button => button.dataset.scale === saved)) scale = saved;
} catch {
  // Preferences still work for the current page when storage is unavailable.
}

function render() {
  root.classList.toggle('accessible', mode);
  root.style.setProperty('--scale', scale);
  modeButton.setAttribute('aria-pressed', String(mode));
  modeButton.querySelector('.mode-label').textContent = mode ? 'Стандартная версия' : 'Версия для слабовидящих';
  panel.hidden = !mode;
  sizes.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.scale === scale)));
  try {
    localStorage.setItem('forest-access', String(mode));
    localStorage.setItem('forest-size', scale);
  } catch {
    // Leave the current view usable without storage.
  }
}

modeButton.hidden = false;
modeButton.addEventListener('click', () => { mode = !mode; render(); });
sizes.forEach(button => button.addEventListener('click', () => { scale = button.dataset.scale; render(); }));
render();


import { api } from './api.js';
import { initNav } from './nav.js';
import { currentUser, showFieldErrors, toast } from './ui.js';

initNav();
const form = document.querySelector('form[data-mode]');
const mode = form.dataset.mode;
const alertBox = document.getElementById('alert');

if (await currentUser()) location.replace('/');

function safeNext() {
  const n = new URLSearchParams(location.search).get('next');
  return n && n.startsWith('/') && !n.startsWith('//') ? n : '/'; // blocks open redirects
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  alertBox.hidden = true;
  const body = Object.fromEntries(new FormData(form));
  if (mode === 'register' && body.password !== body.confirm) {
    alertBox.textContent = 'Passwords do not match';
    alertBox.hidden = false;
    return;
  }
  delete body.confirm;
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    await api.post(`/auth/${mode}`, body);
    toast(mode === 'login' ? 'Welcome back!' : 'Account created', 'success');
    location.href = safeNext();
  } catch (err) {
    showFieldErrors(form, err);
    alertBox.textContent = err.message;
    alertBox.hidden = false;
    btn.disabled = false;
  }
});

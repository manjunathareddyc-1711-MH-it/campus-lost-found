import { api } from './api.js';

export const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const fmtDate = (d) =>
  new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

export function toast(message, type = 'info') {
  let box = document.querySelector('.toasts');
  if (!box) {
    box = document.createElement('div');
    box.className = 'toasts';
    box.setAttribute('role', 'status');
    document.body.append(box);
  }
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = message;
  box.append(t);
  setTimeout(() => t.remove(), 3800);
}

let userCache;
export async function currentUser(force = false) {
  if (userCache !== undefined && !force) return userCache;
  try {
    userCache = (await api.get('/auth/me')).user;
  } catch {
    userCache = null;
  }
  return userCache;
}

/** Client-side route guard (the server still enforces everything). */
export async function requireLogin(role) {
  const user = await currentUser();
  if (!user) {
    location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search);
    return null;
  }
  if (role && user.role !== role) {
    location.href = '/';
    return null;
  }
  return user;
}

let metaCache;
export const getMeta = async () => (metaCache ??= await api.get('/meta'));

export function fillSelect(select, values, placeholder) {
  select.innerHTML =
    (placeholder ? `<option value="">${esc(placeholder)}</option>` : '') +
    values.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
}

export const statusBadge = (s) => `<span class="badge ${esc(s)}">${esc(s)}</span>`;
export const typeBadge = (t) => `<span class="badge ${esc(t)}">${esc(t)}</span>`;

export function itemCard(i) {
  const img = i.image
    ? `<img src="/uploads/${esc(i.image)}" alt="${esc(i.title)}" loading="lazy">`
    : `<div class="ph" aria-hidden="true">${i.type === 'lost' ? '🔍' : '📦'}</div>`;
  const where = i.building && i.building !== 'Other' ? ` · ${esc(i.building)}` : '';
  return `<article class="card item">
    <a class="thumb" href="/item.html?id=${i._id}" tabindex="-1" aria-hidden="true">${img}</a>
    <div class="body">
      <div class="row">${typeBadge(i.type)}${statusBadge(i.status)}</div>
      <h3><a href="/item.html?id=${i._id}">${esc(i.title)}</a></h3>
      <p class="muted small">📍 ${esc(i.location)}${where}</p>
      <p class="muted small">📅 ${fmtDate(i.date)} · ${esc(i.category)}</p>
    </div></article>`;
}

export function debounce(fn, ms = 350) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

export function showFieldErrors(form, err) {
  form.querySelectorAll('.err').forEach((e) => (e.textContent = ''));
  for (const d of err.details || []) {
    const slot = form.querySelector(`[data-err="${d.field}"]`);
    if (slot) slot.textContent = d.message;
  }
}

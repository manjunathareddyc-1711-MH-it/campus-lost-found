import { api } from './api.js';
import { initNav } from './nav.js';
import { getMeta, fillSelect, itemCard, debounce, esc } from './ui.js';

initNav();
const form = document.getElementById('filters');
const grid = document.getElementById('results');
const pager = document.getElementById('pager');
const count = document.getElementById('count');
let page = 1;

async function load() {
  const params = new URLSearchParams();
  new FormData(form).forEach((v, k) => v && params.set(k, v));
  params.set('page', page);
  params.set('limit', 9);
  grid.setAttribute('aria-busy', 'true');
  try {
    const { items, total, pages } = await api.get('/items?' + params);
    count.textContent = `${total} item${total === 1 ? '' : 's'} found`;
    grid.innerHTML = items.length
      ? items.map(itemCard).join('')
      : '<p class="muted">No items match your search. Try clearing some filters.</p>';
    pager.innerHTML =
      pages > 1
        ? `<button class="btn ghost sm" data-go="${page - 1}" ${page === 1 ? 'disabled' : ''}>← Prev</button>
           <span class="muted">Page ${page} of ${pages}</span>
           <button class="btn ghost sm" data-go="${page + 1}" ${page === pages ? 'disabled' : ''}>Next →</button>`
        : '';
  } catch (e) {
    grid.innerHTML = `<p class="alert error">${esc(e.message)}</p>`;
  } finally {
    grid.removeAttribute('aria-busy');
  }
}

const reload = () => {
  page = 1;
  load();
};

form.addEventListener('submit', (e) => {
  e.preventDefault();
  reload();
});
form.addEventListener('change', reload);
form.q.addEventListener('input', debounce(reload));
form.location.addEventListener('input', debounce(reload));
form.addEventListener('reset', () => setTimeout(reload));
pager.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (!go) return;
  page = Number(go.dataset.go);
  load();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

const meta = await getMeta();
fillSelect(form.category, meta.categories, 'All categories');
fillSelect(form.building, meta.buildings, 'All buildings');
const preset = new URLSearchParams(location.search).get('type');
if (preset) form.type.value = preset;
load();

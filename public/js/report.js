import { api } from './api.js';
import { initNav } from './nav.js';
import { requireLogin, getMeta, fillSelect, showFieldErrors, toast, debounce, esc, itemCard } from './ui.js';

initNav();
if (!(await requireLogin())) throw new Error('redirecting');

const form = document.getElementById('report-form');
const alertBox = document.getElementById('alert');
const dupeBox = document.getElementById('dupes');
const editId = new URLSearchParams(location.search).get('edit');

const meta = await getMeta();
fillSelect(form.category, meta.categories, 'Choose…');
fillSelect(form.building, meta.buildings);
form.date.max = new Date().toISOString().slice(0, 10);
form.date.value ||= form.date.max;

/* image preview + client-side size/type check */
form.image.addEventListener('change', () => {
  const file = form.image.files[0];
  const prev = document.getElementById('preview');
  prev.innerHTML = '';
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
    toast('Image must be JPG/PNG/WEBP and at most 2 MB', 'error');
    form.image.value = '';
    return;
  }
  const img = document.createElement('img');
  img.src = URL.createObjectURL(file);
  img.alt = 'Selected image preview';
  img.style.maxHeight = '160px';
  prev.append(img);
});

/* CUSTOM FEATURE: duplicate / possible-match alerts */
const checkDupes = debounce(async () => {
  if (editId || form.title.value.trim().length < 3 || !form.category.value) return (dupeBox.innerHTML = '');
  const type = form.type.value;
  const qs = new URLSearchParams({ type, category: form.category.value, title: form.title.value.trim() });
  try {
    const { matches } = await api.get('/items/duplicates?' + qs);
    dupeBox.innerHTML = matches.length
      ? `<div class="alert warn"><strong>Similar listings already exist</strong> – check before posting:
         <ul class="dupes">${matches
           .map(
             (m) => `<li><span>${m.kind === 'possible-match' ? '🔗 Possible match' : '⚠️ Possible duplicate'}:
             <a href="/item.html?id=${m._id}" target="_blank" rel="noopener">${esc(m.title)}</a>
             <span class="muted small">(${esc(m.type)} · ${esc(m.location)})</span></span></li>`
           )
           .join('')}</ul></div>`
      : '';
  } catch {
    dupeBox.innerHTML = '';
  }
});
['title', 'category'].forEach((n) => form[n].addEventListener('input', checkDupes));
form.type.forEach?.((r) => r.addEventListener('change', checkDupes));

/* edit mode: prefill */
if (editId) {
  document.getElementById('page-title').textContent = 'Edit listing';
  document.getElementById('submit-btn').textContent = 'Save changes';
  try {
    const { item } = await api.get('/items/' + editId);
    for (const k of ['title', 'category', 'description', 'location', 'building']) form[k].value = item[k] ?? '';
    form.date.value = item.date.slice(0, 10);
    form.type.value = item.type;
  } catch (e) {
    alertBox.textContent = e.message;
    alertBox.hidden = false;
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  alertBox.hidden = true;
  showFieldErrors(form, {});
  if (!form.checkValidity()) return form.reportValidity();
  const fd = new FormData(form);
  if (!form.image.files[0]) fd.delete('image');
  const btn = document.getElementById('submit-btn');
  btn.disabled = true;
  try {
    const { item } = editId ? await api.putForm('/items/' + editId, fd) : await api.postForm('/items', fd);
    toast(editId ? 'Listing updated' : 'Report submitted', 'success');
    location.href = '/item.html?id=' + item._id;
  } catch (err) {
    showFieldErrors(form, err);
    alertBox.textContent = err.message;
    alertBox.hidden = false;
    btn.disabled = false;
  }
});
void itemCard;

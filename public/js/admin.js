import { api } from './api.js';
import { initNav } from './nav.js';
import { requireLogin, esc, fmtDate, toast, statusBadge, typeBadge } from './ui.js';

initNav();
const me = await requireLogin('admin');
if (!me) throw new Error('redirecting');

const view = document.getElementById('view');
const tabs = document.querySelectorAll('[role=tab]');

/* ---------- statistics + charts (Chart.js loaded from CDN) ---------- */
async function loadStats() {
  const s = await api.get('/admin/stats');
  document.getElementById('stats').innerHTML = [
    ['Total items', s.items], ['Lost', s.byType.lost || 0], ['Found', s.byType.found || 0],
    ['Resolved', s.byStatus.resolved || 0], ['Pending claims', s.claimsByStatus.pending || 0],
    ['Users', s.users], ['Recovery rate', s.recoveryRate + '%'],
  ].map(([k, v]) => `<div class="card stat"><span class="muted small">${k}</span><b>${v}</b></div>`).join('');

  if (typeof Chart === 'undefined') return;
  const days = [...Array(14)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    return d.toISOString().slice(0, 10);
  });
  new Chart(document.getElementById('c-status'), {
    type: 'doughnut',
    data: { labels: Object.keys(s.byStatus), datasets: [{ data: Object.values(s.byStatus), backgroundColor: ['#6366f1', '#f59e0b', '#10b981'] }] },
    options: { plugins: { title: { display: true, text: 'Items by status' } } },
  });
  new Chart(document.getElementById('c-cat'), {
    type: 'bar',
    data: { labels: Object.keys(s.byCategory), datasets: [{ label: 'Items', data: Object.values(s.byCategory), backgroundColor: '#818cf8' }] },
    options: { plugins: { title: { display: true, text: 'Items by category' }, legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
  });
  new Chart(document.getElementById('c-day'), {
    type: 'line',
    data: { labels: days.map((d) => d.slice(5)), datasets: [{ label: 'Reports', data: days.map((d) => s.perDay[d] || 0), borderColor: '#4f46e5', tension: 0.3 }] },
    options: { plugins: { title: { display: true, text: 'Reports – last 14 days' }, legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
  });
}

/* ---------- management tables ---------- */
const loaders = {
  async items() {
    const { items } = await api.get('/items?status=all&limit=50&sort=newest');
    return `<div class="table-wrap"><table><thead><tr><th>Item</th><th>Type</th><th>Reporter</th><th>Date</th><th>Status</th><th></th></tr></thead><tbody>
      ${items.map((i) => `<tr data-id="${i._id}"><td><a href="/item.html?id=${i._id}">${esc(i.title)}</a></td>
        <td>${typeBadge(i.type)}</td><td>${esc(i.reporter?.name ?? '')}</td><td>${fmtDate(i.date)}</td>
        <td><select aria-label="Status" data-status>${['open', 'claimed', 'resolved'].map((s) => `<option ${s === i.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
        <td><button class="btn danger sm" data-del>Delete</button></td></tr>`).join('')}</tbody></table></div>`;
  },
  async claims() {
    const { claims } = await api.get('/admin/claims');
    return `<div class="table-wrap"><table><thead><tr><th>Item</th><th>Claimant</th><th>Message</th><th>Status</th><th></th></tr></thead><tbody>
      ${claims.map((c) => `<tr data-id="${c._id}"><td>${esc(c.item?.title ?? '—')}</td><td>${esc(c.claimant?.name ?? '')}</td>
        <td>${esc(c.message)}</td><td>${statusBadge(c.status)}</td>
        <td class="row">${c.status === 'pending' ? `<button class="btn ok sm" data-act="approved">Approve</button><button class="btn danger sm" data-act="rejected">Reject</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
  },
  async users() {
    const { users } = await api.get('/admin/users');
    return `<div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Role</th></tr></thead><tbody>
      ${users.map((u) => `<tr data-id="${u._id}"><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${fmtDate(u.createdAt)}</td>
        <td><select aria-label="Role" data-role ${u._id === me.id ? 'disabled' : ''}>${['user', 'admin'].map((r) => `<option ${r === u.role ? 'selected' : ''}>${r}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`;
  },
};

async function show(name) {
  tabs.forEach((t) => t.setAttribute('aria-selected', t.dataset.tab === name));
  view.dataset.current = name;
  view.innerHTML = '<p class="muted">Loading…</p>';
  try {
    view.innerHTML = await loaders[name]();
  } catch (e) {
    view.innerHTML = `<p class="alert error">${esc(e.message)}</p>`;
  }
}

tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));

view.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  const id = b?.closest('tr')?.dataset.id;
  if (!b || !id) return;
  try {
    if ('del' in b.dataset) {
      if (!confirm('Delete this listing and its claims?')) return;
      await api.del('/items/' + id);
    } else if (b.dataset.act) await api.patch(`/claims/${id}/status`, { status: b.dataset.act });
    else return;
    toast('Done', 'success');
    show(view.dataset.current);
  } catch (err) {
    toast(err.message, 'error');
  }
});

view.addEventListener('change', async (e) => {
  const id = e.target.closest('tr')?.dataset.id;
  try {
    if (e.target.matches('[data-status]')) await api.patch(`/items/${id}/status`, { status: e.target.value });
    else if (e.target.matches('[data-role]')) await api.patch(`/admin/users/${id}/role`, { role: e.target.value });
    else return;
    toast('Updated', 'success');
  } catch (err) {
    toast(err.message, 'error');
    show(view.dataset.current);
  }
});

loadStats().catch((e) => toast(e.message, 'error'));
show('items');

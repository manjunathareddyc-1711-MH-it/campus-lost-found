import { api } from './api.js';
import { initNav } from './nav.js';
import { requireLogin, esc, fmtDate, toast, statusBadge, typeBadge } from './ui.js';

initNav();
const user = await requireLogin();
if (!user) throw new Error('redirecting');
document.getElementById('hello').textContent = `Hello, ${user.name}`;

const view = document.getElementById('view');
const tabs = document.querySelectorAll('[role=tab]');

const loaders = {
  async listings() {
    const { items } = await api.get('/items/mine');
    if (!items.length) return '<p class="muted">You have not reported anything yet. <a href="/report.html">Report an item</a></p>';
    return `<div class="table-wrap"><table><thead><tr><th>Item</th><th>Type</th><th>Status</th><th>Date</th><th>Pending claims</th><th></th></tr></thead><tbody>
      ${items.map((i) => `<tr><td><a href="/item.html?id=${i._id}">${esc(i.title)}</a></td>
        <td>${typeBadge(i.type)}</td><td>${statusBadge(i.status)}</td><td>${fmtDate(i.date)}</td>
        <td>${i.pendingClaims ? `<strong>${i.pendingClaims}</strong>` : '0'}</td>
        <td class="row"><a class="btn light sm" href="/report.html?edit=${i._id}">Edit</a>
        <button class="btn danger sm" data-del="${i._id}">Delete</button></td></tr>`).join('')}
      </tbody></table></div>`;
  },
  async claims() {
    const { claims } = await api.get('/claims/mine');
    if (!claims.length) return '<p class="muted">You have not submitted any claims.</p>';
    return `<div class="table-wrap"><table><thead><tr><th>Item</th><th>My message</th><th>Status</th><th>Note</th><th></th></tr></thead><tbody>
      ${claims.map((c) => `<tr><td>${c.item ? `<a href="/item.html?id=${c.item._id}">${esc(c.item.title)}</a>` : '<em>deleted</em>'}</td>
        <td>${esc(c.message)}</td><td>${statusBadge(c.status)}</td><td>${esc(c.reviewNote || '—')}</td>
        <td>${c.status === 'pending' ? `<button class="btn ghost sm" data-withdraw="${c._id}">Withdraw</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>`;
  },
  async received() {
    const { claims } = await api.get('/claims/received');
    if (!claims.length) return '<p class="muted">No one has claimed your items yet.</p>';
    return `<div class="table-wrap"><table><thead><tr><th>Item</th><th>Claimant</th><th>Message</th><th>Status</th><th></th></tr></thead><tbody>
      ${claims.map((c) => `<tr data-id="${c._id}"><td><a href="/item.html?id=${c.item?._id}">${esc(c.item?.title ?? '')}</a></td>
        <td>${esc(c.claimant?.name ?? '')}<br><span class="muted small">${esc(c.claimant?.email ?? '')}</span></td>
        <td>${esc(c.message)}</td><td>${statusBadge(c.status)}</td>
        <td class="row">${c.status === 'pending' ? `<button class="btn ok sm" data-act="approved">Approve</button><button class="btn danger sm" data-act="rejected">Reject</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>`;
  },
};

async function show(name) {
  tabs.forEach((t) => t.setAttribute('aria-selected', t.dataset.tab === name));
  view.innerHTML = '<p class="muted">Loading…</p>';
  try {
    view.innerHTML = await loaders[name]();
  } catch (e) {
    view.innerHTML = `<p class="alert error">${esc(e.message)}</p>`;
  }
  view.dataset.current = name;
}

tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));
view.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  try {
    if (b.dataset.del && confirm('Delete this listing?')) await api.del('/items/' + b.dataset.del);
    else if (b.dataset.withdraw) await api.del('/claims/' + b.dataset.withdraw);
    else if (b.dataset.act) await api.patch(`/claims/${b.closest('tr').dataset.id}/status`, { status: b.dataset.act });
    else return;
    toast('Done', 'success');
    show(view.dataset.current);
  } catch (err) {
    toast(err.message, 'error');
  }
});

show('listings');

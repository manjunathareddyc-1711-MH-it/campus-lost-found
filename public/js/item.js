import { api } from './api.js';
import { initNav } from './nav.js';
import { currentUser, esc, fmtDate, toast, statusBadge, typeBadge, showFieldErrors } from './ui.js';

initNav();
const id = new URLSearchParams(location.search).get('id');
const root = document.getElementById('item');

async function render() {
  try {
    const { item } = await api.get('/items/' + id);
    const user = await currentUser();
    const isOwner = !!user && item.reporter?._id === user.id;
    const isAdmin = user?.role === 'admin';
    const img = item.image
      ? `<img class="hero-img" src="/uploads/${esc(item.image)}" alt="${esc(item.title)}">`
      : `<div class="card center" style="font-size:4rem;padding:3rem">${item.type === 'lost' ? '🔍' : '📦'}</div>`;
    const verb = item.type === 'lost' ? 'I found this item' : 'This is my item';

    root.innerHTML = `<div class="detail">
      <div>${img}</div>
      <div class="card">
        <div class="row">${typeBadge(item.type)}${statusBadge(item.status)}</div>
        <h1 style="margin:.5rem 0 0">${esc(item.title)}</h1>
        <dl>
          <dt>Category</dt><dd>${esc(item.category)}</dd>
          <dt>Location</dt><dd>${esc(item.location)}</dd>
          <dt>Building</dt><dd>${esc(item.building)}</dd>
          <dt>Date</dt><dd>${fmtDate(item.date)}</dd>
          <dt>Reported by</dt><dd>${esc(item.reporter?.name ?? 'Unknown')}</dd>
        </dl>
        <p style="white-space:pre-wrap">${esc(item.description)}</p>
        <div id="actions" class="row"></div>
      </div>
    </div>
    <section id="panel" class="card" style="margin-top:1.4rem" hidden></section>`;

    const actions = document.getElementById('actions');
    const panel = document.getElementById('panel');

    if (!user) {
      actions.innerHTML = `<a class="btn" href="/login.html?next=${encodeURIComponent(location.pathname + location.search)}">Login to claim</a>`;
    } else if (!isOwner && item.status === 'open') {
      panel.hidden = false;
      panel.innerHTML = `<h2 style="margin-top:0">${esc(verb)}?</h2>
        <form id="claim-form" novalidate>
          <div class="field"><label for="msg">Describe how you can prove it</label>
          <textarea id="msg" name="message" required minlength="10" maxlength="500"
            placeholder="Colour, marks, contents, where/when…"></textarea>
          <div class="err" data-err="message"></div></div>
          <button class="btn" type="submit">Submit claim</button></form>`;
      document.getElementById('claim-form').addEventListener('submit', submitClaim);
    }

    if (isOwner || isAdmin) {
      actions.innerHTML = `
        <a class="btn light sm" href="/report.html?edit=${item._id}">Edit</a>
        ${item.status !== 'resolved' ? `<button class="btn ok sm" data-status="resolved">Mark resolved</button>` : `<button class="btn ghost sm" data-status="open">Reopen</button>`}
        <button class="btn danger sm" data-delete>Delete</button>`;
      actions.addEventListener('click', ownerAction);
      panel.hidden = false;
      loadClaims(panel);
    }
  } catch (e) {
    root.innerHTML = `<p class="alert error">${esc(e.message)}</p>`;
  }
}

async function submitClaim(e) {
  e.preventDefault();
  const form = e.target;
  if (!form.checkValidity()) return form.reportValidity();
  const btn = form.querySelector('button');
  btn.disabled = true;
  try {
    await api.post('/claims', { itemId: id, message: form.message.value });
    toast('Claim submitted – track it in your dashboard', 'success');
    form.innerHTML = '<p class="alert ok">Your claim was submitted and is awaiting review.</p>';
  } catch (err) {
    showFieldErrors(form, err);
    toast(err.message, 'error');
    btn.disabled = false;
  }
}

async function ownerAction(e) {
  const b = e.target.closest('button');
  if (!b) return;
  try {
    if (b.dataset.status) {
      await api.patch(`/items/${id}/status`, { status: b.dataset.status });
      toast('Status updated', 'success');
      render();
    } else if ('delete' in b.dataset && confirm('Delete this listing and its claims permanently?')) {
      await api.del('/items/' + id);
      toast('Listing deleted', 'success');
      location.href = '/dashboard.html';
    }
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function loadClaims(panel) {
  const { claims } = await api.get('/claims/item/' + id);
  panel.innerHTML = `<h2 style="margin-top:0">Claims (${claims.length})</h2>` +
    (claims.length
      ? claims.map((c) => `<div class="claim" data-id="${c._id}">
          <div class="row"><strong>${esc(c.claimant?.name ?? 'User')}</strong>
          <span class="muted small">${esc(c.claimant?.email ?? '')}</span>${statusBadge(c.status)}</div>
          <p style="white-space:pre-wrap">${esc(c.message)}</p>
          ${c.reviewNote ? `<p class="muted small">Note: ${esc(c.reviewNote)}</p>` : ''}
          ${c.status === 'pending' ? `<div class="row">
            <input aria-label="Optional note" placeholder="Optional note" maxlength="300" style="max-width:260px">
            <button class="btn ok sm" data-act="approved">Approve</button>
            <button class="btn danger sm" data-act="rejected">Reject</button></div>` : ''}
        </div>`).join('')
      : '<p class="muted">No claims yet.</p>');
  panel.onclick = async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const box = b.closest('.claim');
    try {
      await api.patch(`/claims/${box.dataset.id}/status`, { status: b.dataset.act, note: box.querySelector('input').value });
      toast(`Claim ${b.dataset.act}`, 'success');
      render();
    } catch (err) {
      toast(err.message, 'error');
    }
  };
}

render();

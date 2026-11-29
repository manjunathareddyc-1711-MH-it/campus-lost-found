import { api } from './api.js';
import { currentUser, esc } from './ui.js';

export async function initNav() {
  const nav = document.getElementById('nav');
  const toggle = document.querySelector('.nav-toggle');
  toggle?.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });

  const user = await currentUser();
  const here = location.pathname;
  const link = (href, text) =>
    `<a href="${href}" ${here === href || (href === '/' && here === '/index.html') ? 'class="active" aria-current="page"' : ''}>${text}</a>`;

  nav.innerHTML =
    link('/', 'Browse') +
    (user
      ? link('/report.html', 'Report item') +
        link('/dashboard.html', 'My dashboard') +
        (user.role === 'admin' ? link('/admin.html', 'Admin') : '') +
        `<button type="button" id="logout">Logout (${esc(user.name.split(' ')[0])})</button>`
      : link('/login.html', 'Login') + link('/register.html', 'Register'));

  document.getElementById('logout')?.addEventListener('click', async () => {
    await api.post('/auth/logout');
    location.href = '/';
  });
}

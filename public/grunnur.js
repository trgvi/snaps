/* grunnur.js — Theme Toggle. <button class="theme-toggle" data-theme-toggle></button>
   Remembers the choice in localStorage; otherwise follows the OS. */
{
  const root = document.documentElement;
  const mq = matchMedia('(prefers-color-scheme: dark)');
  try { const saved = localStorage.getItem('theme'); if (saved) root.dataset.theme = saved; } catch {}
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : mq.matches;
  const sync = () => {
    for (const b of document.querySelectorAll('[data-theme-toggle]'))
      b.setAttribute('aria-label', isDark() ? 'Switch to light mode' : 'Switch to dark mode');
  };
  mq.addEventListener('change', sync);
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-theme-toggle]')) return;
    const next = isDark() ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch {}
    sync();
  });
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', sync) : sync();
}

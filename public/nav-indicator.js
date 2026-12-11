const nav = document.querySelector('.app-nav, .bottom-nav');

if (nav) {
  const links = [...nav.querySelectorAll('a')];
  const transitionKey = 'oneul-score-nav-transition';
  const activeIndex = () => Math.max(0, links.findIndex(link => link.getAttribute('aria-current') === 'page'));
  const moveTo = index => nav.style.setProperty('--nav-index', String(index));
  let arriving = false;

  let pending = null;
  try {
    pending = JSON.parse(sessionStorage.getItem(transitionKey) || 'null');
    sessionStorage.removeItem(transitionKey);
  } catch {
    pending = null;
  }

  const currentPath = location.pathname + location.hash;
  const resumeTransition = pending && Number.isInteger(pending.from) && pending.from >= 0 &&
    pending.from < links.length && pending.target === currentPath && Date.now() - pending.time < 10000;

  moveTo(resumeTransition ? pending.from : activeIndex());
  nav.classList.add('has-sliding-indicator');

  if (resumeTransition) {
    arriving = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      arriving = false;
      moveTo(activeIndex());
    }));
  }

  new MutationObserver(() => {
    if (!arriving) moveTo(activeIndex());
  }).observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });

  nav.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a');
    const nextIndex = links.indexOf(link);
    if (nextIndex < 0) return;
    const target = new URL(link.href, location.href);
    if (target.origin !== location.origin) return;

    if (target.pathname !== location.pathname) {
      try {
        sessionStorage.setItem(transitionKey, JSON.stringify({
          from: activeIndex(),
          target: target.pathname + target.hash,
          time: Date.now()
        }));
      } catch {
        // Navigation still works when browser storage is unavailable.
      }
    } else {
      moveTo(nextIndex);
    }
  });
}

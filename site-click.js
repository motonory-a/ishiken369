// Only reviewed constants enter this event. No form, label, URL or dataset values.
(() => {
  'use strict';
  const site = 'ishiken';
  const routes = [["ja", "/ishiken369/"]];
  const actions = [["#menuBtn", "menu"],
    [".h-cta a[href=\"#/quiz\"]", "home_quiz"],
    [".h-cta a[href=\"#/girls\"]", "home_members"],
    [".entry.e-girls", "browse_members"],
    [".entry.e-stones", "browse_stones"],
    [".entry.e-quiz", "browse_quiz"],
    [".tabs a[href=\"#/stones\"]", "tab_stones"],
    [".tabs a[href=\"#/girls\"]", "tab_members"]];
  if (window.__siteClickBound) return;
  window.__siteClickBound = true;
  document.addEventListener('click', event => {
    const button = event.target.closest?.('button,a');
    if (!button || button.matches(':disabled,[aria-disabled="true"]')) return;
    const match = actions.find(([selector]) => button.matches(selector));
    if (!match || typeof window.gtag !== 'function') return;
    const [lang, page] = routes.find(([, path]) => location.pathname === path || location.pathname === path+'index.html') || routes[0];
    try {
      window.gtag('event', 'site_button', {
        send_to: 'G-CX2WH9VGQ5', site_id: site, button_id: match[1], site_lang: lang,
        page_location: 'https://motonory-a.github.io'+page, page_title: site, page_referrer: ''
      });
    } catch { /* Analytics must never interrupt the action. */ }
  }, true);
})();

/* Search and deep-link navigation for the local, static knowledge centre. No data leaves the page. */
(function () {
  'use strict';
  const filter = document.getElementById('guide-filter');
  if (!filter) return;
  const search = document.getElementById('guide-search');
  const category = document.getElementById('guide-category');
  const reset = document.getElementById('guide-reset');
  const status = document.getElementById('guide-count');
  const empty = document.getElementById('guide-empty');
  const items = Array.from(document.querySelectorAll('.guide-item'));
  const groups = Array.from(document.querySelectorAll('[data-guide-group]'));
  filter.hidden = false;
  const refresh = () => {
    const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let count = 0;
    for (const item of items) {
      const visible = (!category.value || item.dataset.topic === category.value) &&
        terms.every(term => item.textContent.toLowerCase().includes(term));
      item.hidden = !visible;
      if (visible) count++;
    }
    for (const group of groups) group.hidden = !group.querySelector('.guide-item:not([hidden])');
    empty.hidden = count !== 0;
    status.textContent = count + (count === 1 ? ' procedure' : ' procedures');
  };
  const clear = () => { search.value = ''; category.value = ''; refresh(); };
  const openAnchor = () => {
    let id; try { id = decodeURIComponent(location.hash.slice(1)); } catch (_) { return; }
    const item = document.getElementById(id);
    if (!item) return;
    if (item.classList.contains('guide-item')) {
      clear();
      item.querySelector('details').open = true;
      item.scrollIntoView({block:'start'});
    } else if (item.hasAttribute('data-guide-group')) { clear(); }
  };
  search.addEventListener('input', refresh);
  category.addEventListener('change', refresh);
  reset.addEventListener('click', () => { clear(); search.focus(); });
  window.addEventListener('hashchange', openAnchor);
  refresh(); openAnchor();
})();

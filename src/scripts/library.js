export function initLibrary(library) {
  const $ = (selector) => library.querySelector(selector);
  const collection = $('#collection');
  const bar = $('.bar');
  const barHeight = () => (getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0);
  const modes = [...library.querySelectorAll('[data-mode]')];
  const filters = $('#facets');
  const search = filters.elements.namedItem('q');
  const selects = [...filters.querySelectorAll('select')];
  const jump = $('#jump');
  const sections = [...collection.querySelectorAll('section')];
  const normal = (s) => s.toLowerCase().replaceAll('’', "'").trim();
  const books = [...collection.querySelectorAll('.book-entry')].map((entry) => ({
    entry,
    button: entry.querySelector('.volume'),
    credit: entry.querySelector('.credit a'),
    excerpt: entry.querySelector('.excerpt'),
    lines: [...entry.querySelectorAll('.sentence')],
    title: normal(entry.querySelector('.credit').textContent),
  }));
  let visible = books;
  let active;
  const reading = () => collection.dataset.view === 'passages';
  const focusTarget = (book) => (reading() ? book.credit : book.button);
  const address = () => {
    const params = new URLSearchParams({ view: collection.dataset.view });
    for (const [key, value] of new FormData(filters)) if (value) params.set(key, value);
    if (active) {
      params.set('book', active.entry.dataset.id);
      const n = active.lines.findIndex((line) => !line.hidden);
      if (n > 0) params.set('line', String(n));
    }
    return params;
  };
  function save() {
    history.replaceState(null, '', '?' + address());
  }
  function showLine(book, n) {
    book.lines.forEach((line, i) => (line.hidden = i !== n));
  }
  function render() {
    for (const button of modes)
      button.setAttribute('aria-pressed', String(button.dataset.mode === collection.dataset.view));
    for (const book of books) {
      book.button.setAttribute('aria-expanded', String(book === active));
      book.excerpt.hidden = !reading() && book !== active;
    }
    save();
  }
  function filter() {
    const q = normal(search.value);
    visible = books.filter((book) => {
      const match = book.lines.findIndex((line) => normal(line.textContent).includes(q));
      const keep =
        (book.title.includes(q) || match >= 0) &&
        selects.every((s) => !s.value || s.value === (book.entry.dataset[s.name] ?? 'Unknown'));
      book.entry.hidden = !keep;
      showLine(book, Math.max(0, match));
      return keep;
    });
    if (!visible.includes(active)) active = undefined;
    if (jump) jump.length = 1;
    for (const section of sections) {
      const size = section.querySelectorAll('.book-entry:not([hidden])').length;
      section.hidden = !size;
      if (jump && size) {
        section.querySelector('h2 small').textContent = size;
        jump.add(new Option(section.dataset.label + ' (' + size + ')', section.id));
      }
    }
    if (jump) jump.disabled = jump.length < 3;
    $('#count').textContent = visible.length + (visible.length === 1 ? ' book' : ' books');
    $('#empty').hidden = !!visible.length;
    $('#random').disabled = visible.length < 2;
    const n = [...filters.elements].filter((s) => s.value).length;
    $('#clear').hidden = !n;
    $('#filtersBtn span').textContent = n ? 'Filters (' + n + ')' : 'Find & filter';
    render();
  }
  function expand(open) {
    filters.hidden = !open;
    $('#filtersBtn').setAttribute('aria-expanded', String(open));
    if (open && matchMedia('(pointer:fine)').matches) search.focus();
  }
  function moveTo(book) {
    const element = focusTarget(book);
    const top = element.getBoundingClientRect().top;
    window.scrollBy(0, top - barHeight() - 14);
  }
  function selectBook(book) {
    const y = book.button.getBoundingClientRect().top;
    expand(false);
    active = book === active ? undefined : book;
    render();
    if (!active) return;
    const start = book.button.getBoundingClientRect().top;
    const end = book.excerpt.getBoundingClientRect().bottom;
    const dy = Math.max(start - y, end - innerHeight + 14);
    window.scrollBy(0, Math.min(dy, start - barHeight() - 12));
  }
  // Keep the selected book in place unless the reader has scrolled past it.
  function changeView(mode) {
    if (mode === collection.dataset.view) return;
    const top = Math.max(0, bar.getBoundingClientRect().bottom);
    const inView = (book) => {
      const box = focusTarget(book).getBoundingClientRect();
      return box.bottom > top && box.top < innerHeight;
    };
    const anchor = active && inView(active) ? active : visible.find(inView);
    const pinned = bar.getBoundingClientRect().top <= 1;
    expand(false);
    collection.dataset.view = mode;
    try {
      localStorage.setItem('library-view', mode);
    } catch {}
    render();
    if (pinned && anchor) moveTo(anchor);
  }
  for (const mode of modes) mode.onclick = () => changeView(mode.dataset.mode);
  for (const book of books) {
    book.button.onclick = () => selectBook(book);
    book.button.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const next = visible[visible.indexOf(book) + (e.key === 'ArrowRight' ? 1 : -1)];
      if (!next) return;
      e.preventDefault();
      if (active !== next) selectBook(next);
      next.button.focus({ preventScroll: true });
    };
    const another = book.entry.querySelector('.another');
    if (another) {
      another.hidden = false;
      another.onclick = () => {
        showLine(book, (book.lines.findIndex((line) => !line.hidden) + 1) % book.lines.length);
        active = book;
        save();
      };
    }
    // Carry this book and the current filters through the review's Library link.
    const carry = (e) => {
      const link = e.target.closest('a');
      if (!link) return;
      active = book;
      link.search = address();
      save();
    };
    book.entry.addEventListener('click', carry);
    book.entry.addEventListener('auxclick', carry);
  }
  if (jump)
    jump.onchange = () => {
      if (!jump.value) return;
      const section = document.getElementById(jump.value);
      expand(false);
      window.scrollBy(0, section.getBoundingClientRect().top - barHeight() - 12);
      focusTarget(visible.find((book) => section.contains(book.entry))).focus({ preventScroll: true });
      jump.value = '';
    };
  $('#filtersBtn').onclick = () => expand(filters.hidden);
  filters.oninput = () => {
    filter();
    window.scrollTo(0, 0);
  };
  collection.addEventListener('focusin', (event) => {
    if (!filters.hidden && event.target.matches(':focus-visible')) expand(false);
  });
  filters.onsubmit = (e) => {
    e.preventDefault();
    expand(false);
    $('#filtersBtn').focus();
  };
  filters.onkeydown = (e) => {
    if (e.key === 'Escape') {
      expand(false);
      $('#filtersBtn').focus();
    }
  };
  $('#random').onclick = () => {
    expand(false);
    const pool = visible.filter((book) => book !== active);
    active = pool[Math.floor(Math.random() * pool.length)];
    render();
    moveTo(active);
    focusTarget(active).focus({ preventScroll: true });
  };
  $('#clear').onclick = $('[data-clear]').onclick = () => {
    filters.reset();
    active = undefined;
    filter();
    window.scrollTo(0, 0);
    $('#filtersBtn').focus();
  };
  const query = new URLSearchParams(location.search);
  let preferred;
  try {
    preferred = localStorage.getItem('library-view');
  } catch {}
  const requested = query.get('view') || location.hash.slice(1).split('?')[0] || preferred;
  collection.dataset.view = modes.some((btn) => btn.dataset.mode === requested) ? requested : 'shelf';
  for (const control of filters.elements) control.value = query.get(control.name) || '';
  $('.modes').hidden = $('.toolbar').hidden = false;
  active = books.find((book) => book.entry.dataset.id === query.get('book'));
  filter();
  if (active) {
    const line = Number(query.get('line'));
    if (query.has('line') && active.lines[line]) {
      showLine(active, line);
      save();
    }
    document.fonts.ready.then(() => {
      if (active) moveTo(active);
    });
  }
}

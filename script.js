// ROBO7O home page. The page is complete without this file. It adds two things:
// the room marker in the nav, and (while the rooms are pinned) keeping keyboard focus visible.
(() => {
  const root = document.documentElement;

  // Which room is under the nav? Each room is preceded by a zero-height marker that carries
  // its id. A marker counts as passed once it is above the nav's bottom edge, so the test
  // still holds while the rooms are pinned on top of each other.
  const marks = [...document.querySelectorAll('[data-room-mark]')];
  const links = [...document.querySelectorAll('[data-room-link]')];
  const nav = document.querySelector('.nav');
  if (marks.length && nav && 'IntersectionObserver' in window) {
    const passed = new Map();
    let observer = null;

    const apply = () => {
      let room = '';
      marks.forEach((m) => { if (passed.get(m)) room = m.dataset.roomMark; });
      if (room) root.dataset.room = room; else delete root.dataset.room;
      links.forEach((a) => {
        if (a.dataset.roomLink === room) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    };

    const watch = () => {
      if (observer) observer.disconnect();
      const below = Math.max(0, window.innerHeight - nav.offsetHeight - 1);
      observer = new IntersectionObserver((entries) => {
        entries.forEach((e) => passed.set(e.target, e.isIntersecting));
        apply();
      }, { rootMargin: `100000px 0px -${below}px 0px` });
      marks.forEach((m) => observer.observe(m));
    };

    let resizeTimer = 0;
    watch();
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(watch, 150);
    });
  }

  // While the rooms are pinned, an earlier room sits under the current one. If the keyboard
  // moves focus into a covered room, bring that room to the front. The query is the same one
  // the stylesheet pins with.
  const pinned = window.matchMedia('(min-width: 880px) and (min-height: 42.5em) and (prefers-reduced-motion: no-preference)');
  document.querySelectorAll('.room').forEach((room) => {
    const mark = room.previousElementSibling;
    if (!mark || !mark.hasAttribute('data-room-mark')) return;
    room.addEventListener('focusin', (e) => {
      if (!pinned.matches || !e.target.matches(':focus-visible')) return;
      if (root.dataset.room !== mark.dataset.roomMark) mark.scrollIntoView({ block: 'start' });
    });
  });
})();

// ROBO7O home page. The page is complete without this file: every product shows its finished picture.
// This adds three things: the room marker in the nav, keyboard focus that never stays under another
// room, and one short scene per product, which plays when its room arrives.
(() => {
  const nav = document.querySelector('.nav');
  const marks = [...document.querySelectorAll('[data-room-mark]')];
  const links = [...document.querySelectorAll('[data-room-link]')];
  if (!nav || !marks.length) return;

  // The same query the stylesheet pins the rooms with.
  const pinned = window.matchMedia('(min-width: 880px) and (min-height: 42.5em) and (prefers-reduced-motion: no-preference)');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const settle = (x) => 1 - (1 - clamp(x)) ** 4;

  /* ---------- The scenes ----------
   * A scene is a set of paused animations that are all read at one moment, so scrolling can push it
   * along. Every scene ends exactly on the page's own finished picture, and is then taken away. */

  const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
  let made = [];                         // the animations of the scene that is being built
  const part = (el, frames, delay, duration, easing = OUT, more = {}) => {
    const a = el.animate(frames, { delay, duration, easing, fill: 'both', ...more });
    a.pause();
    made.push(a);
  };
  const swap = (el, from, to, at) => part(el, [{ opacity: from }, { opacity: to }], at, 1, 'linear');
  // Movement written as a function of time, for things that swing.
  const track = (el, length, pose) => part(el, Array.from({ length: 121 }, (_, i) => ({ transform: pose((i / 120) * length) })), 0, length, 'linear');

  // NutriTrack: a slip arrives, is stamped, and the day's sheet takes the meal in.
  const BEFORE = { share: 19, kcal: 381, protein: 36, carbs: 45, fat: 6 };
  const logMeal = (room) => {
    const $ = (s) => room.querySelector(s);
    const numbers = [...room.querySelectorAll('[data-count]')].map((el) => ({ el, from: BEFORE[el.dataset.count], to: Number(el.dataset.to ??= el.textContent) }));
    part($('.slip'), [{ transform: 'translate(24%, 110%) rotate(15deg)' }, { transform: 'translate(0, 0) rotate(3deg)' }], 0, 850);
    part($('.slip'), [{ opacity: 0 }, { opacity: 1 }], 0, 220, 'linear');
    part($('.slip__stamp'), [{ opacity: 0, transform: 'rotate(-14deg) scale(1.7)' }, { opacity: 1, transform: 'rotate(-5deg) scale(1)' }], 850, 260, 'cubic-bezier(0.5, 0, 0.8, 0.6)');
    part($('.today__row--new'), [{ opacity: 0, transform: 'translateY(-0.6em)' }, { opacity: 1, transform: 'none' }], 1150, 480);
    room.querySelectorAll('[data-was]').forEach((el) => {
      const x = (v) => `translateX(${(v - 1) * 100}%)`;
      part(el, [{ transform: x(el.dataset.was) }, { transform: x(el.style.getPropertyValue('--v')) }], 1250, 1000);
    });
    const write = (n, value) => { if (n.el.textContent !== String(value)) n.el.textContent = value; };
    return {
      seek: (t) => numbers.forEach((n) => write(n, Math.round(n.from + (n.to - n.from) * settle((t - 1250) / 1000)))),
      end: () => numbers.forEach((n) => write(n, n.to)),
    };
  };

  // Pantao: the fruit sways on its branch, the brown one lets go, and lands beside the jar.
  const DROP = 900, FALL = 470, HIT = DROP + FALL;
  const dropPeach = (room, length) => {
    const $ = (s) => room.querySelector(s);
    const swing = (t, kick, period, fade) => (t < 0 ? 0 : kick * Math.exp(-t / fade) * Math.sin((2 * Math.PI * t) / period));
    room.querySelectorAll('.hang').forEach((hang, i) => track(hang, length, (t) => {
      const last = hang.matches('.hang--e');
      // The last peach passes through straight down exactly when it lets go; its empty string whips.
      const deg = last && t >= DROP ? swing(t - DROP, 11, 400, 300) : swing(t - 65 * i, 6.5, 1280, 1150) + (last ? 0 : swing(t - DROP, 2.2, 900, 500));
      return `rotate(${deg.toFixed(3)}deg)`;
    }));
    // The branch springs up a little when it loses the weight.
    track($('.sky__branch'), length, (t) => `translateY(${swing(t - DROP, -0.45, 620, 320).toFixed(3)}%)`);

    // From where it hangs to where it lands, measured without transforms.
    const place = (el) => { let x = 0, y = 0; for (let e = el; e && e !== room; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y, w: el.offsetWidth }; };
    const peach = $('.shelf__peach'), a = place($('.hang--e .peach')), b = place(peach);
    const pose = (x, y, deg, sx, sy = sx) => ({ transform: `translate(${x}px, ${y}px) rotate(${deg}deg) scale(${sx}, ${sy})` });
    const dx = a.x + a.w * 0.5 - (b.x + b.w * 0.5), dy = a.y + a.w * 0.9 - (b.y + b.w * 0.9);
    swap($('.hang--e .peach'), 1, 0, DROP);
    swap(peach, 0, 1, DROP);
    part(peach, [
      { offset: 0, easing: 'cubic-bezier(0.333, 0, 0.667, 0.333)', ...pose(dx, dy, 0, a.w / b.w) },
      { offset: 0.47, easing: 'ease-out', ...pose(0, 0, 0, 1) },
      { offset: 0.55, easing: 'ease-in-out', ...pose(0, 0, 1, 1.09, 0.89) },
      { offset: 0.68, easing: 'ease-in-out', ...pose(0, -0.05 * b.w, 7, 0.98, 1.03) },
      { offset: 0.82, easing: 'ease-in-out', ...pose(0, 0, 6, 1.025, 0.975) },
      { offset: 1, ...pose(0, 0, 5, 1) },
    ], DROP, 1000, 'linear');
    part($('.shelf__goods'), [{ opacity: 0, transform: 'scale(0.3)' }, { opacity: 1, transform: 'scale(1)' }], DROP + 200, FALL - 200, 'ease-in', { pseudoElement: '::after' });
    track($('.shelf__jar'), length, (t) => `rotate(${swing(t - HIT, -2.2, 420, 240).toFixed(3)}deg)`);
    // It sighs when it lands, then settles into its usual face.
    part($('.peach__sigh'), [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], HIT, 1000, 'linear', { fill: 'none' });
    part($('.shelf__verdict'), [{ opacity: 0, transform: 'translateY(0.6em)' }, { opacity: 1, transform: 'none' }], HIT + 200, 560);
  };

  // NutriData: the request types itself, then the answer comes back line by line.
  const typeRequest = (room) => {
    const path = room.querySelector('.ask__path'), whole = path.innerHTML;
    const text = whole.replace(/<wbr>/g, '\u200b');
    const rest = Object.assign(document.createElement('span'), { className: 'ask__rest' });
    const caret = Object.assign(document.createElement('span'), { className: 'ask__caret' });
    const typed = document.createTextNode('');
    path.replaceChildren(typed, caret, rest);
    part(room.querySelector('.ask__key'), [{ opacity: 0 }, { opacity: 1 }], 1150, 160, 'linear');
    swap(caret, 1, 0, 1450);
    let shown = -1;
    return {
      seek: (t) => {
        const n = Math.round(clamp((t - 100) / 950) * text.length);
        if (n === shown) return;
        shown = n;
        typed.data = text.slice(0, n);
        rest.textContent = text.slice(n);
      },
      end: () => { path.innerHTML = whole; },
    };
  };
  const readAnswer = (room) => {
    [...room.querySelector('.answer__code').children].forEach((line, i) => part(line, [{ opacity: 0 }, { opacity: 1 }], 1500 + i * 90, 140, 'linear'));
  };

  // YearsTell, the years: sixteen bars rise, then the best and the worst are named.
  const raiseYears = (room) => {
    room.querySelectorAll('.year__bar').forEach((bar, i) => part(bar, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], 250 + i * 45, 750));
    room.querySelectorAll('.year__flag').forEach((flag, i) => part(flag, [{ opacity: 0, transform: 'translate(-50%, 0.5em)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], 1450 + i * 260, 420));
  };

  // YearsTell, the car: loaded when its room is near, then turned by the scene's clock and by scrolling.
  const REST = 34;                       // degrees; images/car.webp is the same view
  const box = document.querySelector('.drive'), canvas = box.querySelector('.drive__live'), picture = box.querySelector('.drive__still');
  const source = picture.getAttribute('src');
  let car = null, asked = false, angle = NaN;
  const live = 'WebGL2RenderingContext' in window && 'DecompressionStream' in window && !(navigator.connection && navigator.connection.saveData);
  const showPicture = () => { car = null; picture.setAttribute('src', source); box.classList.remove('is-live', 'is-waiting'); };
  const loadCar = () => {
    if (asked || !live) return;
    asked = true;
    const late = setTimeout(showPicture, 6000);
    canvas.addEventListener('webglcontextlost', showPicture, { once: true });
    import('./car.js').then((m) => m.mount(canvas)).then((ready) => {
      clearTimeout(late);
      if (!box.classList.contains('is-waiting')) return;
      car = ready; angle = NaN;
      box.classList.replace('is-waiting', 'is-live');
      wake();
    }).catch((error) => {
      clearTimeout(late);
      showPicture();
      console.info('The still drawing is shown:', error.message);
    });
  };
  const turnCar = () => {
    if (!live || (asked && !car)) return {};
    if (!asked) { picture.removeAttribute('src'); box.classList.add('is-waiting'); }
    return {
      seek: (t, risen, read) => {
        const yaw = REST + 78 * (1 - settle(t / 2600)) + 34 * (1 - risen) - 10 * read;
        if (car && yaw !== angle) { angle = yaw; car.draw(yaw); }
      },
      end: showPicture,
    };
  };

  // `share` is how much of the stage has to be on the screen where the rooms are not pinned.
  // `after` and `skip`: there, a part whose lead-in has already been seen (or has scrolled away) starts later.
  const scenes = [
    { name: 'nutritrack', stage: '.diary', share: 0.98, length: 2300, build: logMeal },
    { name: 'pantao', stage: '.shelf', share: 0.95, length: 3200, build: dropPeach, after: '.sky', skip: 750 },
    { name: 'nutridata', stage: '.ask', share: 0.95, length: 1500, build: typeRequest },
    { name: 'nutridata', stage: '.answer', share: 0.6, length: 2700, build: readAnswer, after: '.ask', skip: 1300 },
    { name: 'yearstell', stage: '.drive', share: 0.8, length: 2600, build: turnCar, stays: true, near: loadCar },
    { name: 'yearstell', stage: '.years', share: 0.8, length: 2200, build: raiseYears },
  ].map((s) => {
    const at = marks.findIndex((m) => m.dataset.roomMark === s.name);
    const room = marks[at].nextElementSibling;
    return { ...s, at, room, stage: room.querySelector(s.stage), after: s.after && room.querySelector(s.after), play: null, t: 0, from: null, going: false, done: false };
  });

  const arm = (s) => {
    made = [];
    try {
      const own = s.build(s.room, s.length) || {};
      s.play = { parts: made, ...own };
      s.done = false;
      show(s, 0, 0);
    } catch (error) {
      made.forEach((a) => a.cancel());
      finish(s);
      console.warn('A scene was left on its finished picture:', error);
    }
  };
  const show = (s, risen, read) => {
    if (s.from === null) s.play.parts.forEach((a) => { a.currentTime = s.t; });
    if (s.play.seek) s.play.seek(s.t, risen, read);
  };
  // Back to the page's own picture, which is the scene's last frame.
  const finish = (s) => {
    if (s.play) { s.play.parts.forEach((a) => a.cancel()); if (s.play.end) s.play.end(); }
    Object.assign(s, { play: null, t: 0, from: null, going: false, done: true });
  };

  /* ---------- One frame ----------
   * Runs only while the page scrolls or a scene is playing. */

  let queued = false, before = 0, room = null;
  const wake = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  const frame = (now) => {
    queued = false;
    const dt = before ? Math.min(now - before, 100) : 0;
    const high = window.innerHeight, bar = nav.offsetHeight, held = pinned.matches;

    // Everything is measured first and moved afterwards, so the browser lays the page out once.
    const tops = marks.map((m) => m.getBoundingClientRect().top);
    const views = scenes.map((s) => {
      if (held) {
        // Pinned rooms: how far the room has come up, and how much of its still stretch is behind us.
        const top = tops[s.at], risen = clamp((high - top) / (high - bar));
        return { risen, read: clamp((bar - top) / (0.45 * high)), seen: risen > 0.9, near: top < 2.5 * high, close: top < 2 * high };
      }
      // Elsewhere a scene starts when enough of its stage is in view, or half of it with the end showing,
      // so a quick flick past does not leave it waiting.
      const r = s.stage.getBoundingClientRect();
      const visible = (Math.min(r.bottom, high) - Math.max(r.top, bar)) / Math.min(r.height, high - bar);
      return {
        risen: 1, read: 0, near: r.top < 2.5 * high && r.bottom > -high, close: r.top < 2 * high,
        seen: visible >= s.share || (visible >= 0.5 && r.bottom <= high),
        missed: !!s.after && s.after.getBoundingClientRect().bottom < bar,
      };
    });

    // The room under the nav: the last marker that has passed the nav's bottom edge.
    let here = '';
    tops.forEach((top, i) => { if (top <= bar + 1) here = marks[i].dataset.roomMark; });
    if (here !== room) {
      room = here;
      if (here) nav.dataset.room = here; else delete nav.dataset.room;
      links.forEach((a) => { if (a.dataset.roomLink === here) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    }

    let busy = false;
    scenes.forEach((s, i) => {
      const { risen, read, near, close, seen, missed } = views[i];
      if (s.done ? held && risen === 0 && !calm.matches : close && !s.play) arm(s);
      if (!s.play) return;
      if (near && s.near) s.near();
      if (held && risen === 0 && s.going) { s.going = false; s.t = 0; }
      if (seen && !s.going) {
        const lead = !held && s.after && scenes.find((x) => x.stage === s.after);
        if (missed || (lead && lead.done)) s.t = s.skip;
        s.going = true;
      }
      if (s.going && s.t < s.length) {
        if (!held && s.play.parts.length) {
          // Nothing pushes the clock here, so the browser plays the parts by itself, away from the
          // page's own work, and the numbers and the typing follow.
          if (s.from === null) { show(s, risen, read); s.from = now - s.t; s.play.parts.forEach((a) => a.play()); }
          s.t = Math.min(now - s.from, s.length);
        } else {
          // Time plays the scene; scrolling on hurries it, so nobody leaves before the end.
          s.t += dt;
          const push = read * s.length;
          if (push > s.t) s.t += (push - s.t) * (1 - Math.exp(-dt / 80));
          s.t = Math.min(s.t, s.length);
        }
        busy = true;
      }
      if (s.t >= s.length && !s.stays) finish(s); else if (s.going || risen < 1 || s.stays) show(s, risen, read);
    });
    before = busy ? now : 0;
    if (busy) wake();
  };

  // Rooms that are already on the screen keep their finished picture; the rest wait for their turn.
  // The car's still drawing is put aside at once, before the browser starts to fetch it.
  const setUp = () => {
    const high = window.innerHeight, bar = nav.offsetHeight;
    scenes.forEach((s) => {
      const r = s.stage.getBoundingClientRect();
      if (calm.matches || !s.stage.animate || (r.top < high && r.bottom > bar)) finish(s);
      else if (s.stays) arm(s);
      else s.done = false;
    });
    wake();
  };
  // Waiting scenes are built one by one when the browser is idle, or at once when their room comes close.
  const quiet = window.requestIdleCallback || ((go) => setTimeout(go, 150));
  const buildNext = () => {
    const s = scenes.find((x) => !x.play && !x.done);
    if (s) { arm(s); quiet(buildNext); }
  };
  // A new window size moves the peach's path, so scenes that are built already are built again where they were.
  const refit = () => {
    angle = NaN;
    scenes.forEach((s) => {
      if (!s.play) return;
      const { t, going } = s;
      if (!s.stays) { finish(s); arm(s); }
      if (s.play) { Object.assign(s, { t, going }); show(s, 1, 0); }
    });
    wake();
  };

  setUp();
  let size = `${window.innerWidth}`, timer = 0;
  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener('resize', () => {
    wake();
    clearTimeout(timer);
    // On a phone the address bar comes and goes; only a new width changes that layout.
    timer = setTimeout(() => {
      const next = pinned.matches ? `${window.innerWidth} ${window.innerHeight}` : `${window.innerWidth}`;
      if (next !== size) { size = next; refit(); }
    }, 150);
  });
  window.addEventListener('load', () => { refit(); quiet(buildNext); });
  calm.addEventListener('change', () => { if (calm.matches) scenes.forEach(finish); else { setUp(); quiet(buildNext); } });
  window.addEventListener('beforeprint', () => scenes.forEach(finish));

  /* ---------- Keyboard ----------
   * While the rooms are pinned, an earlier room sits under the current one. If the keyboard moves
   * focus into a covered room, bring that room to the front. */
  document.querySelectorAll('.room').forEach((el) => {
    const mark = el.previousElementSibling;
    if (!mark || !mark.hasAttribute('data-room-mark')) return;
    el.addEventListener('focusin', (e) => {
      if (!pinned.matches || !e.target.matches(':focus-visible')) return;
      if (nav.dataset.room !== mark.dataset.roomMark) mark.scrollIntoView({ block: 'start' });
    });
  });
})();

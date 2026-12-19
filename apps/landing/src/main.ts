// Landing page behaviour: theme button, section reveals, the scroll-linked
// walkthrough and the copy buttons. Everything works without this file; it
// only adds motion and the theme choice.
import './styles.css';
import { countAt, tiltFor } from './motion';
import { platformFor } from './platform';
import { activeStep, railProgress } from './steps';
import { THEME_KEY, darkSourceMedia, nextTheme, readStoredTheme, resolveTheme, type Theme } from './theme';

const root = document.documentElement;
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const wide = window.matchMedia('(min-width: 1024px)');
const COPIED_MS = 1600;

function storedTheme(): Theme | null {
  try {
    return readStoredTheme(window.localStorage.getItem(THEME_KEY));
  } catch {
    return null; // storage blocked: follow the system
  }
}

function applyTheme(theme: Theme, stored: Theme | null): void {
  root.dataset.theme = theme;
  for (const source of document.querySelectorAll<HTMLSourceElement>('source[data-dark]')) {
    source.media = darkSourceMedia(stored, source.dataset.scope);
  }
  const button = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
  button?.setAttribute('aria-label', theme === 'dark' ? 'Use the light theme' : 'Use the dark theme');
}

function setUpTheme(): void {
  applyTheme(resolveTheme(storedTheme(), systemDark.matches), storedTheme());
  document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
    const next = nextTheme(root.dataset.theme === 'dark' ? 'dark' : 'light');
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // storage blocked: the choice lasts for this visit only
    }
    applyTheme(next, next);
  });
  systemDark.addEventListener('change', () => {
    if (storedTheme() === null) applyTheme(resolveTheme(null, systemDark.matches), null);
  });
}

function setUpReveals(): void {
  const targets = document.querySelectorAll<HTMLElement>('[data-reveal]');
  if (reducedMotion.matches || !('IntersectionObserver' in window)) {
    for (const el of targets) el.classList.add('is-in');
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.12 },
  );
  for (const el of targets) observer.observe(el);
}

function setActive(list: NodeListOf<HTMLElement>, index: number): void {
  list.forEach((el, i) => {
    el.toggleAttribute('data-active', i === index);
    if (el.tagName === 'FIGURE') el.setAttribute('aria-hidden', String(i !== index));
  });
}

function setUpWalkthrough(): void {
  const steps = document.querySelectorAll<HTMLElement>('[data-step]');
  const frames = document.querySelectorAll<HTMLElement>('[data-frame]');
  const marks = document.querySelectorAll<HTMLElement>('[data-mark]');
  if (steps.length === 0) return;
  let current = -1;
  let queued = false;

  const rail = document.querySelector<HTMLElement>('[data-rail]');
  const track = rail?.parentElement ?? null;

  const update = (): void => {
    queued = false;
    if (rail && track && wide.matches) {
      rail.style.setProperty('--p', String(railProgress(track.getBoundingClientRect(), window.innerHeight * 0.5)));
    }
    const index = wide.matches
      ? activeStep(
          [...steps].map((s) => s.getBoundingClientRect()),
          window.innerHeight * 0.5,
        )
      : 0;
    if (index === current) return;
    current = index;
    setActive(steps, index);
    setActive(frames, index);
    marks.forEach((m, i) => m.toggleAttribute('data-done', i <= index));
  };
  const queue = (): void => {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(update);
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue, { passive: true });
  wide.addEventListener('change', queue);
  update();
}

function setUpHeader(): void {
  const header = document.querySelector<HTMLElement>('[data-header]');
  if (!header) return;
  const sync = (): void => {
    header.toggleAttribute('data-scrolled', window.scrollY > 8);
  };
  window.addEventListener('scroll', sync, { passive: true });
  sync();
}

function setUpCopy(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    const label = button.querySelector('[data-copy-label]');
    const status = document.getElementById(button.dataset.copyStatus ?? '');
    button.addEventListener('click', () => {
      const text = document.getElementById(button.dataset.copy ?? '')?.textContent?.trim() ?? '';
      navigator.clipboard.writeText(text).then(
        () => {
          if (label) label.textContent = 'Copied';
          if (status) status.textContent = 'Commands copied';
          window.setTimeout(() => {
            if (label) label.textContent = 'Copy';
            if (status) status.textContent = '';
          }, COPIED_MS);
        },
        () => {
          if (status) status.textContent = 'Copy failed. Select the commands and copy them by hand.';
        },
      );
    });
  }
}

const TILT_MAX_DEG = 3;
const COUNT_MS = 1100;

function setUpTilt(): void {
  if (reducedMotion.matches || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  for (const card of document.querySelectorAll<HTMLElement>('[data-tilt]')) {
    card.addEventListener('pointermove', (event) => {
      const box = card.getBoundingClientRect();
      const { rx, ry } = tiltFor(event.clientX - box.left, event.clientY - box.top, box.width, box.height, TILT_MAX_DEG);
      card.setAttribute('data-tilting', '');
      card.style.setProperty('--rx', `${rx}deg`);
      card.style.setProperty('--ry', `${ry}deg`);
    });
    card.addEventListener('pointerleave', () => {
      card.removeAttribute('data-tilting');
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  }
}

// Measured figures count up once when they come into view. The final value
// is already in the HTML, so without JavaScript (or with reduced motion) the
// real number is what shows.
function setUpCounts(): void {
  const figures = document.querySelectorAll<HTMLElement>('[data-count]');
  if (reducedMotion.matches || !('IntersectionObserver' in window)) return;
  const run = (el: HTMLElement): void => {
    const target = Number(el.dataset.count);
    const suffix = el.dataset.suffix ?? '';
    if (!Number.isFinite(target)) return;
    const start = performance.now();
    const frame = (now: number): void => {
      const t = (now - start) / COUNT_MS;
      el.textContent = `${countAt(target, t).toLocaleString('en-US')}${suffix}`;
      if (t < 1) window.requestAnimationFrame(frame);
    };
    window.requestAnimationFrame(frame);
  };
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        run(entry.target as HTMLElement);
      }
    },
    { threshold: 0.6 },
  );
  for (const el of figures) observer.observe(el);
}

// The privacy film plays only while on screen, and never with reduced motion.
function setUpFilm(): void {
  const video = document.querySelector<HTMLVideoElement>('[data-film]');
  if (!video || reducedMotion.matches || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        if (video.preload === 'none') video.preload = 'auto';
        video.play().catch(() => {
          // autoplay refused: the poster frame stays, which is fine
        });
      } else {
        video.pause();
      }
    }
  });
  observer.observe(video);
}

// The luminous border on a card follows the pointer. Only two custom
// properties change; the border itself fades in by opacity.
function setUpGlow(): void {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  for (const card of document.querySelectorAll<HTMLElement>('[data-glow]')) {
    card.addEventListener('pointermove', (event) => {
      const box = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${event.clientX - box.left}px`);
      card.style.setProperty('--my', `${event.clientY - box.top}px`);
    });
  }
}

// A link to a disclosure ("Run in your browser", the iPhone question) opens it
// before the page jumps there, so the answer is visible on arrival.
function setUpDisclosureLinks(): void {
  const openFor = (hash: string): void => {
    const id = decodeURIComponent(hash.slice(1));
    const target = id ? document.getElementById(id) : null;
    if (target instanceof HTMLDetailsElement) target.open = true;
  };
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
    link.addEventListener('click', () => openFor(link.getAttribute('href') ?? ''));
  }
  openFor(window.location.hash);
  window.addEventListener('hashchange', () => openFor(window.location.hash));
}
// The card for the visitor's own device gets the primary button and a note.
function setUpRecommended(): void {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const id = platformFor(navigator.userAgent, nav.userAgentData?.platform ?? '');
  if (!id) return;
  const button = document.querySelector<HTMLAnchorElement>(`[data-download="${id}"]`);
  const card = button?.closest<HTMLElement>('.lp-dl');
  if (!button || !card) return;
  button.classList.replace('lp-btn-secondary', 'lp-btn-primary');
  card.setAttribute('data-recommended', '');
  card.querySelector<HTMLElement>('[data-for-you]')?.removeAttribute('hidden');
}

setUpTheme();
setUpHeader();
setUpRecommended();
setUpGlow();
setUpDisclosureLinks();
setUpReveals();
setUpWalkthrough();
setUpCopy();
setUpTilt();
setUpCounts();
setUpFilm();

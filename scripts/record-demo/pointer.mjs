/**
 * The pointer a viewer of the README demo follows: drawn into the page, moved
 * along an eased arc. A headless browser paints no cursor of its own, so the
 * recording has to carry one it can see.
 *
 * The routly.app site records the video in its hero with a copy of this
 * module; a change to how the pointer looks belongs in both.
 */

/**
 * Runs in the page before the app's own scripts, on every document the tour
 * opens. It changes three things and nothing else:
 *
 * - the theme, to dark, because the landing page is dark;
 * - the dashboard's remembered view, to the overview, so the tour's way back to
 *   the map passes through the KPI cards on every run rather than on the first;
 * - the sidebar's "This is the demo" card, hidden — it is right for the demo and
 *   reads as a disclaimer on the product once it is playing on the marketing page.
 *
 * Then it draws the pointer, which follows the real mouse events Playwright sends,
 * so hover states in the app are the app's own.
 */
export function stagePage() {
  try {
    localStorage.setItem('routly-theme', 'dark');
    localStorage.setItem('routly-dashboard-view', 'overview');
  } catch {
    // Storage blocked: the run comes out light and is worth redoing.
  }

  const ARROW =
    '<svg width="24" height="30" viewBox="0 0 24 30" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M3 2.5v20.4l5.2-4.9 3.5 8 3.7-1.6-3.4-7.8h7.2z" fill="#fff" stroke="#111" ' +
    'stroke-width="1.5" stroke-linejoin="round"/></svg>';

  const CSS = `
    #tour-pointer { position: fixed; left: 0; top: 0; z-index: 2147483647; pointer-events: none;
      margin: -2.5px 0 0 -3px; will-change: transform; filter: drop-shadow(0 2px 3px rgb(0 0 0 / 0.5)); }
    #tour-pointer svg { display: block; transform-origin: 3px 2.5px; transition: transform 110ms ease-out; }
    #tour-pointer.is-down svg { transform: scale(0.86); }
    .tour-ripple { position: fixed; z-index: 2147483646; pointer-events: none; width: 46px; height: 46px;
      margin: -23px 0 0 -23px; border-radius: 50%; border: 2px solid rgb(202 255 0 / 0.9);
      animation: tour-ripple 560ms cubic-bezier(0.2, 0.7, 0.3, 1) forwards; }
    @keyframes tour-ripple { from { transform: scale(0.2); opacity: 1; } to { transform: scale(1.15); opacity: 0; } }
  `;

  const install = () => {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);

    const pointer = document.createElement('div');
    pointer.id = 'tour-pointer';
    pointer.innerHTML = ARROW;
    document.documentElement.append(pointer);

    const options = { capture: true, passive: true };
    addEventListener(
      'mousemove',
      (e) => {
        pointer.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      },
      options
    );
    addEventListener(
      'mousedown',
      (e) => {
        pointer.classList.add('is-down');
        const ring = document.createElement('div');
        ring.className = 'tour-ripple';
        ring.style.left = `${e.clientX}px`;
        ring.style.top = `${e.clientY}px`;
        ring.addEventListener('animationend', () => ring.remove());
        document.documentElement.append(ring);
      },
      options
    );
    addEventListener('mouseup', () => pointer.classList.remove('is-down'), options);

    let card = null;
    const hideCard = () => {
      if (card?.isConnected) return;
      card = [...document.querySelectorAll('div')].find(
        (node) =>
          node.children.length < 4 && node.textContent?.trim().startsWith('This is the demo')
      );
      if (card) card.style.display = 'none';
    };
    new MutationObserver(() => requestAnimationFrame(hideCard)).observe(document.body, {
      childList: true,
      subtree: true,
    });
    hideCard();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Slow out of rest, fast through the middle, slow into the target — the way a hand moves. */
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function createPointer(page) {
  let at = { x: 0, y: 0 };

  /** Moves along a shallow arc: nobody drags a mouse along a ruler. */
  async function glide(to, ms) {
    const from = { ...at };
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1) return;
    const duration = ms ?? Math.min(1100, 380 + distance * 0.6);
    const bend = Math.min(70, distance * 0.14);
    const control = {
      x: (from.x + to.x) / 2 - (dy / distance) * bend,
      y: (from.y + to.y) / 2 + (dx / distance) * bend,
    };

    const start = performance.now();
    for (;;) {
      const t = Math.min(1, (performance.now() - start) / duration);
      const e = ease(t);
      const u = 1 - e;
      at = {
        x: u * u * from.x + 2 * u * e * control.x + e * e * to.x,
        y: u * u * from.y + 2 * u * e * control.y + e * e * to.y,
      };
      await page.mouse.move(at.x, at.y);
      if (t === 1) return;
      await sleep(8);
    }
  }

  async function click(to) {
    await glide(to);
    await sleep(90);
    await page.mouse.down();
    await sleep(110);
    await page.mouse.up();
  }

  /** Where to aim on an element: its centre, or `fromLeft` pixels in for a label. */
  async function aim(locator, fromLeft) {
    await locator.waitFor({ state: 'visible', timeout: 30_000 });
    const box = await locator.boundingBox();
    return { x: box.x + (fromLeft ?? box.width / 2), y: box.y + box.height / 2 };
  }

  async function place(to) {
    at = { ...to };
    await page.mouse.move(at.x, at.y);
  }

  return { aim, click, glide, place };
}

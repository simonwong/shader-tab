// Raw DevTools Protocol access to an agent-browser session, for what the CLI cannot do: touch,
// IME composition, media features it does not know, and several tabs sharing one storage.
import { browserSession } from './browser.mjs';

const KEYS = {
  Enter: ['Enter', 13, '\r'],
  Escape: ['Escape', 27],
  Tab: ['Tab', 9],
  ' ': ['Space', 32, ' '],
  ArrowLeft: ['ArrowLeft', 37],
  ArrowUp: ['ArrowUp', 38],
  ArrowRight: ['ArrowRight', 39],
  ArrowDown: ['ArrowDown', 40],
  ',': ['Comma', 188],
};
const MODIFIERS = { ctrl: 2, shift: 8 };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Page function: the element's middle, once it is in view and has stopped moving; a click by position misses one that moves. */
const SETTLED = `async e => {
  if (!e) return null;
  e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const place = () => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  let last = place(), still = 0;
  for (let i = 0; i < 60 && still < 2; i++) {
    await new Promise(done => { requestAnimationFrame(done); setTimeout(done, 100); });
    const now = place();
    still = now[0] === last[0] && now[1] === last[1] ? still + 1 : 0;
    last = now;
  }
  return last;
}`;

/** Opens a browser and resolves to `{ context, close }`; the tabs of a context share a storage of their own. */
export async function openBrowser(name) {
  const session = browserSession(name);
  session.run('open', 'about:blank');
  const socket = new WebSocket(session.run('get', 'cdp-url').cdpUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve);
    socket.addEventListener('error', () => reject(new Error('Could not reach the browser.')));
  });
  let id = 0;
  const pending = new Map();
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    const call = pending.get(message.id);
    if (!call) return;
    pending.delete(message.id);
    if (message.error) call.reject(new Error(`${call.method}: ${message.error.message}`));
    else call.resolve(message.result);
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      pending.set(++id, { method, resolve, reject });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });

  async function openTab(browserContextId, url, { init, width, height, touch, features = {} }) {
    const { targetId } = await send('Target.createTarget', {
      url: 'about:blank',
      browserContextId,
    });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);
    await call('Page.enable');
    // Every tab believes it is the focused one, as the user's current tab is.
    await call('Emulation.setFocusEmulationEnabled', { enabled: true });
    await call('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    if (touch) await call('Emulation.setTouchEmulationEnabled', { enabled: true });
    await call('Emulation.setEmulatedMedia', {
      features: Object.entries(features).map(([feature, value]) => ({ name: feature, value })),
    });
    for (const source of init) await call('Page.addScriptToEvaluateOnNewDocument', { source });
    await call('Page.navigate', { url });

    const evaluate = async expression => {
      const { result, exceptionDetails } = await call('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
        userGesture: true,
      });
      if (exceptionDetails)
        throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    };
    const waitFor = async (expression, ms = 25_000) => {
      const end = Date.now() + ms;
      for (;;) {
        if (await evaluate(`(async()=>Boolean(await (${expression})))()`).catch(() => false))
          return;
        if (Date.now() > end) throw new Error(`Timed out waiting for ${expression}`);
        await sleep(40);
      }
    };
    const center = async selector => {
      const at = await evaluate(
        `(${SETTLED})(document.querySelector(${JSON.stringify(selector)}))`,
      );
      if (!at) throw new Error(`Nothing matches ${selector}`);
      return at;
    };
    let held = false;
    let pointer = [0, 0];
    /** One mouse event; a move between a press and its release drags. */
    const mouse = async (type, x = pointer[0], y = pointer[1]) => {
      pointer = [x, y];
      if (type !== 'mouseMoved') held = type === 'mousePressed';
      await call('Input.dispatchMouseEvent', {
        type,
        x,
        y,
        button: held || type === 'mouseReleased' ? 'left' : 'none',
        buttons: held ? 1 : 0,
        clickCount: type === 'mouseMoved' ? 0 : 1,
      });
    };
    return {
      call,
      evaluate,
      waitFor,
      sleep,
      center,
      mouse,
      /** Presses a key; `composing` sends it the way an input method does. */
      press: async (key, { ctrl, shift, composing } = {}) => {
        const [code, keyCode, text] = KEYS[key];
        const event = {
          key,
          code,
          windowsVirtualKeyCode: composing ? 229 : keyCode,
          modifiers: (ctrl ? MODIFIERS.ctrl : 0) | (shift ? MODIFIERS.shift : 0),
        };
        const typed = composing || ctrl ? undefined : text;
        await call('Input.dispatchKeyEvent', { type: 'keyDown', ...event, text: typed });
        await call('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
      },
      compose: text =>
        call('Input.imeSetComposition', {
          text,
          selectionStart: text.length,
          selectionEnd: text.length,
        }),
      type: text => call('Input.insertText', { text }),
      tap: async selector => {
        const [x, y] = await center(selector);
        await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await sleep(40);
        await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      },
      click: async selector => {
        const [x, y] = await center(selector);
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await mouse(type, x, y);
      },
      focus: async selector => {
        const found = await evaluate(
          `(e=>{e?.focus();return Boolean(e)})(document.querySelector(${JSON.stringify(selector)}))`,
        );
        if (!found) throw new Error(`Nothing matches ${selector}`);
      },
    };
  }

  return {
    context: async () => {
      const { browserContextId } = await send('Target.createBrowserContext');
      return {
        tab: (url, options) => openTab(browserContextId, url, options),
        close: () => send('Target.disposeBrowserContext', { browserContextId }),
      };
    },
    close: () => {
      socket.close();
      session.close();
    },
  };
}

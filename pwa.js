import {
  isStandaloneMode,
  isIosSafari,
  shouldShowInstallButton,
  getInstallInstructions,
} from './pwa-logic.js';

const DISMISS_KEY = 'bs_pwa_install_dismissed_v1';

let deferredPrompt = null;
let installed = false;
let dismissed = false;
let waitingWorker = null;
let modalEl = null;

try {
  dismissed = sessionStorage.getItem(DISMISS_KEY) === '1';
} catch (_) {
  dismissed = false;
}

function getStandalone() {
  const mql = window.matchMedia && window.matchMedia('(display-mode: standalone)');
  return isStandaloneMode({
    displayModeStandalone: Boolean(mql && mql.matches),
    navigatorStandalone: Boolean(window.navigator.standalone),
    referrer: document.referrer || '',
  });
}

function getCurrentGameState() {
  try {
    return typeof window.__bsGetState === 'function' ? window.__bsGetState() : 'splash';
  } catch (_) {
    return 'splash';
  }
}

function ensureStyles() {
  if (document.getElementById('bs-pwa-styles')) return;
  const style = document.createElement('style');
  style.id = 'bs-pwa-styles';
  style.textContent = `
    #bs-offline-banner {
      position: fixed;
      top: max(10px, env(safe-area-inset-top));
      left: 50%;
      transform: translateX(-50%);
      z-index: 40;
      display: none;
      align-items: center;
      gap: 8px;
      padding: 7px 14px;
      border-radius: 999px;
      background: rgba(15, 19, 30, 0.94);
      border: 1px solid rgba(255, 184, 107, 0.5);
      color: #ffe2bd;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.01em;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      white-space: nowrap;
      pointer-events: none;
    }
    #bs-offline-banner.is-visible { display: flex; }
    #bs-offline-banner .bs-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #ffb86b;
      flex: 0 0 auto;
    }

    #bs-install-bar {
      position: fixed;
      right: max(14px, env(safe-area-inset-right));
      bottom: max(14px, env(safe-area-inset-bottom));
      z-index: 35;
      display: none;
      align-items: center;
      gap: 4px;
      padding: 4px 4px 4px 6px;
      border-radius: 14px;
      background: rgba(15, 20, 32, 0.92);
      border: 1px solid rgba(74, 141, 255, 0.45);
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      touch-action: manipulation;
    }
    #bs-install-bar.is-visible { display: flex; }
    @media (max-width: 560px) {
      #bs-install-bar {
        left: 50%;
        right: auto;
        transform: translateX(-50%);
        bottom: max(12px, env(safe-area-inset-bottom));
      }
    }
    .bs-install-btn {
      appearance: none;
      border: 0;
      background: #4a8dff;
      color: #ffffff;
      font-family: inherit;
      font-size: 13px;
      font-weight: 800;
      padding: 8px 14px;
      border-radius: 10px;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s ease, transform 0.12s ease;
    }
    .bs-install-btn:hover { background: #5c99ff; }
    .bs-install-btn:active { transform: scale(0.97); }
    .bs-install-dismiss {
      appearance: none;
      border: 0;
      background: transparent;
      color: #9ea8be;
      font-family: inherit;
      font-size: 16px;
      line-height: 1;
      width: 30px;
      height: 30px;
      border-radius: 9px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .bs-install-dismiss:hover { background: rgba(255, 255, 255, 0.1); color: #fff; }

    #bs-update-toast {
      position: fixed;
      left: max(14px, env(safe-area-inset-left));
      bottom: max(14px, env(safe-area-inset-bottom));
      z-index: 38;
      display: none;
      align-items: center;
      gap: 10px;
      padding: 8px 10px 8px 14px;
      border-radius: 12px;
      background: rgba(15, 20, 32, 0.94);
      border: 1px solid rgba(98, 224, 168, 0.45);
      color: #e8ecf7;
      font-size: 12px;
      font-weight: 700;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
    }
    #bs-update-toast.is-visible { display: flex; }
    #bs-update-toast button {
      appearance: none;
      border: 0;
      background: #62e0a8;
      color: #08120c;
      font-family: inherit;
      font-size: 12px;
      font-weight: 800;
      padding: 6px 10px;
      border-radius: 8px;
      cursor: pointer;
    }

    #bs-install-modal {
      position: fixed;
      inset: 0;
      z-index: 60;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: rgba(5, 7, 12, 0.72);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      touch-action: manipulation;
    }
    #bs-install-modal.is-visible { display: flex; }
    .bs-modal-card {
      width: 100%;
      max-width: 340px;
      border-radius: 20px;
      background: linear-gradient(180deg, #171d2e 0%, #0e121d 100%);
      border: 1px solid rgba(74, 141, 255, 0.35);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
      padding: 22px;
      color: #eef2fb;
      text-align: left;
    }
    .bs-modal-head {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 14px;
    }
    .bs-modal-head img {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      border: 1px solid rgba(120, 160, 255, 0.35);
      flex: 0 0 auto;
    }
    .bs-modal-title {
      font-size: 17px;
      font-weight: 800;
      margin: 0;
      color: #fff;
    }
    .bs-modal-sub {
      font-size: 12px;
      color: #9ea8be;
      margin: 2px 0 0;
    }
    .bs-modal-steps {
      margin: 0 0 18px;
      padding-left: 18px;
      color: #d3dcf0;
      font-size: 13px;
      line-height: 1.55;
    }
    .bs-modal-steps li + li { margin-top: 6px; }
    .bs-modal-close {
      appearance: none;
      width: 100%;
      border: 0;
      background: #4a8dff;
      color: #fff;
      font-family: inherit;
      font-size: 14px;
      font-weight: 800;
      padding: 11px 14px;
      border-radius: 12px;
      cursor: pointer;
    }
    .bs-modal-close:hover { background: #5c99ff; }
  `;
  document.head.appendChild(style);
}

function createInstallIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '15');
  svg.setAttribute('height', '15');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.5');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const p1 = document.createElementNS(ns, 'path');
  p1.setAttribute('d', 'M12 3v12');
  const p2 = document.createElementNS(ns, 'path');
  p2.setAttribute('d', 'm7 10 5 5 5-5');
  const p3 = document.createElementNS(ns, 'path');
  p3.setAttribute('d', 'M5 21h14');
  svg.append(p1, p2, p3);
  return svg;
}

function closeModal() {
  if (modalEl) modalEl.classList.remove('is-visible');
}

function openInstallGuide(info) {
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = 'bs-install-modal';
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    modalEl.setAttribute('aria-label', 'Install Blind Spot');
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closeModal();
    });
    document.body.appendChild(modalEl);
  }

  const card = document.createElement('div');
  card.className = 'bs-modal-card';

  const head = document.createElement('div');
  head.className = 'bs-modal-head';
  const img = document.createElement('img');
  img.src = '/icons/icon-192.png';
  img.alt = 'Blind Spot icon';
  const meta = document.createElement('div');
  const title = document.createElement('h2');
  title.className = 'bs-modal-title';
  title.textContent = info.title;
  const sub = document.createElement('p');
  sub.className = 'bs-modal-sub';
  sub.textContent = 'Play full screen and offline';
  meta.append(title, sub);
  head.append(img, meta);

  const list = document.createElement('ol');
  list.className = 'bs-modal-steps';
  for (const step of info.steps) {
    const li = document.createElement('li');
    li.textContent = step;
    list.appendChild(li);
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'bs-modal-close';
  closeBtn.textContent = 'Got it';
  closeBtn.addEventListener('click', closeModal);

  card.append(head, list, closeBtn);
  modalEl.replaceChildren(card);
  modalEl.classList.add('is-visible');
}

function initPwa() {
  ensureStyles();

  // Offline banner
  const offlineBanner = document.createElement('div');
  offlineBanner.id = 'bs-offline-banner';
  offlineBanner.setAttribute('role', 'status');
  offlineBanner.setAttribute('aria-live', 'polite');
  const dot = document.createElement('span');
  dot.className = 'bs-dot';
  const offlineText = document.createElement('span');
  offlineText.textContent = 'Offline · Solo play ready';
  offlineBanner.append(dot, offlineText);
  document.body.appendChild(offlineBanner);

  const syncOnline = () => {
    offlineBanner.classList.toggle('is-visible', !navigator.onLine);
  };
  syncOnline();
  window.addEventListener('online', syncOnline);
  window.addEventListener('offline', syncOnline);

  // Install bar
  const installBar = document.createElement('div');
  installBar.id = 'bs-install-bar';
  const installBtn = document.createElement('button');
  installBtn.type = 'button';
  installBtn.className = 'bs-install-btn';
  installBtn.append(createInstallIcon(), document.createTextNode('Install App'));
  const dismissBtn = document.createElement('button');
  dismissBtn.type = 'button';
  dismissBtn.className = 'bs-install-dismiss';
  dismissBtn.setAttribute('aria-label', 'Dismiss install prompt');
  dismissBtn.textContent = '×';
  installBar.append(installBtn, dismissBtn);
  document.body.appendChild(installBar);

  const syncInstallBar = () => {
    const show = shouldShowInstallButton({
      standalone: getStandalone(),
      dismissed,
      installed,
      gameState: getCurrentGameState(),
    });
    installBar.classList.toggle('is-visible', show);
  };

  installBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          installed = true;
        }
      } catch (_) {
        // Fallback silently if prompt throws
      } finally {
        deferredPrompt = null;
        syncInstallBar();
      }
      return;
    }
    const info = getInstallInstructions({
      hasDeferredPrompt: false,
      iosSafari: isIosSafari({
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        maxTouchPoints: navigator.maxTouchPoints,
      }),
    });
    openInstallGuide(info);
  });

  dismissBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    dismissed = true;
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch (_) {}
    syncInstallBar();
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    syncInstallBar();
  });

  window.addEventListener('appinstalled', () => {
    installed = true;
    deferredPrompt = null;
    closeModal();
    syncInstallBar();
  });

  if (window.matchMedia) {
    const mql = window.matchMedia('(display-mode: standalone)');
    if (mql.addEventListener) mql.addEventListener('change', syncInstallBar);
  }

  // Keep install bar hidden during active matches
  syncInstallBar();
  window.setInterval(syncInstallBar, 350);

  // Update toast when a new service worker is waiting
  const updateToast = document.createElement('div');
  updateToast.id = 'bs-update-toast';
  const updateLabel = document.createElement('span');
  updateLabel.textContent = 'New version ready';
  const reloadBtn = document.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.textContent = 'Update';
  reloadBtn.addEventListener('click', () => {
    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  });
  updateToast.append(updateLabel, reloadBtn);
  document.body.appendChild(updateToast);

  // Register Service Worker
  if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      if (getCurrentGameState() === 'play') return;
      refreshing = true;
      window.location.reload();
    });

    const handleWaiting = (worker) => {
      if (!worker || !navigator.serviceWorker.controller) return;
      waitingWorker = worker;
      const gs = getCurrentGameState();
      if (gs === 'splash' || gs === 'menu') {
        worker.postMessage({ type: 'SKIP_WAITING' });
      } else {
        updateToast.classList.add('is-visible');
      }
    };

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then((reg) => {
          if (reg.waiting) handleWaiting(reg.waiting);
          reg.addEventListener('updatefound', () => {
            const nw = reg.installing;
            if (!nw) return;
            nw.addEventListener('statechange', () => {
              if (nw.state === 'installed') handleWaiting(nw);
            });
          });
          reg.update().catch(() => {});
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              reg.update().catch(() => {});
            }
          });
        })
        .catch(() => {});
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPwa, { once: true });
} else {
  initPwa();
}

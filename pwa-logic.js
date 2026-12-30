const INSTALL_MENU_STATES = new Set([
  'splash',
  'menu',
  'ready',
  'settings',
  'shop',
  'chars',
  'howto',
  'results',
  'online',
  'lobby',
  'loadout',
  'missions',
  'custom',
  'plook',
  'setup',
  'profile',
  'ach',
  'spin',
]);

export function isStandaloneMode({
  displayModeStandalone = false,
  navigatorStandalone = false,
  referrer = '',
} = {}) {
  return Boolean(
    displayModeStandalone ||
      navigatorStandalone ||
      (typeof referrer === 'string' && referrer.startsWith('android-app://'))
  );
}

export function isIosDevice({ userAgent = '', platform = '', maxTouchPoints = 0 } = {}) {
  const ua = String(userAgent);
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // iPadOS 13+ reports MacIntel with touch points
  return platform === 'MacIntel' && maxTouchPoints > 1;
}

export function isIosSafari(env = {}) {
  if (!isIosDevice(env)) return false;
  const ua = String(env.userAgent || '');
  return !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
}

export function shouldShowInstallButton({
  standalone = false,
  dismissed = false,
  installed = false,
  gameState = 'splash',
} = {}) {
  if (standalone || dismissed || installed) return false;
  if (!gameState) return true;
  return INSTALL_MENU_STATES.has(gameState);
}

export function getInstallInstructions({ hasDeferredPrompt = false, iosSafari = false } = {}) {
  if (hasDeferredPrompt) {
    return {
      mode: 'prompt',
      title: 'Install Blind Spot',
      steps: [],
    };
  }
  if (iosSafari) {
    return {
      mode: 'ios',
      title: 'Install Blind Spot',
      steps: [
        'Tap the Share button in Safari.',
        'Scroll down and choose "Add to Home Screen".',
        'Tap "Add" to play Blind Spot full screen.',
      ],
    };
  }
  return {
    mode: 'manual',
    title: 'Install Blind Spot',
    steps: [
      'Open your browser menu (⋮ or ⋯).',
      'Choose "Install app" or "Add to Home screen".',
      'Launch Blind Spot right from your home screen.',
    ],
  };
}

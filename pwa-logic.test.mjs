import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isStandaloneMode,
  isIosDevice,
  isIosSafari,
  shouldShowInstallButton,
  getInstallInstructions,
} from './pwa-logic.js';

test('isStandaloneMode detects display-mode, iOS standalone, and TWA referrer', () => {
  assert.equal(isStandaloneMode({}), false);
  assert.equal(isStandaloneMode({ displayModeStandalone: true }), true);
  assert.equal(isStandaloneMode({ navigatorStandalone: true }), true);
  assert.equal(isStandaloneMode({ referrer: 'android-app://com.example.app' }), true);
  assert.equal(isStandaloneMode({ referrer: 'https://example.com' }), false);
});

test('isIosDevice and isIosSafari distinguish Safari from third-party iOS browsers', () => {
  const iphoneSafari = {
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  };
  const iphoneChrome = {
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0.0.0 Mobile/15E148 Safari/604.1',
  };
  const ipadOs = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 5 };
  const macDesktop = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 0 };

  assert.equal(isIosDevice(iphoneSafari), true);
  assert.equal(isIosSafari(iphoneSafari), true);
  assert.equal(isIosDevice(iphoneChrome), true);
  assert.equal(isIosSafari(iphoneChrome), false);
  assert.equal(isIosDevice(ipadOs), true);
  assert.equal(isIosDevice(macDesktop), false);
});

test('shouldShowInstallButton hides button during gameplay, standalone, dismissed, or installed', () => {
  assert.equal(shouldShowInstallButton({ gameState: 'splash' }), true);
  assert.equal(shouldShowInstallButton({ gameState: 'menu' }), true);
  assert.equal(shouldShowInstallButton({ gameState: 'play' }), false);
  assert.equal(shouldShowInstallButton({ gameState: 'countdown' }), false);
  assert.equal(shouldShowInstallButton({ gameState: 'matchEnd' }), false);
  assert.equal(shouldShowInstallButton({ standalone: true, gameState: 'menu' }), false);
  assert.equal(shouldShowInstallButton({ dismissed: true, gameState: 'menu' }), false);
  assert.equal(shouldShowInstallButton({ installed: true, gameState: 'menu' }), false);
});

test('getInstallInstructions returns prompt, iOS, or manual guidance', () => {
  assert.equal(getInstallInstructions({ hasDeferredPrompt: true }).mode, 'prompt');
  const ios = getInstallInstructions({ hasDeferredPrompt: false, iosSafari: true });
  assert.equal(ios.mode, 'ios');
  assert.ok(ios.steps.some((s) => s.includes('Share')));
  assert.ok(ios.steps.some((s) => s.includes('Add to Home Screen')));
  const manual = getInstallInstructions({ hasDeferredPrompt: false, iosSafari: false });
  assert.equal(manual.mode, 'manual');
  assert.equal(manual.steps.length, 3);
});

// DOM-sequence regression test for the mobile nav focus restore.
// The repo has no browser test runner, so this exercises the exact event
// ordering with fake DOM nodes instead of asserting on source text:
// focus a mobile link, the browser blurs it to <body> during resize, then
// the matchMedia change handler runs and must still restore focus.
// Run with: node --experimental-strip-types --test tests/site-nav-focus.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { createMobileMenuFocusTracker } from '../components/app/site-nav-focus.ts';

function fakeDom() {
  const body = { name: 'body' };
  const menuButton = { name: 'menuButton' };
  const mobileLink = { name: 'mobileLink' };
  const outsideLink = { name: 'outsideLink' };
  const menu = {
    contains: (target) => target === mobileLink,
  };
  const desktopLink = {
    focused: false,
    focus() {
      this.focused = true;
    },
  };
  return { body, menuButton, mobileLink, outsideLink, menu, desktopLink };
}

test('restores focus after resize blurs the mobile link to body first', () => {
  const { body, menuButton, mobileLink, menu, desktopLink } = fakeDom();
  const tracker = createMobileMenuFocusTracker({
    menuButton,
    getMenu: () => menu,
  });

  // 1. Keyboard user tabs into the open mobile menu.
  tracker.handleFocusIn(mobileLink);
  // 2. Resize past lg: the browser blurs the now-hidden link to <body>
  //    before the matchMedia change handler runs.
  const activeElementAtHandlerTime = body;
  // 3. Handler decides whether to move focus to the desktop nav.
  if (tracker.consumeRestoreIntent(activeElementAtHandlerTime)) {
    desktopLink.focus();
  }

  assert.equal(desktopLink.focused, true);
});

test('does not steal focus the user already moved outside the menu', () => {
  const { body, menuButton, mobileLink, outsideLink, menu } = fakeDom();
  const tracker = createMobileMenuFocusTracker({
    menuButton,
    getMenu: () => menu,
  });

  tracker.handleFocusIn(mobileLink);
  tracker.handleFocusIn(outsideLink);
  assert.equal(tracker.consumeRestoreIntent(outsideLink), false);

  tracker.handleFocusIn(menuButton);
  tracker.handlePointerDown(body);
  assert.equal(tracker.consumeRestoreIntent(body), false);
});

test('still restores when focus is in the menu at handler time', () => {
  const { menuButton, mobileLink, menu } = fakeDom();
  const tracker = createMobileMenuFocusTracker({
    menuButton,
    getMenu: () => menu,
  });

  assert.equal(tracker.consumeRestoreIntent(mobileLink), true);
  // Intent is consumed once, not replayed on the next resize.
  assert.equal(tracker.consumeRestoreIntent(mobileLink), true);
  tracker.handleFocusIn(mobileLink);
  assert.equal(tracker.consumeRestoreIntent(mobileLink), true);
  assert.equal(
    tracker.consumeRestoreIntent({ name: 'body' }),
    false,
    'a second desktop crossing without new focus must not restore again'
  );
});

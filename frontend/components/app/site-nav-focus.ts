type FocusContainer = {
  contains: (target: Node | null) => boolean;
};

/**
 * Tracks whether focus was last inside the mobile menu (or on its button)
 * before a resize. Browsers can blur a focused mobile link to <body> before
 * the matchMedia change handler runs, so document.activeElement alone is
 * not enough to decide whether focus should move to the desktop nav.
 * Intent is cleared when focus or a pointer press lands outside the menu,
 * so a later resize never steals focus the user has already moved.
 */
export function createMobileMenuFocusTracker({
  menuButton,
  getMenu,
}: {
  menuButton: unknown;
  getMenu: () => FocusContainer | null;
}) {
  let focusWasInMobileMenu = false;

  const isInMobileMenu = (target: unknown) =>
    target === menuButton || Boolean(getMenu()?.contains(target as Node));

  return {
    handleFocusIn(target: unknown) {
      focusWasInMobileMenu = isInMobileMenu(target);
    },
    handlePointerDown(target: unknown) {
      if (!isInMobileMenu(target)) {
        focusWasInMobileMenu = false;
      }
    },
    consumeRestoreIntent(activeElement: unknown) {
      const shouldRestore = focusWasInMobileMenu || isInMobileMenu(activeElement);
      focusWasInMobileMenu = false;
      return shouldRestore;
    },
  };
}

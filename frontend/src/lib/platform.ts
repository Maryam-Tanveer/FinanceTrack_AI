/** "⌘" on Apple devices, "Ctrl" elsewhere: the modifier for keyboard shortcuts. */
export const modifierKeyLabel = (): string =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl';

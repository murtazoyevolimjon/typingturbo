import { normalizeChar } from './normalize.js';

// Klaviatura hodisasini yozish amaliga o'giradi. Yozishga aloqasi yo'q tugmalar uchun null.
export function keyAction(e) {
  if (e.key === 'Backspace') return { kind: e.ctrlKey || e.altKey ? 'word' : 'back' };
  if (e.key === ' ') return { kind: 'space' };
  if (e.key.length !== 1 || e.metaKey) return null;
  if ((e.ctrlKey || e.altKey) && !e.getModifierState?.('AltGraph')) return null; // Ctrl+C, Ctrl+R va h.k. ishlasin
  return { kind: 'char', ch: normalizeChar(e.key) };
}

export function applyAction(session, a, now) {
  switch (a.kind) {
    case 'back': return session.backspace();
    case 'word': return session.deleteWord();
    case 'space': return session.space();
    default: return session.type(a.ch, now);
  }
}

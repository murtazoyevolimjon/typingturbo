import { esc } from './esc.js';

// Ismdan barqaror rang: bir xil ism — har doim bir xil avatar
export function hueOf(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

export const avatarColor = (name) => `hsl(${hueOf(name)} 62% 46%)`;

export function avatarHtml(name, cls = '') {
  const initial = esc([...name][0]?.toUpperCase() || '?');
  return `<span class="avatar ${cls}" style="background:${avatarColor(name)}">${initial}</span>`;
}

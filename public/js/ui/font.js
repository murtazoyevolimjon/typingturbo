const FONT_PX = [20, 26, 32, 40];

// Matn shrifti va satr balandligi (butun piksel — satr surilishi aniq bo'lishi uchun).
export function applyFontTo(viewport, level) {
  const scale = window.innerWidth < 640 ? 0.7 : 1;
  const fs = Math.round(FONT_PX[level] * scale);
  viewport.style.setProperty('--fs', `${fs}px`);
  viewport.style.setProperty('--lh', `${Math.round(fs * 1.75)}px`);
}

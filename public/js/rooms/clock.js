// Soat sinxroni: server soati bilan farqni (offset) ping namunalaridan baholaydi.
export const nowMs = () => performance.timeOrigin + performance.now();

// samples: [{ c0, c1, s }] — so'rov yuborilgan va javob kelgan mijoz vaqti, server vaqti.
// Eng kichik RTT'li namuna eng ishonchli: offset = server - (c0 + c1) / 2.
export function estimateOffset(samples) {
  let best = null;
  for (const x of samples) {
    const rtt = x.c1 - x.c0;
    if (rtt < 0) continue;
    if (!best || rtt < best.rtt) best = { rtt, offset: x.s - (x.c0 + x.c1) / 2 };
  }
  return best;
}

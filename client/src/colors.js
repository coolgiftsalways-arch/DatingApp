// A stable, pleasant gradient per person (used when they have no photo yet).
export function gradientFor(seed = '') {
  let h = 0;
  for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) % 360;
  const a = (h + 330) % 360; // keep hues warm-ish: pinks, corals, purples, ambers
  return `linear-gradient(135deg, hsl(${a} 78% 62%), hsl(${(a + 35) % 360} 82% 56%))`;
}

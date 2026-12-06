// Arah perjalanan. Rute asli (`base`) tidak berubah; arah balik hanyalah tampilan terbalik
// dengan id dan kode yang sama, sehingga run-nya tetap terkait ke rute yang sama.
export function orient(route, reverse) {
  const base = route.base ?? route;
  if (!reverse) return { ...base, reverse: false, base };
  return {
    ...base,
    points: [...base.points].reverse(),
    line: base.line ? [...base.line].reverse() : null,
    reverse: true,
    base,
  };
}

// Run lama tanpa field `reverse` dianggap arah maju.
export const sameDirection = (run, route) => Boolean(run.reverse) === Boolean(route.reverse);
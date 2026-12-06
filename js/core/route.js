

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

export const sameDirection = (run, route) => Boolean(run.reverse) === Boolean(route.reverse);
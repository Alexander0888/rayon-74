const { PI, sin, cos, exp, abs } = Math;

// A slightly lobed shoulder tucks in at the calyx. The blossom end has a
// smaller dimple. Axis lengths and inclination belong to each fruit.
export function rind(a, b) {
  const t = sin(b), r = cos(b);
  const wrinkle = sin(9 * a + t) + 0.45 * sin(12 * a - 2 * t);
  const radius = r * (1 + 0.011 * sin(3 * a + b) + 0.006 * sin(5 * a - 3 * b)
    + 0.004 * cos(7 * a + 5 * b) - 0.003 * sin(5 * a + 8 * b)
    + wrinkle * (0.002 + 0.014 * t ** 6));
  const lift = (t > 0 ? 0.105 : 0.065) * exp(-r * r * 23);
  const y = t * (1 - lift + 0.025 * r * r + 0.027 * r * wrinkle * t ** 6);
  return [sin(a) * radius, y, cos(a) * radius];
}

// Narrow, folded lanceolate blades. The midrib follows the bend, including
// the turn at the tip. Share the same silhouette at either viewing distance.
export function bladePoint(twist, u, t, curled = true) {
  const w = sin(u * PI) ** 0.84 * (1.2 - 0.34 * u);
  const ripple = curled ? 0.047 * sin(23 * u + 3 * t + twist) + 0.026 * sin(37 * u - 4 * t) : 0;
  const width = w * (1 + ripple) * (curled ? 1 - 0.78 * exp(-130 * u * u) : 1);
  const x = width * t + twist * (u * u * 0.57 - u * 0.08);
  const y = 0.113 * sin(u * PI) - 0.089 * u * u + 0.037 * twist * sin(5.9 * u)
    + w * (0.068 * abs(t) + 0.114 * twist * t * (u - 0.31) + 0.043 * t * sin(7.2 * u));
  const curl = curled ? w * t * t * (0.018 * sin(13 * u + 3 * t) - 0.052 * twist * u + 0.009 * sin(32 * u + t)) : 0;
  return [x, y + curl, u];
}

import { randomSource } from '../../../../model.js';

// One-shot air displacement, leaf friction and soft, damped contacts.
// No periodic bed; key times are fractions of the reversible food lift.
export function airClips(rate, reverse = false) {
  const random = randomSource(reverse ? 369107 : 481124);
  const entries = reverse
    ? [
        [0.917, 'air', 0.938, 0.067],
        [0.692, 'leaf', 0.493, 0.024],
        [0.553, 'leaf', 0.351, 0.027],
        [0.417, 'leaf', 0.354, 0.023],
        [0.267, 'air', 0.43, 0.059],
        [0.175, 'touch', 0.173, 0.097],
        [0.123, 'touch', 0.141, 0.082],
        [0.081, 'crumb', 0.105, 0.05],
        [0.045, 'crumb', 0.116, 0.039],
      ]
    : [
        [0.043, 'air', 0.78, 0.078],
        [0.246, 'air', 0.638, 0.06],
        [0.365, 'leaf', 0.428, 0.026],
        [0.468, 'leaf', 0.52, 0.028],
        [0.609, 'air', 0.73, 0.066],
        [0.674, 'leaf', 0.406, 0.024],
      ];
  return entries.map(([time, kind, seconds, volume]) => {
    const n = Math.round(rate * seconds);
    const pcm = new Float32Array(n);
    const leaf = kind === 'leaf',
      breeze = kind === 'air',
      impact = !leaf && !breeze;
    const count = leaf ? 22 : breeze ? 1 : kind === 'touch' ? 2 : 4;
    for (let k = 0; k < count; k++) {
      const offset = k === 0 ? 0 : Math.round(n * random() * (impact ? 0.42 : 0.808));
      const size = breeze
        ? n
        : Math.min(n - offset, Math.round(n * (leaf ? 0.043 + 0.281 * random() : 0.52 + 0.44 * random())));
      const base = leaf ? 0.14 + 0.34 * random() : breeze ? 0.05 : 0.086;
      const strength = volume * (k === 0 ? 1 : 0.31 + 0.55 * random());
      const hz = kind === 'touch' ? 125 + 56 * random() : 367 + 168 * random();
      let a = 0,
        b = 0,
        c = 0;
      for (let i = 0; i < size; i++) {
        const t = i / size,
          s = i / rate;
        const env = impact ? (1 - Math.exp(-s * 1420)) * Math.exp(-t * 7.8) : Math.sin(Math.PI * t) ** 2;
        const gain = base * (0.51 + 0.73 * env);
        a += (random() * 2 - 1 - a) * gain;
        b += (a - b) * (leaf ? 0.092 : 0.026);
        c += (a - b - c) * 0.294;
        const air = breeze
          ? c * 0.809
          : leaf
            ? a - b
            : 0.67 * c + 0.36 * Math.sin(hz * 6.283 * s * (1 - 0.35 * t)) * Math.exp(-s * 34);
        pcm[i + offset] += strength * air * env * Math.min(1, (size - i) / 68);
      }
    }
    return { time, kind, pcm, stage: reverse ? 'gather' : 'lift', reverse };
  });
}

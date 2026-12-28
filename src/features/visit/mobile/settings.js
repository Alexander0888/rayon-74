const storageKey = 'rayon74.december.touch.v1';

export const sliders = {
  size: [.75, 1.35, .05, 1],
  opacity: [.15, .9, .05, .25],
  sensitivity: [.5, 1.5, .05, 1],
  speed: [.5, 1.5, .05, 1],
  inset: [-16, 56, 2, 0],
};

export function defaults() {
  return Object.fromEntries(Object.entries(sliders).map(([key, range]) => [key, range[3]]));
}

export function readSettings() {
  const result = defaults();
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    for (const [key, [min, max]] of Object.entries(sliders)) {
      const value = stored?.[key];
      if (Number.isFinite(value) && value >= min && value <= max) result[key] = value;
    }
  } catch { /* Private browsing and malformed preferences use defaults. */ }
  return result;
}

export function saveSettings(value) {
  try {
    if (value) localStorage.setItem(storageKey, JSON.stringify(value));
    else localStorage.removeItem(storageKey);
  } catch { /* Settings still apply for the rest of this session. */ }
}

import { round } from './metrics.js';

const crop = v => v?.trim().slice(0, 140) || null;
export const localBuild = import.meta.env.MODE !== 'pages';
export const build = {
  ...__RAYON_BUILD__,
  mode: import.meta.env.DEV ? 'dev' : 'production',
  source: localBuild ? 'development' : 'site',
};

// Never persist a raw User-Agent, platform identifiers or system host name.
export async function deviceInfo(renderer) {
  const ua = navigator.userAgent;
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const os = ipad ? 'iPadOS' : /iPhone|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows' : /Macintosh/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS'
    : /Linux/.test(ua) ? 'Linux' : null;
  const type = ipad || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'tablette' :
    /Mobile|iPhone|iPod/.test(ua) ? 'mobile' : 'ordinateur';
  const browser = [['Edge', /Edg(?:A|iOS)?\/([\d.]+)/], ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/],
    ['Opera', /OPR\/([\d.]+)/], ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/], ['Safari', /Version\/([\d.]+).*Safari/]]
    .map(([name, re]) => [name, re.exec(ua)?.[1]]).find(([, version]) => version);
  let model = null, gpu = null;
  if (type !== 'ordinateur') {
    try { model = crop((await navigator.userAgentData?.getHighEntropyValues(['model']))?.model); } catch { /* Optional. */ }
  }
  const gl = renderer.getContext();
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) gpu = crop(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  } catch { /* Privacy settings can restrict this query. */ }
  return { type, os, model, gpu, browser: browser?.join(' ') ?? null };
}

export function displayInfo({ canvas, renderer }, cadence) {
  const gl = renderer.getContext();
  return {
    width: gl.drawingBufferWidth, height: gl.drawingBufferHeight,
    cssWidth: canvas.clientWidth, cssHeight: canvas.clientHeight,
    density: round(renderer.getPixelRatio()), fullscreen: Boolean(document.fullscreenElement),
    orientation: canvas.clientWidth >= canvas.clientHeight ? 'paysage' : 'portrait',
    cadence: cadence ? round(cadence) : null,
  };
}

export function graphicSettings(renderer) {
  const gl = renderer.getContext();
  return {
    antialias: Boolean(gl.getContextAttributes()?.antialias),
    samples: gl.getParameter(gl.SAMPLES),
    toneMapping: renderer.toneMapping, exposure: renderer.toneMappingExposure,
    shadowType: renderer.shadowMap.type, shadows: renderer.shadowMap.enabled, audio: false,
  };
}

export function runIdentity(label) {
  return {
    id: crypto.randomUUID(), deviceName: label.trim().slice(0, 60),
    build, createdAt: new Date().toISOString(),
  };
}

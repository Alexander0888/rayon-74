export const n = (v, places = 1) => Number.isFinite(v) ?
  v.toLocaleString('fr-FR', { minimumFractionDigits: places, maximumFractionDigits: places }) : '—';
export const dateText = text => new Date(text).toLocaleString('fr-CH', { dateStyle:'medium', timeStyle:'short' });
export const deviceName = report => report.deviceName || report.device.model || report.device.os || 'Appareil sans nom';
export const size = report => report.display.width + ' × ' + report.display.height;
export const source = report => report.build.source === 'development' ? 'Développement' : 'Site';

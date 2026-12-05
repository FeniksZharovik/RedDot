export function formatTime(ms) {
  const value = Math.max(0, Math.round(ms));
  const hours = Math.floor(value / 3600000);
  const minutes = Math.floor(value / 60000) % 60;
  const seconds = String(Math.floor(value / 1000) % 60).padStart(2, '0');
  const millis = String(value % 1000).padStart(3, '0');
  const head = hours ? `${hours}:${String(minutes).padStart(2, '0')}` : minutes;
  return `${head}:${seconds}.${millis}`;
}

export const formatEta = (seconds) => `${Math.max(1, Math.round(seconds / 60))} mnt`;

export const formatKm = (meters) => (meters / 1000).toFixed(2);

export const normalizeCode = (text) => text.trim().toUpperCase().replace(/\s+/g, '-');

export function pointLabel(index, count) {
  if (index === 0) return 'START';
  return index === count - 1 ? 'FINISH' : `S${index}`;
}
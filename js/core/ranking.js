// Run yang selesai di atas, lalu diurutkan dari waktu terhitung tercepat.
export function rankRuns(runs) {
  return [...runs].sort((a, b) => b.complete - a.complete || a.counted - b.counted);
}

export function sectorStats(runs, sectorCount) {
  return Array.from({ length: sectorCount }, (_, i) => {
    const times = runs.map((run) => run.sectors[i]).filter((time) => time !== undefined);
    return {
      best: Math.min(...times),
      average: times.reduce((sum, time) => sum + time, 0) / times.length,
    };
  });
}

// Warna sektor ala F1.
export function sectorClass(time, { best, average }) {
  if (time <= best) return 'purple';
  return time <= average ? 'green' : 'yellow';
}

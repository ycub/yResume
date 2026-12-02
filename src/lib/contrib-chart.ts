export interface ContribDay {
  date: string
  count: number
}
export interface ContribCol {
  y: number
  level: number
  date: string
}

export function buildChart(
  days: ContribDay[],
  weeks = 53,
): { weeks: { x: number; col: ContribCol[] }[] } {
  const max = Math.max(1, ...days.map((d) => d.count))
  const level = (n: number) => (n <= 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((n / max) * 4))))
  const cols: { x: number; col: ContribCol[] }[] = []
  for (let i = 0; i < days.length; i += 7) {
    const chunk = days.slice(i, i + 7)
    cols.push({
      x: cols.length,
      col: chunk.map((d, row) => ({ y: row, level: level(d.count), date: d.date })),
    })
  }
  if (cols.length > weeks) cols.splice(0, cols.length - weeks)
  return { weeks: cols }
}

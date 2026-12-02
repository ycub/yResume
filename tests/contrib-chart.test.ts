import { describe, expect, it } from 'vite-plus/test'
import { buildChart } from '../src/lib/contrib-chart'

describe('buildChart', () => {
  it('按周分列、每列 7 行', () => {
    const days = Array.from({ length: 14 }, (_, i) => ({
      date: `2026-01-${String(i + 1).padStart(2, '0')}`,
      count: i % 5,
    }))
    const chart = buildChart(days)
    expect(chart.weeks.length).toBe(2)
    expect(chart.weeks[0].col.length).toBe(7)
  })
  it('level 归一化到 0-4', () => {
    const days = [
      { date: '2026-01-01', count: 0 },
      { date: '2026-01-02', count: 10 },
    ]
    const chart = buildChart(days)
    const levels = chart.weeks.flatMap((w) => w.col.map((c) => c.level))
    expect(Math.min(...levels)).toBe(0)
    expect(Math.max(...levels)).toBe(4)
  })
})

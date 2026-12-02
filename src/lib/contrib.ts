import type { ContribDay } from './contrib-chart'

export interface ContribResult {
  total: number
  days: ContribDay[]
}

const cache = new Map<string, { at: number; payload: ContribResult | null }>()

export async function fetchContributions(user: string): Promise<ContribResult | null> {
  if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(user || '')) return null
  const cached = cache.get(user)
  if (cached && Date.now() - cached.at < 300000) return cached.payload
  let payload: ContribResult | null = null
  try {
    const res = await fetch(
      `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(user)}?y=last`,
      {
        signal: AbortSignal.timeout(8000),
      },
    )
    if (res.ok) {
      const raw = await res.json()
      if (Array.isArray(raw?.contributions)) {
        payload = {
          total: Number(raw?.total?.lastYear ?? 0),
          days: raw.contributions.map((c: any) => ({
            date: String(c.date),
            count: Number(c.count) || 0,
          })),
        }
      }
    }
  } catch {}
  cache.set(user, { at: Date.now(), payload })
  return payload
}

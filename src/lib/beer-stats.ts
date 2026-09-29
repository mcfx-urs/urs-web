import { formatDateISO } from './date-utils'
import type { BeerLogEntry } from './beer'

export type Bucket = { label: string; liters: number }

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// beer_log_date is "yyyy-MM-dd HH:mm:ss", naive local wall-clock - parsed via
// its date portion only, never through the UTC-parsing ISO Date constructor.
function parseLocalDate(raw: string): Date {
  const [y, m, d] = raw.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

// Direct port of urs-android's BeerStats.dailyLiters: last 30 calendar days
// (inclusive of today), one bucket per day even if empty, label = day-of-month,
// value = liters logged that day.
export function dailyLiters(entries: BeerLogEntry[], today: Date = new Date(), days = 30): Bucket[] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1))
  const liters = new Map<string, number>()
  for (const entry of entries) {
    const key = formatDateISO(parseLocalDate(entry.beer_log_date))
    liters.set(key, (liters.get(key) ?? 0) + (Number(entry.beer_log_amount_ml) || 0) / 1000)
  }
  const buckets: Bucket[] = []
  for (let i = 0; i < days; i++) {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    buckets.push({ label: String(day.getDate()), liters: liters.get(formatDateISO(day)) ?? 0 })
  }
  return buckets
}

// Direct port of urs-android's BeerStats.monthlyLiters: last 12 calendar
// months, one bucket per month, label = 3-letter month abbreviation,
// value = liters logged that month.
export function monthlyLiters(entries: BeerLogEntry[], today: Date = new Date(), months = 12): Bucket[] {
  const start = new Date(today.getFullYear(), today.getMonth() - (months - 1), 1)
  const liters = new Map<string, number>()
  for (const entry of entries) {
    const d = parseLocalDate(entry.beer_log_date)
    const key = `${d.getFullYear()}-${d.getMonth()}`
    liters.set(key, (liters.get(key) ?? 0) + (Number(entry.beer_log_amount_ml) || 0) / 1000)
  }
  const buckets: Bucket[] = []
  for (let i = 0; i < months; i++) {
    const month = new Date(start.getFullYear(), start.getMonth() + i, 1)
    const key = `${month.getFullYear()}-${month.getMonth()}`
    buckets.push({ label: MONTH_LABELS[month.getMonth()], liters: liters.get(key) ?? 0 })
  }
  return buckets
}

const BATHTUB_LITERS = 150

export function totalLitersThisYear(entries: BeerLogEntry[], year: number = new Date().getFullYear()): number {
  const totalMl = entries
    .filter((e) => parseLocalDate(e.beer_log_date).getFullYear() === year)
    .reduce((sum, e) => sum + (Number(e.beer_log_amount_ml) || 0), 0)
  return totalMl / 1000
}

export function bathtubs(liters: number): number {
  return liters / BATHTUB_LITERS
}

import { apiFetch } from './api'
import { currentUserId } from './users'

export type WorkTimeBreak = {
  work_time_break_id?: string
  work_time_break_start_time: string
  work_time_break_end_time: string
}

export type WorkTimeEntry = {
  work_time_entry_id: string
  work_time_entry_user_id: string
  work_time_entry_date: string
  work_time_entry_work_start: string
  work_time_entry_work_end: string
  work_time_entry_target_daily_hours: string
  work_time_entry_paid_break: string
  work_time_entry_meal_allowance: string
  work_time_entry_comment: string
  breaks: WorkTimeBreak[]
  daily_total_hours: string
  over_undertime_hours: string
  created_at: string
  updated_at: string
}

export type WorkTimeEntryInput = {
  work_time_entry_date: string
  work_time_entry_work_start: string
  work_time_entry_work_end: string
  work_time_entry_target_daily_hours: string
  work_time_entry_paid_break: string
  work_time_entry_meal_allowance: string
  work_time_entry_comment: string
  breaks: WorkTimeBreak[]
}

export type WorkTimeMonthOverride = {
  work_time_month_override_id: string
  work_time_month_override_user_id: string
  work_time_month_override_year: string
  work_time_month_override_month: string
  work_time_month_override_days_worked: string
  work_time_month_override_bvg_amount: string
}

export type WageRules = {
  vacation_pay_surcharge_percent: string
  holiday_surcharge_percent: string
  thirteenth_month_surcharge_percent: string
  ahv_iv_eo_deduction_percent: string
  alv_deduction_percent: string
  suva_nbu_deduction_percent: string
  ktg_deduction_percent: string
}

// Same defaults urs-android fills in for an unset rate of an employment
// condition (see GitHub issue #11's worked example there). AHV/ALV
// match current official Swiss employee-share rates. BVG isn't a rate here
// - it's a per-month franc amount on the month override.
export const DEFAULT_WAGE_RULES: WageRules = {
  vacation_pay_surcharge_percent: '10.6',
  holiday_surcharge_percent: '3.8',
  thirteenth_month_surcharge_percent: '8.33',
  ahv_iv_eo_deduction_percent: '5.3',
  alv_deduction_percent: '1.1',
  suva_nbu_deduction_percent: '1.76',
  ktg_deduction_percent: '1.621',
}

function withWageRuleDefaults(rules: WageRules): WageRules {
  const withDefault = (v: string, d: string) => (v.trim() ? v : d)
  return {
    vacation_pay_surcharge_percent: withDefault(rules.vacation_pay_surcharge_percent, DEFAULT_WAGE_RULES.vacation_pay_surcharge_percent),
    holiday_surcharge_percent: withDefault(rules.holiday_surcharge_percent, DEFAULT_WAGE_RULES.holiday_surcharge_percent),
    thirteenth_month_surcharge_percent: withDefault(
      rules.thirteenth_month_surcharge_percent,
      DEFAULT_WAGE_RULES.thirteenth_month_surcharge_percent,
    ),
    ahv_iv_eo_deduction_percent: withDefault(rules.ahv_iv_eo_deduction_percent, DEFAULT_WAGE_RULES.ahv_iv_eo_deduction_percent),
    alv_deduction_percent: withDefault(rules.alv_deduction_percent, DEFAULT_WAGE_RULES.alv_deduction_percent),
    suva_nbu_deduction_percent: withDefault(rules.suva_nbu_deduction_percent, DEFAULT_WAGE_RULES.suva_nbu_deduction_percent),
    ktg_deduction_percent: withDefault(rules.ktg_deduction_percent, DEFAULT_WAGE_RULES.ktg_deduction_percent),
  }
}

async function json<T>(res: Response, action: string): Promise<T> {
  if (!res.ok) throw new Error(`${action} failed (${res.status})`)
  return res.json()
}

// The backend encodes an empty result set as JSON `null`, not `[]`.
async function jsonOrEmpty<T>(res: Response, action: string): Promise<T[]> {
  if (!res.ok) throw new Error(`${action} failed (${res.status})`)
  const data = await res.json()
  return (data ?? []) as T[]
}

// A single call well under the endpoint's 10000-row hard cap - a daily
// work-time log for years still lands far short of that, unlike location
// history's much higher capture cadence.
const ENTRY_FETCH_LIMIT = '10000'

export async function fetchWorkTimeEntries(): Promise<WorkTimeEntry[]> {
  const userId = currentUserId()
  if (!userId) return []
  const res = await apiFetch(`/api/v1/work-time-entry/${userId}/${ENTRY_FETCH_LIMIT}/DESC`)
  return jsonOrEmpty<WorkTimeEntry>(res, 'load work time entries')
}

export async function createWorkTimeEntry(input: WorkTimeEntryInput): Promise<WorkTimeEntry> {
  const res = await apiFetch('/api/v1/work-time-entry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, work_time_entry_user_id: currentUserId() }),
  })
  return json(res, 'create work time entry')
}

export async function updateWorkTimeEntry(id: string, input: WorkTimeEntryInput): Promise<WorkTimeEntry> {
  const res = await apiFetch(`/api/v1/work-time-entry/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, work_time_entry_user_id: currentUserId() }),
  })
  return json(res, 'update work time entry')
}

export async function deleteWorkTimeEntry(id: string): Promise<void> {
  const res = await apiFetch(`/api/v1/work-time-entry/${id}`, { method: 'DELETE' })
  if (!res.ok) throw new Error(`delete work time entry failed (${res.status})`)
}

export async function fetchMonthOverrides(): Promise<WorkTimeMonthOverride[]> {
  const userId = currentUserId()
  if (!userId) return []
  const res = await apiFetch(`/api/v1/work-time-month-override/${userId}`)
  return jsonOrEmpty<WorkTimeMonthOverride>(res, 'load month overrides')
}

export async function setMonthOverride(year: number, month: number, daysWorked: string, bvgAmount: string): Promise<void> {
  const userId = currentUserId()
  if (!userId) return
  const res = await apiFetch(`/api/v1/work-time-month-override/${userId}/${year}/${month}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      work_time_month_override_days_worked: daysWorked,
      work_time_month_override_bvg_amount: bvgAmount,
    }),
  })
  if (!res.ok) throw new Error(`save month override failed (${res.status})`)
}

export async function clearMonthOverride(year: number, month: number): Promise<void> {
  const userId = currentUserId()
  if (!userId) return
  const res = await apiFetch(`/api/v1/work-time-month-override/${userId}/${year}/${month}`, { method: 'DELETE' })
  if (!res.ok) throw new Error(`clear month override failed (${res.status})`)
}

// --- Employment conditions (mcfx-urs/urs-backend#28) ----------------------
// The dated history of hourly wage, employment percent, daily target hours
// and wage rates. A row applies from its valid_from until the next row's.

type EmploymentConditionDto = {
  employment_condition_id: string
  employment_condition_valid_from: string
  employment_condition_hourly_wage: number | null
  employment_condition_employment_percent: number | null
  employment_condition_daily_target_hours: number | null
  employment_condition_vacation_pay_surcharge_percent: number | null
  employment_condition_holiday_surcharge_percent: number | null
  employment_condition_thirteenth_month_surcharge_percent: number | null
  employment_condition_ahv_iv_eo_deduction_percent: number | null
  employment_condition_alv_deduction_percent: number | null
  employment_condition_suva_nbu_deduction_percent: number | null
  employment_condition_ktg_deduction_percent: number | null
}

/** Values are input strings like every other editable number here; blank means "not set". */
export type EmploymentCondition = {
  id: string
  validFrom: string
  hourlyWage: string
  employmentPercent: string
  dailyTargetHours: string
  wageRules: WageRules
}

/** Thrown on 409: another row already has this valid_from date. */
export class DuplicateValidFromError extends Error {}

const toInput = (value: number | null | undefined): string => (value === null || value === undefined ? '' : String(value))

/** Accepts a decimal comma as well; blank or unparsable becomes null. */
export function toConditionNumber(value: string): number | null {
  const trimmed = value.trim().replace(',', '.')
  if (!trimmed) return null
  const n = Number(trimmed)
  return Number.isNaN(n) ? null : n
}

function toDomain(dto: EmploymentConditionDto): EmploymentCondition {
  return {
    id: dto.employment_condition_id,
    validFrom: dto.employment_condition_valid_from,
    hourlyWage: toInput(dto.employment_condition_hourly_wage),
    employmentPercent: toInput(dto.employment_condition_employment_percent),
    dailyTargetHours: toInput(dto.employment_condition_daily_target_hours),
    wageRules: withWageRuleDefaults({
      vacation_pay_surcharge_percent: toInput(dto.employment_condition_vacation_pay_surcharge_percent),
      holiday_surcharge_percent: toInput(dto.employment_condition_holiday_surcharge_percent),
      thirteenth_month_surcharge_percent: toInput(dto.employment_condition_thirteenth_month_surcharge_percent),
      ahv_iv_eo_deduction_percent: toInput(dto.employment_condition_ahv_iv_eo_deduction_percent),
      alv_deduction_percent: toInput(dto.employment_condition_alv_deduction_percent),
      suva_nbu_deduction_percent: toInput(dto.employment_condition_suva_nbu_deduction_percent),
      ktg_deduction_percent: toInput(dto.employment_condition_ktg_deduction_percent),
    }),
  }
}

function toPayload(c: Omit<EmploymentCondition, 'id'>) {
  return {
    employment_condition_valid_from: c.validFrom,
    employment_condition_hourly_wage: toConditionNumber(c.hourlyWage),
    employment_condition_employment_percent: toConditionNumber(c.employmentPercent),
    employment_condition_daily_target_hours: toConditionNumber(c.dailyTargetHours),
    employment_condition_vacation_pay_surcharge_percent: toConditionNumber(c.wageRules.vacation_pay_surcharge_percent),
    employment_condition_holiday_surcharge_percent: toConditionNumber(c.wageRules.holiday_surcharge_percent),
    employment_condition_thirteenth_month_surcharge_percent: toConditionNumber(c.wageRules.thirteenth_month_surcharge_percent),
    employment_condition_ahv_iv_eo_deduction_percent: toConditionNumber(c.wageRules.ahv_iv_eo_deduction_percent),
    employment_condition_alv_deduction_percent: toConditionNumber(c.wageRules.alv_deduction_percent),
    employment_condition_suva_nbu_deduction_percent: toConditionNumber(c.wageRules.suva_nbu_deduction_percent),
    employment_condition_ktg_deduction_percent: toConditionNumber(c.wageRules.ktg_deduction_percent),
  }
}

/** Sorted by valid_from ascending. */
export async function fetchEmploymentConditions(): Promise<EmploymentCondition[]> {
  const userId = currentUserId()
  if (!userId) return []
  const res = await apiFetch(`/api/v1/user/${userId}/employment-conditions`)
  const rows = await jsonOrEmpty<EmploymentConditionDto>(res, 'load employment conditions')
  return rows.map(toDomain).sort((a, b) => a.validFrom.localeCompare(b.validFrom))
}

async function checkConditionWrite(res: Response, action: string): Promise<void> {
  if (res.status === 409) throw new DuplicateValidFromError(`${action} failed (409)`)
  if (!res.ok) throw new Error(`${action} failed (${res.status})`)
}

export async function createEmploymentCondition(condition: Omit<EmploymentCondition, 'id'>): Promise<void> {
  const userId = currentUserId()
  if (!userId) return
  const res = await apiFetch(`/api/v1/user/${userId}/employment-conditions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(toPayload(condition)),
  })
  await checkConditionWrite(res, 'create employment condition')
}

/** PUT replaces every value; a blank field is cleared. */
export async function updateEmploymentCondition(condition: EmploymentCondition): Promise<void> {
  const userId = currentUserId()
  if (!userId) return
  const res = await apiFetch(`/api/v1/user/${userId}/employment-conditions/${condition.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(toPayload(condition)),
  })
  await checkConditionWrite(res, 'update employment condition')
}

export async function deleteEmploymentCondition(id: string): Promise<void> {
  const userId = currentUserId()
  if (!userId) return
  const res = await apiFetch(`/api/v1/user/${userId}/employment-conditions/${id}`, { method: 'DELETE' })
  if (!res.ok) throw new Error(`delete employment condition failed (${res.status})`)
}

/**
 * The row valid on `date` (`yyyy-MM-dd`) in a list sorted by validFrom
 * ascending. A date before the first row uses the first row, so entries
 * older than the history are still counted.
 */
export function conditionOn(conditions: EmploymentCondition[], date: string): EmploymentCondition | undefined {
  for (let i = conditions.length - 1; i >= 0; i--) {
    if (conditions[i].validFrom <= date) return conditions[i]
  }
  return conditions[0]
}

// --- Calculations, ported from urs-android's WorkTimeCalculations.kt ------
// The backend still returns daily_total_hours for a saved entry
// (urs-backend's computeDailyTotals); plus/minus is calculated here with the
// daily target of the employment condition valid on the entry's date. Both
// sides must be changed together if the hours formula ever changes.

function rangeHours(start: string, end: string): number | null {
  const [h1, m1, s1] = start.split(':').map(Number)
  const [h2, m2, s2] = end.split(':').map(Number)
  if ([h1, m1, s1, h2, m2, s2].some((n) => Number.isNaN(n))) return null
  return (h2 * 3600 + m2 * 60 + s2 - (h1 * 3600 + m1 * 60 + s1)) / 3600
}

const PAID_BREAK_HOURS = 0.25

export function dailyHoursWorked(
  workStart: string,
  workEnd: string,
  paidBreak: boolean,
  breaks: { start: string; end: string }[],
): number | null {
  const span = rangeHours(workStart, workEnd)
  if (span === null) return null
  const withoutBreaks = breaks.reduce((acc, b) => acc - (rangeHours(b.start, b.end) ?? 0), span)
  return paidBreak ? withoutBreaks + PAID_BREAK_HOURS : withoutBreaks
}

function entryHoursWorked(e: WorkTimeEntry): number | null {
  return dailyHoursWorked(
    e.work_time_entry_work_start,
    e.work_time_entry_work_end,
    e.work_time_entry_paid_break === '1',
    e.breaks.map((b) => ({ start: b.work_time_break_start_time, end: b.work_time_break_end_time })),
  )
}

export type WorkTimeTotals = { dailyTotalHours: number | null; overUndertimeHours: number | null }

/** `defaultTargetHours` is the daily target of the condition valid on the entry's date; the entry's own target wins. */
export function computeTotals(dailyTotalHours: number | null, targetDailyHours: string, defaultTargetHours: string): WorkTimeTotals {
  if (dailyTotalHours === null) return { dailyTotalHours: null, overUndertimeHours: null }
  // `||` would treat a legitimate 0-hour target as "unset" and fall through
  // to the default - only fall back when the per-entry value doesn't parse.
  const perEntryTarget = parseFloat(targetDailyHours)
  const target = Number.isNaN(perEntryTarget) ? parseFloat(defaultTargetHours) : perEntryTarget
  return { dailyTotalHours, overUndertimeHours: Number.isNaN(target) ? null : dailyTotalHours - target }
}

export function entryTotals(entry: WorkTimeEntry, conditions: EmploymentCondition[]): WorkTimeTotals {
  return computeTotals(
    entryHoursWorked(entry),
    entry.work_time_entry_target_daily_hours,
    conditionOn(conditions, entry.work_time_entry_date)?.dailyTargetHours ?? '',
  )
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export type WageLineItemType = 'vacation_pay' | 'holiday_pay' | 'thirteenth_month' | 'ahv_iv_eo' | 'alv' | 'suva_nbu' | 'ktg' | 'bvg'

/** `percent` is null for BVG (a flat amount) and when it differs between the month's segments. */
export type WageLineItem = { type: WageLineItemType; percent: number | null; amount: number }

export const MEAL_ALLOWANCE_PER_DAY = 18

/** Hours worked at one hourly wage within the month; a month that spans a wage change has several. */
export type BaseWageLine = { hours: number; hourlyWage: number; amount: number }

/** A part of the month worked under one employment condition. */
export type WageSegment = { hours: number; hourlyWage: number; rules: WageRules }

export type WageBreakdown = {
  /** One line per distinct hourly wage, in date order. */
  baseWageLines: BaseWageLine[]
  baseWage: number
  surcharges: WageLineItem[]
  gross: number
  deductions: WageLineItem[]
  totalDeductions: number
  net: number
  mealAllowanceDays: number
  mealAllowanceAmount: number
}

function applyPercent(base: number, percent: string): number {
  const p = parseFloat(percent)
  return base * (Number.isNaN(p) ? 0 : p) / 100
}

function roundToNearestFiveRappen(value: number): number {
  return Math.round(value * 20) / 20
}

/**
 * Chained surcharges (each a % of a running subtotal), then the meal
 * allowance added into gross, then chained deductions (each a % of the
 * gross *before* the meal allowance, plus BVG's fixed amount) - matches
 * the payslip layout urs-android's computeWage mirrors (GitHub issue #11's
 * worked example there). The meal allowance carries no surcharge or
 * deduction, so it passes straight through to net. Every line is rounded
 * to 5 Rappen and totals are the sum of the rounded lines.
 *
 * Each segment is calculated with its own wage and rates and the lines of
 * the same type are summed. A line's percent is shown only when it is the
 * same in every segment.
 */
export function computeWage(segments: WageSegment[], mealAllowanceDays = 0, bvgDeduction = 0): WageBreakdown {
  const line = (type: WageLineItemType, percent: string, base: number): WageLineItem => ({
    type,
    percent: parseFloat(percent) || 0,
    amount: roundToNearestFiveRappen(applyPercent(base, percent)),
  })

  const results = segments.map(({ hours, hourlyWage, rules }) => {
    const base = hours * hourlyWage
    const vacationPay = line('vacation_pay', rules.vacation_pay_surcharge_percent, base)
    const holidayPay = line('holiday_pay', rules.holiday_surcharge_percent, base)
    const beforeThirteenthMonth = base + vacationPay.amount + holidayPay.amount
    const thirteenthMonth = line('thirteenth_month', rules.thirteenth_month_surcharge_percent, beforeThirteenthMonth)
    const grossBeforeMealAllowance = beforeThirteenthMonth + thirteenthMonth.amount
    return {
      base,
      grossBeforeMealAllowance,
      items: [
        vacationPay,
        holidayPay,
        thirteenthMonth,
        line('ahv_iv_eo', rules.ahv_iv_eo_deduction_percent, grossBeforeMealAllowance),
        line('alv', rules.alv_deduction_percent, grossBeforeMealAllowance),
        line('suva_nbu', rules.suva_nbu_deduction_percent, grossBeforeMealAllowance),
        line('ktg', rules.ktg_deduction_percent, grossBeforeMealAllowance),
      ],
    }
  })

  const allItems = results.flatMap((r) => r.items)
  const merge = (type: WageLineItemType): WageLineItem => {
    const ofType = allItems.filter((i) => i.type === type)
    const percents = new Set(ofType.map((i) => i.percent))
    return {
      type,
      percent: percents.size === 1 ? ofType[0].percent : null,
      amount: ofType.reduce((sum, i) => sum + i.amount, 0),
    }
  }

  const baseWage = results.reduce((sum, r) => sum + r.base, 0)
  const grossBeforeMealAllowance = results.reduce((sum, r) => sum + r.grossBeforeMealAllowance, 0)
  const mealAllowanceAmount = mealAllowanceDays * MEAL_ALLOWANCE_PER_DAY
  const gross = grossBeforeMealAllowance + mealAllowanceAmount

  const bvg: WageLineItem = { type: 'bvg', percent: null, amount: roundToNearestFiveRappen(bvgDeduction) }
  // Order matches the official payslip: AHV/IV/EO, ALV, SUVA/NBU, BVG, KTG.
  const deductions = [merge('ahv_iv_eo'), merge('alv'), merge('suva_nbu'), bvg, merge('ktg')]
  const totalDeductions = deductions.reduce((sum, d) => sum + d.amount, 0)
  const net = roundToNearestFiveRappen(gross - totalDeductions)

  // Grouped by wage, not by segment: a change of rates alone adds no base wage line.
  const baseWageLines: BaseWageLine[] = []
  for (const s of segments) {
    const existing = baseWageLines.find((l) => l.hourlyWage === s.hourlyWage)
    if (existing) {
      existing.hours += s.hours
      existing.amount = existing.hours * existing.hourlyWage
    } else {
      baseWageLines.push({ hours: s.hours, hourlyWage: s.hourlyWage, amount: s.hours * s.hourlyWage })
    }
  }

  return {
    baseWageLines,
    baseWage,
    surcharges: [merge('vacation_pay'), merge('holiday_pay'), merge('thirteenth_month')],
    gross,
    deductions,
    totalDeductions,
    net,
    mealAllowanceDays,
    mealAllowanceAmount,
  }
}

export type MonthlySummary = {
  actualHours: number
  overUndertimeHours: number | null
  wageBreakdown: WageBreakdown | null
  percentOfContractSoll: number | null
}

/**
 * Two deliberately independent measures, ported from
 * computeMonthlySummary, each day counted with the employment condition
 * valid on its date:
 *
 * - Plus/Minus is self-referential: its Soll is the sum of the daily
 *   targets of the days worked. With a days-worked override, the Soll is
 *   that number of days times the average daily target of the month's
 *   entries (the target valid at the end of the month when there are no
 *   entries).
 * - percentOfContractSoll sums employmentPercent/100 × dailyTarget over
 *   every weekday of the month - only meaningful once a month has fully
 *   ended (null while isCurrentMonth).
 *
 * The wage is calculated per segment: the month's entries grouped by the
 * condition valid on their date.
 */
export function computeMonthlySummary(
  entries: WorkTimeEntry[],
  year: number,
  month: number,
  /** Sorted by validFrom ascending. */
  conditions: EmploymentCondition[],
  overrideDaysWorked: string,
  bvgAmountForMonth: string,
  isCurrentMonth: boolean,
): MonthlySummary {
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`
  const monthEnd = isoDate(year, month, daysInMonth(year, month))
  const monthEntries = entries
    .filter((e) => e.work_time_entry_date.startsWith(monthPrefix))
    .sort((a, b) => a.work_time_entry_date.localeCompare(b.work_time_entry_date))
  const actualHours = monthEntries.reduce((sum, e) => sum + (entryHoursWorked(e) ?? 0), 0)

  const targetOn = (date: string): number | null => {
    const t = parseFloat(conditionOn(conditions, date)?.dailyTargetHours ?? '')
    return Number.isNaN(t) ? null : t
  }

  const entryTargets = monthEntries.map((e) => targetOn(e.work_time_entry_date))
  const entriesTargetSum = entryTargets.some((t) => t === null)
    ? null
    : entryTargets.reduce<number>((sum, t) => sum + (t ?? 0), 0)
  // `||` would treat a legitimate 0-days override (e.g. a vacation month)
  // as "unset" - only fall back when the override doesn't parse.
  const parsedOverride = parseFloat(overrideDaysWorked)
  const override = Number.isNaN(parsedOverride) ? null : parsedOverride
  let plusMinusSoll: number | null
  if (override !== null && monthEntries.length > 0) {
    plusMinusSoll = entriesTargetSum === null ? null : (override * entriesTargetSum) / monthEntries.length
  } else if (override !== null) {
    const t = targetOn(monthEnd)
    plusMinusSoll = t === null ? null : override * t
  } else if (monthEntries.length > 0) {
    plusMinusSoll = entriesTargetSum
  } else {
    plusMinusSoll = targetOn(monthEnd) === null ? null : 0
  }

  let percentOfContractSoll: number | null = null
  if (!isCurrentMonth) {
    let contractSollHours: number | null = 0
    let weekdays = 0
    for (let d = 1; d <= daysInMonth(year, month); d++) {
      const dow = new Date(year, month - 1, d).getDay()
      if (dow === 0 || dow === 6) continue
      weekdays++
      const condition = conditionOn(conditions, isoDate(year, month, d))
      const percent = parseFloat(condition?.employmentPercent ?? '')
      const target = parseFloat(condition?.dailyTargetHours ?? '')
      if (Number.isNaN(percent) || Number.isNaN(target)) {
        contractSollHours = null
        break
      }
      contractSollHours += (percent / 100) * target
    }
    if (weekdays === 0) contractSollHours = null
    percentOfContractSoll = contractSollHours ? (actualHours / contractSollHours) * 100 : null
  }

  // Capped at one flagged day per calendar date, not per entry - a split
  // shift logged as two entries the same day must not double the allowance.
  const mealAllowanceDays = new Set(
    monthEntries.filter((e) => e.work_time_entry_meal_allowance === '1').map((e) => e.work_time_entry_date),
  ).size
  const segments = wageSegments(monthEntries, conditions, `${monthPrefix}-01`)
  const wageBreakdown =
    segments === null ? null : computeWage(segments, mealAllowanceDays, parseFloat(bvgAmountForMonth) || 0)

  return {
    actualHours,
    overUndertimeHours: plusMinusSoll === null ? null : actualHours - plusMinusSoll,
    wageBreakdown,
    percentOfContractSoll,
  }
}

/**
 * The month's entries (in date order) grouped by the condition valid on
 * their date. Null (no wage shown) when there is no condition at all or a
 * condition used by an entry has no hourly wage. A month without entries
 * gives one zero-hour segment with the condition valid at its start.
 */
function wageSegments(monthEntries: WorkTimeEntry[], conditions: EmploymentCondition[], monthStart: string): WageSegment[] | null {
  if (conditions.length === 0) return null
  if (monthEntries.length === 0) {
    const condition = conditionOn(conditions, monthStart)!
    const wage = parseFloat(condition.hourlyWage)
    return Number.isNaN(wage) ? null : [{ hours: 0, hourlyWage: wage, rules: condition.wageRules }]
  }
  const groups = new Map<EmploymentCondition, number>()
  for (const e of monthEntries) {
    const condition = conditionOn(conditions, e.work_time_entry_date)!
    groups.set(condition, (groups.get(condition) ?? 0) + (entryHoursWorked(e) ?? 0))
  }
  const segments: WageSegment[] = []
  for (const [condition, hours] of groups) {
    const wage = parseFloat(condition.hourlyWage)
    if (Number.isNaN(wage)) return null
    segments.push({ hours, hourlyWage: wage, rules: condition.wageRules })
  }
  return segments
}

export function formatHours(hours: number): string {
  return hours.toFixed(2)
}

export function formatSignedHours(hours: number): string {
  return `${hours >= 0 ? '+' : ''}${hours.toFixed(2)}`
}

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import TopBar from '@/components/TopBar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { GLASS_BACKGROUND_GRADIENT_CLASS, GLASS_CARD_CLASS } from '@/lib/glass-style'
import {
  createEmploymentCondition,
  DEFAULT_WAGE_RULES,
  deleteEmploymentCondition,
  DuplicateValidFromError,
  fetchEmploymentConditions,
  toConditionNumber,
  updateEmploymentCondition,
  type EmploymentCondition,
  type WageRules,
} from '@/lib/worktime'

const WAGE_RULE_FIELDS: { key: keyof WageRules; label: string }[] = [
  { key: 'vacation_pay_surcharge_percent', label: 'Vacation pay surcharge % (Feriengeldanspruch)' },
  { key: 'holiday_surcharge_percent', label: 'Holiday compensation surcharge % (Feiertagsentschädigung)' },
  { key: 'thirteenth_month_surcharge_percent', label: '13th-month salary surcharge % (13. Monatslohnanspruch)' },
  { key: 'ahv_iv_eo_deduction_percent', label: 'AHV/IV/EO deduction %' },
  { key: 'alv_deduction_percent', label: 'ALV deduction %' },
  { key: 'suva_nbu_deduction_percent', label: 'SUVA/NBU deduction %' },
  { key: 'ktg_deduction_percent', label: 'KTG deduction %' },
]

/** The row being edited or added; `id` is null for a new row. */
type Draft = Omit<EmploymentCondition, 'id'> & { id: string | null }

function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Blank is allowed (the value is then unset); anything else must parse and lie in 0..max. */
function inRange(value: string, max: number): boolean {
  if (!value.trim()) return true
  const n = toConditionNumber(value)
  return n !== null && n >= 0 && n <= max
}

function isValidDraft(d: Draft): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(d.validFrom) &&
    inRange(d.hourlyWage, 999_999.99) &&
    inRange(d.dailyTargetHours, 24) &&
    inRange(d.employmentPercent, 100) &&
    WAGE_RULE_FIELDS.every(({ key }) => inRange(d.wageRules[key], 100))
  )
}

export default function WorkTimeSettingsPage() {
  const { data: conditions, isLoading } = useQuery({
    queryKey: ['employment-conditions'],
    queryFn: fetchEmploymentConditions,
  })
  const [draft, setDraft] = useState<Draft | null>(null)

  function openNew() {
    // A new row starts from the latest row's values, dated today.
    const latest = conditions?.[conditions.length - 1]
    setDraft({
      id: null,
      validFrom: todayIso(),
      hourlyWage: latest?.hourlyWage ?? '',
      employmentPercent: latest?.employmentPercent ?? '',
      dailyTargetHours: latest?.dailyTargetHours ?? '',
      wageRules: latest?.wageRules ?? DEFAULT_WAGE_RULES,
    })
  }

  return (
    <div className={`min-h-svh bg-background ${GLASS_BACKGROUND_GRADIENT_CLASS}`}>
      <TopBar />
      <main className="mx-auto max-w-lg px-6 py-10">
        <h1 className="mb-6 text-base font-bold">Employment conditions</h1>
        {draft ? (
          <ConditionForm key={draft.id ?? 'new'} initial={draft} onClose={() => setDraft(null)} />
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Each change applies from its date until the next one. Work time and wage are calculated per day with the
              conditions valid on that day.
            </p>
            <Button type="button" onClick={openNew} disabled={isLoading}>
              Add change
            </Button>
            {isLoading && <p className="text-sm text-muted-foreground">Loading...</p>}
            {!isLoading && (conditions ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">No employment conditions yet.</p>
            )}
            {[...(conditions ?? [])].reverse().map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setDraft(c)}
                className={`flex flex-col gap-1 rounded-xl p-4 text-left hover:border-primary ${GLASS_CARD_CLASS}`}
              >
                <span className="text-sm font-bold">From {c.validFrom}</span>
                <span className="text-sm text-muted-foreground">
                  CHF {c.hourlyWage || '–'}/h · {c.employmentPercent || '–'} % · {c.dailyTargetHours || '–'} h/day
                </span>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

function ConditionForm({ initial, onClose }: { initial: Draft; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<Draft>(initial)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const isValid = isValidDraft(draft)

  const done = () => {
    queryClient.invalidateQueries({ queryKey: ['employment-conditions'] })
    onClose()
  }

  const saveMutation = useMutation({
    mutationFn: () =>
      draft.id === null ? createEmploymentCondition(draft) : updateEmploymentCondition({ ...draft, id: draft.id }),
    onSuccess: done,
  })
  const deleteMutation = useMutation({
    mutationFn: () => deleteEmploymentCondition(draft.id!),
    onSuccess: done,
  })
  const busy = saveMutation.isPending || deleteMutation.isPending

  const update = (patch: Partial<Draft>) => {
    saveMutation.reset()
    setDraft((d) => ({ ...d, ...patch }))
  }

  let errorText: string | null = null
  if (saveMutation.error instanceof DuplicateValidFromError) errorText = 'A change with this date already exists.'
  else if (saveMutation.isError) errorText = 'Save failed.'
  else if (deleteMutation.isError) errorText = 'Delete failed.'
  else if (!isValid) errorText = 'Enter a date and numbers only: percentages 0–100, daily target 0–24 h.'

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (isValid && !busy) saveMutation.mutate()
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="valid-from">Valid from</Label>
        <Input id="valid-from" type="date" value={draft.validFrom} onChange={(e) => update({ validFrom: e.target.value })} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="hourly-wage">Hourly wage</Label>
        <Input id="hourly-wage" inputMode="decimal" value={draft.hourlyWage} onChange={(e) => update({ hourlyWage: e.target.value })} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="employment-percent">Employment percentage</Label>
        <Input
          id="employment-percent"
          inputMode="decimal"
          value={draft.employmentPercent}
          onChange={(e) => update({ employmentPercent: e.target.value })}
        />
        <p className="text-xs text-muted-foreground">% of a full-time week (e.g. 40 = 2 days/week)</p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="target-hours">Daily target hours</Label>
        <Input
          id="target-hours"
          inputMode="decimal"
          value={draft.dailyTargetHours}
          onChange={(e) => update({ dailyTargetHours: e.target.value })}
        />
      </div>

      <div className="mt-2 border-t border-border pt-4">
        <h2 className="mb-3 text-sm font-bold">Surcharges &amp; deductions</h2>
        <div className="flex flex-col gap-3">
          {WAGE_RULE_FIELDS.map(({ key, label }) => (
            <div key={key} className="flex flex-col gap-2">
              <Label htmlFor={key}>{label}</Label>
              <Input
                id={key}
                inputMode="decimal"
                value={draft.wageRules[key]}
                onChange={(e) => update({ wageRules: { ...draft.wageRules, [key]: e.target.value } })}
              />
            </div>
          ))}
        </div>
      </div>

      {errorText && <p className="text-sm text-destructive">{errorText}</p>}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!isValid || busy}>
          {saveMutation.isPending ? 'Saving...' : 'Save'}
        </Button>
        <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        {draft.id !== null &&
          (confirmingDelete ? (
            <Button type="button" variant="destructive" onClick={() => deleteMutation.mutate()} disabled={busy}>
              Confirm delete
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={() => setConfirmingDelete(true)} disabled={busy}>
              Delete
            </Button>
          ))}
      </div>
      {confirmingDelete && (
        <p className="text-xs text-muted-foreground">The days from its date are then calculated with the previous change.</p>
      )}
    </form>
  )
}

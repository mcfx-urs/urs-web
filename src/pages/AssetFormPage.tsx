import { useMemo, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { XIcon } from 'lucide-react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import AssetAttachments from '@/components/AssetAttachments'
import AssetComments from '@/components/AssetComments'
import TopBar from '@/components/TopBar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  addMonthsISO,
  ASSET_CATEGORIES,
  ASSET_STATUSES,
  assetItemComments,
  DEFAULT_WARRANTY_REMINDER_DAYS,
  createAssetItem,
  createAssetSet,
  fetchAssetItems,
  fetchAssetSets,
  suggestionsFrom,
  updateAssetItem,
  type AssetItem,
  type AssetSet,
  type AssetStatus,
} from '@/lib/assets'
import { readableTextColor } from '@/lib/color'
import { formatDateISO } from '@/lib/date-utils'
import { fuzzyRank } from '@/lib/fuzzy'
import { GLASS_BACKGROUND_GRADIENT_CLASS, GLASS_CARD_CLASS } from '@/lib/glass-style'
import { fetchTagPool, type Tag } from '@/lib/tags'

const SELECT_CLASS =
  'h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm'

// Warranty lengths offered as a shortcut from the purchase date.
const WARRANTY_MONTHS = [12, 24, 36, 60]

// Value of the set picker option that creates a new set on save.
const NEW_SET = '__new__'

function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className={`min-h-svh bg-background ${GLASS_BACKGROUND_GRADIENT_CLASS}`}>
      <TopBar />
      <main className="mx-auto max-w-4xl px-6 py-10">{children}</main>
    </div>
  )
}

export default function AssetFormPage() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const isEditing = Boolean(id)
  const fromId = searchParams.get('from')

  const itemsQuery = useQuery({ queryKey: ['asset-items'], queryFn: fetchAssetItems })
  const setsQuery = useQuery({ queryKey: ['asset-sets'], queryFn: fetchAssetSets })
  const { data: tagPool } = useQuery({ queryKey: ['tags', 'asset'], queryFn: () => fetchTagPool('asset') })
  const existing = isEditing ? itemsQuery.data?.find((i) => i.asset_item_id === id) : undefined
  const template = !isEditing && fromId ? itemsQuery.data?.find((i) => i.asset_item_id === fromId) : undefined

  if (itemsQuery.isLoading || setsQuery.isLoading) {
    return (
      <PageShell>
        <p className="text-sm text-muted-foreground">Loading...</p>
      </PageShell>
    )
  }
  if (isEditing && !existing) {
    return (
      <PageShell>
        <p className="text-sm text-muted-foreground">Item not found.</p>
      </PageShell>
    )
  }

  return (
    <PageShell>
      <ItemForm
        key={existing?.asset_item_id ?? `new-${fromId ?? ''}-${searchParams.get('set') ?? ''}`}
        existing={existing}
        template={template}
        presetSetId={searchParams.get('set') ?? ''}
        returnSetId={searchParams.get('returnSet') ?? ''}
        items={itemsQuery.data ?? []}
        sets={setsQuery.data ?? []}
        tagPool={tagPool ?? []}
      />
      {existing ? (
        <AssetAttachments itemId={existing.asset_item_id} />
      ) : (
        <p className="mb-8 text-sm text-muted-foreground">Receipts can be added once the item is saved.</p>
      )}
      {existing && (
        <AssetComments parentId={existing.asset_item_id} comments={existing.comments} api={assetItemComments} queryKey={['asset-items']} />
      )}
    </PageShell>
  )
}

function ItemForm({
  existing,
  template,
  presetSetId,
  returnSetId,
  items,
  sets,
  tagPool,
}: {
  existing?: AssetItem
  template?: AssetItem
  presetSetId: string
  // Set page the form was opened from; save and cancel return there instead of the overview.
  returnSetId: string
  items: AssetItem[]
  sets: AssetSet[]
  tagPool: Tag[]
}) {
  const isEditing = Boolean(existing)
  const source = existing ?? template
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const returnTo = returnSetId ? `/assets/sets/${returnSetId}` : '/assets'

  const [setId, setSetId] = useState(source?.asset_item_set_id ?? presetSetId)
  const [newSetName, setNewSetName] = useState('')
  const [brand, setBrand] = useState(source?.asset_item_brand ?? '')
  const [model, setModel] = useState(source?.asset_item_model ?? '')
  const [description, setDescription] = useState(source?.asset_item_description ?? '')
  const [price, setPrice] = useState(source?.asset_item_price ?? '')
  const [purchaseDate, setPurchaseDate] = useState(source ? (source.asset_item_purchase_date ?? '') : formatDateISO(new Date()))
  const [dealer, setDealer] = useState(source?.asset_item_dealer ?? '')
  const [warrantyUntil, setWarrantyUntil] = useState(source?.asset_item_warranty_until ?? '')
  const [remind, setRemind] = useState(source?.asset_item_warranty_reminder_days != null)
  const [reminderDays, setReminderDays] = useState(String(source?.asset_item_warranty_reminder_days ?? DEFAULT_WARRANTY_REMINDER_DAYS))
  const [category, setCategory] = useState(source?.asset_item_category ?? '')
  const [location, setLocation] = useState(source?.asset_item_location ?? '')
  const [status, setStatus] = useState<AssetStatus>(existing?.asset_item_status ?? 'active')
  const [tags, setTags] = useState<string[]>(source?.tags.map((t) => t.name) ?? [])
  const [tagInput, setTagInput] = useState('')

  const brandSuggestions = useMemo(() => suggestionsFrom(items.map((i) => i.asset_item_brand)), [items])
  const dealerSuggestions = useMemo(() => suggestionsFrom(items.map((i) => i.asset_item_dealer)), [items])
  const sortedSets = useMemo(() => [...sets].sort((a, b) => a.asset_set_name.localeCompare(b.asset_set_name)), [sets])

  const tagColor = useMemo(() => new Map(tagPool.map((t) => [t.name, t.color])), [tagPool])
  const tagSuggestions = useMemo(() => {
    if (!tagInput.trim()) return []
    return fuzzyRank(
      tagPool.map((t) => t.name).filter((t) => !tags.includes(t)),
      tagInput,
      8,
    )
  }, [tagInput, tagPool, tags])

  function addTag(tag: string) {
    const trimmed = tag.trim()
    if (trimmed && !tags.includes(trimmed)) setTags([...tags, trimmed])
    setTagInput('')
  }

  function handleTagInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      addTag(tagInput)
    }
  }

  const priceValid = price.trim() === '' || (Number.isFinite(Number(price)) && Number(price) >= 0)
  const reminderDaysNumber = Number(reminderDays)
  const reminderValid =
    !remind || (warrantyUntil !== '' && reminderDays.trim() !== '' && Number.isInteger(reminderDaysNumber) && reminderDaysNumber >= 0 && reminderDaysNumber <= 365)
  const isValid =
    (model.trim() !== '' || description.trim() !== '') &&
    category !== '' &&
    priceValid &&
    reminderValid &&
    (setId !== NEW_SET || newSetName.trim() !== '')

  const mutation = useMutation({
    mutationFn: async () => {
      let targetSetId = setId
      if (setId === NEW_SET) {
        const created = await createAssetSet({ asset_set_name: newSetName.trim(), asset_set_description: '' })
        targetSetId = created.asset_set_id
      }
      // A tag typed but not yet confirmed with Enter is kept too.
      const allTags = tagInput.trim() && !tags.includes(tagInput.trim()) ? [...tags, tagInput.trim()] : tags
      const input = {
        asset_item_set_id: targetSetId,
        asset_item_brand: brand.trim(),
        asset_item_model: model.trim(),
        asset_item_description: description.trim(),
        asset_item_price: price.trim(),
        asset_item_purchase_date: purchaseDate,
        asset_item_dealer: dealer.trim(),
        asset_item_warranty_until: warrantyUntil,
        asset_item_warranty_reminder_days: remind && warrantyUntil ? reminderDaysNumber : null,
        asset_item_category: category,
        asset_item_location: location.trim(),
        asset_item_status: status,
        tags: allTags,
      }
      if (existing) await updateAssetItem(existing.asset_item_id, input)
      else await createAssetItem(input)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['asset-items'] })
      queryClient.invalidateQueries({ queryKey: ['asset-sets'] })
      queryClient.invalidateQueries({ queryKey: ['tags', 'asset'] })
      navigate(returnTo)
    },
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (isValid) mutation.mutate()
  }

  return (
    <section className="mb-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-base font-bold">{isEditing ? 'Edit item' : 'New item'}</h1>
        {existing && (
          <Button variant="outline" onClick={() => navigate(`/assets/new?from=${existing.asset_item_id}${returnSetId ? `&returnSet=${returnSetId}` : ''}`)}>
            Duplicate
          </Button>
        )}
      </div>
      <form onSubmit={handleSubmit} className={`flex flex-col gap-4 rounded-xl p-5 ${GLASS_CARD_CLASS}`}>
        <datalist id="asset-brands">
          {brandSuggestions.map((b) => (
            <option key={b} value={b} />
          ))}
        </datalist>
        <datalist id="asset-dealers">
          {dealerSuggestions.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="brand">Brand</Label>
            <Input id="brand" list="asset-brands" value={brand} onChange={(e) => setBrand(e.target.value)} maxLength={150} autoFocus={!isEditing} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="model">Model</Label>
            <Input id="model" value={model} onChange={(e) => setModel(e.target.value)} maxLength={150} />
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={255}
              placeholder="Model or description is required"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="price">Price (CHF)</Label>
            <Input id="price" type="number" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="purchase-date">Purchase date</Label>
            <Input id="purchase-date" type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="dealer">Dealer</Label>
            <Input id="dealer" list="asset-dealers" value={dealer} onChange={(e) => setDealer(e.target.value)} maxLength={150} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="location">Location</Label>
            <Input id="location" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={150} placeholder="e.g. Office, Basement" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="warranty-until">Warranty until</Label>
            <Input id="warranty-until" type="date" value={warrantyUntil} onChange={(e) => setWarrantyUntil(e.target.value)} />
            <div className="flex flex-wrap gap-1">
              {WARRANTY_MONTHS.map((months) => (
                <button
                  key={months}
                  type="button"
                  disabled={!purchaseDate}
                  title={purchaseDate ? `Purchase date plus ${months} months` : 'Needs a purchase date'}
                  onClick={() => setWarrantyUntil(addMonthsISO(purchaseDate, months))}
                  className="rounded-full border border-border px-2 py-0.5 text-xs hover:bg-muted disabled:opacity-50"
                >
                  +{months / 12} {months === 12 ? 'year' : 'years'}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="warranty-remind">Warranty reminder</Label>
            <label className="flex h-8 items-center gap-2 text-sm">
              <input
                id="warranty-remind"
                type="checkbox"
                checked={remind}
                disabled={!warrantyUntil}
                onChange={(e) => setRemind(e.target.checked)}
              />
              Remind me
              <Input
                aria-label="Days before the warranty ends"
                type="number"
                min="0"
                max="365"
                step="1"
                value={reminderDays}
                disabled={!remind || !warrantyUntil}
                onChange={(e) => setReminderDays(e.target.value)}
                className="w-20"
              />
              days before
            </label>
            {remind && warrantyUntil && status !== 'active' && (
              <p className="text-xs text-muted-foreground">No reminder while the item is not active.</p>
            )}
            {existing?.asset_item_warranty_reminder_days != null && existing.asset_item_warranty_reminder_id == null && remind && (
              <p className="text-xs text-muted-foreground">The reminder was deleted or its time has passed; change the date or lead time to set a new one.</p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label>Category</Label>
          <div className="flex flex-wrap gap-2">
            {ASSET_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  category === c ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-transparent text-foreground'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="set">Set</Label>
            <select id="set" value={setId} onChange={(e) => setSetId(e.target.value)} className={SELECT_CLASS}>
              <option value="">No set</option>
              {sortedSets.map((s) => (
                <option key={s.asset_set_id} value={s.asset_set_id}>
                  {s.asset_set_name}
                </option>
              ))}
              <option value={NEW_SET}>New set…</option>
            </select>
            {setId === NEW_SET && (
              <Input aria-label="New set name" value={newSetName} onChange={(e) => setNewSetName(e.target.value)} maxLength={150} placeholder="Set name" />
            )}
          </div>
          {isEditing && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="status">Status</Label>
              <select id="status" value={status} onChange={(e) => setStatus(e.target.value as AssetStatus)} className={SELECT_CLASS}>
                {ASSET_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="tag-input">Tags</Label>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {tags.map((tag) => {
                const color = tagColor.get(tag)
                return (
                  <span
                    key={tag}
                    className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                    style={color ? { backgroundColor: color, color: readableTextColor(color) } : undefined}
                  >
                    {tag}
                    <button type="button" onClick={() => setTags(tags.filter((t) => t !== tag))} aria-label={`Remove ${tag}`}>
                      <XIcon className="size-3" />
                    </button>
                  </span>
                )
              })}
            </div>
          )}
          <Input
            id="tag-input"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={handleTagInputKeyDown}
            maxLength={50}
            placeholder="Type and press Enter to add"
          />
          {tagSuggestions.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {tagSuggestions.map((s) => (
                <button key={s} type="button" className="rounded-lg border border-border px-2 py-1 text-left text-sm hover:bg-muted" onClick={() => addTag(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        {mutation.isError && <p className="text-sm text-destructive">Could not save the item.</p>}

        <div className="flex gap-2">
          <Button type="submit" disabled={!isValid || mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save'}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate(returnTo)}>
            Cancel
          </Button>
        </div>
      </form>
    </section>
  )
}

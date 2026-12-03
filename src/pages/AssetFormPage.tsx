import { useMemo, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { XIcon } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import TopBar from '@/components/TopBar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  ASSET_CATEGORIES,
  ASSET_STATUSES,
  createAsset,
  createAssetComment,
  createAssetComponent,
  deleteAssetComment,
  deleteAssetComponent,
  fetchAssets,
  formatChf,
  updateAsset,
  updateAssetComment,
  updateAssetComponent,
  type Asset,
  type AssetComment,
  type AssetCommentInput,
  type AssetComponent,
  type AssetComponentInput,
  type AssetStatus,
} from '@/lib/assets'
import { readableTextColor } from '@/lib/color'
import { formatDateISO } from '@/lib/date-utils'
import { fuzzyRank } from '@/lib/fuzzy'
import { GLASS_BACKGROUND_GRADIENT_CLASS, GLASS_CARD_CLASS } from '@/lib/glass-style'
import { fetchTagPool, type Tag } from '@/lib/tags'

const SELECT_CLASS =
  'h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm'

function today(): string {
  return formatDateISO(new Date())
}

function emptyComponent(): AssetComponentInput {
  return {
    asset_component_description: '',
    asset_component_manufacturer: '',
    asset_component_price: '',
    asset_component_purchase_date: today(),
    asset_component_dealer: '',
  }
}

function componentToInput(c: AssetComponent): AssetComponentInput {
  return {
    asset_component_description: c.asset_component_description,
    asset_component_manufacturer: c.asset_component_manufacturer ?? '',
    asset_component_price: c.asset_component_price,
    asset_component_purchase_date: c.asset_component_purchase_date,
    asset_component_dealer: c.asset_component_dealer ?? '',
  }
}

function trimComponent(c: AssetComponentInput): AssetComponentInput {
  return {
    asset_component_description: c.asset_component_description.trim(),
    asset_component_manufacturer: c.asset_component_manufacturer.trim(),
    asset_component_price: c.asset_component_price.trim(),
    asset_component_purchase_date: c.asset_component_purchase_date,
    asset_component_dealer: c.asset_component_dealer.trim(),
  }
}

function isComponentValid(c: AssetComponentInput): boolean {
  const price = c.asset_component_price.trim()
  return (
    c.asset_component_description.trim() !== '' &&
    price !== '' &&
    Number.isFinite(Number(price)) &&
    c.asset_component_purchase_date !== ''
  )
}

// The purchase date is prefilled, so it does not count as "started".
function isComponentStarted(c: AssetComponentInput): boolean {
  return [
    c.asset_component_description,
    c.asset_component_manufacturer,
    c.asset_component_price,
    c.asset_component_dealer,
  ].some((v) => v.trim() !== '')
}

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
  const isEditing = Boolean(id)

  const { data: assets, isLoading } = useQuery({ queryKey: ['assets'], queryFn: fetchAssets, enabled: isEditing })
  const { data: tagPool } = useQuery({ queryKey: ['tags', 'asset'], queryFn: () => fetchTagPool('asset') })
  const existing = isEditing ? assets?.find((a) => a.asset_id === id) : undefined

  if (isEditing && isLoading) {
    return (
      <PageShell>
        <p className="text-sm text-muted-foreground">Loading...</p>
      </PageShell>
    )
  }
  if (isEditing && !existing) {
    return (
      <PageShell>
        <p className="text-sm text-muted-foreground">Asset not found.</p>
      </PageShell>
    )
  }

  return (
    <PageShell>
      <AssetDetailsForm key={existing?.asset_id ?? 'new'} existing={existing} tagPool={tagPool ?? []} />
      {existing && (
        <>
          <ComponentsSection asset={existing} />
          <CommentsSection asset={existing} />
        </>
      )}
    </PageShell>
  )
}

function AssetDetailsForm({ existing, tagPool }: { existing?: Asset; tagPool: Tag[] }) {
  const isEditing = Boolean(existing)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [name, setName] = useState(existing?.asset_name ?? '')
  const [category, setCategory] = useState(existing?.asset_category ?? '')
  const [location, setLocation] = useState(existing?.asset_location ?? '')
  const [status, setStatus] = useState<AssetStatus>(existing?.asset_status ?? 'active')
  const [tags, setTags] = useState<string[]>(existing?.tags.map((t) => t.name) ?? [])
  const [tagInput, setTagInput] = useState('')
  const [firstComponent, setFirstComponent] = useState<AssetComponentInput>(emptyComponent)

  const tagColor = useMemo(() => new Map(tagPool.map((t) => [t.name, t.color])), [tagPool])
  const suggestions = useMemo(() => {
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

  const firstStarted = !isEditing && isComponentStarted(firstComponent)
  const isValid =
    name.trim() !== '' && category !== '' && (!firstStarted || isComponentValid(firstComponent))

  const mutation = useMutation({
    mutationFn: () => {
      // A tag typed but not yet confirmed with Enter is kept too.
      const allTags = tagInput.trim() && !tags.includes(tagInput.trim()) ? [...tags, tagInput.trim()] : tags
      if (isEditing && existing) {
        return updateAsset(existing.asset_id, {
          asset_name: name.trim(),
          asset_category: category,
          asset_location: location.trim(),
          asset_status: status,
          tags: allTags,
        })
      }
      return createAsset({
        asset_name: name.trim(),
        asset_category: category,
        asset_location: location.trim(),
        components: firstStarted ? [trimComponent(firstComponent)] : [],
        tags: allTags,
      }).then(() => undefined)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] })
      queryClient.invalidateQueries({ queryKey: ['tags', 'asset'] })
      navigate('/assets')
    },
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (isValid) mutation.mutate()
  }

  return (
    <section className="mb-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-base font-bold">{isEditing ? 'Edit asset' : 'New asset'}</h1>
        {existing && (
          <span className="text-base font-bold">
            <span className="mr-2 text-sm font-normal text-muted-foreground">Total value</span>
            {formatChf(existing.asset_total_value)}
          </span>
        )}
      </div>
      <form onSubmit={handleSubmit} className={`flex flex-col gap-4 rounded-xl p-5 ${GLASS_CARD_CLASS}`}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={150} required autoFocus={!isEditing} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="location">Location</Label>
            <Input id="location" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={150} placeholder="e.g. Office, Basement" />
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

        {isEditing && (
          <div className="flex max-w-xs flex-col gap-2">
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
          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="rounded-lg border border-border px-2 py-1 text-left text-sm hover:bg-muted"
                  onClick={() => addTag(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        {!isEditing && (
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <div>
              <div className="text-sm font-bold">Purchase</div>
              <div className="text-xs text-muted-foreground">Optional. Further components can be added after saving.</div>
            </div>
            <ComponentFields value={firstComponent} onChange={setFirstComponent} idPrefix="first" />
          </div>
        )}

        {mutation.isError && <p className="text-sm text-destructive">Could not save the asset.</p>}

        <div className="flex gap-2">
          <Button type="submit" disabled={!isValid || mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save'}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate('/assets')}>
            Cancel
          </Button>
        </div>
      </form>
    </section>
  )
}

function ComponentFields({
  value,
  onChange,
  idPrefix,
}: {
  value: AssetComponentInput
  onChange: (next: AssetComponentInput) => void
  idPrefix: string
}) {
  const set = (field: keyof AssetComponentInput) => (e: { target: { value: string } }) =>
    onChange({ ...value, [field]: e.target.value })
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-description`}>Description</Label>
        <Input
          id={`${idPrefix}-description`}
          value={value.asset_component_description}
          onChange={set('asset_component_description')}
          maxLength={150}
          placeholder="e.g. Purchase, Monitor arm"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-manufacturer`}>Manufacturer / model</Label>
        <Input
          id={`${idPrefix}-manufacturer`}
          value={value.asset_component_manufacturer}
          onChange={set('asset_component_manufacturer')}
          maxLength={150}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-price`}>Price (CHF)</Label>
        <Input
          id={`${idPrefix}-price`}
          type="number"
          step="0.01"
          min="0"
          value={value.asset_component_price}
          onChange={set('asset_component_price')}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-date`}>Purchase date</Label>
        <Input
          id={`${idPrefix}-date`}
          type="date"
          value={value.asset_component_purchase_date}
          onChange={set('asset_component_purchase_date')}
        />
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-dealer`}>Dealer</Label>
        <Input id={`${idPrefix}-dealer`} value={value.asset_component_dealer} onChange={set('asset_component_dealer')} maxLength={150} />
      </div>
    </div>
  )
}

function ComponentsSection({ asset }: { asset: Asset }) {
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<AssetComponentInput>(emptyComponent)
  const [adding, setAdding] = useState(asset.components.length === 0)
  const [newComponent, setNewComponent] = useState<AssetComponentInput>(emptyComponent)

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['assets'] })

  const addMutation = useMutation({
    mutationFn: () => createAssetComponent(asset.asset_id, trimComponent(newComponent)),
    onSuccess: async () => {
      await invalidate()
      setNewComponent(emptyComponent())
      setAdding(false)
    },
  })
  const updateMutation = useMutation({
    mutationFn: (id: string) => updateAssetComponent(id, trimComponent(draft)),
    onSuccess: async () => {
      await invalidate()
      setEditingId(null)
    },
  })
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAssetComponent(id),
    onSuccess: invalidate,
  })

  function startEdit(c: AssetComponent) {
    setEditingId(c.asset_component_id)
    setDraft(componentToInput(c))
  }

  return (
    <section className="mb-8">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold">Components</h2>
        {!adding && (
          <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
            Add component
          </Button>
        )}
      </div>

      <div className={`overflow-hidden rounded-xl ${GLASS_CARD_CLASS}`}>
        {asset.components.length === 0 && !adding && (
          <p className="p-4 text-sm text-muted-foreground">No components yet.</p>
        )}
        {asset.components.length > 0 && (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-2 font-normal">Description</th>
                <th className="px-4 py-2 font-normal">Manufacturer / model</th>
                <th className="px-4 py-2 font-normal">Date</th>
                <th className="px-4 py-2 font-normal">Dealer</th>
                <th className="px-4 py-2 text-right font-normal">Price</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {asset.components.map((c) =>
                editingId === c.asset_component_id ? (
                  <tr key={c.asset_component_id} className="border-b border-border last:border-b-0">
                    <td colSpan={6} className="p-4">
                      <ComponentFields value={draft} onChange={setDraft} idPrefix={`edit-${c.asset_component_id}`} />
                      {updateMutation.isError && <p className="mt-2 text-sm text-destructive">Could not save the component.</p>}
                      <div className="mt-3 flex gap-2">
                        <Button
                          size="sm"
                          disabled={!isComponentValid(draft) || updateMutation.isPending}
                          onClick={() => updateMutation.mutate(c.asset_component_id)}
                        >
                          {updateMutation.isPending ? 'Saving...' : 'Save'}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                          Cancel
                        </Button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  <tr key={c.asset_component_id} className="border-b border-border last:border-b-0">
                    <td className="px-4 py-2">{c.asset_component_description}</td>
                    <td className="px-4 py-2 text-muted-foreground">{c.asset_component_manufacturer || '-'}</td>
                    <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">{c.asset_component_purchase_date}</td>
                    <td className="px-4 py-2 text-muted-foreground">{c.asset_component_dealer || '-'}</td>
                    <td className="px-4 py-2 text-right whitespace-nowrap font-bold">{formatChf(c.asset_component_price)}</td>
                    <td className="px-4 py-2">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => startEdit(c)} disabled={editingId !== null}>
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={deleteMutation.isPending}
                          onClick={() => deleteMutation.mutate(c.asset_component_id)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
            <tfoot>
              <tr className="border-t border-border">
                <td colSpan={4} className="px-4 py-2 text-xs text-muted-foreground">
                  Total
                </td>
                <td className="px-4 py-2 text-right whitespace-nowrap font-bold">{formatChf(asset.asset_total_value)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        )}
        {adding && (
          <div className={`p-4 ${asset.components.length > 0 ? 'border-t border-border' : ''}`}>
            <div className="mb-3 text-sm font-bold">New component</div>
            <ComponentFields value={newComponent} onChange={setNewComponent} idPrefix="new" />
            {addMutation.isError && <p className="mt-2 text-sm text-destructive">Could not add the component.</p>}
            <div className="mt-3 flex gap-2">
              <Button size="sm" disabled={!isComponentValid(newComponent) || addMutation.isPending} onClick={() => addMutation.mutate()}>
                {addMutation.isPending ? 'Adding...' : 'Add component'}
              </Button>
              {asset.components.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setAdding(false)
                    setNewComponent(emptyComponent())
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
      {deleteMutation.isError && <p className="mt-2 text-sm text-destructive">Could not delete the component.</p>}
    </section>
  )
}

function CommentsSection({ asset }: { asset: Asset }) {
  const queryClient = useQueryClient()
  const [newComment, setNewComment] = useState<AssetCommentInput>(() => ({ asset_comment_text: '', asset_comment_date: today() }))
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<AssetCommentInput>({ asset_comment_text: '', asset_comment_date: '' })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['assets'] })
  const isCommentValid = (c: AssetCommentInput) => c.asset_comment_text.trim() !== '' && c.asset_comment_date !== ''
  const trimmed = (c: AssetCommentInput) => ({ ...c, asset_comment_text: c.asset_comment_text.trim() })

  const addMutation = useMutation({
    mutationFn: () => createAssetComment(asset.asset_id, trimmed(newComment)),
    onSuccess: async () => {
      await invalidate()
      setNewComment({ asset_comment_text: '', asset_comment_date: today() })
    },
  })
  const updateMutation = useMutation({
    mutationFn: (id: string) => updateAssetComment(id, trimmed(draft)),
    onSuccess: async () => {
      await invalidate()
      setEditingId(null)
    },
  })
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAssetComment(id),
    onSuccess: invalidate,
  })

  function startEdit(c: AssetComment) {
    setEditingId(c.asset_comment_id)
    setDraft({ asset_comment_text: c.asset_comment_text, asset_comment_date: c.asset_comment_date })
  }

  return (
    <section>
      <h2 className="mb-3 text-sm font-bold">Comments</h2>
      <div className={`flex flex-col gap-3 rounded-xl p-4 ${GLASS_CARD_CLASS}`}>
        {asset.comments.length === 0 && <p className="text-sm text-muted-foreground">No comments yet.</p>}
        {asset.comments.map((c) =>
          editingId === c.asset_comment_id ? (
            <div key={c.asset_comment_id} className="flex flex-col gap-2 border-b border-border pb-3">
              <Textarea
                value={draft.asset_comment_text}
                onChange={(e) => setDraft({ ...draft, asset_comment_text: e.target.value })}
                rows={2}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  type="date"
                  className="w-44"
                  value={draft.asset_comment_date}
                  onChange={(e) => setDraft({ ...draft, asset_comment_date: e.target.value })}
                  aria-label="Date"
                />
                <Button
                  size="sm"
                  disabled={!isCommentValid(draft) || updateMutation.isPending}
                  onClick={() => updateMutation.mutate(c.asset_comment_id)}
                >
                  {updateMutation.isPending ? 'Saving...' : 'Save'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                  Cancel
                </Button>
              </div>
              {updateMutation.isError && <p className="text-sm text-destructive">Could not save the comment.</p>}
            </div>
          ) : (
            <div key={c.asset_comment_id} className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div className="min-w-0">
                <div className="text-xs text-muted-foreground">{c.asset_comment_date}</div>
                <div className="text-sm whitespace-pre-wrap break-words">{c.asset_comment_text}</div>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button size="sm" variant="outline" onClick={() => startEdit(c)} disabled={editingId !== null}>
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(c.asset_comment_id)}
                >
                  Delete
                </Button>
              </div>
            </div>
          ),
        )}

        <div className="flex flex-col gap-2">
          <Label htmlFor="new-comment">New comment</Label>
          <Textarea
            id="new-comment"
            value={newComment.asset_comment_text}
            onChange={(e) => setNewComment({ ...newComment, asset_comment_text: e.target.value })}
            rows={2}
            placeholder="e.g. Serial number, warranty, sale price"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              className="w-44"
              value={newComment.asset_comment_date}
              onChange={(e) => setNewComment({ ...newComment, asset_comment_date: e.target.value })}
              aria-label="Comment date"
            />
            <Button size="sm" disabled={!isCommentValid(newComment) || addMutation.isPending} onClick={() => addMutation.mutate()}>
              {addMutation.isPending ? 'Adding...' : 'Add comment'}
            </Button>
          </div>
          {addMutation.isError && <p className="text-sm text-destructive">Could not add the comment.</p>}
          {deleteMutation.isError && <p className="text-sm text-destructive">Could not delete the comment.</p>}
        </div>
      </div>
    </section>
  )
}

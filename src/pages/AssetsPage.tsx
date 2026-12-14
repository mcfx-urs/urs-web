import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronRightIcon } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import TopBar from '@/components/TopBar'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog'
import {
  ASSET_CATEGORIES,
  ASSET_STATUS_LABEL,
  ASSET_STATUSES,
  assetItemSubtitle,
  assetItemTitle,
  deleteAssetItem,
  fetchAssetItems,
  fetchAssetSets,
  formatChf,
  formatDateCH,
  itemPrice,
  WARRANTY_SOON_DAYS,
  warrantyDaysLeft,
  warrantyEndingSoon,
  type AssetItem,
  type AssetSet,
  type AssetStatus,
} from '@/lib/assets'
import { readableTextColor } from '@/lib/color'
import { formatDateISO } from '@/lib/date-utils'
import { GLASS_BACKGROUND_GRADIENT_CLASS, GLASS_CARD_CLASS } from '@/lib/glass-style'
import { useSessionState } from '@/lib/session-state'
import { fetchTagPool } from '@/lib/tags'

const SELECT_CLASS =
  'h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm'

type Entry = { kind: 'set'; key: string; set: AssetSet; items: AssetItem[] } | { kind: 'item'; key: string; item: AssetItem }

function sortKey(entry: Entry): string {
  return entry.kind === 'set' ? entry.set.asset_set_name : assetItemTitle(entry.item)
}

function byTitle(a: AssetItem, b: AssetItem): number {
  return assetItemTitle(a).localeCompare(assetItemTitle(b), undefined, { sensitivity: 'base' })
}

export default function AssetsPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [categoryFilter, setCategoryFilter] = useSessionState('assets.categoryFilter', '')
  const [statusFilter, setStatusFilter] = useSessionState<AssetStatus | ''>('assets.statusFilter', '')
  const [expandedSets, setExpandedSets] = useSessionState<string[]>('assets.expandedSets', [])
  const [pendingDelete, setPendingDelete] = useState<AssetItem | null>(null)

  const itemsQuery = useQuery({ queryKey: ['asset-items'], queryFn: fetchAssetItems })
  const setsQuery = useQuery({ queryKey: ['asset-sets'], queryFn: fetchAssetSets })
  const { data: tagPool } = useQuery({ queryKey: ['tags', 'asset'], queryFn: () => fetchTagPool('asset') })
  const tagColor = useMemo(() => new Map((tagPool ?? []).map((t) => [t.name, t.color])), [tagPool])

  const filtering = categoryFilter !== '' || statusFilter !== ''
  const visible = useMemo(
    () =>
      (itemsQuery.data ?? []).filter(
        (i) => (!categoryFilter || i.asset_item_category === categoryFilter) && (!statusFilter || i.asset_item_status === statusFilter),
      ),
    [itemsQuery.data, categoryFilter, statusFilter],
  )

  // Sets and items without a set are sorted together by their title.
  const entries = useMemo(() => {
    const bySet = new Map<string, AssetItem[]>()
    const loose: AssetItem[] = []
    for (const item of visible) {
      if (item.asset_item_set_id) bySet.set(item.asset_item_set_id, [...(bySet.get(item.asset_item_set_id) ?? []), item])
      else loose.push(item)
    }
    const result: Entry[] = []
    for (const set of setsQuery.data ?? []) {
      const items = (bySet.get(set.asset_set_id) ?? []).sort(byTitle)
      if (items.length > 0 || !filtering) result.push({ kind: 'set', key: `s${set.asset_set_id}`, set, items })
    }
    for (const item of loose) result.push({ kind: 'item', key: `i${item.asset_item_id}`, item })
    return result.sort((a, b) => sortKey(a).localeCompare(sortKey(b), undefined, { sensitivity: 'base' }))
  }, [visible, setsQuery.data, filtering])

  const todayIso = formatDateISO(new Date())
  const endingSoon = useMemo(() => warrantyEndingSoon(itemsQuery.data ?? [], todayIso), [itemsQuery.data, todayIso])
  const endingSoonIds = useMemo(() => new Set(endingSoon.map((i) => i.asset_item_id)), [endingSoon])

  const total = visible.reduce((sum, i) => sum + itemPrice(i), 0)
  const withoutPrice = visible.filter((i) => i.asset_item_price == null).length

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAssetItem(id),
    onSuccess: () => {
      setPendingDelete(null)
      queryClient.invalidateQueries({ queryKey: ['asset-items'] })
      queryClient.invalidateQueries({ queryKey: ['asset-sets'] })
    },
  })

  function toggleSet(setId: string) {
    setExpandedSets((prev) => (prev.includes(setId) ? prev.filter((id) => id !== setId) : [...prev, setId]))
  }

  const isLoading = itemsQuery.isLoading || setsQuery.isLoading
  const isError = itemsQuery.isError || setsQuery.isError

  const itemRow = (item: AssetItem, nested: boolean) => (
    <div
      key={item.asset_item_id}
      role="button"
      tabIndex={0}
      onClick={() => navigate(`/assets/${item.asset_item_id}`)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') navigate(`/assets/${item.asset_item_id}`)
      }}
      className={`cursor-pointer transition-colors hover:bg-muted/40 ${nested ? 'border-t border-border px-4 py-3' : `rounded-xl p-4 ${GLASS_CARD_CLASS}`}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-bold">{assetItemTitle(item)}</div>
          <div className="text-xs text-muted-foreground">
            {[assetItemSubtitle(item), item.asset_item_category, item.asset_item_location].filter(Boolean).join(' · ')}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {endingSoonIds.has(item.asset_item_id) && item.asset_item_warranty_until && (
            <span className="rounded-full border border-amber-500 px-2 py-0.5 text-xs text-amber-600 dark:text-amber-400">
              Warranty ends {formatDateCH(item.asset_item_warranty_until)}
            </span>
          )}
          {item.asset_item_status !== 'active' && (
            <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
              {ASSET_STATUS_LABEL.get(item.asset_item_status) ?? item.asset_item_status}
            </span>
          )}
          <span className="text-sm font-bold">{item.asset_item_price == null ? '-' : formatChf(item.asset_item_price)}</span>
          <Button
            size="sm"
            variant="outline"
            onClick={(e) => {
              e.stopPropagation()
              setPendingDelete(item)
            }}
          >
            Delete
          </Button>
        </div>
      </div>
      {item.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {item.tags.map((tag) => {
            const color = tagColor.get(tag.name)
            return (
              <span
                key={tag.name}
                className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                style={color ? { backgroundColor: color, color: readableTextColor(color) } : undefined}
              >
                {tag.name}
              </span>
            )
          })}
        </div>
      )}
    </div>
  )

  const setCard = (set: AssetSet, items: AssetItem[]) => {
    const expanded = expandedSets.includes(set.asset_set_id)
    return (
      <div key={set.asset_set_id} className={`overflow-hidden rounded-xl ${GLASS_CARD_CLASS}`}>
        <div className="flex items-stretch bg-muted/30">
          <button
            type="button"
            aria-label={expanded ? 'Collapse set' : 'Expand set'}
            aria-expanded={expanded}
            onClick={() => toggleSet(set.asset_set_id)}
            className="flex shrink-0 items-center pl-3 pr-1 text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
          >
            <ChevronRightIcon className={`size-4 transition-transform ${expanded ? 'rotate-90' : ''}`} />
          </button>
          <div
            role="button"
            tabIndex={0}
            onClick={() => navigate(`/assets/sets/${set.asset_set_id}`)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') navigate(`/assets/sets/${set.asset_set_id}`)
            }}
            className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 py-3 pl-2 pr-4 transition-colors hover:bg-muted/50"
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-bold">{set.asset_set_name}</div>
              <div className="text-xs text-muted-foreground">
                Set · {items.length} {items.length === 1 ? 'item' : 'items'}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              {set.asset_set_status !== 'active' && (
                <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
                  {ASSET_STATUS_LABEL.get(set.asset_set_status) ?? set.asset_set_status}
                </span>
              )}
              <span className="text-sm font-bold">{formatChf(items.reduce((s, i) => s + itemPrice(i), 0))}</span>
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation()
                  navigate(`/assets/new?set=${set.asset_set_id}`)
                }}
              >
                + Item
              </Button>
            </div>
          </div>
        </div>
        {expanded && items.map((item) => itemRow(item, true))}
      </div>
    )
  }

  return (
    <div className={`min-h-svh bg-background ${GLASS_BACKGROUND_GRADIENT_CLASS}`}>
      <TopBar />
      <main className="mx-auto max-w-4xl px-6 py-10">
        <div className="mb-6 flex items-center justify-between gap-2">
          <h1 className="text-base font-bold">Assets</h1>
          <div className="flex gap-2">
            <Link to="/assets/sets/new">
              <Button variant="outline">Add set</Button>
            </Link>
            <Link to="/assets/new">
              <Button>Add item</Button>
            </Link>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <CategoryChip label="All" selected={categoryFilter === ''} onClick={() => setCategoryFilter('')} />
          {ASSET_CATEGORIES.map((category) => (
            <CategoryChip key={category} label={category} selected={categoryFilter === category} onClick={() => setCategoryFilter(category)} />
          ))}
          <div className="ml-auto w-40">
            <select
              aria-label="Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as AssetStatus | '')}
              className={SELECT_CLASS}
            >
              <option value="">All statuses</option>
              {ASSET_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={`mb-6 flex items-center justify-between rounded-xl px-4 py-3 ${GLASS_CARD_CLASS}`}>
          <span className="text-sm text-muted-foreground">
            Total value{visible.length > 0 ? ` (${visible.length} ${visible.length === 1 ? 'item' : 'items'})` : ''}
            {withoutPrice > 0 && ` · ${withoutPrice} without price`}
          </span>
          <span className="text-base font-bold">{formatChf(total)}</span>
        </div>

        {endingSoon.length > 0 && (
          <div className={`mb-6 rounded-xl px-4 py-3 ${GLASS_CARD_CLASS}`}>
            <div className="mb-2 text-sm font-bold">Warranty ending within {WARRANTY_SOON_DAYS} days</div>
            <ul className="flex flex-col gap-1">
              {endingSoon.map((item) => {
                const left = warrantyDaysLeft(item, todayIso) ?? 0
                return (
                  <li key={item.asset_item_id}>
                    <Link to={`/assets/${item.asset_item_id}`} className="flex justify-between gap-3 text-sm hover:underline">
                      <span className="truncate">{assetItemTitle(item)}</span>
                      <span className="shrink-0 text-muted-foreground">
                        {formatDateCH(item.asset_item_warranty_until ?? '')} · {left === 0 ? 'today' : left === 1 ? 'in 1 day' : `in ${left} days`}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {isLoading && <p className="text-sm text-muted-foreground">Loading...</p>}
        {isError && <p className="text-sm text-destructive">Could not load assets.</p>}
        {!isLoading && !isError && entries.length === 0 && (
          <p className="text-sm text-muted-foreground">{filtering ? 'No items match the filter.' : 'No assets yet.'}</p>
        )}

        <div className="flex flex-col gap-3">
          {entries.map((entry) =>
            entry.kind === 'item' ? (
              itemRow(entry.item, false)
            ) : (
              setCard(entry.set, entry.items)
            ),
          )}
        </div>
      </main>

      <Dialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent>
          <DialogTitle>Delete this item?</DialogTitle>
          <DialogDescription>
            {pendingDelete && assetItemTitle(pendingDelete)} and its comments, receipts and warranty reminder will be removed. This cannot be undone.
          </DialogDescription>
          {deleteMutation.isError && <p className="text-sm text-destructive">Could not delete the item.</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => pendingDelete && deleteMutation.mutate(pendingDelete.asset_item_id)}
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function CategoryChip({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs ${
        selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-transparent text-foreground'
      }`}
    >
      {label}
    </button>
  )
}

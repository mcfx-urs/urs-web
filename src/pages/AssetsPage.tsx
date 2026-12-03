import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import TopBar from '@/components/TopBar'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog'
import {
  ASSET_CATEGORIES,
  ASSET_STATUS_LABEL,
  ASSET_STATUSES,
  deleteAsset,
  fetchAssets,
  formatChf,
  type Asset,
  type AssetStatus,
} from '@/lib/assets'
import { readableTextColor } from '@/lib/color'
import { GLASS_BACKGROUND_GRADIENT_CLASS, GLASS_CARD_CLASS } from '@/lib/glass-style'
import { fetchTagPool } from '@/lib/tags'

const SELECT_CLASS =
  'h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm'

export default function AssetsPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<AssetStatus | ''>('')
  const [pendingDelete, setPendingDelete] = useState<Asset | null>(null)

  const { data: assets, isLoading, isError } = useQuery({ queryKey: ['assets'], queryFn: fetchAssets })
  const { data: tagPool } = useQuery({ queryKey: ['tags', 'asset'], queryFn: () => fetchTagPool('asset') })
  const tagColor = useMemo(() => new Map((tagPool ?? []).map((t) => [t.name, t.color])), [tagPool])

  const filtered = (assets ?? []).filter(
    (a) => (!categoryFilter || a.asset_category === categoryFilter) && (!statusFilter || a.asset_status === statusFilter),
  )
  const total = filtered.reduce((sum, a) => sum + (Number(a.asset_total_value) || 0), 0)

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAsset(id),
    onSuccess: () => {
      setPendingDelete(null)
      queryClient.invalidateQueries({ queryKey: ['assets'] })
    },
  })

  return (
    <div className={`min-h-svh bg-background ${GLASS_BACKGROUND_GRADIENT_CLASS}`}>
      <TopBar />
      <main className="mx-auto max-w-4xl px-6 py-10">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-base font-bold">Assets</h1>
          <Link to="/assets/new">
            <Button>Add asset</Button>
          </Link>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <CategoryChip label="All" selected={categoryFilter === ''} onClick={() => setCategoryFilter('')} />
          {ASSET_CATEGORIES.map((category) => (
            <CategoryChip
              key={category}
              label={category}
              selected={categoryFilter === category}
              onClick={() => setCategoryFilter(category)}
            />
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
            Total value{filtered.length > 0 ? ` (${filtered.length} ${filtered.length === 1 ? 'asset' : 'assets'})` : ''}
          </span>
          <span className="text-base font-bold">{formatChf(total)}</span>
        </div>

        {isLoading && <p className="text-sm text-muted-foreground">Loading...</p>}
        {isError && <p className="text-sm text-destructive">Could not load assets.</p>}
        {!isLoading && !isError && filtered.length === 0 && (
          <p className="text-sm text-muted-foreground">{(assets ?? []).length === 0 ? 'No assets yet.' : 'No assets match the filter.'}</p>
        )}

        <div className="flex flex-col gap-3">
          {filtered.map((asset) => (
            <div
              key={asset.asset_id}
              role="button"
              tabIndex={0}
              onClick={() => navigate(`/assets/${asset.asset_id}`)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') navigate(`/assets/${asset.asset_id}`)
              }}
              className={`cursor-pointer rounded-xl p-4 transition-colors hover:bg-muted/40 ${GLASS_CARD_CLASS}`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold">{asset.asset_name}</div>
                  <div className="text-xs text-muted-foreground">
                    {asset.asset_category}
                    {asset.asset_location ? ` · ${asset.asset_location}` : ''}
                    {` · ${asset.components.length} ${asset.components.length === 1 ? 'component' : 'components'}`}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {asset.asset_status !== 'active' && (
                    <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
                      {ASSET_STATUS_LABEL.get(asset.asset_status) ?? asset.asset_status}
                    </span>
                  )}
                  <span className="text-sm font-bold">{formatChf(asset.asset_total_value)}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation()
                      setPendingDelete(asset)
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
              {asset.tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {asset.tags.map((tag) => {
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
          ))}
        </div>
      </main>

      <Dialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent>
          <DialogTitle>Delete this asset?</DialogTitle>
          <DialogDescription>
            {pendingDelete?.asset_name} and all its components and comments will be removed. This cannot be undone.
          </DialogDescription>
          {deleteMutation.isError && <p className="text-sm text-destructive">Could not delete the asset.</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => pendingDelete && deleteMutation.mutate(pendingDelete.asset_id)}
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

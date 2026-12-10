import { useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import AssetComments from '@/components/AssetComments'
import TopBar from '@/components/TopBar'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  ASSET_STATUS_LABEL,
  assetItemSubtitle,
  assetItemTitle,
  assetSetComments,
  createAssetSet,
  deleteAssetSet,
  fetchAssetItems,
  fetchAssetSets,
  formatChf,
  updateAssetSet,
  type AssetItem,
  type AssetSet,
} from '@/lib/assets'
import { GLASS_BACKGROUND_GRADIENT_CLASS, GLASS_CARD_CLASS } from '@/lib/glass-style'

function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className={`min-h-svh bg-background ${GLASS_BACKGROUND_GRADIENT_CLASS}`}>
      <TopBar />
      <main className="mx-auto max-w-4xl px-6 py-10">{children}</main>
    </div>
  )
}

export default function AssetSetPage() {
  const { id } = useParams<{ id: string }>()
  const isEditing = Boolean(id)
  const setsQuery = useQuery({ queryKey: ['asset-sets'], queryFn: fetchAssetSets })
  const itemsQuery = useQuery({ queryKey: ['asset-items'], queryFn: fetchAssetItems, enabled: isEditing })
  const existing = isEditing ? setsQuery.data?.find((s) => s.asset_set_id === id) : undefined

  if (setsQuery.isLoading || (isEditing && itemsQuery.isLoading)) {
    return (
      <PageShell>
        <p className="text-sm text-muted-foreground">Loading...</p>
      </PageShell>
    )
  }
  if (isEditing && !existing) {
    return (
      <PageShell>
        <p className="text-sm text-muted-foreground">Set not found.</p>
      </PageShell>
    )
  }

  const items = existing
    ? (itemsQuery.data ?? [])
        .filter((i) => i.asset_item_set_id === existing.asset_set_id)
        .sort((a, b) => assetItemTitle(a).localeCompare(assetItemTitle(b), undefined, { sensitivity: 'base' }))
    : []

  return (
    <PageShell>
      <SetForm key={existing?.asset_set_id ?? 'new'} existing={existing} itemCount={items.length} />
      {existing && (
        <>
          <SetItems set={existing} items={items} />
          <AssetComments parentId={existing.asset_set_id} comments={existing.comments} api={assetSetComments} queryKey={['asset-sets']} />
        </>
      )}
    </PageShell>
  )
}

function SetForm({ existing, itemCount }: { existing?: AssetSet; itemCount: number }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [name, setName] = useState(existing?.asset_set_name ?? '')
  const [description, setDescription] = useState(existing?.asset_set_description ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['asset-sets'] })
    queryClient.invalidateQueries({ queryKey: ['asset-items'] })
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const input = { asset_set_name: name.trim(), asset_set_description: description.trim() }
      if (existing) {
        await updateAssetSet(existing.asset_set_id, input)
        return existing.asset_set_id
      }
      return (await createAssetSet(input)).asset_set_id
    },
    onSuccess: (setId) => {
      invalidate()
      navigate(existing ? '/assets' : `/assets/sets/${setId}`)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (items: 'keep' | 'delete') => deleteAssetSet(existing!.asset_set_id, items),
    onSuccess: () => {
      invalidate()
      navigate('/assets')
    },
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (name.trim()) saveMutation.mutate()
  }

  return (
    <section className="mb-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-base font-bold">{existing ? 'Edit set' : 'New set'}</h1>
        {existing && (
          <span className="flex items-center gap-3 text-base font-bold">
            {existing.asset_set_status !== 'active' && (
              <span className="rounded-full border border-border px-2 py-0.5 text-xs font-normal text-muted-foreground">
                {ASSET_STATUS_LABEL.get(existing.asset_set_status) ?? existing.asset_set_status}
              </span>
            )}
            <span>
              <span className="mr-2 text-sm font-normal text-muted-foreground">Total value</span>
              {formatChf(existing.asset_set_total_value)}
            </span>
          </span>
        )}
      </div>
      <form onSubmit={handleSubmit} className={`flex flex-col gap-4 rounded-xl p-5 ${GLASS_CARD_CLASS}`}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="set-name">Name</Label>
          <Input id="set-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={150} required autoFocus={!existing} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="set-description">Description</Label>
          <Textarea id="set-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
        </div>
        {saveMutation.isError && <p className="text-sm text-destructive">Could not save the set.</p>}
        <div className="flex gap-2">
          <Button type="submit" disabled={!name.trim() || saveMutation.isPending}>
            {saveMutation.isPending ? 'Saving...' : 'Save'}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate('/assets')}>
            Cancel
          </Button>
          {existing && (
            <Button type="button" variant="destructive" className="ml-auto" onClick={() => setConfirmDelete(true)}>
              Delete set
            </Button>
          )}
        </div>
      </form>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogTitle>Delete this set?</DialogTitle>
          <DialogDescription>
            {itemCount === 0
              ? `${existing?.asset_set_name} and its comments will be removed.`
              : `${existing?.asset_set_name} contains ${itemCount} ${itemCount === 1 ? 'item' : 'items'}. Keep them without a set, or delete them with the set?`}
          </DialogDescription>
          {deleteMutation.isError && <p className="text-sm text-destructive">Could not delete the set.</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            {itemCount > 0 && (
              <Button variant="destructive" disabled={deleteMutation.isPending} onClick={() => deleteMutation.mutate('delete')}>
                Delete items too
              </Button>
            )}
            <Button
              variant={itemCount > 0 ? 'default' : 'destructive'}
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate('keep')}
            >
              {itemCount > 0 ? 'Keep items' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}

function SetItems({ set, items }: { set: AssetSet; items: AssetItem[] }) {
  const navigate = useNavigate()
  return (
    <section className="mb-8">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold">Items</h2>
        <Button size="sm" variant="outline" onClick={() => navigate(`/assets/new?set=${set.asset_set_id}&returnSet=${set.asset_set_id}`)}>
          + Item
        </Button>
      </div>
      <div className={`overflow-hidden rounded-xl ${GLASS_CARD_CLASS}`}>
        {items.length === 0 && <p className="p-4 text-sm text-muted-foreground">No items in this set.</p>}
        {items.map((item) => (
          <div
            key={item.asset_item_id}
            role="button"
            tabIndex={0}
            onClick={() => navigate(`/assets/${item.asset_item_id}?returnSet=${set.asset_set_id}`)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') navigate(`/assets/${item.asset_item_id}?returnSet=${set.asset_set_id}`)
            }}
            className="flex cursor-pointer items-center justify-between gap-3 border-b border-border px-4 py-3 last:border-b-0 hover:bg-muted/40"
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-bold">{assetItemTitle(item)}</div>
              <div className="text-xs text-muted-foreground">
                {[assetItemSubtitle(item), item.asset_item_purchase_date, item.asset_item_dealer].filter(Boolean).join(' · ')}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              {item.asset_item_status !== 'active' && (
                <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
                  {ASSET_STATUS_LABEL.get(item.asset_item_status) ?? item.asset_item_status}
                </span>
              )}
              <span className="text-sm font-bold">{item.asset_item_price == null ? '-' : formatChf(item.asset_item_price)}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

import { apiFetch } from './api'

// Fixed, server-validated set, same order as urs-android's AssetCategory.
// The value is sent and shown as is.
export const ASSET_CATEGORIES = [
  'Elektronik',
  'Fahrrad',
  'Werkzeug',
  'Möbel',
  'Haushalt',
  'Hobby',
  'Schmuck',
  'Sonstiges',
] as const

export type AssetStatus = 'active' | 'sold' | 'disposed' | 'lost'
export type AssetSetStatus = AssetStatus | 'empty'

export const ASSET_STATUSES: { value: AssetStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'sold', label: 'Sold' },
  { value: 'disposed', label: 'Disposed' },
  { value: 'lost', label: 'Lost' },
]

export const ASSET_STATUS_LABEL = new Map<string, string>([
  ...ASSET_STATUSES.map((s) => [s.value, s.label] as [string, string]),
  ['empty', 'Empty'],
])

export type AssetComment = {
  comment_id: string
  comment_text: string
  comment_date: string
}

export type AssetItem = {
  asset_item_id: string
  asset_item_user_id: string
  asset_item_set_id: string | null
  asset_item_brand: string
  asset_item_model: string
  asset_item_description: string
  asset_item_price: string | null
  asset_item_purchase_date: string | null
  asset_item_dealer: string
  asset_item_category: string
  asset_item_location: string
  asset_item_status: AssetStatus
  asset_item_status_date: string
  comments: AssetComment[]
  tags: { name: string }[]
  created_at: string
  updated_at: string
}

export type AssetSet = {
  asset_set_id: string
  asset_set_user_id: string
  asset_set_name: string
  asset_set_description: string
  asset_set_status: AssetSetStatus
  asset_set_total_value: string
  asset_set_item_count: number
  comments: AssetComment[]
  created_at: string
  updated_at: string
}

export type AssetItemInput = {
  asset_item_set_id: string
  asset_item_brand: string
  asset_item_model: string
  asset_item_description: string
  asset_item_price: string
  asset_item_purchase_date: string
  asset_item_dealer: string
  asset_item_category: string
  asset_item_location: string
  asset_item_status: AssetStatus
  tags: string[]
}

export type AssetSetInput = {
  asset_set_name: string
  asset_set_description: string
}

export type AssetCommentInput = {
  comment_text: string
  comment_date: string
}

/** The list title of an item: its description, else brand and model. */
export function assetItemTitle(item: Pick<AssetItem, 'asset_item_description' | 'asset_item_brand' | 'asset_item_model'>): string {
  if (item.asset_item_description.trim()) return item.asset_item_description
  return [item.asset_item_brand, item.asset_item_model].filter((s) => s.trim()).join(' ')
}

/** The brand and model line shown under a title that comes from the description. */
export function assetItemSubtitle(item: AssetItem): string {
  if (!item.asset_item_description.trim()) return ''
  return [item.asset_item_brand, item.asset_item_model].filter((s) => s.trim()).join(' ')
}

export function formatChf(value: string | number): string {
  const n = typeof value === 'number' ? value : Number(value)
  return `CHF ${(Number.isFinite(n) ? n : 0).toFixed(2)}`
}

export function itemPrice(item: AssetItem): number {
  const n = Number(item.asset_item_price)
  return item.asset_item_price != null && Number.isFinite(n) ? n : 0
}

/** Distinct non-empty values, most frequent first, for brand and dealer suggestions. */
export function suggestionsFrom(values: string[]): string[] {
  const counts = new Map<string, number>()
  for (const v of values) {
    const t = v.trim()
    if (t) counts.set(t, (counts.get(t) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([v]) => v)
}

async function json<T>(res: Response, action: string): Promise<T> {
  if (!res.ok) throw new Error(`${action} failed (${res.status})`)
  return res.json()
}

async function noContent(res: Response, action: string): Promise<void> {
  if (!res.ok) throw new Error(`${action} failed (${res.status})`)
}

function send(path: string, method: string, body: unknown): Promise<Response> {
  return apiFetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export async function fetchAssetItems(): Promise<AssetItem[]> {
  return json(await apiFetch('/api/v1/asset-item'), 'load items')
}

export async function createAssetItem(input: AssetItemInput): Promise<AssetItem> {
  return json(await send('/api/v1/asset-item', 'POST', input), 'create item')
}

export async function updateAssetItem(id: string, input: AssetItemInput): Promise<void> {
  return noContent(await send(`/api/v1/asset-item/${id}`, 'PUT', input), 'update item')
}

export async function deleteAssetItem(id: string): Promise<void> {
  return noContent(await apiFetch(`/api/v1/asset-item/${id}`, { method: 'DELETE' }), 'delete item')
}

export async function fetchAssetSets(): Promise<AssetSet[]> {
  return json(await apiFetch('/api/v1/asset-set'), 'load sets')
}

export async function createAssetSet(input: AssetSetInput): Promise<AssetSet> {
  return json(await send('/api/v1/asset-set', 'POST', input), 'create set')
}

export async function updateAssetSet(id: string, input: AssetSetInput): Promise<void> {
  return noContent(await send(`/api/v1/asset-set/${id}`, 'PUT', input), 'update set')
}

export async function deleteAssetSet(id: string, items: 'keep' | 'delete'): Promise<void> {
  return noContent(await apiFetch(`/api/v1/asset-set/${id}?items=${items}`, { method: 'DELETE' }), 'delete set')
}

/** The comment endpoints of one parent kind (item or set). */
export type AssetCommentApi = {
  create: (parentId: string, input: AssetCommentInput) => Promise<AssetComment>
  update: (id: string, input: AssetCommentInput) => Promise<void>
  remove: (id: string) => Promise<void>
}

function commentApi(path: string): AssetCommentApi {
  return {
    create: async (parentId, input) =>
      json(await send(path, 'POST', { parent_id: parentId, ...input }), 'create comment'),
    update: async (id, input) => noContent(await send(`${path}/${id}`, 'PUT', input), 'update comment'),
    remove: async (id) => noContent(await apiFetch(`${path}/${id}`, { method: 'DELETE' }), 'delete comment'),
  }
}

export const assetItemComments = commentApi('/api/v1/asset-item-comment')
export const assetSetComments = commentApi('/api/v1/asset-set-comment')

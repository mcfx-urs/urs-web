import { apiFetch } from './api'

// Fixed, server-validated set (mcfx-urs/urs-backend#10), same order as
// urs-android's AssetCategory. The value is sent and shown as is.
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

export const ASSET_STATUSES: { value: AssetStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'sold', label: 'Sold' },
  { value: 'disposed', label: 'Disposed' },
  { value: 'lost', label: 'Lost' },
]

export const ASSET_STATUS_LABEL = new Map(ASSET_STATUSES.map((s) => [s.value, s.label]))

export type AssetComponent = {
  asset_component_id: string
  asset_component_description: string
  asset_component_manufacturer?: string
  asset_component_price: string
  asset_component_purchase_date: string
  asset_component_dealer?: string
}

export type AssetComment = {
  asset_comment_id: string
  asset_comment_text: string
  asset_comment_date: string
}

export type Asset = {
  asset_id: string
  asset_user_id: string
  asset_name: string
  asset_category: string
  asset_location?: string
  asset_status: AssetStatus
  asset_total_value: string
  components: AssetComponent[]
  comments: AssetComment[]
  tags: { name: string }[]
  created_at: string
  updated_at: string
}

export type AssetComponentInput = {
  asset_component_description: string
  asset_component_manufacturer: string
  asset_component_price: string
  asset_component_purchase_date: string
  asset_component_dealer: string
}

export type AssetCreateInput = {
  asset_name: string
  asset_category: string
  asset_location: string
  components: AssetComponentInput[]
  tags: string[]
}

export type AssetUpdateInput = {
  asset_name: string
  asset_category: string
  asset_location: string
  asset_status: AssetStatus
  tags: string[]
}

export type AssetCommentInput = {
  asset_comment_text: string
  asset_comment_date: string
}

export function formatChf(value: string | number): string {
  const n = typeof value === 'number' ? value : Number(value)
  return `CHF ${(Number.isFinite(n) ? n : 0).toFixed(2)}`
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

export async function fetchAssets(): Promise<Asset[]> {
  return json(await apiFetch('/api/v1/asset'), 'load assets')
}

export async function createAsset(input: AssetCreateInput): Promise<Asset> {
  return json(await send('/api/v1/asset', 'POST', input), 'create asset')
}

export async function updateAsset(id: string, input: AssetUpdateInput): Promise<void> {
  return noContent(await send(`/api/v1/asset/${id}`, 'PUT', input), 'update asset')
}

export async function deleteAsset(id: string): Promise<void> {
  return noContent(await apiFetch(`/api/v1/asset/${id}`, { method: 'DELETE' }), 'delete asset')
}

export async function createAssetComponent(assetId: string, input: AssetComponentInput): Promise<AssetComponent> {
  return json(await send('/api/v1/asset-component', 'POST', { asset_id: assetId, ...input }), 'create component')
}

export async function updateAssetComponent(id: string, input: AssetComponentInput): Promise<void> {
  return noContent(await send(`/api/v1/asset-component/${id}`, 'PUT', input), 'update component')
}

export async function deleteAssetComponent(id: string): Promise<void> {
  return noContent(await apiFetch(`/api/v1/asset-component/${id}`, { method: 'DELETE' }), 'delete component')
}

export async function createAssetComment(assetId: string, input: AssetCommentInput): Promise<AssetComment> {
  return json(await send('/api/v1/asset-comment', 'POST', { asset_id: assetId, ...input }), 'create comment')
}

export async function updateAssetComment(id: string, input: AssetCommentInput): Promise<void> {
  return noContent(await send(`/api/v1/asset-comment/${id}`, 'PUT', input), 'update comment')
}

export async function deleteAssetComment(id: string): Promise<void> {
  return noContent(await apiFetch(`/api/v1/asset-comment/${id}`, { method: 'DELETE' }), 'delete comment')
}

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
  asset_item_warranty_until: string | null
  asset_item_warranty_reminder_days: number | null
  // Reminder the backend keeps for the warranty end; null when none is wanted or it was deleted.
  asset_item_warranty_reminder_id: string | null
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
  asset_item_warranty_until: string
  // null means no warranty reminder.
  asset_item_warranty_reminder_days: number | null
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

/** Items whose warranty ends within this many days are listed as ending soon. */
export const WARRANTY_SOON_DAYS = 60

/** Default lead time of a new warranty reminder. */
export const DEFAULT_WARRANTY_REMINDER_DAYS = 30

/** The ISO date months after iso, clamped to the end of a shorter month. */
export function addMonthsISO(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const target = new Date(Date.UTC(y, m - 1 + months, 1))
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, lastDay))
  return target.toISOString().slice(0, 10)
}

/** Days from todayIso until the item's warranty ends, negative once it ended; null without a warranty date. */
export function warrantyDaysLeft(item: AssetItem, todayIso: string): number | null {
  if (!item.asset_item_warranty_until) return null
  const end = Date.parse(`${item.asset_item_warranty_until}T00:00:00Z`)
  const today = Date.parse(`${todayIso}T00:00:00Z`)
  return Math.round((end - today) / 86_400_000)
}

/** Active items whose warranty ends today or within WARRANTY_SOON_DAYS, soonest first. */
export function warrantyEndingSoon(items: AssetItem[], todayIso: string): AssetItem[] {
  return items
    .filter((i) => {
      const left = warrantyDaysLeft(i, todayIso)
      return i.asset_item_status === 'active' && left != null && left >= 0 && left <= WARRANTY_SOON_DAYS
    })
    .sort((a, b) => (a.asset_item_warranty_until ?? '').localeCompare(b.asset_item_warranty_until ?? ''))
}

/** dd.mm.yyyy of an ISO date. */
export function formatDateCH(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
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

// Attachments (receipts) of asset items.

export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024
export const ATTACHMENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
export const ATTACHMENT_ACCEPT = ATTACHMENT_TYPES.join(',')

export type Attachment = {
  attachment_id: string
  attachment_user_id: string
  attachment_entity_type: string
  attachment_entity_id: string
  attachment_file_name: string
  attachment_mime_type: string
  attachment_size: number
  created_at: string
  updated_at: string
}

/** Why file cannot be attached, or null when it can; the backend checks again by content. */
export function attachmentRejection(file: File): string | null {
  if (file.type && !ATTACHMENT_TYPES.includes(file.type)) return `${file.name}: only JPEG, PNG, WebP or PDF`
  if (file.size > ATTACHMENT_MAX_BYTES) return `${file.name}: larger than 10 MB`
  if (file.size === 0) return `${file.name}: empty file`
  return null
}

export async function fetchItemAttachments(itemId: string): Promise<Attachment[]> {
  return json(await apiFetch(`/api/v1/attachment?entity_type=asset_item&entity_id=${encodeURIComponent(itemId)}`), 'load attachments')
}

/** Uploads file to the item; a rejection by the backend throws with its reason. */
export async function uploadItemAttachment(itemId: string, file: File): Promise<Attachment> {
  const body = new FormData()
  body.append('entity_type', 'asset_item')
  body.append('entity_id', itemId)
  body.append('file', file, file.name || 'pasted-image')
  const res = await apiFetch('/api/v1/attachment', { method: 'POST', body })
  if (!res.ok) {
    const reason = await res
      .json()
      .then((b: { error?: string }) => b.error)
      .catch(() => undefined)
    throw new Error(`${file.name || 'File'}: ${reason ?? `upload failed (${res.status})`}`)
  }
  return res.json()
}

export async function deleteAttachment(id: string): Promise<void> {
  return noContent(await apiFetch(`/api/v1/attachment/${id}`, { method: 'DELETE' }), 'delete attachment')
}

/** The file of an attachment as a blob; the download needs the access token, so it cannot be a plain link. */
export async function fetchAttachmentBlob(id: string): Promise<Blob> {
  const res = await apiFetch(`/api/v1/attachment/${id}/file`)
  if (!res.ok) throw new Error(`load attachment failed (${res.status})`)
  return res.blob()
}

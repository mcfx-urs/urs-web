import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileTextIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  ATTACHMENT_ACCEPT,
  attachmentRejection,
  deleteAttachment,
  fetchAttachmentBlob,
  fetchItemAttachments,
  uploadItemAttachment,
  type Attachment,
} from '@/lib/assets'
import { GLASS_CARD_CLASS } from '@/lib/glass-style'

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Opens the attachment in a new tab; the tab is opened before the download so the popup blocker allows it. */
async function openAttachment(a: Attachment) {
  const tab = window.open('', '_blank')
  try {
    const url = URL.createObjectURL(await fetchAttachmentBlob(a.attachment_id))
    if (tab) tab.location.href = url
    else window.location.href = url
    // The tab keeps its document once loaded; release the URL after it had time to load.
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch {
    tab?.close()
    throw new Error(`${a.attachment_file_name}: could not be opened`)
  }
}

function Thumbnail({ attachment }: { attachment: Attachment }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let objectUrl: string | null = null
    let cancelled = false
    fetchAttachmentBlob(attachment.attachment_id)
      .then((blob) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [attachment.attachment_id])
  if (!url) return <div className="size-20 animate-pulse rounded-lg bg-muted" />
  return <img src={url} alt={attachment.attachment_file_name} className="size-20 rounded-lg object-cover" />
}

/** Receipts of an asset item: thumbnails or file entries, open, delete, add by picker, drag and drop or Ctrl+V. */
export default function AssetAttachments({ itemId }: { itemId: string }) {
  const queryClient = useQueryClient()
  const queryKey = ['attachments', 'asset_item', itemId]
  const { data: attachments, isLoading, isError } = useQuery({ queryKey, queryFn: () => fetchItemAttachments(itemId) })
  const [errors, setErrors] = useState<string[]>([])
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const uploadMutation = useMutation({
    mutationFn: async (files: File[]) => {
      const failed: string[] = []
      for (const file of files) {
        const rejection = attachmentRejection(file)
        if (rejection) {
          failed.push(rejection)
          continue
        }
        try {
          await uploadItemAttachment(itemId, file)
        } catch (e) {
          failed.push(e instanceof Error ? e.message : String(e))
        }
      }
      return failed
    },
    onSuccess: (failed) => setErrors(failed),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  })
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAttachment(id),
    onError: () => setErrors(['Could not delete the attachment.']),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  })

  const upload = (files: File[]) => {
    if (files.length > 0) uploadMutation.mutate(files)
  }
  const uploadRef = useRef(upload)
  useEffect(() => {
    uploadRef.current = upload
  })

  // An image pasted anywhere on the page is attached; pasted text is left to the focused field.
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const files = Array.from(e.clipboardData?.files ?? [])
      if (files.length === 0) return
      e.preventDefault()
      uploadRef.current(files)
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [])

  function handleDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    upload(Array.from(e.dataTransfer.files))
  }

  return (
    <section className="mb-8">
      <h2 className="mb-3 text-sm font-bold">Receipts</h2>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col gap-3 rounded-xl p-4 ${GLASS_CARD_CLASS} ${dragging ? 'ring-2 ring-primary' : ''}`}
      >
        {isLoading && <p className="text-sm text-muted-foreground">Loading...</p>}
        {isError && <p className="text-sm text-destructive">Could not load the receipts.</p>}
        {attachments && attachments.length === 0 && <p className="text-sm text-muted-foreground">No receipts yet.</p>}
        {attachments && attachments.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {attachments.map((a) => (
              <div key={a.attachment_id} className="relative flex w-28 flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => openAttachment(a).catch((e: Error) => setErrors([e.message]))}
                  title={`Open ${a.attachment_file_name}`}
                  className="flex w-full min-w-0 flex-col items-center gap-1"
                >
                  {a.attachment_mime_type.startsWith('image/') ? (
                    <Thumbnail attachment={a} />
                  ) : (
                    <div className="flex size-20 items-center justify-center rounded-lg bg-muted">
                      <FileTextIcon className="size-8 text-muted-foreground" />
                    </div>
                  )}
                  <span className="block w-full truncate text-center text-xs">{a.attachment_file_name}</span>
                  <span className="text-xs text-muted-foreground">{formatSize(a.attachment_size)}</span>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${a.attachment_file_name}`}
                  disabled={deleteMutation.isPending}
                  onClick={() => {
                    if (window.confirm(`Delete ${a.attachment_file_name}?`)) deleteMutation.mutate(a.attachment_id)
                  }}
                  className="absolute top-0 right-2 rounded-full bg-background/80 p-1 hover:bg-destructive hover:text-white"
                >
                  <XIcon className="size-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={inputRef}
            type="file"
            accept={ATTACHMENT_ACCEPT}
            multiple
            hidden
            onChange={(e) => {
              upload(Array.from(e.target.files ?? []))
              e.target.value = ''
            }}
          />
          <Button type="button" variant="outline" disabled={uploadMutation.isPending} onClick={() => inputRef.current?.click()}>
            {uploadMutation.isPending ? 'Uploading...' : 'Add receipt'}
          </Button>
          <span className="text-xs text-muted-foreground">or drop files here, or paste an image (Ctrl+V). JPEG, PNG, WebP or PDF, max 10 MB.</span>
        </div>
        {errors.length > 0 && (
          <ul className="text-sm text-destructive">
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { AssetComment, AssetCommentApi, AssetCommentInput } from '@/lib/assets'
import { formatDateISO } from '@/lib/date-utils'
import { GLASS_CARD_CLASS } from '@/lib/glass-style'

function today(): string {
  return formatDateISO(new Date())
}

/** Comments of an asset item or set; queryKey is invalidated after every write. */
export default function AssetComments({
  parentId,
  comments,
  api,
  queryKey,
}: {
  parentId: string
  comments: AssetComment[]
  api: AssetCommentApi
  queryKey: string[]
}) {
  const queryClient = useQueryClient()
  const [newComment, setNewComment] = useState<AssetCommentInput>(() => ({ comment_text: '', comment_date: today() }))
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<AssetCommentInput>({ comment_text: '', comment_date: '' })

  const invalidate = () => queryClient.invalidateQueries({ queryKey })
  const isValid = (c: AssetCommentInput) => c.comment_text.trim() !== '' && c.comment_date !== ''
  const trimmed = (c: AssetCommentInput) => ({ ...c, comment_text: c.comment_text.trim() })

  const addMutation = useMutation({
    mutationFn: () => api.create(parentId, trimmed(newComment)),
    onSuccess: async () => {
      await invalidate()
      setNewComment({ comment_text: '', comment_date: today() })
    },
  })
  const updateMutation = useMutation({
    mutationFn: (id: string) => api.update(id, trimmed(draft)),
    onSuccess: async () => {
      await invalidate()
      setEditingId(null)
    },
  })
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.remove(id),
    onSuccess: invalidate,
  })

  return (
    <section>
      <h2 className="mb-3 text-sm font-bold">Comments</h2>
      <div className={`flex flex-col gap-3 rounded-xl p-4 ${GLASS_CARD_CLASS}`}>
        {comments.length === 0 && <p className="text-sm text-muted-foreground">No comments yet.</p>}
        {comments.map((c) =>
          editingId === c.comment_id ? (
            <div key={c.comment_id} className="flex flex-col gap-2 border-b border-border pb-3">
              <Textarea value={draft.comment_text} onChange={(e) => setDraft({ ...draft, comment_text: e.target.value })} rows={2} />
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  type="date"
                  className="w-44"
                  value={draft.comment_date}
                  onChange={(e) => setDraft({ ...draft, comment_date: e.target.value })}
                  aria-label="Date"
                />
                <Button size="sm" disabled={!isValid(draft) || updateMutation.isPending} onClick={() => updateMutation.mutate(c.comment_id)}>
                  {updateMutation.isPending ? 'Saving...' : 'Save'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                  Cancel
                </Button>
              </div>
              {updateMutation.isError && <p className="text-sm text-destructive">Could not save the comment.</p>}
            </div>
          ) : (
            <div key={c.comment_id} className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div className="min-w-0">
                <div className="text-xs text-muted-foreground">{c.comment_date}</div>
                <div className="text-sm whitespace-pre-wrap break-words">{c.comment_text}</div>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditingId(c.comment_id)
                    setDraft({ comment_text: c.comment_text, comment_date: c.comment_date })
                  }}
                  disabled={editingId !== null}
                >
                  Edit
                </Button>
                <Button size="sm" variant="outline" disabled={deleteMutation.isPending} onClick={() => deleteMutation.mutate(c.comment_id)}>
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
            value={newComment.comment_text}
            onChange={(e) => setNewComment({ ...newComment, comment_text: e.target.value })}
            rows={2}
            placeholder="e.g. Serial number, warranty, sale price"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              className="w-44"
              value={newComment.comment_date}
              onChange={(e) => setNewComment({ ...newComment, comment_date: e.target.value })}
              aria-label="Comment date"
            />
            <Button size="sm" disabled={!isValid(newComment) || addMutation.isPending} onClick={() => addMutation.mutate()}>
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

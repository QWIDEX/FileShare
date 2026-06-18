'use client'

import { useEffect, useState } from 'react'

interface Comment {
  id: string
  content: string
  createdAt: string
  author: {
    id: string
    name: string
    avatarUrl?: string | null
  }
}

interface FileData {
  id: string
  originalName: string
}

interface Props {
  file: FileData | null
  open: boolean
  onClose: () => void
}

export default function FileCommentsDrawer({
  file,
  open,
  onClose,
}: Props) {
  const [comments, setComments] = useState<Comment[]>([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)

  async function loadComments() {
    if (!file) return

    setLoading(true)

    try {
      const res = await fetch(
        `/api/files/${file.id}/comments`
      )

      const data = await res.json()

      setComments(data)
    } catch (error) {
      console.error(error)
    }

    setLoading(false)
  }

  useEffect(() => {
    if (open && file) {
      loadComments()
    }
  }, [open, file])

  async function sendComment() {
    if (!message.trim()) return
    if (!file) return

    setSending(true)

    try {
      const res = await fetch(
        `/api/files/${file.id}/comments`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            content: message,
          }),
        }
      )

      if (!res.ok) {
        alert('Помилка відправлення')
        return
      }

      const newComment = await res.json()

      setComments((prev) => [...prev, newComment])

      setMessage('')
    } catch (error) {
      console.error(error)
    }

    setSending(false)
  }

  if (!open || !file) return null

  return (
    <>
      <div
        onClick={onClose}
        className="fixed !mt-0 inset-0 bg-black/40 z-40"
      />
      <div className="fixed !mt-0 top-0 right-0 h-full w-full sm:w-[500px] bg-white z-50 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="border-b px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-lg">
              Коментарі
            </h2>

            <p className="text-sm text-gray-500 truncate max-w-[300px]">
              {file.originalName}
            </p>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl hover:bg-gray-100 flex items-center justify-center"
          >
            ✕
          </button>
        </div>

        {/* Comments */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {loading ? (
            <p className="text-sm text-gray-500">
              Завантаження...
            </p>
          ) : comments.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-gray-500">
              Коментарів поки немає
            </div>
          ) : (
            comments.map((comment) => (
              <div
                key={comment.id}
                className="rounded-2xl border p-4 bg-gray-50"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm font-medium">
                    {comment.author.name[0]}
                  </div>

                  <div>
                    <p className="text-sm font-medium">
                      {comment.author.name}
                    </p>

                    <p className="text-xs text-gray-500">
                      {new Date(
                        comment.createdAt
                      ).toLocaleString()}
                    </p>
                  </div>
                </div>

                <p className="text-sm whitespace-pre-wrap">
                  {comment.content}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Input */}
        <div className="border-t p-4">
          <div className="flex gap-3">
            <textarea
              value={message}
              onChange={(e) =>
                setMessage(e.target.value)
              }
              placeholder="Напишіть коментар..."
              className="flex-1 border rounded-2xl p-3 text-sm resize-none min-h-[90px] outline-none focus:ring-2 focus:ring-blue-500"
            />

            <button
              onClick={sendComment}
              disabled={sending}
              className="px-5 rounded-2xl bg-blue-600 text-white hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {sending ? '...' : 'Відправити'}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
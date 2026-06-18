'use client'

import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { uploadFile, formatFileSize } from '@/lib/supabase/storage'
import { cn } from '@/lib/utils'

interface FileUploadZoneProps {
  userId: string
  companyId: string
  teamId: string
  folderId?: string | null
  onUploaded: Function
}

export default function FileUploadZone({ userId, companyId, teamId, folderId, onUploaded }: FileUploadZoneProps) {
  const [uploading, setUploading] = useState(false)
  const [description, setDescription] = useState('')
  const [progress, setProgress] = useState<string | null>(null)
  const [pendingFiles, setPendingFiles] = useState<File[]>([])

  const onDrop = useCallback((acceptedFiles: File[]) => {
    setPendingFiles((prev) => {
      const existingNames = new Set(prev.map((f) => f.name))
      const newFiles = acceptedFiles.filter((f) => !existingNames.has(f.name))
      return [...prev, ...newFiles]
    })
  }, [])

  function removeFile(name: string) {
    setPendingFiles((prev) => prev.filter((f) => f.name !== name))
  }

  async function handleSubmit() {
    if (pendingFiles.length === 0) return
    setUploading(true)

    for (const file of pendingFiles) {
      setProgress(`Завантаження ${file.name}...`)

      const result = await uploadFile(file, companyId, teamId, userId)
      if (!result) {
        alert(`Помилка завантаження ${file.name}`)
        continue
      }

      const response = await fetch('/api/files', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: result.path.split('/').pop(),
          originalName: file.name,
          mimeType: file.type,
          size: file.size,
          storagePath: result.path,
          description,
          teamIds: [teamId],
          folderId: folderId || null,
        }),
      })

      if (!response.ok) {
        alert(`Помилка збереження ${file.name}`)
      }
    }

    setProgress(null)
    setUploading(false)
    setDescription('')
    setPendingFiles([])
    onUploaded()
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    disabled: uploading,
    maxSize: 100 * 1024 * 1024,
  })

  const totalSize = pendingFiles.reduce((acc, f) => acc + f.size, 0)

  return (
    <div className="card">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Завантажити файл</h2>

      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={cn(
          'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors',
          isDragActive
            ? 'border-blue-500 bg-blue-50'
            : pendingFiles.length > 0
            ? 'border-blue-300 bg-blue-50/40'
            : 'border-gray-300 hover:border-blue-400'
        )}
      >
        <input {...getInputProps()} />
        <svg className="w-10 h-10 text-gray-400 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
        </svg>
        <p className="text-gray-700 font-medium">
          {isDragActive ? 'Відпустіть файл тут' : 'Перетягніть файли або натисніть для вибору'}
        </p>
        <p className="text-gray-500 text-sm mt-1">Максимум 100 MB на файл</p>
      </div>

      {/* Pending files list */}
      {pendingFiles.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {pendingFiles.map((f) => (
            <li key={f.name} className="flex items-center gap-2 text-sm text-gray-700 bg-gray-50 rounded-lg px-3 py-2">
              <span className="flex-1 truncate">{f.name}</span>
              <span className="text-gray-400 shrink-0">{formatFileSize(f.size)}</span>
              {!uploading && (
                <button
                  onClick={() => removeFile(f.name)}
                  className="text-gray-400 hover:text-red-500 transition-colors shrink-0"
                  title="Видалити"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </li>
          ))}
          {pendingFiles.length > 1 && (
            <li className="text-xs text-gray-400 px-3 text-right">
              Всього: {formatFileSize(totalSize)}
            </li>
          )}
        </ul>
      )}

      {/* Description */}
      <div className="mt-4">
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={uploading}
          className="input-field"
          placeholder="Опис файлу (необов'язково)"
        />
      </div>

      {/* Submit */}
      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={handleSubmit}
          disabled={uploading || pendingFiles.length === 0}
          className={cn(
            'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
            uploading || pendingFiles.length === 0
              ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          )}
        >
          {uploading ? (
            <>
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              {progress ?? 'Завантаження...'}
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              Завантажити {pendingFiles.length > 0 ? `(${pendingFiles.length})` : ''}
            </>
          )}
        </button>

        {pendingFiles.length > 0 && !uploading && (
          <button
            onClick={() => setPendingFiles([])}
            className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
          >
            Очистити
          </button>
        )}
      </div>
    </div>
  )
}
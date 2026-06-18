'use client'

import { useState } from 'react'

interface Props {
    file: any
    currentUser: any
    onDelete: (id: string) => void
    onComments: (file: any) => void
}

export default function FileCard({
    file,
    currentUser,
    onDelete,
    onComments,
}: Props) {
    const [downloading, setDownloading] = useState(false)

    const isOwner = file.uploadedBy.id === currentUser.id
    const isPrivileged =
        currentUser.role === 'ADMIN' || currentUser.role === 'MANAGER'
    const canDelete = isOwner || isPrivileged

    async function handleDownload(e: React.MouseEvent) {
        e.preventDefault()
        e.stopPropagation()

        if (!file.publicUrl) return

        setDownloading(true)
        try {
            const response = await fetch(file.publicUrl)
            const blob = await response.blob()
            const url = window.URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = file.originalName
            document.body.appendChild(link)
            link.click()
            document.body.removeChild(link)
            window.URL.revokeObjectURL(url)
        } catch (error) {
            console.error('Download failed:', error)
            alert('Помилка при скачуванні файлу')
        } finally {
            setDownloading(false)
        }
    }

    function getFileIcon(type: string) {
        if (type.startsWith('image/')) return '🖼️'
        if (type.includes('pdf')) return '📕'
        if (type.includes('sheet')) return '📊'
        if (type.includes('presentation')) return '📊'
        return '📄'
    }

    return (
        <div
            onDoubleClick={() => {
                if (file.publicUrl) {
                    window.open(file.publicUrl, '_blank')
                }
            }}
            className="group relative rounded-xl border bg-white hover:shadow-xl transition-all duration-200 cursor-pointer overflow-hidden aspect-square"
        >
            {/* Preview — fills entire card */}
            <div className="absolute inset-0 flex items-center justify-center bg-gray-50">
                {file.mimeType.startsWith('image/') && file.publicUrl ? (
                    <img
                        src={file.publicUrl}
                        alt={file.originalName}
                        draggable={false}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <div className="text-5xl select-none">
                        {getFileIcon(file.mimeType)}
                    </div>
                )}
            </div>

            {/* Bottom label */}
            <div className="absolute bottom-0 inset-x-0 bg-white/90 backdrop-blur-sm px-2.5 py-2 border-t border-gray-100">
                <h3 className="font-medium text-xs truncate text-gray-800">
                    {file.originalName}
                </h3>
                <p className="text-[10px] text-gray-400 mt-0.5">
                    {(file.size / 1024).toFixed(1)} KB
                </p>
            </div>

            {/* Hover overlay */}
            <div className="absolute inset-0 z-20 bg-black/75 opacity-0 group-hover:opacity-100 transition-all duration-200 flex flex-col justify-between p-3">
                {/* Top */}
                <div>
                    <p className="text-white text-xs font-semibold break-words line-clamp-2">
                        {file.originalName}
                    </p>
                    {file.description && (
                        <p className="text-white/70 text-[11px] mt-1.5 line-clamp-3">
                            {file.description}
                        </p>
                    )}
                </div>

                {/* Bottom */}
                <div className="space-y-1.5">
                    {file.publicUrl && (
                        <button
                            onClick={handleDownload}
                            disabled={downloading}
                            className="flex items-center justify-center w-full rounded-lg bg-white text-black text-xs font-medium py-1.5 hover:bg-gray-200 transition-colors disabled:opacity-50"
                        >
                            {downloading ? '⏳ Завантаження...' : '⬇️ Завантажити'}
                        </button>
                    )}
                    <button
                        onClick={(e) => {
                            e.stopPropagation()
                            onComments(file)
                        }}
                        className="flex items-center justify-center w-full rounded-lg border border-white/30 text-white text-xs py-1.5 hover:bg-white/10 transition-colors"
                    >
                        💬 {file._count.comments}
                    </button>
                    {canDelete && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation()
                                onDelete(file.id)
                            }}
                            className="flex items-center justify-center w-full rounded-lg border border-red-400/50 text-red-300 text-xs py-1.5 hover:bg-red-500/20 transition-colors"
                        >
                            🗑 Видалити
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}
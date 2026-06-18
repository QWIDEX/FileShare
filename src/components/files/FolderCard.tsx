'use client'

interface FolderCardProps {
  folder: {
    id: string
    name: string
    description?: string | null
    _count?: {
      files: number
      childFolders: number
    }
  }
  onClick?: () => void
  onRename?: () => void
  onDelete?: () => void
  isRenaming?: boolean
  renamingName?: string
  onRenamingNameChange?: (name: string) => void
  onRenamingSave?: () => void
  onRenamingCancel?: () => void
}

export default function FolderCard({
  folder,
  onClick,
  onRename,
  onDelete,
  isRenaming,
  renamingName,
  onRenamingNameChange,
  onRenamingSave,
  onRenamingCancel,
}: FolderCardProps) {
  const filesCount = folder._count?.files || 0
  const foldersCount = folder._count?.childFolders || 0

  return (
    <div
      className="relative group bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer flex flex-col items-center gap-2"
      onClick={onClick}
    >
      {/* Folder icon */}
      <div className="w-12 h-12 bg-amber-100 rounded-lg flex items-center justify-center">
        <svg
          className="w-6 h-6 text-amber-600"
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
        </svg>
      </div>

      {/* Folder name */}
      {isRenaming ? (
        <div className="w-full flex flex-col gap-1.5">
          <input
            type="text"
            value={renamingName}
            onChange={(e) => onRenamingNameChange?.(e.target.value)}
            className="text-xs p-1 border border-gray-300 rounded text-center"
            autoFocus
            onClick={(e) => e.stopPropagation()}
          />
          <div className="flex gap-1">
            <button
              onClick={(e) => {
                e.stopPropagation()
                onRenamingSave?.()
              }}
              className="flex-1 text-xs px-2 py-1 bg-green-500 text-white rounded hover:bg-green-600"
            >
              OK
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation()
                onRenamingCancel?.()
              }}
              className="flex-1 text-xs px-2 py-1 bg-gray-400 text-white rounded hover:bg-gray-500"
            >
              ✕
            </button>
          </div>
        </div>
      ) : (
        <>
          <h3 className="text-sm font-medium text-gray-900 text-center truncate w-full">
            {folder.name}
          </h3>
          <p className="text-xs text-gray-500 text-center">
            {filesCount > 0 && <span>{filesCount} 📄 </span>}
            {foldersCount > 0 && <span>{foldersCount} 📁</span>}
          </p>
        </>
      )}

      {/* Action buttons - visible on hover */}
      {!isRenaming && (
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
          {onRename && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                onRename()
              }}
              className="p-1.5 bg-white border border-gray-300 rounded hover:bg-blue-50 transition-colors"
              title="Перейменувати"
            >
              <svg
                className="w-4 h-4 text-blue-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                />
              </svg>
            </button>
          )}
          {onDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                onDelete()
              }}
              className="p-1.5 bg-white border border-gray-300 rounded hover:bg-red-50 transition-colors"
              title="Видалити"
            >
              <svg
                className="w-4 h-4 text-red-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

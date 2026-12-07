'use client'
// app/dashboard/teams/[teamId]/files/TeamFilesClient.tsx

import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import type { User } from '@/types'
import FileCard from '@/components/files/FileCard'
import FolderCard from '@/components/files/FolderCard'
import FileCommentsDrawer from '@/components/files/FileCommentsDrawer'
import FileUploadZone from '@/components/forms/FileUploadZone'

interface TeamFile {
  id: string
  originalName: string
  size: number
  mimeType: string
  publicUrl: string | null
  description: string | null
  createdAt: Date | string
  uploadedBy: { id: string; name: string }
  folderId: string | null
  folder?: { id: string; name: string } | null
  _count: { comments: number }
}

interface FolderItem {
  id: string
  name: string
  description: string | null
  parentFolderId: string | null
  createdAt: Date | string
  createdBy: { id: string; name: string }
  _count: { files: number; childFolders: number }
}

interface CompanyUser {
  id: string
  name: string
  email: string
  role: string
  avatarUrl?: string | null
}

interface TeamMemberEntry {
  id: string
  joinedAt: Date | string
  user: { id: string; name: string; email?: string; role?: string }
}

interface Team {
  id: string
  name: string
  description?: string | null
  leaderId: string
  leader: { name: string }
  members: TeamMemberEntry[]
}

type Tab = 'files' | 'members' | 'settings'

interface ContextMenuState {
  x: number
  y: number
  type: 'file' | 'folder'
  id: string
  name: string
}

interface MoveDialogState {
  type: 'file' | 'folder'
  id: string
  name: string
  currentParentId: string | null
}

interface ToastItem {
  id: string
  message: string
  type: 'success' | 'error'
}

interface ConfirmDialogState {
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => void
}

interface Props {
  user: User
  team: Team
  files: TeamFile[]
  folders: FolderItem[]
  canUpload: boolean
}

export default function TeamFilesClient({ user, team, files, folders: initialFolders, canUpload }: Props) {
  const router = useRouter()

  const [members, setMembers] = useState<TeamMemberEntry[]>(team.members)
  const [removingUserId, setRemovingUserId] = useState<string | null>(null)

  // Company users for add picker (privileged only)
  const [allUsers, setAllUsers] = useState<CompanyUser[]>([])
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [filterQuery, setFilterQuery] = useState('')
  const [adding, setAdding] = useState<string | null>(null)
  const [addError, setAddError] = useState<string | null>(null)

  // Settings state
  const [teamName, setTeamName] = useState(team.name)
  const [teamDesc, setTeamDesc] = useState(team.description ?? '')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveOk, setSaveOk] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  // Folder management state
  const [folders, setFolders] = useState<FolderItem[]>(initialFolders)
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null)
  const [folderBreadcrumb, setFolderBreadcrumb] = useState<Array<{ id: string | null; name: string }>>([
    { id: null, name: 'Команда' },
  ])
  const [showCreateFolder, setShowCreateFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [newFolderDesc, setNewFolderDesc] = useState('')
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null)
  const [renamingFolderName, setRenamingFolderName] = useState('')

  // Context menu
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
  const contextMenuRef = useRef<HTMLDivElement>(null)

  // Move dialog
  const [moveDialog, setMoveDialog] = useState<MoveDialogState | null>(null)
  const [moveTargetId, setMoveTargetId] = useState<string | null | 'root'>('root')
  const [moving, setMoving] = useState(false)
  const [expandedFolderIds, setExpandedFolderIds] = useState<Set<string>>(new Set())

  // Toast notifications
  const [toasts, setToasts] = useState<ToastItem[]>([])

  // Confirm dialog
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null)

  const [selectedFile, setSelectedFile] = useState<TeamFile | null>(null)
  const [activeTab, setActiveTab] = useState<Tab>('files')

  const isPrivileged = user.role === 'ADMIN' || user.role === 'MANAGER'

  // ── Toast helpers ──────────────────────────────────────────────────────────
  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = Math.random().toString(36).slice(2)
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3500)
  }, [])

  const showConfirm = useCallback((opts: ConfirmDialogState) => {
    setConfirmDialog(opts)
  }, [])

  // ── Close context menu on outside click ───────────────────────────────────
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenu(null)
      }
    }
    if (contextMenu) {
      document.addEventListener('mousedown', handler)
    }
    return () => document.removeEventListener('mousedown', handler)
  }, [contextMenu])

  // ── Load all company users when switching to members tab (privileged only) ─
  useEffect(() => {
    if (activeTab !== 'members' || !isPrivileged || allUsers.length > 0) return
    setLoadingUsers(true)
    fetch('/api/users')
      .then((r) => r.json())
      .then((data) => setAllUsers(Array.isArray(data) ? data : []))
      .finally(() => setLoadingUsers(false))
  }, [activeTab, isPrivileged])

  const memberIds = useMemo(() => new Set(members.map((m) => m.user.id)), [members])

  // Display files and folders based on current folder
  const { displayedFolders, displayedFiles } = useMemo(() => {
    const currentFolders = folders.filter((f) => f.parentFolderId === currentFolderId)
    const currentFiles = files.filter((f) => f.folderId === currentFolderId)
    return {
      displayedFolders: currentFolders.sort((a, b) => a.name.localeCompare(b.name)),
      displayedFiles: currentFiles.sort((a, b) => a.originalName.localeCompare(b.originalName)),
    }
  }, [files, folders, currentFolderId])

  const filteredNonMembers = useMemo(() => {
    const q = filterQuery.toLowerCase()
    return allUsers.filter(
      (u) =>
        !memberIds.has(u.id) &&
        (u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
    )
  }, [allUsers, memberIds, filterQuery])

  // ── Context menu handler ───────────────────────────────────────────────────
  function handleContextMenu(
    e: React.MouseEvent,
    type: 'file' | 'folder',
    id: string,
    name: string
  ) {
    e.preventDefault()
    e.stopPropagation()
    const menuWidth = 200
    const menuHeight = 200
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 8)
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 8)
    setContextMenu({ x, y, type, id, name })
  }

  // ── Download file (proper blob download, no tab open) ─────────────────────
  async function handleDownloadFile(file: TeamFile) {
    if (!file.publicUrl) return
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
    } catch {
      showToast('Помилка завантаження файлу', 'error')
    }
  }

  // ── Delete file ───────────────────────────────────────────────────────────
  async function handleDelete(fileId: string) {
    const res = await fetch(`/api/files/${fileId}`, { method: 'DELETE' })
    if (res.ok) {
      showToast('Файл видалено')
      router.refresh()
    } else {
      showToast('Помилка видалення файлу', 'error')
    }
  }

  // ── Move file ─────────────────────────────────────────────────────────────
  async function handleMoveFile(fileId: string, targetFolderId: string | null) {
    setMoving(true)
    const res = await fetch(`/api/files/${fileId}/move`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folderId: targetFolderId }),
    })
    setMoving(false)
    if (res.ok) {
      showToast('Файл переміщено')
      setMoveDialog(null)
      router.refresh()
    } else {
      showToast('Помилка переміщення файлу', 'error')
    }
  }

  // ── Move folder — uses dedicated /move endpoint ───────────────────────────
  async function handleMoveFolder(folderId: string, targetParentId: string | null) {
    setMoving(true)
    const res = await fetch(`/api/folders/${folderId}/move`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parentFolderId: targetParentId }),
    })
    setMoving(false)
    if (res.ok) {
      setFolders((prev) =>
        prev.map((f) => (f.id === folderId ? { ...f, parentFolderId: targetParentId } : f))
      )
      showToast('Папку переміщено')
      setMoveDialog(null)
    } else {
      const data = await res.json().catch(() => ({}))
      showToast(data.error || 'Помилка переміщення папки', 'error')
    }
  }

  // ── Confirm & execute move from dialog ────────────────────────────────────
  async function handleConfirmMove() {
    if (!moveDialog) return
    const target = moveTargetId === 'root' ? null : (moveTargetId as string | null)
    if (moveDialog.type === 'file') {
      await handleMoveFile(moveDialog.id, target)
    } else {
      await handleMoveFolder(moveDialog.id, target)
    }
  }

  // ── Folder operations ──────────────────────────────────────────────────────
  async function handleCreateFolder() {
    if (!newFolderName.trim()) return
    setCreatingFolder(true)
    const res = await fetch('/api/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newFolderName.trim(),
        description: newFolderDesc,
        teamId: team.id,
        parentFolderId: currentFolderId,
      }),
    })

    if (res.ok) {
      const newFolder = await res.json()
      setFolders([...folders, newFolder])
      setNewFolderName('')
      setNewFolderDesc('')
      setShowCreateFolder(false)
      showToast('Папку створено')
    } else {
      showToast('Помилка створення папки', 'error')
    }
    setCreatingFolder(false)
  }

  async function handleFolderClick(folderId: string) {
    const folder = folders.find((f) => f.id === folderId)
    if (folder) {
      setCurrentFolderId(folderId)
      setFolderBreadcrumb([...folderBreadcrumb, { id: folderId, name: folder.name }])
    }
  }

  async function handleBreadcrumbClick(index: number) {
    if (index === 0) {
      setCurrentFolderId(null)
      setFolderBreadcrumb([{ id: null, name: 'Команда' }])
    } else {
      const breadcrumb = folderBreadcrumb.slice(0, index + 1)
      setCurrentFolderId(breadcrumb[index].id)
      setFolderBreadcrumb(breadcrumb)
    }
  }

  async function handleRenameFolder(folderId: string, newName: string) {
    if (!newName.trim()) return
    const res = await fetch(`/api/folders/${folderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim() }),
    })

    if (res.ok) {
      const updated = await res.json()
      setFolders(folders.map((f) => (f.id === folderId ? updated : f)))
      setRenamingFolderId(null)
      showToast('Папку перейменовано')
    } else {
      showToast('Помилка перейменування папки', 'error')
    }
  }

  // ── Delete folder — with force warning when not empty ─────────────────────
  // Внутри TeamFilesClient.tsx

  async function handleDeleteFolder(folderId: string) {
    const folder = folders.find((f) => f.id === folderId)
    if (!folder) return

    // Локальная проверка для мгновенного фидбека
    const checkHasFilesDeep = (id: string): boolean => {
      // Есть ли файлы в самой папке?
      const currentFolder = folders.find(f => f.id === id)
      if (currentFolder && currentFolder._count.files > 0) return true

      // Есть ли файлы в подпапках?
      const children = folders.filter(f => f.parentFolderId === id)
      return children.some(child => checkHasFilesDeep(child.id))
    }

    const hasFiles = checkHasFilesDeep(folderId)

    // Если файлы есть — сразу блокируем
    if (hasFiles) {
      showToast('Неможливо видалити: папка або її підпапки містять файли', 'error')
      return
    }

    // Если файлов нет, просто просим подтвердить удаление пустой структуры
    showConfirm({
      title: 'Видалити папку?',
      message: `Ви впевнені, що хочете видалити папку «${folder.name}»?`,
      confirmLabel: 'Видалити',
      danger: true,
      onConfirm: async () => {
        const res = await fetch(`/api/folders/${folderId}`, { method: 'DELETE' })

        if (res.ok) {
          // Удаляем из локального стейта саму папку и все вложенные (они ведь тоже удалились)
          const getAllDescendantIds = (parentId: string): string[] => {
            const children = folders.filter((f) => f.parentFolderId === parentId)
            return [parentId, ...children.flatMap((c) => getAllDescendantIds(c.id))]
          }
          const idsToRemove = new Set(getAllDescendantIds(folderId))
          setFolders((prev) => prev.filter((f) => !idsToRemove.has(f.id)))

          showToast('Папку видалено')
          router.refresh()
        } else {
          const data = await res.json()
          showToast(data.message || 'Помилка видалення', 'error')
        }
      },
    })
  }

  // ── Add member ─────────────────────────────────────────────────────────────
  async function handleAddMember(target: CompanyUser) {
    setAdding(target.id)
    setAddError(null)
    const res = await fetch(`/api/teams/${team.id}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: target.id }),
    })
    if (res.ok) {
      setMembers((prev) => [
        ...prev,
        {
          id: `${team.id}-${target.id}`,
          joinedAt: new Date(),
          user: { id: target.id, name: target.name, email: target.email, role: target.role },
        },
      ])
    } else {
      const data = await res.json().catch(() => ({}))
      setAddError(data.error || 'Помилка додавання')
    }
    setAdding(null)
  }

  // ── Remove member ──────────────────────────────────────────────────────────
  async function handleRemoveMember(userId: string) {
    setRemovingUserId(userId)
    const res = await fetch(`/api/teams/${team.id}/members`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    })
    if (res.ok) {
      setMembers((prev) => prev.filter((m) => m.user.id !== userId))
    } else {
      showToast('Помилка видалення учасника', 'error')
    }
    setRemovingUserId(null)
  }

  // ── Save settings ──────────────────────────────────────────────────────────
  async function handleSave() {
    setSaving(true)
    setSaveError(null)
    setSaveOk(false)
    const res = await fetch(`/api/teams/${team.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: teamName.trim(), description: teamDesc.trim() }),
    })
    if (res.ok) {
      setSaveOk(true)
      setTimeout(() => setSaveOk(false), 3000)
      router.refresh()
    } else {
      const d = await res.json().catch(() => ({}))
      setSaveError(d.error || 'Помилка збереження')
    }
    setSaving(false)
  }

  // ── Delete team ────────────────────────────────────────────────────────────
  async function handleDeleteTeam() {
    setDeleting(true)
    const res = await fetch(`/api/teams/${team.id}`, { method: 'DELETE' })
    if (res.ok) {
      router.push('/dashboard/teams')
    } else {
      showToast('Помилка видалення команди', 'error')
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  // ── Build folder tree for move dialog ─────────────────────────────────────
  function buildFolderTree(parentId: string | null, excludeId?: string): FolderItem[] {
    return folders.filter((f) => f.parentFolderId === parentId && f.id !== excludeId)
  }

  function toggleFolderExpanded(id: string) {
    setExpandedFolderIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // Render folder tree node in move dialog
  function renderFolderNode(folder: FolderItem, depth: number, excludeId?: string): React.ReactNode {
    const children = buildFolderTree(folder.id, excludeId)
    const hasChildren = children.length > 0
    const isExpanded = expandedFolderIds.has(folder.id)
    const isSelected = moveTargetId === folder.id

    return (
      <div key={folder.id}>
        <div
          className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer transition-colors select-none ${isSelected ? 'bg-blue-50 text-blue-700' : 'hover:bg-gray-50 text-gray-700'
            }`}
          style={{ paddingLeft: `${8 + depth * 20}px` }}
          onClick={() => setMoveTargetId(folder.id)}
        >
          {hasChildren ? (
            <button
              className="p-0.5 text-gray-400 hover:text-gray-600"
              onClick={(e) => {
                e.stopPropagation()
                toggleFolderExpanded(folder.id)
              }}
            >
              <svg className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          ) : (
            <span className="w-4" />
          )}
          <svg className="w-4 h-4 shrink-0 text-amber-500" fill="currentColor" viewBox="0 0 20 20">
            <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
          </svg>
          <span className="text-sm truncate flex-1">{folder.name}</span>
          {isSelected && (
            <svg className="w-4 h-4 text-blue-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          )}
        </div>
        {isExpanded && hasChildren && (
          <div>
            {children.map((child) => renderFolderNode(child, depth + 1, excludeId))}
          </div>
        )}
      </div>
    )
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'files', label: '📁 Файли' },
    { id: 'members', label: `👥 Учасники (${members.length})` },
    ...(isPrivileged ? [{ id: 'settings' as Tab, label: '⚙️ Налаштування' }] : []),
  ]

  return (
    <div className="space-y-6" onClick={() => setContextMenu(null)}>
      {/* ── Toast notifications ────────────────────────────────────────────── */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-sm font-medium pointer-events-auto transition-all animate-in fade-in slide-in-from-bottom-2 ${toast.type === 'success' ? 'bg-gray-900 text-white' : 'bg-red-600 text-white'
              }`}
          >
            {toast.type === 'success' ? (
              <svg className="w-4 h-4 text-green-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-4 h-4 text-red-200 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
            {toast.message}
          </div>
        ))}
      </div>

      {/* ── Confirm dialog ─────────────────────────────────────────────────── */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full mx-4 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-gray-900">{confirmDialog.title}</h3>
              <p className="text-sm text-gray-500">{confirmDialog.message}</p>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => {
                  confirmDialog.onConfirm()
                  setConfirmDialog(null)
                }}
                className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition ${confirmDialog.danger
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-gray-900 text-white hover:bg-gray-700'
                  }`}
              >
                {confirmDialog.confirmLabel ?? 'Підтвердити'}
              </button>
              <button
                onClick={() => setConfirmDialog(null)}
                className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50 transition"
              >
                Скасувати
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Move dialog ────────────────────────────────────────────────────── */}
      {moveDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 flex flex-col" style={{ maxHeight: '70vh' }}>
            {/* Header */}
            <div className="px-5 pt-5 pb-3 border-b border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-gray-900">Перемістити</h3>
                  <p className="text-xs text-gray-400 mt-0.5 truncate max-w-[260px]">
                    {moveDialog.type === 'file' ? '📄' : '📁'} {moveDialog.name}
                  </p>
                </div>
                <button
                  onClick={() => setMoveDialog(null)}
                  className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Folder tree */}
            <div className="flex-1 overflow-y-auto px-3 py-2">
              {/* Root option */}
              <div
                className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-colors select-none ${moveTargetId === 'root' ? 'bg-blue-50 text-blue-700' : 'hover:bg-gray-50 text-gray-700'
                  }`}
                onClick={() => setMoveTargetId('root')}
              >
                <svg className="w-4 h-4 shrink-0 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
                <span className="text-sm flex-1">Корінь команди</span>
                {moveTargetId === 'root' && (
                  <svg className="w-4 h-4 text-blue-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>

              {/* Folder tree */}
              {buildFolderTree(null, moveDialog.type === 'folder' ? moveDialog.id : undefined).map((folder) =>
                renderFolderNode(folder, 0, moveDialog.type === 'folder' ? moveDialog.id : undefined)
              )}

              {folders.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-6">Немає папок</p>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-4 border-t border-gray-100 flex gap-2">
              <button
                onClick={handleConfirmMove}
                disabled={moving}
                className="flex-1 bg-gray-900 text-white rounded-xl py-2.5 text-sm font-medium hover:bg-gray-700 disabled:opacity-40 transition flex items-center justify-center gap-2"
              >
                {moving ? (
                  <>
                    <Spinner className="w-4 h-4" />
                    Переміщення...
                  </>
                ) : (
                  'Перемістити сюди'
                )}
              </button>
              <button
                onClick={() => setMoveDialog(null)}
                className="flex-1 border border-gray-200 rounded-xl py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50 transition"
              >
                Скасувати
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Context menu (single, for both files and folders) ──────────────── */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="fixed z-50 bg-white border border-gray-200 rounded-xl shadow-xl py-1 min-w-[180px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.type === 'file' && (() => {
            const file = files.find((f) => f.id === contextMenu.id)
            const canDelete =
              isPrivileged || file?.uploadedBy.id === user.id

            return (
              <>
                {/* Download — proper blob download */}
                {file?.publicUrl && (
                  <button
                    className="flex items-center gap-2.5 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 transition w-full"
                    onClick={() => {
                      if (file) handleDownloadFile(file)
                      setContextMenu(null)
                    }}
                  >
                    <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Завантажити
                  </button>
                )}

                {/* Move (privileged) */}
                {isPrivileged && file && (
                  <button
                    className="flex items-center gap-2.5 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 transition w-full"
                    onClick={() => {
                      setMoveTargetId(file.folderId ?? 'root')
                      setMoveDialog({
                        type: 'file',
                        id: contextMenu.id,
                        name: contextMenu.name,
                        currentParentId: file.folderId,
                      })
                      setContextMenu(null)
                    }}
                  >
                    <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                    </svg>
                    Перемістити
                  </button>
                )}

                {/* Comments */}
                <button
                  className="flex items-center gap-2.5 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 transition w-full"
                  onClick={() => {
                    if (file) setSelectedFile(file)
                    setContextMenu(null)
                  }}
                >
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  Коментарі
                </button>

                {/* Delete */}
                {canDelete && (
                  <>
                    <div className="my-1 border-t border-gray-100" />
                    <button
                      className="flex items-center gap-2.5 px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition w-full"
                      onClick={() => {
                        showConfirm({
                          title: 'Видалити файл?',
                          message: `Файл «${contextMenu.name}» буде видалено назавжди.`,
                          confirmLabel: 'Видалити',
                          danger: true,
                          onConfirm: () => handleDelete(contextMenu.id),
                        })
                        setContextMenu(null)
                      }}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      Видалити
                    </button>
                  </>
                )}
              </>
            )
          })()}

          {contextMenu.type === 'folder' && isPrivileged && (
            <>
              {/* Rename */}
              <button
                className="flex items-center gap-2.5 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 transition w-full"
                onClick={() => {
                  setRenamingFolderId(contextMenu.id)
                  setRenamingFolderName(contextMenu.name)
                  setContextMenu(null)
                }}
              >
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Перейменувати
              </button>

              {/* Move */}
              <button
                className="flex items-center gap-2.5 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 transition w-full"
                onClick={() => {
                  const folder = folders.find((f) => f.id === contextMenu.id)
                  if (folder) {
                    setMoveTargetId(folder.parentFolderId ?? 'root')
                    setMoveDialog({
                      type: 'folder',
                      id: contextMenu.id,
                      name: contextMenu.name,
                      currentParentId: folder.parentFolderId,
                    })
                  }
                  setContextMenu(null)
                }}
              >
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                </svg>
                Перемістити
              </button>

              {/* Open */}
              <button
                className="flex items-center gap-2.5 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 transition w-full"
                onClick={() => {
                  handleFolderClick(contextMenu.id)
                  setContextMenu(null)
                }}
              >
                <svg className="w-4 h-4 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
                </svg>
                Відкрити
              </button>

              <div className="my-1 border-t border-gray-100" />

              {/* Delete */}
              <button
                className="flex items-center gap-2.5 px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition w-full"
                onClick={() => {
                  handleDeleteFolder(contextMenu.id)
                  setContextMenu(null)
                }}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Видалити
              </button>
            </>
          )}
        </div>
      )}

      {/* ── Breadcrumb ─────────────────────────────────────────────────────── */}
      <nav className="flex items-center gap-2 text-sm text-gray-500">
        <Link href="/dashboard/teams" className="hover:text-gray-900 transition-colors">
          Команди
        </Link>
        <Chevron />
        <span className="text-gray-900 font-medium">{team.name}</span>
        <Chevron />
        <span className="text-gray-900">
          {activeTab === 'files' ? 'Файли' : activeTab === 'members' ? 'Учасники' : 'Налаштування'}
        </span>
      </nav>

      {/* ── Header + tabs ──────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{team.name}</h1>
          <p className="text-sm text-gray-500 mt-0.5">Лідер: {team.leader.name}</p>
        </div>

        <div className="flex items-center bg-gray-100 rounded-xl p-1 gap-1">
          {tabs.map((t) => (
            <TabBtn key={t.id} active={activeTab === t.id} onClick={() => setActiveTab(t.id)}>
              {t.label}
            </TabBtn>
          ))}
        </div>
      </div>

      {/* ── FILES ──────────────────────────────────────────────────────────── */}
      {activeTab === 'files' && (
        <div className="space-y-6">
          {/* Folder breadcrumb navigation */}
          {currentFolderId && (
            <div className="flex items-center gap-2 text-sm">
              {folderBreadcrumb.map((crumb, index) => (
                <div key={crumb.id ?? 'root'} className="flex items-center gap-2">
                  <button
                    onClick={() => handleBreadcrumbClick(index)}
                    className="text-blue-600 hover:text-blue-900 hover:underline transition-colors"
                  >
                    {crumb.name}
                  </button>
                  {index < folderBreadcrumb.length - 1 && (
                    <span className="text-gray-400">/</span>
                  )}
                </div>
              ))}
            </div>
          )}

          {canUpload && (
            <div className="card border-dashed border-2 border-gray-200 hover:border-blue-300 transition-colors">
              <FileUploadZone
                userId={user.id}
                companyId={user.companyId}
                teamId={team.id}
                folderId={currentFolderId}
                onUploaded={() => router.refresh()}
              />
            </div>
          )}

          {/* Create folder button */}
          {isPrivileged && (
            <div className="flex gap-2">
              <button
                onClick={() => setShowCreateFolder(!showCreateFolder)}
                className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
              >
                + Нова папка
              </button>
              {currentFolderId && (
                <button
                  onClick={() => handleBreadcrumbClick(0)}
                  className="px-4 py-2 bg-gray-600 text-white text-sm rounded-lg hover:bg-gray-700 transition-colors"
                >
                  До головної папки
                </button>
              )}
            </div>
          )}

          {/* Create folder form */}
          {showCreateFolder && (
            <div className="card space-y-3">
              <h3 className="text-sm font-semibold text-gray-900">Створити нову папку</h3>
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Назва папки"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                onKeyDown={(e) => e.key === 'Enter' && handleCreateFolder()}
                autoFocus
              />
              <textarea
                value={newFolderDesc}
                onChange={(e) => setNewFolderDesc(e.target.value)}
                placeholder="Опис (необов'язково)"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 resize-none"
                rows={2}
              />
              <div className="flex gap-2">
                <button
                  onClick={handleCreateFolder}
                  disabled={creatingFolder || !newFolderName.trim()}
                  className="px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 disabled:opacity-50"
                >
                  {creatingFolder ? 'Створення...' : 'Створити'}
                </button>
                <button
                  onClick={() => {
                    setShowCreateFolder(false)
                    setNewFolderName('')
                    setNewFolderDesc('')
                  }}
                  className="px-3 py-1.5 bg-gray-300 text-gray-700 text-sm rounded-lg hover:bg-gray-400"
                >
                  Скасувати
                </button>
              </div>
            </div>
          )}

          {/* Files and folders grid */}
          <div className="card">
            <h2 className="text-base font-semibold text-gray-900 mb-4">
              {currentFolderId
                ? `${folders.find((f) => f.id === currentFolderId)?.name || 'Папка'} (${displayedFolders.length + displayedFiles.length})`
                : `Файли та папки (${displayedFolders.length + displayedFiles.length})`}
            </h2>

            {displayedFolders.length === 0 && displayedFiles.length === 0 ? (
              <div className="text-center py-12">
                <svg className="w-10 h-10 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <p className="text-sm text-gray-500">Немає файлів або папок у цій папці</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6 gap-3">
                {/* Folders first */}
                {displayedFolders.map((folder) => (
                  <div
                    key={folder.id}
                    onContextMenu={(e) => handleContextMenu(e, 'folder', folder.id, folder.name)}
                  >
                    <FolderCard
                      folder={folder}
                      onClick={() => handleFolderClick(folder.id)}
                      onRename={() => {
                        setRenamingFolderId(folder.id)
                        setRenamingFolderName(folder.name)
                      }}
                      onDelete={() => handleDeleteFolder(folder.id)}
                      isRenaming={renamingFolderId === folder.id}
                      renamingName={renamingFolderName}
                      onRenamingNameChange={setRenamingFolderName}
                      onRenamingSave={() => handleRenameFolder(folder.id, renamingFolderName)}
                      onRenamingCancel={() => setRenamingFolderId(null)}
                    />
                  </div>
                ))}

                {/* Files */}
                {displayedFiles.map((file) => (
                  <div
                    key={file.id}
                    className="relative"
                    onContextMenu={(e) => handleContextMenu(e, 'file', file.id, file.originalName)}
                  >
                    <FileCard
                      file={file}
                      currentUser={user}
                      onDelete={(id) =>
                        showConfirm({
                          title: 'Видалити файл?',
                          message: `Файл «${file.originalName}» буде видалено назавжди.`,
                          confirmLabel: 'Видалити',
                          danger: true,
                          onConfirm: () => handleDelete(id),
                        })
                      }
                      onComments={setSelectedFile}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── MEMBERS ────────────────────────────────────────────────────────── */}
      {activeTab === 'members' && (
        isPrivileged ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card space-y-3">
              <h2 className="text-base font-semibold text-gray-900">В команді ({members.length})</h2>
              <MemberList
                members={members}
                leaderId={team.leaderId}
                removingUserId={removingUserId}
                onRemove={handleRemoveMember}
                canRemove
              />
            </div>

            <div className="card space-y-4">
              <h2 className="text-base font-semibold text-gray-900">Додати учасника</h2>

              {addError && (
                <p className="text-sm text-red-500 bg-red-50 rounded-xl px-3 py-2">{addError}</p>
              )}

              <div className="relative">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Фільтр за ім'ям або email..."
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
                />
              </div>

              {loadingUsers ? (
                <div className="flex justify-center py-8"><Spinner className="w-6 h-6 text-gray-400" /></div>
              ) : filteredNonMembers.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-8">
                  {filterQuery ? 'Нікого не знайдено' : 'Всі користувачі вже в команді'}
                </p>
              ) : (
                <ul className="divide-y divide-gray-100 max-h-96 overflow-y-auto -mx-4 px-4">
                  {filteredNonMembers.map((u) => (
                    <li key={u.id} className="flex items-center gap-3 py-2.5">
                      <Avatar name={u.name} url={u.avatarUrl} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium text-gray-900 truncate">{u.name}</span>
                          <Badge color="gray">{u.role}</Badge>
                        </div>
                        <p className="text-xs text-gray-400 truncate">{u.email}</p>
                      </div>
                      <button
                        disabled={adding === u.id}
                        onClick={() => handleAddMember(u)}
                        className="shrink-0 p-1.5 rounded-lg text-gray-300 hover:text-green-600 hover:bg-green-50 transition disabled:opacity-30"
                        title="Додати до команди"
                      >
                        {adding === u.id ? <Spinner /> : (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                              d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                          </svg>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : (
          <div className="card space-y-3 max-w-lg">
            <h2 className="text-base font-semibold text-gray-900">Учасники команди ({members.length})</h2>
            <MemberList
              members={members}
              leaderId={team.leaderId}
              removingUserId={null}
              onRemove={() => { }}
              canRemove={false}
            />
          </div>
        )
      )}

      {/* ── SETTINGS ───────────────────────────────────────────────────────── */}
      {activeTab === 'settings' && isPrivileged && (
        <div className="space-y-4 max-w-lg">
          <div className="card space-y-4">
            <h2 className="text-base font-semibold text-gray-900">Налаштування команди</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Назва команди</label>
                <input
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Опис</label>
                <textarea
                  value={teamDesc}
                  onChange={(e) => setTeamDesc(e.target.value)}
                  rows={3}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition resize-none"
                  placeholder="Необов'язково"
                />
              </div>
            </div>
            {saveError && <p className="text-sm text-red-500 bg-red-50 rounded-xl px-3 py-2">{saveError}</p>}
            {saveOk && <p className="text-sm text-green-600 bg-green-50 rounded-xl px-3 py-2">✓ Збережено</p>}
            <button
              onClick={handleSave}
              disabled={saving || !teamName.trim()}
              className="w-full rounded-xl bg-gray-900 text-white text-sm font-medium py-2.5 hover:bg-gray-700 disabled:opacity-40 transition"
            >
              {saving ? 'Збереження...' : 'Зберегти зміни'}
            </button>
          </div>

          <div className="card border-red-100 space-y-3">
            <h2 className="text-base font-semibold text-red-600">Небезпечна зона</h2>
            <p className="text-sm text-gray-500">
              Видалення команди є незворотньою дією. Усі файли та коментарі будуть втрачені.
            </p>
            {!confirmDelete ? (
              <button
                onClick={() => setConfirmDelete(true)}
                className="w-full rounded-xl border border-red-200 text-red-600 text-sm font-medium py-2.5 hover:bg-red-50 transition"
              >
                Видалити команду
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-sm font-medium text-red-600">Ви впевнені? Це незворотньо.</p>
                <div className="flex gap-2">
                  <button
                    onClick={handleDeleteTeam}
                    disabled={deleting}
                    className="flex-1 rounded-xl bg-red-600 text-white text-sm font-medium py-2.5 hover:bg-red-700 disabled:opacity-40 transition"
                  >
                    {deleting ? 'Видалення...' : 'Так, видалити'}
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    className="flex-1 rounded-xl border border-gray-200 text-gray-600 text-sm font-medium py-2.5 hover:bg-gray-50 transition"
                  >
                    Скасувати
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <FileCommentsDrawer
        file={selectedFile}
        open={!!selectedFile}
        onClose={() => setSelectedFile(null)}
      />
    </div>
  )
}

// ── MemberList ─────────────────────────────────────────────────────────────

function MemberList({
  members,
  leaderId,
  removingUserId,
  onRemove,
  canRemove,
}: {
  members: { id: string; joinedAt: Date | string; user: { id: string; name: string; email?: string; role?: string } }[]
  leaderId: string
  removingUserId: string | null
  onRemove: (userId: string) => void
  canRemove: boolean
}) {
  if (members.length === 0) {
    return <p className="text-sm text-gray-400 text-center py-6">Учасників ще немає</p>
  }
  return (
    <ul className="divide-y divide-gray-100">
      {members.map((m) => {
        const isLeader = m.user.id === leaderId
        return (
          <li key={m.user.id} className="flex items-center gap-3 py-3">
            <Avatar name={m.user.name} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm font-medium text-gray-900 truncate">{m.user.name}</span>
                {isLeader && <Badge color="amber">Лідер</Badge>}
                {m.user.role && <Badge color="gray">{m.user.role}</Badge>}
              </div>
              {m.user.email && (
                <p className="text-xs text-gray-400 truncate">{m.user.email}</p>
              )}
            </div>
            {canRemove && !isLeader && (
              <button
                disabled={removingUserId === m.user.id}
                onClick={() => onRemove(m.user.id)}
                className="shrink-0 p-1.5 rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 transition disabled:opacity-30"
                title="Видалити з команди"
              >
                {removingUserId === m.user.id ? <Spinner /> : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6h12a6 6 0 00-6-6zM21 12h-6" />
                  </svg>
                )}
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

// ── Helpers ────────────────────────────────────────────────────────────────

function Chevron() {
  return (
    <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
    </svg>
  )
}

function TabBtn({ children, active, onClick }: { children: React.ReactNode; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${active ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'
        }`}
    >
      {children}
    </button>
  )
}

function Avatar({ name, url }: { name: string; url?: string | null }) {
  if (url) {
    return <img src={url} alt={name} className="w-8 h-8 rounded-full object-cover shrink-0" />
  }
  return (
    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white font-semibold text-xs shrink-0">
      {name.charAt(0).toUpperCase()}
    </div>
  )
}

function Badge({ children, color }: { children: React.ReactNode; color: 'gray' | 'amber' }) {
  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium shrink-0 ${color === 'amber' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-500'
      }`}>
      {children}
    </span>
  )
}

function Spinner({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
    </svg>
  )
}
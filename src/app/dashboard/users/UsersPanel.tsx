'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { User } from '@/types'

interface UsersPanelProps {
  currentUser: User
  users: User[]
}

type Tab = 'list' | 'invite'

const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'Адміністратор',
  MANAGER: 'Менеджер',
  EMPLOYEE: 'Працівник',
}

const ROLE_COLOR: Record<string, string> = {
  ADMIN: 'bg-red-100 text-red-700',
  MANAGER: 'bg-amber-100 text-amber-700',
  EMPLOYEE: 'bg-emerald-100 text-emerald-700',
}

export default function UsersPanel({ currentUser, users }: UsersPanelProps) {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('list')

  // invite state
  const [inviteName, setInviteName] = useState('')
  const [inviteRole, setInviteRole] = useState<'MANAGER' | 'EMPLOYEE'>('EMPLOYEE')
  const [inviteLink, setInviteLink] = useState<string | null>(null)
  const [inviting, setInviting] = useState(false)

  // delete confirm
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const isAdmin = currentUser.role === 'ADMIN'
  const isManager = currentUser.role === 'MANAGER'
  const canInvite = isAdmin || isManager

  async function handleInvite() {
    if (!inviteName.trim()) return
    setInviting(true)
    const res = await fetch('/api/users/invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: inviteName.trim(), role: inviteRole }),
    })
    const data = await res.json()
    if (res.ok) {
      setInviteLink(data.inviteLink)
      setInviteName('')
    } else {
      alert(data.error)
    }
    setInviting(false)
  }

  async function handleRoleChange(userId: string, role: string) {
    const res = await fetch('/api/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, role }),
    })
    if (res.ok) router.refresh()
    else alert('Помилка зміни ролі')
  }

  const roleLabel = (role: string) => ({
    ADMIN: 'Адміністратор', MANAGER: 'Менеджер', EMPLOYEE: 'Працівник'
  }[role] ?? role)

  async function handleDelete(userId: string) {
    setDeleting(true)
    const res = await fetch(`/api/users/${userId}`, { method: 'DELETE' })
    if (res.ok) {
      setDeleteId(null)
      router.refresh()
    } else {
      alert('Помилка видалення')
    }
    setDeleting(false)
  }

  const tabs: [Tab, string][] = [
    ['list', `Список (${users.length})`],
    ...(canInvite ? [['invite', 'Запросити'] as [Tab, string]] : []),
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Користувачі</h1>
          <p className="text-sm text-gray-500 mt-0.5">Управління обліковими записами компанії</p>
        </div>
        {canInvite && (
          <button onClick={() => setTab('invite')} className="btn-primary flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Запросити
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${tab === key
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-900'
              }`}
          >
            {label}
          </button>
        ))}
      </div>

      {
        tab === 'list' && isAdmin && (
          <div className="card">
            <h2 className="text-lg font-semibold mb-4">Користувачі компанії ({users.length})</h2>
            <div className="divide-y divide-gray-100">
              {users.map((u) => (
                <div key={u.id} className="py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-gray-200 rounded-full flex items-center justify-center">
                      <span className="text-sm font-medium text-gray-600">{u.name.charAt(0)}</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{u.name}</p>
                      <p className="text-xs text-gray-500">{u.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium}`}>
                      {roleLabel(u.role)}
                    </span>
                    {u.id !== currentUser.id && (
                      <select
                        defaultValue={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="text-xs border border-gray-300 rounded px-2 py-1"
                      >
                        <option value="EMPLOYEE">Працівник</option>
                        <option value="MANAGER">Менеджер</option>
                        <option value="ADMIN">Адміністратор</option>
                      </select>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      }

      {/* List tab */}
      {tab === 'list' && !isAdmin && (
        <div className="card">
          <div className="divide-y divide-gray-100">
            {users.map((u) => (
              <div key={u.id} className="py-3 flex items-center gap-4">
                <div className="w-9 h-9 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-semibold text-gray-600">
                    {u.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{u.name}</p>
                  <p className="text-xs text-gray-500 truncate">{u.email}</p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${ROLE_COLOR[u.role] ?? 'bg-gray-100 text-gray-600'}`}>
                  {ROLE_LABEL[u.role] ?? u.role}
                </span>

                {/* Only ADMIN can change roles / delete */}
                {isAdmin && u.id !== currentUser.id && (
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <select
                      defaultValue={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                      className="text-xs border border-gray-300 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="EMPLOYEE">Працівник</option>
                      <option value="MANAGER">Менеджер</option>
                    </select>

                    {deleteId === u.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDelete(u.id)}
                          disabled={deleting}
                          className="text-xs px-2 py-1 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors disabled:opacity-50"
                        >
                          {deleting ? '...' : 'Так'}
                        </button>
                        <button
                          onClick={() => setDeleteId(null)}
                          className="text-xs px-2 py-1 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors"
                        >
                          Ні
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setDeleteId(u.id)}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        title="Видалити"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Invite tab */}
      {tab === 'invite' && canInvite && (
        <div className="card max-w-md">
          <h2 className="text-lg font-semibold text-gray-900 mb-1">Запросити нового користувача</h2>
          <p className="text-sm text-gray-500 mb-4">
            Вкажіть ім&apos;я та роль. Запрошений сам введе свій email при реєстрації.
          </p>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Ім&apos;я</label>
              <input
                type="text"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                className="input-field"
                placeholder="Іван Петренко"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Роль</label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as 'MANAGER' | 'EMPLOYEE')}
                className="input-field"
              >
                <option value="EMPLOYEE">Працівник</option>
                {isAdmin && <option value="MANAGER">Менеджер</option>}
              </select>
            </div>

            <button
              onClick={handleInvite}
              disabled={inviting || !inviteName.trim()}
              className="btn-primary w-full"
            >
              {inviting ? 'Створення...' : 'Створити посилання запрошення'}
            </button>

            {inviteLink && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <p className="text-sm font-medium text-green-800 mb-1">Посилання для запрошення:</p>
                <p className="text-xs text-green-700 break-all font-mono">{inviteLink}</p>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(inviteLink)
                    setInviteLink(null)
                  }}
                  className="mt-2 text-xs text-green-700 underline hover:text-green-900"
                >
                  Копіювати та закрити
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
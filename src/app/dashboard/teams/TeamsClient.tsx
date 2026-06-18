'use client'
// app/dashboard/teams/TeamsClient.tsx

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import type { User } from '@/types'

interface TeamMember {
  id: string
  user: { id: string; name: string; role: string }
}

interface Team {
  id: string
  name: string
  description?: string | null
  leader: { id: string; name: string; email: string }
  members: TeamMember[]
  _count: { files: number }
}

interface TeamsClientProps {
  currentUser: User
  teams: Team[]
  companyUsers: { id: string; name: string; email: string; role: string }[]
}

export default function TeamsClient({ currentUser, teams, companyUsers }: TeamsClientProps) {
  const router = useRouter()
  const canManage = currentUser.role === 'ADMIN' || currentUser.role === 'MANAGER'

  const [showCreate, setShowCreate] = useState(false)
  const [teamName, setTeamName] = useState('')
  const [teamDesc, setTeamDesc] = useState('')
  const [leaderId, setLeaderId] = useState(currentUser.id)
  const [creating, setCreating] = useState(false)

  async function handleCreateTeam() {
    if (!teamName || !leaderId) return
    setCreating(true)
    const res = await fetch('/api/teams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: teamName, description: teamDesc, leaderId }),
    })
    if (res.ok) {
      setTeamName('')
      setTeamDesc('')
      setLeaderId(currentUser.id)
      setShowCreate(false)
      router.refresh()
    } else {
      const d = await res.json()
      alert(d.error)
    }
    setCreating(false)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Команди</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {currentUser.role === 'EMPLOYEE' ? 'Ваші команди' : 'Управління командами'}
          </p>
        </div>
        {canManage && (
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="btn-primary flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Нова команда
          </button>
        )}
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="card max-w-lg border-blue-200 bg-blue-50/30">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Створити команду</h2>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Назва команди *</label>
              <input
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                className="input-field"
                placeholder="Команда розробки"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Опис</label>
              <textarea
                value={teamDesc}
                onChange={(e) => setTeamDesc(e.target.value)}
                className="input-field resize-none"
                rows={2}
                placeholder="Необов'язково"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Лідер команди *
              </label>
              <select
                value={leaderId}
                onChange={(e) => setLeaderId(e.target.value)}
                className="input-field"
                disabled={currentUser.role === 'MANAGER'}
              >
                <option value="">Оберіть лідера...</option>
                {companyUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role === 'ADMIN' ? 'Адміністратор' : 'Менеджер'}) — {u.email}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={handleCreateTeam}
                disabled={creating || !teamName || !leaderId}
                className="btn-primary"
              >
                {creating ? 'Створення...' : 'Створити'}
              </button>
              <button onClick={() => setShowCreate(false)} className="btn-secondary">
                Скасувати
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Empty state */}
      {teams.length === 0 && (
        <div className="card text-center py-16">
          <svg className="w-12 h-12 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <p className="text-gray-500 text-sm">
            {currentUser.role === 'EMPLOYEE' ? 'Ви ще не у жодній команді' : 'Команд ще немає'}
          </p>
        </div>
      )}

      {/* Teams grid */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {teams.map((team) => {
          // Include leader in displayed members (may already be a member, deduplicate by id)
          const allMembers = team.members.some((m) => m.user.id === team.leader.id)
            ? team.members
            : [
                {
                  id: `leader-${team.leader.id}`,
                  user: { id: team.leader.id, name: team.leader.name, role: 'leader' },
                },
                ...team.members,
              ]

          return (
            <div key={team.id} className="card flex flex-col gap-4">
              {/* Name + file count */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900 truncate">{team.name}</h2>
                  {team.description && (
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{team.description}</p>
                  )}
                </div>
                <span className="shrink-0 text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                  {team._count.files} файлів
                </span>
              </div>

              {/* Leader */}
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center shrink-0">
                  <span className="text-xs text-blue-700 font-semibold">
                    {team.leader.name.charAt(0)}
                  </span>
                </div>
                <span className="text-xs text-gray-600">
                  Лідер: <strong>{team.leader.name}</strong>
                </span>
              </div>

              {/* Members preview (avatars) */}
              <div>
                <p className="text-xs text-gray-400 mb-1.5">
                  Учасники ({allMembers.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {allMembers.slice(0, 6).map((m) => (
                    <div
                      key={m.id}
                      title={m.user.name}
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0
                        ${m.user.id === team.leader.id
                          ? 'bg-blue-500 ring-2 ring-blue-200'
                          : 'bg-gray-400'
                        }`}
                    >
                      {m.user.name.charAt(0).toUpperCase()}
                    </div>
                  ))}
                  {allMembers.length > 6 && (
                    <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-xs text-gray-500 font-medium">
                      +{allMembers.length - 6}
                    </div>
                  )}
                </div>
              </div>

              {/* Action */}
              <div className="pt-1 border-t border-gray-100">
                <Link
                  href={`/dashboard/teams/${team.id}/`}
                  className="flex items-center justify-center gap-2 w-full rounded-xl bg-gray-900 text-white text-sm font-medium py-2 hover:bg-gray-700 transition-colors"
                >
                  Перейти до команди
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
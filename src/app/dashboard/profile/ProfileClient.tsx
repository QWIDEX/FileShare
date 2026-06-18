'use client'
// app/dashboard/profile/ProfileClient.tsx

import { useState } from 'react'
import type { User } from '@/types'

interface Props {
  user: User
}

const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'Адміністратор',
  MANAGER: 'Менеджер',
  EMPLOYEE: 'Працівник',
}

export default function ProfileClient({ user }: Props) {
  const [showPwd, setShowPwd] = useState(false)
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function set(key: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMsg(null)

    if (form.next !== form.confirm) {
      setMsg({ ok: false, text: 'Паролі не збігаються' })
      return
    }
    if (form.next.length < 8) {
      setMsg({ ok: false, text: 'Пароль має бути мінімум 8 символів' })
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/users/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: form.current, newPassword: form.next }),
      })
      const data = await res.json()
      if (res.ok) {
        setMsg({ ok: true, text: 'Пароль успішно змінено!' })
        setForm({ current: '', next: '', confirm: '' })
        setShowPwd(false)
        setTimeout(() => setMsg(null), 5000)
      } else {
        setMsg({ ok: false, text: data.error || 'Помилка при зміні пароля' })
      }
    } catch {
      setMsg({ ok: false, text: 'Помилка мережі' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Мій профіль</h1>
        <p className="text-sm text-gray-500 mt-0.5">Перегляд інформації та налаштування безпеки</p>
      </div>

      {/* Flash message */}
      {msg && (
        <div
          className={`px-4 py-3 rounded-lg text-sm border ${
            msg.ok
              ? 'bg-green-50 text-green-800 border-green-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Profile card */}
      <div className="card">
        <div className="flex items-center gap-4 pb-5 border-b border-gray-100">
          <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center flex-shrink-0">
            <span className="text-xl font-bold text-white">{user.name.charAt(0).toUpperCase()}</span>
          </div>
          <div>
            <p className="text-lg font-semibold text-gray-900">{user.name}</p>
            <span className="inline-block text-xs font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 mt-0.5">
              {ROLE_LABEL[user.role] ?? user.role}
            </span>
          </div>
        </div>

        <dl className="pt-4 space-y-3">
          <Row label="Email" value={user.email} />
          <Row label="Компанія" value={user.company?.name ?? '—'} />
          <Row
            label="Дата реєстрації"
            value={new Date(user.createdAt).toLocaleDateString('uk-UA', {
              year: 'numeric', month: 'long', day: 'numeric',
            })}
          />
        </dl>
      </div>

      {/* Security card */}
      <div className="card">
        <h2 className="text-base font-semibold text-gray-900 mb-4">Безпека</h2>

        {!showPwd ? (
          <button
            onClick={() => setShowPwd(true)}
            className="btn-primary flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
            </svg>
            Змінити пароль
          </button>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 max-w-sm">
            <PasswordField label="Поточний пароль" value={form.current} onChange={set('current')} />
            <PasswordField label="Новий пароль" value={form.next} onChange={set('next')} hint="Мінімум 8 символів" />
            <PasswordField label="Підтвердіть новий пароль" value={form.confirm} onChange={set('confirm')} />

            <div className="flex gap-2 pt-1">
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? 'Збереження...' : 'Змінити пароль'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPwd(false)
                  setForm({ current: '', next: '', confirm: '' })
                  setMsg(null)
                }}
                className="btn-secondary"
              >
                Скасувати
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

// ── Small helpers ──────────────────────────────────────────────────────────

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-4">
      <dt className="w-32 flex-shrink-0 text-sm text-gray-500">{label}</dt>
      <dd className="text-sm font-medium text-gray-900">{value}</dd>
    </div>
  )
}

function PasswordField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string
  value: string
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  hint?: string
}) {
  const [show, setShow] = useState(false)
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          required
          className="input-field pr-10"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
        >
          {show ? (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          )}
        </button>
      </div>
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  )
}

'use client'

// app/(dashboard)/settings/company/company-settings-form.tsx

import { useState } from 'react'
import { useRouter } from 'next/navigation'

interface Company {
  id: string
  name: string
  createdAt: Date
  updatedAt: Date
}

export default function CompanySettingsForm({ company }: { company: Company }) {
  const router = useRouter()

  // --- edit state ---
  const [name, setName] = useState(company.name)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  // --- delete state ---
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0)
  const [confirmInput, setConfirmInput] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const isDirty = name !== company.name

  async function handleSave() {
    if (!isDirty || !name.trim()) return
    setSaving(true)
    setError(null)
    setSuccess(false)

    const res = await fetch('/api/admin/company', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim() }),
    })

    setSaving(false)

    if (res.ok) {
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
      router.refresh()
    } else {
      const data = await res.json()
      setError(data.error || 'Помилка збереження')
    }
  }

  async function handleDelete() {
    setDeleting(true)
    setDeleteError(null)

    const res = await fetch('/api/admin/company', { method: 'DELETE' })

    setDeleting(false)

    if (res.ok) {
      router.push('/')
    } else {
      const data = await res.json()
      setDeleteError(data.error || 'Помилка видалення')
    }
  }

  function resetDelete() {
    setDeleteStep(0)
    setConfirmInput('')
    setDeleteError(null)
  }

  return (
    <div className="max-w-lg space-y-10">

      {/* — Edit section — */}
      <div className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Назва компанії
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input w-full"
            placeholder="Назва компанії"
          />
        </div>

        <div className="bg-gray-50 rounded-xl px-4 py-3 space-y-2">
          <MetaRow label="ID" value={company.id} mono />
          <MetaRow
            label="Створено"
            value={new Date(company.createdAt).toLocaleDateString('uk-UA', {
              year: 'numeric', month: 'long', day: 'numeric',
            })}
          />
          <MetaRow
            label="Оновлено"
            value={new Date(company.updatedAt).toLocaleDateString('uk-UA', {
              year: 'numeric', month: 'long', day: 'numeric',
            })}
          />
        </div>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
            {error}
          </p>
        )}
        {success && (
          <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-2.5">
            Зміни збережено
          </p>
        )}

        <div className="flex items-center gap-3">
          <button
            onClick={handleSave}
            disabled={!isDirty || saving || !name.trim()}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-gray-900 text-white hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? 'Збереження...' : 'Зберегти'}
          </button>
          {isDirty && (
            <button
              onClick={() => { setName(company.name); setError(null) }}
              className="px-4 py-2 text-sm text-gray-500 hover:text-gray-800 transition-colors"
            >
              Скасувати
            </button>
          )}
        </div>
      </div>

      {/* — Danger zone — */}
      <div className="border border-red-200 rounded-xl overflow-hidden">
        <div className="bg-red-50 px-5 py-3 flex items-center gap-2 border-b border-red-200">
          <svg className="w-4 h-4 text-red-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          <span className="text-sm font-semibold text-red-700">Небезпечна зона</span>
        </div>

        <div className="px-5 py-4 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-gray-900">Видалити компанію</p>
              <p className="text-xs text-gray-500 mt-0.5">
                Всі дані, користувачі, команди та файли будуть назавжди видалені. Цю дію неможливо скасувати.
              </p>
            </div>
            {deleteStep === 0 && (
              <button
                onClick={() => setDeleteStep(1)}
                className="shrink-0 px-3 py-1.5 text-sm font-medium rounded-lg border border-red-300 text-red-600 hover:bg-red-50 transition-colors"
              >
                Видалити
              </button>
            )}
          </div>

          {/* Step 1 — first confirmation */}
          {deleteStep === 1 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 space-y-3">
              <p className="text-sm text-red-800 font-medium">
                Ви впевнені? Це видалить компанію «{company.name}» та всі пов'язані дані.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setDeleteStep(2)}
                  className="px-3 py-1.5 text-sm font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors"
                >
                  Так, продовжити
                </button>
                <button
                  onClick={resetDelete}
                  className="px-3 py-1.5 text-sm rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
                >
                  Скасувати
                </button>
              </div>
            </div>
          )}

          {/* Step 2 — type company name */}
          {deleteStep === 2 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 space-y-3">
              <p className="text-sm text-red-800">
                Для підтвердження введіть назву компанії:{' '}
                <span className="font-semibold">{company.name}</span>
              </p>
              <input
                type="text"
                value={confirmInput}
                onChange={(e) => setConfirmInput(e.target.value)}
                placeholder={company.name}
                className="input w-full border-red-300 focus:ring-red-400"
              />
              {deleteError && (
                <p className="text-xs text-red-600">{deleteError}</p>
              )}
              <div className="flex gap-2">
                <button
                  onClick={handleDelete}
                  disabled={confirmInput !== company.name || deleting}
                  className="px-3 py-1.5 text-sm font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {deleting ? 'Видалення...' : 'Видалити назавжди'}
                </button>
                <button
                  onClick={resetDelete}
                  className="px-3 py-1.5 text-sm rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
                >
                  Скасувати
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  )
}

function MetaRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-xs text-gray-500 shrink-0">{label}</span>
      <span className={`text-xs text-gray-700 truncate ${mono ? 'font-mono' : ''}`}>{value}</span>
    </div>
  )
}
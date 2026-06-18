'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { Suspense } from 'react'

// ── Schemas ────────────────────────────────────────────────────────────────

const companySchema = z.object({
  companyName: z.string().min(2, 'Мінімум 2 символи'),
  name: z.string().min(2, 'Мінімум 2 символи'),
  email: z.string().email('Невірний email'),
  password: z.string().min(8, 'Мінімум 8 символів'),
})

// Invite mode: user only provides email + password (name comes from invite)
const inviteSchema = z.object({
  email: z.string().email('Невірний email'),
  password: z.string().min(8, 'Мінімум 8 символів'),
})

type CompanyInput = z.infer<typeof companySchema>
type InviteInput = z.infer<typeof inviteSchema>

interface InviteInfo {
  name: string
  role: string
  companyName: string
}

const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'Адміністратор',
  MANAGER: 'Менеджер',
  EMPLOYEE: 'Працівник',
}

// ── Shared logo ────────────────────────────────────────────────────────────

function Logo({ subtitle }: { subtitle: string }) {
  return (
    <div className="text-center mb-8">
      <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-2xl mb-4">
        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
        </svg>
      </div>
      <h1 className="text-2xl font-bold text-gray-900">FileShare</h1>
      <p className="text-gray-600 mt-1">{subtitle}</p>
    </div>
  )
}

// ── Company registration ───────────────────────────────────────────────────

function CompanyRegisterForm() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<CompanyInput>({
    resolver: zodResolver(companySchema),
  })

  async function onSubmit(data: CompanyInput) {
    setError(null)
    const supabase = createClient()

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: { data: { name: data.name } },
    })

    if (authError || !authData.user) {
      setError(authError?.message || 'Помилка реєстрації')
      return
    }

    const res = await fetch('/api/companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyName: data.companyName, name: data.name, email: data.email, id: authData.user.id }),
    })

    if (!res.ok) {
      const body = await res.json()
      setError(body.error || 'Помилка створення компанії')
      return
    }

    // Give middleware time to refresh session
    await new Promise(resolve => setTimeout(resolve, 100))
    router.push('/dashboard')
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {error && <div className="bg-red-50 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Назва компанії</label>
        <input
          {...register('companyName')}
          className={cn('input-field', errors.companyName && 'border-red-500')}
          placeholder="ТОВ «Моя Компанія»"
        />
        {errors.companyName && <p className="text-red-500 text-xs mt-1">{errors.companyName.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Ваше ім&apos;я</label>
        <input
          {...register('name')}
          className={cn('input-field', errors.name && 'border-red-500')}
          placeholder="Іван Іваненко"
        />
        {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
        <input
          {...register('email')}
          type="email"
          className={cn('input-field', errors.email && 'border-red-500')}
          placeholder="admin@company.com"
        />
        {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Пароль</label>
        <input
          {...register('password')}
          type="password"
          className={cn('input-field', errors.password && 'border-red-500')}
          placeholder="Мінімум 8 символів"
        />
        {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
      </div>

      <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
        {isSubmitting ? 'Реєстрація...' : 'Зареєструватись'}
      </button>

      <p className="text-center text-sm text-gray-600">
        Вже є акаунт?{' '}
        <Link href="/login" className="text-blue-600 hover:underline font-medium">Увійти</Link>
      </p>
    </form>
  )
}

// ── Invite registration ────────────────────────────────────────────────────

function InviteRegisterForm({ token, invite }: { token: string; invite: InviteInfo }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<InviteInput>({
    resolver: zodResolver(inviteSchema),
  })

  async function onSubmit(data: InviteInput) {
    setError(null)
    const supabase = createClient()

    // Sign up with email the user chooses; name comes from the invite
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: { data: { name: invite.name } },
    })

    if (authError || !authData.user) {
      setError(authError?.message || 'Помилка реєстрації')
      return
    }

    const res = await fetch('/api/invites/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })

    if (!res.ok) {
      const body = await res.json()
      setError(body.error || 'Помилка прийняття запрошення')
      return
    }

    // Give middleware time to refresh session
    await new Promise(resolve => setTimeout(resolve, 100))
    router.push('/dashboard')
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {error && <div className="bg-red-50 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>}

      {/* Invite card */}
      <div className="bg-blue-50 border border-blue-100 rounded-lg px-4 py-3 space-y-0.5">
        <p className="text-xs font-medium text-blue-600 uppercase tracking-wide">Запрошення до компанії</p>
        <p className="text-sm font-semibold text-gray-900">{invite.companyName}</p>
        <p className="text-xs text-gray-500">
          Для: <strong>{invite.name}</strong> · {ROLE_LABEL[invite.role] ?? invite.role}
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Ваш email</label>
        <input
          {...register('email')}
          type="email"
          className={cn('input-field', errors.email && 'border-red-500')}
          placeholder="name@email.com"
        />
        {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Придумайте пароль</label>
        <input
          {...register('password')}
          type="password"
          className={cn('input-field', errors.password && 'border-red-500')}
          placeholder="Мінімум 8 символів"
        />
        {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
      </div>

      <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
        {isSubmitting ? 'Реєстрація...' : 'Приєднатись до компанії'}
      </button>

      <p className="text-center text-sm text-gray-600">
        Вже є акаунт?{' '}
        <Link href="/login" className="text-blue-600 hover:underline font-medium">Увійти</Link>
      </p>
    </form>
  )
}

// ── Main page ──────────────────────────────────────────────────────────────

function RegisterPageContent() {
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  const [inviteInfo, setInviteInfo] = useState<InviteInfo | null>(null)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [loading, setLoading] = useState(!!token)

  useEffect(() => {
    if (!token) return
    async function validate() {
      const res = await fetch(`/api/invites/validate?token=${token}`)
      if (res.ok) {
        setInviteInfo(await res.json())
      } else {
        const body = await res.json()
        setInviteError(body.error || 'Невалідне запрошення')
      }
      setLoading(false)
    }
    validate()
  }, [token])

  const isInviteMode = !!token

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Logo subtitle={isInviteMode ? 'Приєднатись до компанії' : 'Зареєструйте свою компанію'} />

        <div className="card">
          {loading && (
            <div className="flex items-center justify-center py-10 text-gray-400 text-sm gap-2">
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Перевірка запрошення...
            </div>
          )}

          {!loading && isInviteMode && inviteError && (
            <div className="space-y-4">
              <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3">
                <p className="text-sm font-medium text-red-700">Недійсне запрошення</p>
                <p className="text-xs text-red-500 mt-0.5">{inviteError}</p>
              </div>
              <p className="text-center text-sm text-gray-600">
                Хочете зареєструвати нову компанію?{' '}
                <Link href="/register" className="text-blue-600 hover:underline font-medium">
                  Реєстрація компанії
                </Link>
              </p>
            </div>
          )}

          {!loading && isInviteMode && inviteInfo && (
            <InviteRegisterForm token={token!} invite={inviteInfo} />
          )}

          {!isInviteMode && <CompanyRegisterForm />}
        </div>
      </div>
    </div>
  )
}

export default function RegisterPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="flex items-center justify-center py-10 text-gray-400 text-sm gap-2">
            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Загрузка...
          </div>
        </div>
      </div>
    }>
      <RegisterPageContent />
    </Suspense>
  )
}
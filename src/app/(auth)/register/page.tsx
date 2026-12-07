'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { Suspense } from 'react'
import {
  createInviteRegistrationSchema,
  createRegisterSchema,
  getValidationMessages,
  type InviteRegistrationInput,
  type RegisterInput,
} from '@/lib/validations'

type CompanyInput = RegisterInput
type InviteInput = InviteRegistrationInput

interface InviteInfo {
  name: string
  role: string
  companyName: string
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
  const t = useTranslations('register')
  const validation = getValidationMessages(useTranslations('validation'))
  const [error, setError] = useState<string | null>(null)

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<CompanyInput>({
    resolver: zodResolver(createRegisterSchema(validation)),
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
      setError(t('registerFailed'))
      return
    }

    const res = await fetch('/api/companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyName: data.companyName, name: data.name, email: data.email, id: authData.user.id }),
    })

    if (!res.ok) {
      const body = await res.json()
      setError(body.error || t('createCompanyFailed'))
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
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('companyName')}</label>
        <input
          {...register('companyName')}
          className={cn('input-field', errors.companyName && 'border-red-500')}
          placeholder={t('companyNamePlaceholder')}
        />
        {errors.companyName && <p className="text-red-500 text-xs mt-1">{errors.companyName.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('yourName')}</label>
        <input
          {...register('name')}
          className={cn('input-field', errors.name && 'border-red-500')}
          placeholder={t('namePlaceholder')}
        />
        {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('email')}</label>
        <input
          {...register('email')}
          type="email"
          className={cn('input-field', errors.email && 'border-red-500')}
          placeholder="admin@company.com"
        />
        {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('password')}</label>
        <input
          {...register('password')}
          type="password"
          className={cn('input-field', errors.password && 'border-red-500')}
          placeholder={t('passwordPlaceholder')}
        />
        {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
      </div>

      <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
        {isSubmitting ? t('registering') : t('register')}
      </button>

      <p className="text-center text-sm text-gray-600">
        {t('existingAccount')}{' '}
        <Link href="/login" className="text-blue-600 hover:underline font-medium">{t('login')}</Link>
      </p>
    </form>
  )
}

// ── Invite registration ────────────────────────────────────────────────────

function InviteRegisterForm({ token, invite }: { token: string; invite: InviteInfo }) {
  const router = useRouter()
  const t = useTranslations('register')
  const validation = getValidationMessages(useTranslations('validation'))
  const roles = useTranslations('roles')
  const [error, setError] = useState<string | null>(null)

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<InviteInput>({
    resolver: zodResolver(createInviteRegistrationSchema(validation)),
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
      setError(t('registerFailed'))
      return
    }

    const res = await fetch('/api/invites/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })

    if (!res.ok) {
      const body = await res.json()
      setError(body.error || t('acceptInviteFailed'))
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
        <p className="text-xs font-medium text-blue-600 uppercase tracking-wide">{t('inviteTitle')}</p>
        <p className="text-sm font-semibold text-gray-900">{invite.companyName}</p>
        <p className="text-xs text-gray-500">
          <strong>{t('forName', { name: invite.name })}</strong> · {roles(invite.role)}
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('inviteEmail')}</label>
        <input
          {...register('email')}
          type="email"
          className={cn('input-field', errors.email && 'border-red-500')}
          placeholder="name@email.com"
        />
        {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('choosePassword')}</label>
        <input
          {...register('password')}
          type="password"
          className={cn('input-field', errors.password && 'border-red-500')}
          placeholder={t('passwordPlaceholder')}
        />
        {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
      </div>

      <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
        {isSubmitting ? t('registering') : t('join')}
      </button>

      <p className="text-center text-sm text-gray-600">
        {t('existingAccount')}{' '}
        <Link href="/login" className="text-blue-600 hover:underline font-medium">{t('login')}</Link>
      </p>
    </form>
  )
}

// ── Main page ──────────────────────────────────────────────────────────────

function RegisterPageContent() {
  const searchParams = useSearchParams()
  const t = useTranslations('register')
  const common = useTranslations('common')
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
        setInviteError(body.error || t('invalidInvite'))
      }
      setLoading(false)
    }
    validate()
  }, [token])

  const isInviteMode = !!token

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Logo subtitle={isInviteMode ? t('joinSubtitle') : t('companySubtitle')} />

        <div className="card">
          {loading && (
            <div className="flex items-center justify-center py-10 text-gray-400 text-sm gap-2">
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              {t('loadingInvite')}
            </div>
          )}

          {!loading && isInviteMode && inviteError && (
            <div className="space-y-4">
              <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3">
                <p className="text-sm font-medium text-red-700">{t('invalidInviteTitle')}</p>
                <p className="text-xs text-red-500 mt-0.5">{inviteError}</p>
              </div>
              <p className="text-center text-sm text-gray-600">
                {t('newCompanyPrompt')}{' '}
                <Link href="/register" className="text-blue-600 hover:underline font-medium">
                  {t('companyRegistration')}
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
  const common = useTranslations('common')
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="flex items-center justify-center py-10 text-gray-400 text-sm gap-2">
            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            {common('loading')}
          </div>
        </div>
      </div>
    }>
      <RegisterPageContent />
    </Suspense>
  )
}
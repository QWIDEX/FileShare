'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { createClient } from '@/lib/supabase/client'
import {
  createLoginSchema,
  getValidationMessages,
  type LoginInput,
} from '@/lib/validations'
import { cn } from '@/lib/utils'

export default function LoginPage() {
  const router = useRouter()
  const t = useTranslations('auth')
  const validation = getValidationMessages(useTranslations('validation'))
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(createLoginSchema(validation)),
  })

  async function onSubmit(data: LoginInput) {
    setError(null)
    const supabase = createClient()
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    })
    if (authError) {
      setError(t('invalidCredentials'))
      return
    }
    // Give middleware time to refresh session
    await new Promise(resolve => setTimeout(resolve, 100))
    router.push('/dashboard')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-2xl mb-4">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">FileShare</h1>
          <p className="text-gray-600 mt-1">{t('loginSubtitle')}</p>
        </div>
        <div className="card">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {error && (
              <div className="bg-red-50 text-red-700 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('email')}</label>
              <input
                {...register('email')}
                type="email"
                className={cn('input-field', errors.email && 'border-red-500')}
                placeholder="name@company.com"
              />
              {errors.email && (
                <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('password')}</label>
              <input
                {...register('password')}
                type="password"
                className={cn('input-field', errors.password && 'border-red-500')}
                placeholder="••••••••"
              />
              {errors.password && (
                <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>
              )}
            </div>
            <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
              {isSubmitting ? t('loggingIn') : t('login')}
            </button>
          </form>
          <p className="text-center text-sm text-gray-600 mt-4">
            {t('noAccount')}{' '}
            <Link href="/register" className="text-blue-600 hover:underline font-medium">
              {t('registerCompany')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

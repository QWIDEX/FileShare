import { NextResponse } from 'next/server'
import { createAuthServerClient } from '@/lib/supabase/authServer'
import { getCurrentUser } from '@/lib/auth'

export async function POST(request: Request) {
  try {
    // Перевірити аутентифікацію
    const currentUser = await getCurrentUser()
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { currentPassword, newPassword } = await request.json()

    // Валідація
    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: 'Потрібно вказати поточний та новий пароль' },
        { status: 400 }
      )
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: 'Новий пароль має бути мінімум 8 символів' },
        { status: 400 }
      )
    }

    const supabase = await createAuthServerClient()

    // Перевірити поточний пароль, спробувавши увійти повторно
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: currentUser.email,
      password: currentPassword,
    })

    if (signInError) {
      return NextResponse.json(
        { error: 'Поточний пароль вказаний неправильно' },
        { status: 401 }
      )
    }

    // Оновити пароль
    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    })

    if (updateError) {
      console.error('Password update error:', updateError)
      return NextResponse.json(
        { error: 'Помилка при зміні пароля' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      message: 'Пароль успішно змінено',
    })
  } catch (error) {
    console.error('Change password error:', error)
    return NextResponse.json(
      { error: 'Помилка сервера' },
      { status: 500 }
    )
  }
}

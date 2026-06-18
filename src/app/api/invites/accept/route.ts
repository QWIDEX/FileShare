import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { createAuthServerClient } from '@/lib/supabase/authServer'

export async function POST(request: Request) {
  try {
    const { token } = await request.json()

    if (!token) {
      return NextResponse.json({ error: 'Token required' }, { status: 400 })
    }

    const invite = await prisma.invite.findUnique({
      where: { token },
    })

    if (!invite) {
      return NextResponse.json({ error: 'Запрошення не знайдено' }, { status: 404 })
    }

    if (invite.accepted) {
      return NextResponse.json({ error: 'Запрошення вже використано' }, { status: 410 })
    }

    if (invite.expiresAt < new Date()) {
      return NextResponse.json({ error: 'Термін дії запрошення минув' }, { status: 410 })
    }

    // Get the newly signed-up Supabase user
    const supabase = createAuthServerClient()
    const { data: { user: authUser }, error: authError } = await (await supabase).auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Create DB user and mark invite accepted in one transaction
    await prisma.$transaction([
      prisma.user.create({
        data: {
          id: authUser.id,
          email: authUser.email!,
          name: invite.name,
          role: invite.role,
          companyId: invite.companyId,
        },
      }),
      prisma.invite.update({
        where: { token },
        data: { accepted: true },
      }),
    ])

    return NextResponse.json({ message: 'Реєстрацію завершено' }, { status: 201 })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
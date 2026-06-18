import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser || !['ADMIN', 'MANAGER'].includes(currentUser.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { name, role } = await request.json()

    if (!name?.trim() || !role) {
      return NextResponse.json({ error: "Ім'я та роль обов'язкові" }, { status: 400 })
    }

    // MANAGER can only invite EMPLOYEE
    if (currentUser.role === 'MANAGER' && role !== 'EMPLOYEE') {
      return NextResponse.json({ error: 'Менеджер може запрошувати лише працівників' }, { status: 403 })
    }

    // ADMIN cannot invite another ADMIN via invite link
    if (role === 'ADMIN') {
      return NextResponse.json({ error: 'Не можна запросити адміністратора' }, { status: 403 })
    }

    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7)

    const invite = await prisma.invite.create({
      data: {
        name: name.trim(),
        role,
        companyId: currentUser.companyId,
        senderId: currentUser.id,
        expiresAt,
      },
    })

    const inviteLink = `${process.env.NEXT_PUBLIC_APP_URL}/register?token=${invite.token}`

    return NextResponse.json({
      message: 'Запрошення створено',
      inviteToken: invite.token,
      inviteLink,
    }, { status: 201 })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
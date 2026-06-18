import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const token = searchParams.get('token')

    if (!token) {
      return NextResponse.json({ error: 'Token required' }, { status: 400 })
    }

    const invite = await prisma.invite.findUnique({
      where: { token },
      include: { company: { select: { name: true } } },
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

    return NextResponse.json({
      name: invite.name,
      role: invite.role,
      companyName: invite.company.name,
    })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
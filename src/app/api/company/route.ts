// app/api/admin/company/route.ts

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'

async function requireAdmin() {
  const user = await getCurrentUser()
  if (!user || user.role !== 'ADMIN') return null
  return user
}

export async function GET() {
  const user = await requireAdmin()
  if (!user) return NextResponse.json({ error: 'Доступ заборонено' }, { status: 403 })

  const company = await prisma.company.findUnique({
    where: { id: user.companyId },
  })

  if (!company) return NextResponse.json({ error: 'Не знайдено' }, { status: 404 })
  return NextResponse.json(company)
}

export async function PATCH(request: Request) {
  const user = await requireAdmin()
  if (!user) return NextResponse.json({ error: 'Доступ заборонено' }, { status: 403 })

  const { name } = await request.json()

  if (!name?.trim()) return NextResponse.json({ error: 'Назва обов\'язкова' }, { status: 400 })

  const company = await prisma.company.update({
    where: { id: user.companyId },
    data: { name: name.trim() },
  })

  return NextResponse.json(company)
}

export async function DELETE() {
  const user = await requireAdmin()
  if (!user) return NextResponse.json({ error: 'Доступ заборонено' }, { status: 403 })

  // Cascade видалить всіх users, teams, files, invites (onDelete: Cascade у схемі)
  await prisma.company.delete({
    where: { id: user.companyId },
  })

  return NextResponse.json({ success: true })
}
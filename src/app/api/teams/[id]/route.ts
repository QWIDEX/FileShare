// app/api/teams/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const currentUser = await getCurrentUser()
  if (!currentUser || !['ADMIN', 'MANAGER'].includes(currentUser.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id: teamId } = await params
  const { name, description } = await req.json()

  if (!name?.trim()) {
    return NextResponse.json({ error: 'Назва не може бути порожньою' }, { status: 400 })
  }

  const team = await prisma.team.findFirst({
    where: { id: teamId, companyId: currentUser.companyId },
  })
  if (!team) return NextResponse.json({ error: 'Team not found' }, { status: 404 })

  const updated = await prisma.team.update({
    where: { id: teamId },
    data: { name: name.trim(), description: description?.trim() ?? null },
  })

  return NextResponse.json(updated)
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const currentUser = await getCurrentUser()
  if (!currentUser || !['ADMIN', 'MANAGER'].includes(currentUser.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id: teamId } = await params

  const team = await prisma.team.findFirst({
    where: { id: teamId, companyId: currentUser.companyId },
  })
  if (!team) return NextResponse.json({ error: 'Team not found' }, { status: 404 })

  await prisma.team.delete({ where: { id: teamId } })

  return NextResponse.json({ ok: true })
}
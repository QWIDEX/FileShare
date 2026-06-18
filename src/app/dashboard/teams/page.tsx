// app/dashboard/teams/page.tsx
import { getCurrentUser } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import TeamsClient from './TeamsClient'

export default async function TeamsPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  // Fetch teams based on role
  let teams
  if (user.role === 'ADMIN') {
    teams = await prisma.team.findMany({
      where: { companyId: user.companyId },
      include: {
        leader: { select: { id: true, name: true, email: true } },
        members: { include: { user: { select: { id: true, name: true, role: true } } } },
        _count: { select: { files: true } },
      },
      orderBy: { name: 'asc' },
    })
  } else if (user.role === 'MANAGER') {
    teams = await prisma.team.findMany({
      where: { companyId: user.companyId, leaderId: user.id },
      include: {
        leader: { select: { id: true, name: true, email: true } },
        members: { include: { user: { select: { id: true, name: true, role: true } } } },
        _count: { select: { files: true } },
      },
      orderBy: { name: 'asc' },
    })
  } else {
    teams = await prisma.team.findMany({
      where: { companyId: user.companyId, members: { some: { userId: user.id } } },
      include: {
        leader: { select: { id: true, name: true, email: true } },
        members: { include: { user: { select: { id: true, name: true, role: true } } } },
        _count: { select: { files: true } },
      },
      orderBy: { name: 'asc' },
    })
  }

  // Для менеджера/адміна: отримуємо користувачів для вибору лідера (тільки ADMIN та MANAGER)
  const companyUsers =
    user.role !== 'EMPLOYEE'
      ? await prisma.user.findMany({
          where: { 
            companyId: user.companyId,
            role: { in: ['ADMIN', 'MANAGER'] }
          },
          select: { id: true, name: true, email: true, role: true },
          orderBy: { name: 'asc' },
        })
      : []

  return (
    <TeamsClient
      currentUser={user}
      teams={teams as any}
      companyUsers={companyUsers}
    />
  )
}

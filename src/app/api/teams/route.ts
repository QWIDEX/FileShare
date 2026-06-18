// app/api/teams/route.ts
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'

export async function GET() {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let teams

    if (currentUser.role === 'ADMIN') {
      teams = await prisma.team.findMany({
        where: { companyId: currentUser.companyId },
        include: {
          leader: { select: { id: true, name: true, email: true } },
          members: {
            include: { user: { select: { id: true, name: true, email: true, role: true } } },
          },
          _count: { select: { files: true } },
        },
      })
    } else if (currentUser.role === 'MANAGER') {
      teams = await prisma.team.findMany({
        where: {
          companyId: currentUser.companyId,
          leaderId: currentUser.id,
        },
        include: {
          leader: { select: { id: true, name: true, email: true } },
          members: {
            include: { user: { select: { id: true, name: true, email: true, role: true } } },
          },
          _count: { select: { files: true } },
        },
      })
    } else {
      teams = await prisma.team.findMany({
        where: {
          companyId: currentUser.companyId,
          members: { some: { userId: currentUser.id } },
        },
        include: {
          leader: { select: { id: true, name: true, email: true } },
          members: {
            include: { user: { select: { id: true, name: true, email: true, role: true } } },
          },
          _count: { select: { files: true } },
        },
      })
    }

    return NextResponse.json(teams)
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser || !['ADMIN', 'MANAGER'].includes(currentUser.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { name, description, leaderId } = await request.json()

    const leader = await prisma.user.findFirst({
      where: { id: leaderId, companyId: currentUser.companyId },
    })

    if (!leader) {
      return NextResponse.json({ error: 'Leader not found' }, { status: 404 })
    }

    // Create team AND add leader as a member in one transaction
    const team = await prisma.$transaction(async (tx) => {
      const created = await tx.team.create({
        data: {
          name,
          description,
          companyId: currentUser.companyId,
          leaderId,
        },
        include: {
          leader: { select: { id: true, name: true, email: true } },
        },
      })

      // Add leader as TeamMember automatically
      await tx.teamMember.create({
        data: {
          teamId: created.id,
          userId: leaderId,
        },
      })

      return created
    })

    return NextResponse.json(team, { status: 201 })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
} 
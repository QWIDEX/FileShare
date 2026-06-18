import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'

export async function GET(request: Request) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const teamId = searchParams.get('teamId')
    const parentFolderId = searchParams.get('parentFolderId') // для отримання підпапок

    if (!teamId) {
      return NextResponse.json({ error: 'teamId is required' }, { status: 400 })
    }

    // Check team access
    const team = await prisma.team.findFirst({
      where: {
        id: teamId,
        companyId: currentUser.companyId,
        ...(currentUser.role === 'EMPLOYEE'
          ? { members: { some: { userId: currentUser.id } } }
          : currentUser.role === 'MANAGER'
          ? { leaderId: currentUser.id }
          : {}),
      },
    })

    if (!team) {
      return NextResponse.json({ error: 'Team not found' }, { status: 404 })
    }

    const folders = await prisma.folder.findMany({
      where: {
        teamId,
        companyId: currentUser.companyId,
        parentFolderId: parentFolderId || null, // якщо parentFolderId не передан, беремо тільки кореневі папки
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        childFolders: { select: { id: true } }, // для знання кількості підпапок
        _count: { select: { files: true } },
      },
      orderBy: { name: 'asc' },
    })

    return NextResponse.json(folders)
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { name, description, teamId, parentFolderId } = await request.json()

    if (!name || !teamId) {
      return NextResponse.json({ error: 'name and teamId are required' }, { status: 400 })
    }

    // Check team access (only admins, managers, and team leaders can create)
    const team = await prisma.team.findFirst({
      where: {
        id: teamId,
        companyId: currentUser.companyId,
        ...(currentUser.role === 'EMPLOYEE' ? { leaderId: currentUser.id } : {}),
      },
    })

    if (!team) {
      return NextResponse.json({ error: 'Team not found or access denied' }, { status: 403 })
    }

    // Якщо передана батьківська папка, перевіримо, що вона належить тому ж teamId
    if (parentFolderId) {
      const parentFolder = await prisma.folder.findFirst({
        where: {
          id: parentFolderId,
          teamId,
          companyId: currentUser.companyId,
        },
      })

      if (!parentFolder) {
        return NextResponse.json({ error: 'Parent folder not found' }, { status: 404 })
      }
    }

    // Check if folder with same name exists in the same parent
    const existing = await prisma.folder.findFirst({
      where: {
        teamId,
        parentFolderId: parentFolderId || null,
        name: name.trim(),
      },
    })

    if (existing) {
      return NextResponse.json({ error: 'Folder with this name already exists' }, { status: 400 })
    }

    const folder = await prisma.folder.create({
      data: {
        name: name.trim(),
        description,
        teamId,
        companyId: currentUser.companyId,
        createdById: currentUser.id,
        parentFolderId: parentFolderId || null,
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        childFolders: { select: { id: true } },
        _count: { select: { files: true } },
      },
    })

    return NextResponse.json(folder, { status: 201 })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

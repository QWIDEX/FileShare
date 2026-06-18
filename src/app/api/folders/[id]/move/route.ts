import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'

// POST /api/folders/[id]/move
// Body: { parentFolderId: string | null }
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { parentFolderId } = await request.json()

    const folder = await prisma.folder.findUnique({
      where: { id },
      include: { team: true },
    })

    if (!folder) {
      return NextResponse.json({ error: 'Folder not found' }, { status: 404 })
    }

    if (folder.companyId !== currentUser.companyId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const canMove =
      currentUser.role === 'ADMIN' ||
      (currentUser.role === 'MANAGER' && folder.team.companyId === currentUser.companyId) ||
      (currentUser.role === 'EMPLOYEE' && folder.team.leaderId === currentUser.id)

    if (!canMove) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Prevent moving a folder into itself or its own descendant
    if (parentFolderId) {
      if (parentFolderId === id) {
        return NextResponse.json({ error: 'Cannot move folder into itself' }, { status: 400 })
      }

      // Check that the target is not a descendant of the folder being moved
      const isDescendant = await checkIsDescendant(id, parentFolderId)
      if (isDescendant) {
        return NextResponse.json(
          { error: 'Cannot move a folder into its own subfolder' },
          { status: 400 }
        )
      }

      // Verify target parent folder belongs to same team
      const targetFolder = await prisma.folder.findFirst({
        where: {
          id: parentFolderId,
          teamId: folder.teamId,
          companyId: currentUser.companyId,
        },
      })

      if (!targetFolder) {
        return NextResponse.json({ error: 'Target folder not found' }, { status: 404 })
      }
    }

    const updated = await prisma.folder.update({
      where: { id },
      data: { parentFolderId: parentFolderId ?? null },
      include: {
        createdBy: { select: { id: true, name: true } },
        _count: { select: { files: true, childFolders: true } },
      },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

// Recursively check if `targetId` is a descendant of `folderId`
async function checkIsDescendant(folderId: string, targetId: string): Promise<boolean> {
  const children = await prisma.folder.findMany({
    where: { parentFolderId: folderId },
    select: { id: true },
  })

  for (const child of children) {
    if (child.id === targetId) return true
    if (await checkIsDescendant(child.id, targetId)) return true
  }

  return false
}
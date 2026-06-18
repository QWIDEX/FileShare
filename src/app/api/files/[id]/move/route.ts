import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'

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

    const { folderId } = await request.json()

    const file = await prisma.file.findUnique({
      where: { id },
      include: {
        teamAccess: { select: { teamId: true } },
      },
    })

    if (!file) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 })
    }

    if (file.companyId !== currentUser.companyId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Check if user can edit the file (owner, admin, or manager)
    if (
      file.uploadedById !== currentUser.id &&
      currentUser.role !== 'ADMIN' &&
      currentUser.role !== 'MANAGER'
    ) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // If folderId is provided, verify it exists and belongs to one of the file's teams
    if (folderId) {
      const folder = await prisma.folder.findUnique({
        where: { id: folderId },
      })

      if (!folder) {
        return NextResponse.json({ error: 'Folder not found' }, { status: 404 })
      }

      if (folder.companyId !== currentUser.companyId) {
        return NextResponse.json({ error: 'Folder access denied' }, { status: 403 })
      }

      // Check if file has access to folder's team
      const hasTeamAccess = file.teamAccess.some((ta) => ta.teamId === folder.teamId)
      if (!hasTeamAccess) {
        return NextResponse.json(
          { error: 'File does not have access to this folder team' },
          { status: 400 }
        )
      }
    }

    const updated = await prisma.file.update({
      where: { id },
      data: {
        folderId: folderId || null,
      },
      include: {
        uploadedBy: { select: { id: true, name: true } },
        _count: { select: { comments: true } },
      },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

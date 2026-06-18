import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const parameters = await params
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { name, description } = await request.json()

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Folder name is required' }, { status: 400 })
    }

    const folder = await prisma.folder.findUnique({
      where: { id: parameters.id },
      include: { team: true },
    })

    if (!folder) {
      return NextResponse.json({ error: 'Folder not found' }, { status: 404 })
    }

    // Check access (only admins, managers, and team leader can rename)
    const canEdit =
      currentUser.role === 'ADMIN' ||
      (currentUser.role === 'MANAGER' && folder.team.leaderId === currentUser.id) ||
      (currentUser.role === 'MANAGER' && folder.team.companyId === currentUser.companyId) ||
      (currentUser.role === 'EMPLOYEE' && folder.team.leaderId === currentUser.id)

    if (!canEdit || folder.companyId !== currentUser.companyId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Check if new name is unique within the team
    if (name.trim() !== folder.name) {
      const existing = await prisma.folder.findFirst({
        where: {
          teamId: folder.teamId,
          name: name.trim(),
          id: { not: parameters.id },
        },
      })

      if (existing) {
        return NextResponse.json({ error: 'Folder with this name already exists' }, { status: 400 })
      }
    }

    const updated = await prisma.folder.update({
      where: { id: parameters.id },
      data: {
        name: name.trim(),
        description: description !== undefined ? description : undefined,
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        _count: { select: { files: true } },
      },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

// Рекурсивная проверка: есть ли файлы в этой папке или любой из её подпапок
async function hasAnyFilesDeep(folderId: string): Promise<boolean> {
  // 1. Проверяем файлы в текущей папке
  const filesCount = await prisma.file.count({
    where: { folderId },
  })
  if (filesCount > 0) return true

  // 2. Ищем все подпапки
  const childFolders = await prisma.folder.findMany({
    where: { parentFolderId: folderId },
    select: { id: true },
  })

  // 3. Рекурсивно проверяем каждую подпапку
  for (const child of childFolders) {
    if (await hasAnyFilesDeep(child.id)) return true
  }

  return false
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  const { id } = await params
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const folder = await prisma.folder.findUnique({
      where: { id },
      include: { team: true }
    })

    if (!folder) return NextResponse.json({ error: 'Folder not found' }, { status: 404 })

    // Проверка прав (как и раньше)
    const canDelete = currentUser.role === 'ADMIN' || folder.team.leaderId === currentUser.id
    if (!canDelete || folder.companyId !== currentUser.companyId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // ГЛУБОКАЯ ПРОВЕРКА на наличие файлов
    const containsFiles = await hasAnyFilesDeep(id)
    if (containsFiles) {
      return NextResponse.json(
        { 
          error: 'Folder is not empty', 
          message: 'Папка (або її підпапки) містить файли. Спочатку видаліть або перемістіть усі файли.' 
        }, 
        { status: 400 }
      )
    }

    // Если файлов нет, удаляем папку. 
    // Т.к. в Prisma в модели Folder стоит onDelete: Cascade для childFolders, 
    // все вложенные пустые папки удалятся автоматически.
    await prisma.folder.delete({
      where: { id },
    })

    return NextResponse.json({ success: true, message: 'Папку видалено' })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'
import { getSignedUrl } from '@/lib/supabase/storage'

export async function GET(request: Request) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const teamId = searchParams.get('teamId')

    let files

    if (currentUser.role === 'ADMIN') {
      files = await prisma.file.findMany({
        where: {
          companyId: currentUser.companyId,
          ...(teamId ? { teamAccess: { some: { teamId } } } : {}),
        },
        include: {
          uploadedBy: { select: { id: true, name: true } },
          folder: { select: { id: true, name: true } },
          teamAccess: { include: { team: { select: { id: true, name: true } } } },
          _count: { select: { comments: true } },
        },
        orderBy: { createdAt: 'desc' },
      })
    } else {
      // Получаем все команды пользователя
      const userTeams = await prisma.teamMember.findMany({
        where: { userId: currentUser.id },
        select: { teamId: true },
      })
      const teamIds = userTeams.map((t) => t.teamId)

      files = await prisma.file.findMany({
        where: {
          companyId: currentUser.companyId,
          // Видит файлы своих команд ИЛИ свои собственные файлы
          OR: [
            { uploadedById: currentUser.id },
            { teamAccess: { some: { teamId: { in: teamIds } } } },
          ],
          // Дополнительный фильтр по конкретной команде если передан
          ...(teamId ? { teamAccess: { some: { teamId } } } : {}),
        },
        include: {
          uploadedBy: { select: { id: true, name: true } },
          folder: { select: { id: true, name: true } },
          teamAccess: { include: { team: { select: { id: true, name: true } } } },
          _count: { select: { comments: true } },
        },
        orderBy: { createdAt: 'desc' },
      })
    }

    // Обновляем signed urls для всех файлов (они истекают)
    const filesWithUrls = await Promise.all(
      files.map(async (file) => {
        if (!file.storagePath) return file

        const signedUrl = await getSignedUrl(file.storagePath)
        console.log(signedUrl)
        return {
          ...file,
          publicUrl: signedUrl,
        }
      })
    )

    return NextResponse.json(filesWithUrls)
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

    const body = await request.json()
    const { name, originalName, mimeType, size, storagePath, description, teamIds, folderId } = body

    // Якщо передана папка, перевіримо, що вона належить компанії
    if (folderId) {
      const folder = await prisma.folder.findFirst({
        where: {
          id: folderId,
          companyId: currentUser.companyId,
        },
      })

      if (!folder) {
        return NextResponse.json({ error: 'Folder not found' }, { status: 404 })
      }
    }

    // 1. Сохраняем файл в БД вместе с FileTeamAccess
    //    (до получения signed url, чтобы политика SELECT сработала)
    const file = await prisma.file.create({
      data: {
        name,
        originalName,
        mimeType,
        size,
        storagePath,
        publicUrl: null, // заполним ниже
        description,
        folderId: folderId || null,
        companyId: currentUser.companyId,
        uploadedById: currentUser.id,
        teamAccess: teamIds?.length
          ? {
              create: teamIds.map((teamId: string) => ({ teamId })),
            }
          : undefined,
      },
      include: {
        uploadedBy: { select: { id: true, name: true } },
        folder: { select: { id: true, name: true } },
        teamAccess: { include: { team: { select: { id: true, name: true } } } },
      },
    })

    // 2. Теперь получаем signed url — FileTeamAccess уже существует,
    //    политика SELECT пропустит запрос
    const signedUrl = await getSignedUrl(storagePath)

    if (signedUrl) {
      await prisma.file.update({
        where: { id: file.id },
        data: { publicUrl: signedUrl },
      })
    }

    return NextResponse.json({ ...file, publicUrl: signedUrl }, { status: 201 })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
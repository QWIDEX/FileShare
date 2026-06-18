import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  try {
    const currentUser = await getCurrentUser()

    if (!currentUser) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const file = await prisma.file.findUnique({
      where: {
        id,
      },
    })

    if (!file) {
      return NextResponse.json(
        { error: 'File not found' },
        { status: 404 }
      )
    }

    if (
      file.uploadedById !== currentUser.id &&
      currentUser.role !== 'ADMIN' &&
      currentUser.role !== 'MANAGER'
    ) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      )
    }

    // Удаляем файл
    await prisma.file.delete({
      where: {
        id: file.id,
      },
    })

    return NextResponse.json({
      success: true,
    })
  } catch (error) {
    console.error(error)

    return NextResponse.json(
      { error: 'Server error' },
      { status: 500 }
    )
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  try {
    const currentUser = await getCurrentUser()

    if (!currentUser) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()

    const file = await prisma.file.findUnique({
      where: {
        id,
      },
    })

    if (!file) {
      return NextResponse.json(
        { error: 'File not found' },
        { status: 404 }
      )
    }

    if (
      file.uploadedById !== currentUser.id &&
      currentUser.role !== 'ADMIN' &&
      currentUser.role !== 'MANAGER'
    ) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      )
    }

    const updated = await prisma.file.update({
      where: {
        id,
      },
      data: {
        description: body.description,
      },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error(error)

    return NextResponse.json(
      { error: 'Server error' },
      { status: 500 }
    )
  }
}
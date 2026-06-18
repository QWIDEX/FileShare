import { getCurrentUser } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect, notFound } from 'next/navigation'
import { formatFileSize, getSignedUrl } from '@/lib/supabase/storage'
import FileUploadZone from '@/components/forms/FileUploadZone'
import TeamFilesClient from './TeamFilesClient'

interface Props {
  params: Promise<{ teamId: string }>
}

export default async function TeamFilesPage({ params }: Props) {
  const user = await getCurrentUser()
  const { teamId } = await params
  if (!user) redirect('/login')

  // Check team access
  const team = await prisma.team.findFirst({
    where: {
      id: teamId,
      companyId: user.companyId,
      ...(user.role === 'EMPLOYEE'
        ? { members: { some: { userId: user.id } } }
        : user.role === 'MANAGER'
        ? { leaderId: user.id }
        : {}),
    },
    include: {
      leader: { select: { name: true } },
      members: { include: { user: { select: { id: true, name: true } } } },
    },
  })

  if (!team) notFound()

  // Fetch folders for this team
  const folders = await prisma.folder.findMany({
    where: {
      teamId,
      companyId: user.companyId,
    },
    select: {
      id: true,
      name: true,
      description: true,
      parentFolderId: true,
      createdAt: true,
      createdBy: { select: { id: true, name: true } },
      _count: { select: { files: true, childFolders: true } },
    },
    orderBy: { name: 'asc' },
  })

  const filesData = await prisma.file.findMany({
    where: {
      companyId: user.companyId,
      teamAccess: { some: { teamId: teamId } },
    },
    include: {
      uploadedBy: { select: { name: true, id: true } },
      folder: { select: { id: true, name: true } },
      _count: { select: { comments: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  // Generate signed URLs for all files
  const files = await Promise.all(
    filesData.map(async (file) => {
      let publicUrl = file.publicUrl
      if (file.storagePath && !publicUrl) {
        publicUrl = await getSignedUrl(file.storagePath)
      } else if (file.storagePath) {
        // Refresh signed URL if it might be expired
        const newUrl = await getSignedUrl(file.storagePath)
        if (newUrl) publicUrl = newUrl
      }
      return {
        ...file,
        publicUrl,
      }
    })
  )

  const canUpload = user.role !== 'EMPLOYEE' || team.members.some((m) => m.user.id === user.id)

  return (
    <TeamFilesClient
      user={user}
      team={team as any}
      files={files as any}
      folders={folders as any}
      canUpload={canUpload}
    />
  )
}

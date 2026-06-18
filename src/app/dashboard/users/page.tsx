import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import UsersPanel from './UsersPanel'

export default async function UsersPage() {
  const user = await getCurrentUser()
  if (!user || !['ADMIN', "MANAGER"].includes(user.role)) redirect('/dashboard')

  const users = await prisma.user.findMany({
    where: { companyId: user.companyId },
    orderBy: { name: 'asc' },
  })

  return <UsersPanel currentUser={user} users={users} />
}

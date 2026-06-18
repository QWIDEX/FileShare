import { createReadOnlyAuthClient } from '@/lib/supabase/authServer'
import { prisma } from '@/lib/prisma'
import type { User } from '@/types'

export async function getCurrentUser(): Promise<User | null> {
  try {
    const supabase = await createReadOnlyAuthClient()
    const { data: { user: authUser } } = await supabase.auth.getUser()

    if (!authUser) return null

    const user = await prisma.user.findUnique({
      where: { email: authUser.email! },
      include: { company: true },
    })

    return user as User | null
  } catch {
    return null
  }
}

export async function requireAuth() {
  const user = await getCurrentUser()
  if (!user) throw new Error('Unauthorized')
  return user
}

export async function requireRole(allowedRoles: string[]) {
  const user = await requireAuth()
  if (!allowedRoles.includes(user.role)) {
    throw new Error('Forbidden')
  }
  return user
}

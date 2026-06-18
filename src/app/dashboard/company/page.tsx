// app/(dashboard)/settings/company/page.tsx

import { getCurrentUser } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import CompanySettingsForm from "./CompanySettingsForm"

export default async function CompanySettingsPage() {
  const user = await getCurrentUser()

  if (!user || user.role !== 'ADMIN') redirect('/dashboard')

  const company = await prisma.company.findUnique({
    where: { id: user.companyId },
  })

  if (!company) redirect('/dashboard')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Налаштування компанії</h1>
        <p className="text-sm text-gray-500 mt-1">Основна інформація про вашу організацію</p>
      </div>
      <CompanySettingsForm company={company} />
    </div>
  )
}
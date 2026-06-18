import { getCurrentUser } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { formatFileSize } from '@/lib/supabase/storage'

export default async function DashboardPage() {
  const user = await getCurrentUser()
  
  if (!user) {
    return null
  }

  const [totalUsers, totalTeams, totalFiles] = await Promise.all([
    prisma.user.count({ where: { companyId: user.companyId } }),
    prisma.team.count({ where: { companyId: user.companyId } }),
    prisma.file.count({ where: { companyId: user.companyId } }),
  ])

  // Отримати файли відповідно до доступу користувача
  let recentFiles

  if (user.role === 'ADMIN') {
    // Адміністратор бачить всі файли компанії
    recentFiles = await prisma.file.findMany({
      where: { companyId: user.companyId },
      include: { uploadedBy: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 5,
    })
  } else {
    // Звичайний користувач бачить тільки файли своїх команд та власні файли
    const userTeams = await prisma.teamMember.findMany({
      where: { userId: user.id },
      select: { teamId: true },
    })
    const teamIds = userTeams.map((t) => t.teamId)

    recentFiles = await prisma.file.findMany({
      where: {
        companyId: user.companyId,
        OR: [
          { uploadedById: user.id },
          { teamAccess: { some: { teamId: { in: teamIds } } } },
        ],
      },
      include: { uploadedBy: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 5,
    })
  }

  const stats = [
    { label: 'Всього користувачів', value: totalUsers, color: 'blue' },
    { label: 'Команд', value: totalTeams, color: 'green' },
    { label: 'Файлів', value: totalFiles, color: 'purple' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Огляд</h1>
        <p className="text-gray-600 mt-1">{user.company?.name}</p>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {stats.map((stat) => (
          <div key={stat.label} className="card">
            <p className="text-sm text-gray-600">{stat.label}</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Останні файли</h2>
        {recentFiles.length === 0 ? (
          <p className="text-gray-500 text-sm">Файли ще не завантажені</p>
        ) : (
          <div className="space-y-3">
            {recentFiles.map((file) => (
              <div key={file.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center">
                    <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{file.originalName}</p>
                    <p className="text-xs text-gray-500">{file.uploadedBy.name} • {formatFileSize(file.size)}</p>
                  </div>
                </div>
                <span className="text-xs text-gray-400">
                  {new Date(file.createdAt).toLocaleDateString('uk-UA')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

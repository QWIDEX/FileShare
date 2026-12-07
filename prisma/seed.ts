import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  // Create demo company
  const company = await prisma.company.create({
    data: {
      name: 'Demo Company',
      slug: 'demo-company-' + Date.now(),
    },
  })

  // Create admin user (also create in Supabase Auth manually)
  const admin = await prisma.user.create({
    data: {
      email: 'admin@demo.com',
      name: 'Адмін Демо',
      role: 'ADMIN',
      companyId: company.id,
    },
  })

  const manager = await prisma.user.create({
    data: {
      email: 'manager@demo.com',
      name: 'Менеджер Демо',
      role: 'MANAGER',
      companyId: company.id,
    },
  })

  const employee = await prisma.user.create({
    data: {
      email: 'employee@demo.com',
      name: 'Працівник Демо',
      role: 'EMPLOYEE',
      companyId: company.id,
    },
  })

  const team = await prisma.team.create({
    data: {
      name: 'Команда розробки',
      description: 'Основна команда розробників',
      companyId: company.id,
      leaderId: manager.id,
    },
  })

  await prisma.teamMember.createMany({
    data: [
      { teamId: team.id, userId: manager.id },
      { teamId: team.id, userId: employee.id },
    ],
  })

}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())

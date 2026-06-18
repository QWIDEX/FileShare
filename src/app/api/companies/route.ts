import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function POST(request: Request) {
  try {
    const { companyName, name, email, id } = await request.json()

    if (!companyName || !name || !email) {
      return NextResponse.json({ error: 'Всі поля обов\'язкові' }, { status: 400 })
    }

    const slug = companyName
      .toLowerCase()
      .replace(/[^a-zа-яіїєґ0-9\s]/gi, '')
      .replace(/\s+/g, '-')
      .substring(0, 50) + '-' + Date.now()

    const result = await prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: { name: companyName, slug },
      })

      const user = await tx.user.create({
        data: {
          id: id,
          email,
          name,
          role: 'ADMIN',
          companyId: company.id,
        },
      })

      return { company, user }
    })

    return NextResponse.json(result, { status: 201 })
  } catch (error) {
    console.error('Company creation error:', error)
    return NextResponse.json({ error: 'Помилка створення компанії' }, { status: 500 })
  }
}

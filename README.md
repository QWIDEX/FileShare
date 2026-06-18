# FileShare — Дипломна робота

Файлообмінна система для малого та середнього бізнесу на базі Next.js, Supabase та Prisma.

## Стек технологій

- **Frontend:** Next.js 14 (App Router), TypeScript, Tailwind CSS
- **Backend:** Next.js API Routes
- **База даних:** PostgreSQL (через Supabase)
- **ORM:** Prisma
- **Автентифікація:** Supabase Auth
- **Файлове сховище:** Supabase Storage
- **Хостинг:** Vercel (фронтенд) + Supabase (БД + сховище)

## Ролі користувачів

| Роль | Можливості |
|------|------------|
| **ADMIN** | Управління всіма користувачами, командами, файлами компанії |
| **MANAGER** | Створення команд, призначення лідерів, запрошення працівників |
| **EMPLOYEE** | Перегляд і завантаження файлів своїх команд |

## Запуск проекту

### 1. Встановити залежності
```bash
npm install
```

### 2. Налаштувати Supabase

1. Зареєструйтесь на [supabase.com](https://supabase.com)
2. Створіть новий проект
3. У Settings → API скопіюйте URL та Anon Key
4. У Settings → Database скопіюйте Connection strings

### 3. Налаштувати змінні середовища
```bash
cp .env.example .env.local
# Заповніть всі значення у .env.local
```

### 4. Налаштувати Supabase Storage

У Supabase Dashboard → Storage:
1. Створити bucket `company-files`
2. Зробити його публічним (або налаштувати RLS)

### 5. Застосувати схему БД
```bash
npm run db:push
```

### 6. Запустити
```bash
npm run dev
```

Відкрийте [http://localhost:3000](http://localhost:3000)

## Розгортання у хмарі

### Vercel (фронтенд)
```bash
npm install -g vercel
vercel deploy
```
Додайте всі змінні з `.env.local` у Vercel Dashboard → Settings → Environment Variables.

### Supabase (БД + сховище) вже в хмарі
Після підключення до Supabase — БД і сховище автоматично в хмарі.

## Структура проекту

```
src/
├── app/
│   ├── (auth)/           # Публічні сторінки: login, register
│   ├── (dashboard)/      # Захищені сторінки дашборду
│   │   ├── admin/        # Панель адміністратора
│   │   ├── manager/      # Панель менеджера
│   │   ├── files/        # Файли
│   │   └── teams/        # Команди
│   └── api/              # API endpoints
├── components/
│   ├── layout/           # Sidebar, Header
│   └── forms/            # FileUploadZone
├── lib/
│   ├── supabase/         # Клієнти Supabase
│   ├── auth.ts           # Утиліти автентифікації
│   ├── prisma.ts         # Prisma singleton
│   └── validations.ts    # Zod схеми
└── types/                # TypeScript типи
```

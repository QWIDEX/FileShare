# FileShare

A multitenant SaaS file-sharing system for small and medium businesses. Each company has a workspace with role-based access, teams, folders, and file storage.

Built as a diploma project (2026).

## Features

- Company registration and sign-in with Supabase Auth
- Invitation links with a predefined role and a seven-day expiry
- Admin, Manager, and Employee roles
- Team creation, team leaders, and team membership
- Nested folders and team files
- Drag-and-drop file uploads; the upload UI limits each file to 100 MB
- File downloads through signed Supabase Storage URLs, file deletion and moving, and file comments
- Dashboard statistics, company settings, user profiles, and password changes
- Zod and React Hook Form are used for form validation

The upload UI's 100 MB limit is client-side. The file API route does not validate the uploaded file's size or MIME type on the server.

## Roles

| Role | Permissions in the application |
|---|---|
| **Admin** | View and manage company users, teams, and files; edit company settings |
| **Manager** | Create teams and invite employees; the team creation UI assigns the manager as leader |
| **Employee** | View their teams and upload files to teams they belong to |

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 App Router (`^15.3.1` in `package.json`; lockfile resolves 15.5.18), React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Backend | Next.js Route Handlers in `src/app/api` |
| Database | PostgreSQL with Prisma ORM 6 |
| Auth | Supabase Auth |
| File storage | Supabase Storage |
| Validation | Zod, React Hook Form |
| Hosting | Vercel (app), Supabase (database and storage) |

## Architecture notes

- **Single Next.js app.** The UI and server logic live in one project. Dashboard data queries use Prisma; API reads and mutations use Route Handlers under `src/app/api`.
- **Tenant data.** The User, Team, Folder, File, and Invite models include `companyId`; membership, file-access, and comment records link to parent IDs. The team detail page filters teams, folders, and files by company, and checks employee membership and manager leadership before returning a team.
- **File storage.** Uploads use the `company-files` bucket and paths under `{companyId}/{teamId}/{userId}/{timestamp}.{extension}`. Downloads use signed URLs created from `storagePath` with a one-hour expiry.
- **Data model.** The Prisma schema defines nine models: Company, User, Team, TeamMember, Folder, File, FileTeamAccess, Comment, and Invite. Cascading deletes are configured for company-owned records, team memberships, folder hierarchies, file-team access, and comments.

## Getting started

### Prerequisites

- Node.js 20+
- A [Supabase](https://supabase.com/) project with a PostgreSQL database

### Setup

```bash
git clone https://github.com/QWIDEX/FileShare.git
cd FileShare
npm install
```

1. **Supabase.** Create a project. Copy the project URL and anon key from *Settings → API*, and the database connection strings from *Settings → Database*.
2. **Environment variables.** Copy `.env.example` to `.env` and fill in the values:

   ```bash
   cp .env.example .env
   ```

   | Variable | Description |
   |---|---|
   | `DATABASE_URL` | PostgreSQL connection string used by Prisma |
   | `DIRECT_URL` | Direct PostgreSQL connection string configured for Prisma |
   | `NEXT_PUBLIC_APP_URL` | Public app URL used to construct invitation links, e.g. `http://localhost:3000` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key used by the client |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
   | `SUPABASE_SERVICE_ROLE_KEY` | Server-side Supabase service role key; keep secret |

3. **Storage.** Create a bucket named `company-files`.
4. **Database schema.**

   ```bash
   npm run db:push
   ```

5. **Optional demo data.**

   ```bash
   npm run db:seed
   ```

   The seed script creates a demo company, three Prisma user records (Admin, Manager, Employee), one team, and memberships for the Manager and Employee. It does not create Supabase Auth accounts; create matching Auth users separately before signing in. The script is not idempotent.
6. **Run the app.**

   ```bash
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000).

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run db:push` | Push the Prisma schema to the database |
| `npm run db:migrate` | Create and apply a Prisma migration |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:seed` | Seed demo database records |

## Project structure

```text
src/
├── app/          # App Router pages and API route handlers
├── components/   # Shared UI components
├── lib/          # Auth, Prisma, Supabase, and utility modules
├── middleware.ts
└── types/        # Shared TypeScript types
```

## Deployment

1. Push the repository to GitHub and import it into [Vercel](https://vercel.com/).
2. Configure the environment variables above in Vercel. Set `NEXT_PUBLIC_APP_URL` to the deployed app URL.
3. Deploy. The database and file storage must be provisioned and configured in Supabase.

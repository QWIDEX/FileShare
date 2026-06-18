import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const pathname = request.nextUrl.pathname

  // Skip auth check for public routes and static files
  if (
    pathname === '/' ||
    pathname.startsWith('/api/invites/') ||
    pathname === '/login' ||
    pathname === '/register' ||
    pathname.startsWith('/_next/') ||
    pathname.includes('.')
  ) {
    return supabaseResponse
  }

  try {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll()
          },

          setAll(cookiesToSet) {
            supabaseResponse = NextResponse.next({
              request,
            })

            cookiesToSet.forEach(({ name, value, options }) => {
              supabaseResponse.cookies.set(name, value, options)
            })
          },
        },
      }
    )

    const {
      data: { user },
    } = await supabase.auth.getUser()

    // Protected routes - require authentication
    if (pathname.startsWith('/dashboard') || pathname.startsWith('/api')) {
      if (!user) {
        return NextResponse.redirect(
          new URL(`/login?redirectTo=${pathname}`, request.url)
        )
      }
    }
  } catch (error) {
    console.error('Middleware auth check error:', error)
    // If auth fails for protected routes, redirect to login
    if (pathname.startsWith('/dashboard')) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
  }

  return supabaseResponse
}

export const config = {
  // Применяем middleware только к защищенным маршрутам
  matcher: [
    '/dashboard/:path*',
    '/api/:path*',
  ],
}
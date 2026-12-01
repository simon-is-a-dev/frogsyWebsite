import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
    let response = NextResponse.next({
        request: {
            headers: request.headers,
        },
    })

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                get(name: string) {
                    return request.cookies.get(name)?.value
                },
                set(name: string, value: string, options: CookieOptions) {
                    request.cookies.set({
                        name,
                        value,
                        ...options,
                    })
                    response = NextResponse.next({
                        request: {
                            headers: request.headers,
                        },
                    })
                    response.cookies.set({
                        name,
                        value,
                        ...options,
                    })
                },
                remove(name: string, options: CookieOptions) {
                    request.cookies.set({
                        name,
                        value: '',
                        ...options,
                    })
                    response = NextResponse.next({
                        request: {
                            headers: request.headers,
                        },
                    })
                    response.cookies.set({
                        name,
                        value: '',
                        ...options,
                    })
                },
            },
        }
    )

    const { data: { user } } = await supabase.auth.getUser()

    const protectedRoutes = [
        '/main',
        '/calendar',
        '/trends',
        '/settings',
        '/report',
        '/diagnoses',
        '/treatment',
        '/weight',
        '/complete-profile',
    ]
    const isProtectedRoute = protectedRoutes.some(route =>
        request.nextUrl.pathname === route || request.nextUrl.pathname.startsWith(`${route}/`)
    )

    const isAuthRoute = request.nextUrl.pathname === '/login'
    const isProfileRoute = request.nextUrl.pathname === '/complete-profile'
    const respond = (result: NextResponse) => {
        response.cookies.getAll().forEach(cookie => result.cookies.set(cookie))
        return result
    }

    if (isProtectedRoute && !user) {
        return respond(NextResponse.redirect(new URL('/login', request.url)))
    }

    if (user && (isProtectedRoute || isAuthRoute)) {
        const { data: profile, error } = await supabase
            .from('profiles')
            .select('date_of_birth, gender_identity')
            .eq('user_id', user.id)
            .maybeSingle()

        if (error) {
            return respond(new NextResponse(
                'Unable to verify your profile. Please confirm the profile migration is applied and try again.',
                { status: 503 }
            ))
        }

        const profileComplete =
            Boolean(profile?.date_of_birth) &&
            Boolean(profile?.gender_identity?.trim())

        if (!profileComplete && !isProfileRoute) {
            return respond(NextResponse.redirect(new URL('/complete-profile', request.url)))
        }

        if (profileComplete && isProfileRoute) {
            return respond(NextResponse.redirect(new URL('/main', request.url)))
        }

        if (isAuthRoute) {
            return respond(NextResponse.redirect(new URL('/main', request.url)))
        }
    }

    return response
}

export const config = {
    matcher: [
        '/main/:path*',
        '/calendar/:path*',
        '/trends/:path*',
        '/settings/:path*',
        '/report/:path*',
        '/diagnoses/:path*',
        '/treatment/:path*',
        '/weight/:path*',
        '/complete-profile/:path*',
        '/login',
    ],
}

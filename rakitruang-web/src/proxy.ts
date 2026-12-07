import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Pengecekan awal untuk /admin: perbarui sesi Supabase & arahkan ke
 * /admin/login bila belum login. Otorisasi sesungguhnya (cek tabel admins)
 * ada di requireAdmin() (lib/auth.ts). Halaman publik tidak disentuh.
 */
export async function proxy(request: NextRequest) {
  const isDevBypass = process.env.NODE_ENV === "development" && !!process.env.DEV_AUTH_BYPASS_EMAIL;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/(rest\/v1\/?)?$/, "").replace(/\/+$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (isDevBypass || !url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;
  if (!data?.claims && path !== "/admin/login") {
    const to = request.nextUrl.clone();
    to.pathname = "/admin/login";
    to.search = "";
    return NextResponse.redirect(to);
  }
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = { matcher: ["/admin/:path*"] };

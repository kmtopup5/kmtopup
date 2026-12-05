import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSessionUser, SESSION_COOKIE_NAME } from "@/lib/serverAuth";
import { getServerCmsStatus } from "@/lib/serverGithub";

export async function GET() {
  const store = await cookies();
  const hadCookie = Boolean(store.get(SESSION_COOKIE_NAME)?.value);
  const user = await getSessionUser({ bypassCache: true });

  if (!user) {
    const response = NextResponse.json({
      authenticated: false,
      user: null,
      cmsStatus: null,
      kicked: hadCookie,
    });
    if (hadCookie) {
      response.cookies.delete(SESSION_COOKIE_NAME);
    }
    return response;
  }

  return NextResponse.json({
    authenticated: true,
    user,
    cmsStatus: getServerCmsStatus(),
    kicked: false,
  });
}

import { NextResponse, type NextRequest } from "next/server";
import { getInternalApiOrigin } from "./lib/api/internal-origin";

export const config = { matcher: "/api/:path*" };

export function proxy(request: NextRequest) {
  // Configured destinations use the static rewrite in next.config.ts.
  if (process.env.NODE_ENV !== "development" || process.env.API_INTERNAL_URL) return NextResponse.next();
  try {
    const destination = new URL(getInternalApiOrigin());
    destination.pathname = request.nextUrl.pathname;
    destination.search = request.nextUrl.search;
    return NextResponse.rewrite(destination);
  } catch {
    return NextResponse.json({ code: "API_UNAVAILABLE", message: "La API local no está disponible." }, { status: 503 });
  }
}

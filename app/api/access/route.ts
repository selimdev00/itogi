import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  session,
  matches,
  SESSION_SECONDS,
} from "@/lib/access";

export function POST(req: Request) {
  const token = session();
  const key = req.headers.get("authorization");
  if (
    !token ||
    !key ||
    !matches(key, "Bearer " + process.env.ITOGI_ACCESS_KEY)
  ) {
    return new Response(null, { status: 401 });
  }
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
  return response;
}

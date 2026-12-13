import { NextResponse } from "next/server";
import { google } from "googleapis";

export const dynamic = "force-dynamic";

/** One-time setup: refresh token nikaalne ke liye. Sirf ENABLE_SETUP=true par chalta hai (local). */
export async function GET(req: Request) {
  if (process.env.ENABLE_SETUP !== "true") return new NextResponse("Not found", { status: 404 });
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) {
    return new NextResponse("Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local first.", { status: 500 });
  }
  const redirect = `${new URL(req.url).origin}/api/auth/callback`;
  const client = new google.auth.OAuth2(id, secret, redirect);
  const url = client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  return NextResponse.redirect(url);
}

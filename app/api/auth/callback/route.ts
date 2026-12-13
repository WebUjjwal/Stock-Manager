import { google } from "googleapis";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const page = (body: string, status = 200) =>
  new Response(
    `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui;max-width:640px;margin:2rem auto;padding:0 1rem">${body}</body>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );

export async function GET(req: Request) {
  if (process.env.ENABLE_SETUP !== "true") return new Response("Not found", { status: 404 });
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const err = url.searchParams.get("error");
  if (err || !code) return page(`<h2>Authorization failed</h2><p>${esc(err ?? "No code received")}</p>`, 400);

  try {
    const client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      `${url.origin}/api/auth/callback`
    );
    const { tokens } = await client.getToken(code);
    if (!tokens.refresh_token) {
      return page(
        "<h2>Refresh token nahi mila</h2><p>Google account ki permissions (myaccount.google.com/permissions) me app ko remove karo aur <a href='/api/auth/google'>dobara try karo</a>.</p>",
        400
      );
    }
    return page(
      `<h2>Done ✅</h2><p>Ye value Vercel me <b>GOOGLE_REFRESH_TOKEN</b> ke naam se daalo (aur .env.local me bhi):</p>
       <textarea readonly rows="5" style="width:100%;font-family:monospace">${esc(tokens.refresh_token)}</textarea>
       <p style="color:#a00">Ise kisi ko share mat karo. Kaam hone ke baad .env.local se ENABLE_SETUP hata do.</p>`
    );
  } catch (e) {
    return page(`<h2>Error</h2><p>${esc(e instanceof Error ? e.message : "Token exchange failed")}</p>`, 500);
  }
}

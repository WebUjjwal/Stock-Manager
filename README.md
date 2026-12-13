# Stock App (Virtual Hold Orders)

Next.js 14 (App Router) + TypeScript + Tailwind + Google Sheets (OAuth 2.0). Vercel par deploy hota hai.

## Setup (ek baar)
1. **Google Cloud Console** -> project -> *APIs & Services -> Library* -> **Google Sheets API** -> Enable.
2. **OAuth consent screen / Audience** -> app ko **Publish (In production)** karo. (Testing me token 7 din me expire hota hai, aur sirf Test users login kar sakte hain.)
3. **Credentials -> OAuth client ID** ki JSON se `client_id` aur `client_secret` lo.
   - Client type "Web application" ho to *Authorized redirect URIs* me `http://localhost:3000/api/auth/callback` add karo.
4. `.env.example` ko **`.env.local`** naam se copy karo, `GOOGLE_CLIENT_ID` aur `GOOGLE_CLIENT_SECRET` bharo. Format: `KEY=value`, na quotes, na `;`, na spaces.
5. Terminal: `npm install` -> `npm run dev`
6. Browser: `http://localhost:3000/api/auth/google` -> sheet wale account se login -> Allow
   (warning par *Advanced -> Go to app*). Jo **refresh token** dikhe use `.env.local` me `GOOGLE_REFRESH_TOKEN=` ke aage paste karo. Server restart karo.
7. `.env.local` me `STOCK_TAB=` ke aage apni stock sheet ke tab ka naam likho (exactly waisa jaisa sheet ke neeche dikhta hai).
8. Browser: `http://localhost:3000/api/setup-sheet` -> sirf **Orders** tab (headers ke saath) banta hai. Tumhari stock sheet ko ye chhoota nahi.
9. `http://localhost:3000` kholo.

## Stock sheet format (jaisa tumhari sheet hai)
Row 1 headers: `Article Name | Colour | Price | ... | Size 6*9 | Size 7*10 | ... | Total Pairs | ...`
- Har row = ek article + colour. Blank rows chalti hain.
- `Size ...` se shuru hone wale saare columns size maane jate hain. Naya size add karna ho to naya `Size 12*14` column banao.
- Optional: `Image URL` naam ka column add karo to card par photo dikhegi.
- Booking flow: article -> size -> colour -> pairs.
- Dispatch par us size ke cell se pairs ghatte hain. `Total Pairs` agar formula hai to wo khud update hota hai, plain number ho to app usse bhi ghatati hai.

## Vercel deploy
Project GitHub par push karo -> Vercel me import -> Environment Variables:
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GOOGLE_SHEET_ID`, `STOCK_TAB`, optional `MANAGER_PIN`.
**`ENABLE_SETUP` Vercel me mat daalo.** Phir Deploy / Redeploy.

## Logic
- `available (article+colour+size) = sheet me stock - sum(ACTIVE orders)`
- Book: ACTIVE row append (server par availability dobara check). Physical stock nahi ghatta.
- Cancel: CANCELLED, stock wapas available.
- Dispatch: ek hi API call me `Physical_Stock` ghatta hai aur status DISPATCHED hota hai (MANAGER_PIN set ho to PIN lagta hai).
- UI har 30 sec me refresh hoti hai.

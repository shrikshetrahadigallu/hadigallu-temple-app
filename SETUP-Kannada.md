# ಹಾದಿಗಲ್ಲು Temple App — ಸೆಟಪ್ (ಹಂತ 1)

ಈ ಪ್ಯಾಕೇಜ್‌ನಲ್ಲಿ ಮೂರು ಭಾಗಗಳಿವೆ:

- `schema.sql` — Supabase ಡೇಟಾಬೇಸ್ (ಒಮ್ಮೆ ಮಾತ್ರ Run ಮಾಡಬೇಕು)
- `site/` — Cloudflare ಗೆ upload ಮಾಡುವ app
- `source/` — app ನ code (ಮುಂದಿನ ಬದಲಾವಣೆಗಳಿಗೆ; upload ಬೇಡ)

## A. Supabase (ದೇವಸ್ಥಾನದ account)

1. https://supabase.com ನಲ್ಲಿ **shrikshetrahadigallu@gmail.com** ನಿಂದ Sign up ಮಾಡಿ.
2. **New project**:
   - Name: `hadigallu-temple`
   - Database password: ಬಲವಾದದ್ದು ಕೊಡಿ, ಎಲ್ಲಾದರೂ ಬರೆದಿಡಿ.
   - Region: **South Asia (Mumbai)**.
3. Project ತಯಾರಾದ ಮೇಲೆ ಎಡಗಡೆ **SQL Editor** → **New query** ತೆರೆಯಿರಿ. `schema.sql` ಫೈಲ್ ಅನ್ನು Notepad ನಲ್ಲಿ ತೆರೆದು, ಪೂರ್ತಿ copy ಮಾಡಿ ಅಲ್ಲಿ paste ಮಾಡಿ, **Run** ಒತ್ತಿ. "Success" ಬರಬೇಕು.
4. **Authentication → Users → Add user → Create new user**:
   - ನಿಮ್ಮ ಇಮೇಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ಹಾಕಿ, **Auto Confirm User** ✓ ಮಾಡಿ.
   - **ಮೊದಲು ಸೇರಿಸಿದವರೇ admin ಆಗುತ್ತಾರೆ.** ಹಾಗಾಗಿ ಮೊದಲು ನಿಮ್ಮನ್ನೇ ಸೇರಿಸಿ.
5. **Authentication → Sign In / Providers** ನಲ್ಲಿ **"Allow new users to sign up"** ಅನ್ನು OFF ಮಾಡಿ. ಹೀಗೆ ಮಾಡಿದರೆ ಅಪರಿಚಿತರು ಖಾತೆ ಮಾಡಲು ಆಗುವುದಿಲ್ಲ.
6. **Project Settings → API Keys** (ಅಥವಾ ಮೇಲಿನ **Connect** ಬಟನ್) ನಲ್ಲಿ ಎರಡು ಮೌಲ್ಯಗಳನ್ನು copy ಮಾಡಿ:
   - **Project URL** — `https://....supabase.co`
   - **Publishable key** (`sb_publishable_...`) ಅಥವಾ **anon public** key.
   - ⚠️ `service_role` / `secret` key ಎಂದೂ ಬಳಸಬೇಡಿ, ಯಾರಿಗೂ ಕೊಡಬೇಡಿ.

## B. config.js ತುಂಬಿಸಿ

`site/config.js` ಅನ್ನು Notepad ನಲ್ಲಿ ತೆರೆಯಿರಿ:

- `PASTE_PROJECT_URL_HERE` ಜಾಗದಲ್ಲಿ Project URL ಹಾಕಿ.
- `PASTE_ANON_PUBLIC_KEY_HERE` ಜಾಗದಲ್ಲಿ key ಹಾಕಿ.
- ಉದ್ಧರಣ ಚಿಹ್ನೆ `" "` ಗಳನ್ನು ಹಾಗೆಯೇ ಬಿಡಿ. ನಂತರ Save ಮಾಡಿ.

(ಬೇಕಾದರೆ ಈ ಎರಡು ಮೌಲ್ಯಗಳನ್ನು Claude ಗೆ ಕಳುಹಿಸಿ — publishable key ಸಾರ್ವಜನಿಕವಾಗಿರಬಹುದಾದ key, ತೊಂದರೆ ಇಲ್ಲ. Claude ತುಂಬಿಸಿದ zip ಕೊಡುತ್ತದೆ.)

## C. Cloudflare Pages ಗೆ upload

1. https://dash.cloudflare.com ನಲ್ಲಿ ಅದೇ ದೇವಸ್ಥಾನದ gmail ನಿಂದ Sign up ಮಾಡಿ.
2. **Workers & Pages → Create → Pages → Upload assets** ತೆರೆಯಿರಿ.
3. Project name ಆಗಿ `hadigallu-seva` ಹಾಕಿ. ಆಗ app ನ address `hadigallu-seva.pages.dev` ಆಗುತ್ತದೆ.
4. **`site` ಫೋಲ್ಡರ್‌ನ ಒಳಗಿನ ಎಲ್ಲ ಫೈಲ್‌ಗಳನ್ನು** (index.html, config.js, _redirects, assets) drag ಮಾಡಿ, ನಂತರ **Deploy** ಒತ್ತಿ.
5. ತೆರೆದು ನೋಡಿ:
   - `https://hadigallu-seva.pages.dev` → ಭಕ್ತರ ಬುಕಿಂಗ್ ಪುಟ.
   - `https://hadigallu-seva.pages.dev/office` → ಕಚೇರಿ login.

## D. ನಿಮ್ಮ domain (seva.shrikshetrahadigallu.com)

1. Cloudflare → ನಿಮ್ಮ Pages project → **Custom domains → Set up a custom domain** ತೆರೆಯಿರಿ. `seva.shrikshetrahadigallu.com` ಹಾಕಿ.
2. Hostinger → Domains → shrikshetrahadigallu.com → **DNS / Nameservers** ತೆರೆಯಿರಿ. ಅಲ್ಲಿ ಹೊಸ ದಾಖಲೆ ಸೇರಿಸಿ:
   - Type: **CNAME**
   - Name: **seva**
   - Target: **hadigallu-seva.pages.dev**
3. 10–30 ನಿಮಿಷದಲ್ಲಿ Cloudflare ನಲ್ಲಿ "Active" ಆಗುತ್ತದೆ. ಈಗಿರುವ website ಗೆ ಇದರಿಂದ ಏನೂ ಆಗುವುದಿಲ್ಲ.
4. Supabase → **Authentication → URL Configuration → Site URL** ನಲ್ಲಿ `https://seva.shrikshetrahadigallu.com` ಹಾಕಿ.

## E. ಮೊದಲ ಬಾರಿ app ನಲ್ಲಿ

1. `/office` ನಲ್ಲಿ login ಆಗಿ **ಸೆಟ್ಟಿಂಗ್ಸ್** ತೆರೆಯಿರಿ.
2. ಸಂಕ್ರಮಣ ದಿನಾಂಕಗಳನ್ನು ಪಂಚಾಂಗದೊಂದಿಗೆ ಹೋಲಿಸಿ ನೋಡಿ, ತಪ್ಪಿದ್ದರೆ ಸರಿಪಡಿಸಿ.
3. ಸೇವೆಗಳ ಬೆಲೆಗಳನ್ನು ನೋಡಿ, ಬೇಕಾದರೆ ಬದಲಿಸಿ.
4. ಹಳೆಯ ರಸೀದಿ ಪುಸ್ತಕದಿಂದ ಮುಂದುವರಿಸಬೇಕಾದರೆ "ಮುಂದಿನ ರಸೀದಿ ಸಂಖ್ಯೆ" ಹಾಕಿ.
5. ಕಚೇರಿ ಸಿಬ್ಬಂದಿಗೆ ಖಾತೆ ಕೊಡಲು: ಹಂತ A-4 ರಂತೆಯೇ Supabase ನಲ್ಲಿ ಸೇರಿಸಿ. ನಂತರ ಸೆಟ್ಟಿಂಗ್ಸ್ → ಸಿಬ್ಬಂದಿ ಖಾತೆಗಳು ನಲ್ಲಿ **ಚಾಲೂ** ✓ ಮಾಡಿ.
6. ಒಂದು test ಬುಕಿಂಗ್ ಮಾಡಿ, ರಸೀದಿ ನೀಡಿ, ಪ್ರಿಂಟ್ ನೋಡಿ. ಆ test ಬುಕಿಂಗ್ ಅನ್ನು **ರದ್ದು** ಮಾಡಿ.

## ಸುರಕ್ಷತೆ — ಈಗಾಗಲೇ ಮಾಡಿರುವುದು

- **ಭಕ್ತರು:** ಹೊಸ ಬುಕಿಂಗ್ ಸೇರಿಸಬಹುದು ಮಾತ್ರ. ಬೇರೆಯವರ ವಿವರ ನೋಡಲು ಆಗುವುದಿಲ್ಲ.
- **ಹೊಸ ಖಾತೆಗಳು:** admin "ಚಾಲೂ" ಮಾಡುವವರೆಗೆ ಏನೂ ನೋಡಲು ಆಗುವುದಿಲ್ಲ.
- **ಬೆಲೆ:** ಮೊತ್ತವನ್ನು ಡೇಟಾಬೇಸ್ ತಾನೇ ಲೆಕ್ಕ ಹಾಕುತ್ತದೆ. ಯಾರೂ ಕಡಿಮೆ ಬೆಲೆ ಕಳುಹಿಸಲು ಆಗುವುದಿಲ್ಲ.
- **ರಸೀದಿ:** ಸಂಖ್ಯೆ ಮತ್ತು ಮೊತ್ತವನ್ನು ತಿದ್ದಲು ಆಗುವುದಿಲ್ಲ. ಏನನ್ನೂ ಅಳಿಸಲು ಆಗುವುದಿಲ್ಲ — ರದ್ದು ಮಾತ್ರ, ಹಾಗಾಗಿ ಲೆಕ್ಕ ಸರಿಯಾಗಿರುತ್ತದೆ.
- **ಸಿಬ್ಬಂದಿ:** ಸೆಟ್ಟಿಂಗ್ಸ್ (ಬೆಲೆ, ಉತ್ಸವ, ಖಾತೆಗಳು) ಕಾಣುವುದಿಲ್ಲ.

## ಗಮನಿಸಿ

- **Pause:** Supabase ಉಚಿತ project ಒಂದು ವಾರ ಬಳಕೆ ಇಲ್ಲದಿದ್ದರೆ pause ಆಗುತ್ತದೆ. Pause ಆಗುವ ಮೊದಲು ಇಮೇಲ್ ಬರುತ್ತದೆ; ಆಗ Supabase dashboard ತೆರೆದರೆ ಸಾಕು. ಇದನ್ನು ತಾನಾಗಿ ತಪ್ಪಿಸುವ ವ್ಯವಸ್ಥೆ ಹಂತ 2 ರಲ್ಲಿ ಬರುತ್ತದೆ.
- **Backup:** ಪ್ರತಿ ಉತ್ಸವದ ನಂತರ **ಸಂಕಲ್ಪ · ಲೇಬಲ್ → Excel (CSV)** download ಮಾಡಿ ಇಟ್ಟುಕೊಳ್ಳಿ. ಉಚಿತ ಪ್ಲಾನ್‌ನಲ್ಲಿ Supabase ತಾನಾಗಿ backup ಮಾಡುವುದಿಲ್ಲ.

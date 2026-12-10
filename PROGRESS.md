# PROGRESS — Ahmed Alnajjar security blog

_Last updated: 2026-12 (session handoff)_

## 1. What this is

Personal security-writeup blog. **Theme:** Fuwari (Astro). **Host:** Vercel.

- **Live:** https://ahmedalnajjar00.vercel.app
- **Repo:** https://github.com/ahmedalnajjar00/ahmedalnajjar00-blog
- **Local:** `C:\Users\ahmed\Downloads\HTB\ahmedalnajjar00-vercel`
- **Deploy:** `git push` then `vercel deploy --prod --yes` with env `VERCEL_TOKEN=<token>` (project `ahmedalnajjar00`, team `ahmedalnajjar01x-6086s-projects`). Token is provided by Ahmed each session — never store it.
- **Build note:** local Windows build can flake on a Vite CSS race; Vercel builds remotely and succeeds — rely on the remote build.

## 2. Structure / conventions

- Categories (exactly three): **web · mobile · network**. One `category` per post; hierarchy lives in `tags`.
- HTB machines → `category: network`, tags `htb, season-12, week-N, <machine>, <os>, <difficulty>, <techniques>`.
- Android → `category: mobile`, tags `android, 8ksec | mobile-hacking-lab, <techniques>`.
- Posts: `src/content/posts/<slug>.md`, Fuwari frontmatter (`title, published (YYYY-MM-DD), description, image (cover), tags[], category, draft`). URL = `/posts/<slug>/`.
- Admonitions: `> [!NOTE] / [!TIP] / [!WARNING]` (NOT Chirpy `{: .prompt-* }`).
- Cover image renders at top of post AND on the card — do **not** also inline the same image (causes a duplicate).
- Config: `src/config.ts`. Nav = Home, About, GitHub (Archive removed). `themeColor.fixed: true` (palette picker hidden). Footer attribution/copyright removed (`src/components/Footer.astro`).

## 3. Done

- **network (HTB):** nimbus-htb-writeup (full, cover = "solved" screenshot), season-12 machines (layover/touch/stream/autopilot/dutybound/takeoff/unclaimed/redeye/handler) each with its "You have solved X" screenshot cover. (Season 10/11 + season-12 overview post were removed earlier per request.)
- **mobile (Android) — FIRST PASS, needs rework (see §4):** 8kSec labs geofencegamble, andropseudoprotect, androdialer, droidcave, borderdroid, droidview, droidwars, droidpass, factsdroid, recondroid — each with its 8kSec certificate image (`public/img/certs/8ksec/`). Plus cyctf-gtm (expanded from the Medium RSS, with step screenshots at `public/img/ctf/gtm/`).
- Fixes shipped: removed duplicated inline "solved" images; Nimbus cover = solved screenshot; Archive nav link removed; theme-color picker hidden; footer removed.

## 4. CURRENT TASK (restart here) — rework the mobile walkthroughs properly

Ahmed's feedback: the Android writeups are too brief. They must become **full professional walkthroughs** that:

1. **Use the screenshots he placed in Notion** (download + embed them in order). If a screenshot is wrong/irrelevant, skip it.
2. **Combine his own solution with how others solved it** — research each lab online, verify, and write a correct, complete, well-written walkthrough (don't just transcribe his rough notes).
3. Keep each lab as its own post, `category: mobile`, tag `android`, and keep the 8kSec certificate at the end.

### Resources
- **8kSec labs Notion DB:** `https://navy-friction-1ec.notion.site/3a61ccca5f06802db3ccc799fc1a2782` → data source `collection://3a61ccca-5f06-80cf-a01f-000bdf511a86`. Each row is a sub-page that holds the real content + **screenshots**. Query rows with `notion-query-data-sources` (rows mode), then `notion-fetch` each row URL, then `get-file-download-urls` for images.
- **Mobile Hacking Labs Notion:** `https://app.notion.com/p/3021ccca5f06802dbc6ceabf33d21f9f` (still TODO — not started).
- **Local 8kSec materials:** `C:\Users\ahmed\Downloads\android\8ksec\<Lab>\` (each has a writeup md/PDF, APK, PoC video/code).
- **Certs:** `C:\Users\ahmed\Downloads\android\8ksec\cert\` + inside FactsDroid/ReconDroid folders → converted PNGs in `public/img/certs/8ksec/` (cert1=AndroPseudoProtect, cert2=AndroDialer, cert3=DroidCave, cert4=BorderDroid, cert5=DroidView, cert6=DroidWars, cert-factsdroid, cert-recondroid).
- **CyCTF GTM:** full content came from Medium RSS (`https://medium.com/feed/@ahmed-alnajjar`) since Medium web is Cloudflare-blocked.

### Per-lab workflow
1. `notion-query-data-sources` (rows) on the 8kSec collection → get each lab's sub-page URL.
2. `notion-fetch` the sub-page → read content + collect `notion-file-block://` image refs.
3. `get-file-download-urls` → download screenshots into `public/img/android/<lab>/NN.png`.
4. Research the lab solution (Google) to validate/complete the technique.
5. Rewrite `src/content/posts/8ksec-<lab>.md`: full walkthrough, screenshots in order, certificate at end.
6. Build locally if possible; deploy via Vercel; verify 200.

### Order
Do 8kSec labs first (rework all 10), then Mobile Hacking Labs (new), then revisit theme choice.

## 5. Open decisions
- **Theme:** Ahmed may switch away from Fuwari (doesn't want a nano clone). He was given demo links (AstroPaper, Astro Cactus, Astro Nano, Astro Sphere, Retypeset, Hugo PaperMod/Stack, Chirpy). Awaiting his pick; until then, stay on Fuwari.
- **Old sites:** GitBook space + Chirpy repo `ahmedalnajjar00.github.io` still exist; Chirpy repo deletion needs `gh auth refresh -h github.com -s delete_repo`.

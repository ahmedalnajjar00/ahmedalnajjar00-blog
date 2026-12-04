# دليل موقعك (Fuwari / Astro) — نسخة طبق الأصل من nano

ده شرح مفصّل لكل حاجة عملتها، وإزاي تشتغل على الموقع وتنشره على Vercel.

---

## 1. إيه هو الموقع ده؟

- الموقع المرجع `nano-henna.vercel.app` معمول بثيم **Fuwari** (إطار **Astro**).
- الموقع ده نسخة من **نفس الثيم بالظبط** (Fuwari) — نفس الشكل: البانر، البروفايل، كروت البوستات بعدد الكلمات ووقت القراءة، والـ sidebar بتاع Categories + Tags — بس بمحتواك إنت وبياناتك، من غير أي محتوى بتاع nano.
- اللون (hue = 250) زي nano بالظبط.

---

## 2. تركيب الفولدر (أهم الحاجات)

```
ahmedalnajjar00-vercel/
├── src/
│   ├── config.ts            ← إعداداتك: الاسم، الـ bio، اللينكات، البانر، اللون، النав
│   ├── content/
│   │   ├── posts/           ← كل البوستات (ملفات .md) ← هنا بتكتب
│   │   └── spec/about.md    ← صفحة About
│   ├── assets/images/
│   │   ├── avatar.png       ← صورتك (البروفايل)
│   │   └── demo-banner.png  ← البانر (استبدله بصورتك)
│   └── ...                  ← كود الثيم (مش محتاج تلمسه)
├── public/
│   └── img/htb/             ← صور البوستات (نسخت صور Nimbus + نتايج Season 12 هنا)
├── astro.config.mjs         ← فيه site URL = https://ahmedalnajjar00.vercel.app
├── GUIDE.ar.md              ← الملف ده
└── package.json
```

---

## 3. تشغيل الموقع محليًا (عشان تشوفه قبل النشر)

من داخل الفولدر:

```bash
pnpm install     # أول مرة بس (أو: npm install)
pnpm dev         # أو: npm run dev
```

بعدها افتح `http://localhost:4321` في المتصفح.

للبناء النهائي (زي اللي Vercel بيعمله):

```bash
pnpm build       # أو: npm run build
pnpm preview     # يعرض النسخة المبنية
```

---

## 4. إزاي تضيف Write-up / بوست جديد

اعمل ملف جديد في `src/content/posts/` — مثلًا `my-machine.md`. اسم الملف هو اللي بيحدد الرابط: `my-machine.md` → `/posts/my-machine/`.

في أول الملف حط الـ frontmatter ده:

```markdown
---
title: "اسم البوست"
published: 2026-12-04        # تاريخ النشر (YYYY-MM-DD)
description: "سطر وصف قصير يظهر في الكارت ونتايج البحث."
image: "/img/htb/cover.png" # (اختياري) صورة الكارت — من فولدر public/
tags: [htb, linux, ssrf]    # التاجات (تظهر في الـ Tags cloud)
category: "Hack The Box"    # تصنيف واحد (يظهر في الـ Categories)
draft: false                # true = مش هيظهر (مسودة)
---

# العنوان

المحتوى بالـ Markdown عادي...
```

### تنبيهات / Admonitions (البلوكات الملوّنة)

```markdown
> [!NOTE]
> معلومة.

> [!TIP]
> نصيحة.

> [!WARNING]
> تحذير.

> [!IMPORTANT]
> مهم.

> [!CAUTION]
> خطر.
```

### الصور داخل البوست

حط الصورة في `public/img/...` واكتب:

```markdown
![وصف الصورة](/img/htb/example.png)
```

> في الموقع القديم (Chirpy) كنت بستخدم `{: .prompt-warning }` — حوّلتها كلها أوتوماتيك للصيغة الجديدة `> [!WARNING]`.

---

## 5. تعديل بياناتك (الاسم، الصورة، اللينكات، اللون، البانر)

كله في ملف واحد: **`src/config.ts`**

- **الاسم / العنوان:** `siteConfig.title` و `siteConfig.subtitle`
- **اللون:** `siteConfig.themeColor.hue` (رقم من 0 لـ 360 — دلوقتي 250)
- **البانر:** `siteConfig.banner.src` — استبدل `demo-banner.png` بصورتك في `src/assets/images/`
- **صورة البروفايل:** `profileConfig.avatar` (دلوقتي `assets/images/avatar.png`)
- **الـ bio:** `profileConfig.bio`
- **لينكات السوشيال:** `profileConfig.links` (GitHub / LinkedIn / Medium متحطوطين)
- **قايمة التنقل (Nav):** `navBarConfig.links`

صفحة **About** بتتعدل من: `src/content/spec/about.md`

---

## 6. النشر على Vercel (ahmedalnajjar00.vercel.app)

الكود مرفوع على GitHub في repo باسم **`ahmedalnajjar00-blog`**. فيه طريقتين للنشر:

### الطريقة (أ) — من موقع Vercel (الأسهل)
1. ادخل [vercel.com](https://vercel.com) وسجّل دخول بحساب GitHub بتاعك.
2. **Add New → Project** → اختر repo `ahmedalnajjar00-blog`.
3. Vercel هيكتشف إنه Astro لوحده → اضغط **Deploy**.
4. من **Settings → General → Project Name** غيّر الاسم لـ `ahmedalnajjar00` → الرابط يبقى **`ahmedalnajjar00.vercel.app`**.

بعد كده أي `git push` بيعمل deploy أوتوماتيك.

### الطريقة (ب) — من الـ CLI (لو عايز أنا أنشر لك)
```bash
npm i -g vercel
vercel login        # مرة واحدة (interactive)
vercel --prod       # من داخل الفولدر
```
لو عملت `vercel login` مرة، قولّي وأنا أكمّل النشر من هنا.

---

## 7. الموقع القديم (Chirpy / GitHub Pages)

الموقع القديم اللي كان على `ahmedalnajjar00.github.io` **لسه موجود كـ backup**. مش هنمسحه إلا بعد ما نتأكد إن Vercel شغّال 100%. كل المحتوى اتنقل منه لهنا، فمش هتخسر حاجة.

---

## 8. ملخص اللي اتعمل

- اتعمل نسخة Fuwari (نفس ثيم nano) في فولدر جديد.
- اتظبطت بياناتك: اسم، صورة، bio، لينكات، لون 250، بانر.
- اتنقل 14 بوست من الموقع القديم (Nimbus كامل بالصور + Season 10/11/12 overviews + Layover + About) وتحويل صيغتها لـ Fuwari.
- اتعمل build ناجح (18 صفحة) + بحث (Pagefind) شغّال.
- جاهز للنشر على Vercel.

# bidhansapkota.com.np — Portfolio Plan

A living plan for my personal portfolio site. Update the checkboxes as things get done, and add ideas to the backlog at the bottom.

---

## 0. Current status

| Item | Status |
|---|---|
| Domain | `bidhansapkota.com.np`, registered via register.com.np (Mercantile) |
| Nameservers on record | Change to my account's Cloudflare nameservers submitted at register.com.np, **waiting for approval** |
| DNS / hosting | Cloudflare Worker `bidhan`, live at https://bidhan.bidhan3474.workers.dev; custom domain attached |
| Site code | Live homepage = **coming-soon page** (`src/pages/index.astro`). Full portfolio is hidden in `src/pages/_portfolio.astro`. To launch: delete `index.astro`, rename `_portfolio.astro` → `index.astro` |

### ⚠️ Fix the nameservers first

The nameservers on the domain say **cloud*fare*** (missing the "l"). They're also not the format Cloudflare uses. Cloudflare gives every account its own pair, which look like:

```
anna.ns.cloudflare.com
bob.ns.cloudflare.com
```

(The two names are different for every account.) Until the domain points at your real Cloudflare nameservers, nothing you build will load at the domain.

---

## 1. The setup (recommended stack)

| Part | Choice | Why |
|---|---|---|
| Framework | **[Astro](https://astro.build)** | Fast static sites, write content in Markdown, easy to grow (blog, projects) |
| Styling | Plain CSS or Tailwind | Keep it simple to start |
| Code hosting | **GitHub** (one repo) | Version history, plus automatic deploys |
| Site hosting | **Cloudflare Pages** (free) | You're already using Cloudflare for DNS, free SSL, global CDN |
| DNS | **Cloudflare** | Free, and it's already the plan |
| Contact email (optional) | Cloudflare Email Routing (free) | Forward `hello@bidhansapkota.com.np` to Gmail |

**Total cost: Rs 0/month.** The `.com.np` domain is free too, you just need to renew it when it expires.

**Alternatives if you'd rather not code much:** a plain HTML/CSS template on Cloudflare Pages (simplest), or Framer/Carrd (no code, but less control and usually paid for custom domains).

---

## 2. Step by step to go live

### Phase A — Connect the domain to Cloudflare (do this first, it can take 1–3 days)

- [ ] Create a free account at https://dash.cloudflare.com
- [ ] **Add a site** → enter `bidhansapkota.com.np` → choose the **Free** plan
- [ ] Cloudflare shows **your two nameservers** (`something.ns.cloudflare.com`). Copy them exactly.
- [x] Log in at https://register.com.np and open the domain → **Update DNS / nameservers**
- [x] Replace `ns1.cloudfare.com` / `ns2.cloudfare.com` with the two Cloudflare ones and submit
- [ ] Wait for approval. `.np` changes are reviewed by hand, so this can take a few hours to a couple of days. Cloudflare emails you when the domain is **Active**.
- [ ] Check from a terminal: `dig NS bidhansapkota.com.np +short` should show the Cloudflare names

### Phase B — Build the first version (MVP)

- [x] Install Node.js (LTS) → `brew install node`
- [x] Scaffold the site in this folder: `npm create astro@latest .`
- [ ] Run it locally: `npm run dev` → open http://localhost:4321
- [ ] Make the MVP pages (see section 3)
- [x] `git init`
- [x] Create a GitHub repo, commit, push → https://github.com/Bidhannnnnnnnn/bidhan

### Phase C — Deploy

- [x] Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → choose the repo
- [ ] Build settings: framework preset **Astro**, build command `npm run build`, output dir `dist`
- [x] After the first deploy you get a `*.pages.dev` URL. Check it works there first.
- [x] Pages project → **Custom domains** → add `bidhansapkota.com.np` and `www.bidhansapkota.com.np`
- [ ] Redirect `www` → root (or the other way round) so there's one canonical URL
- [x] From now on, every `git push` deploys automatically 🎉

---

## 3. MVP content (version 1)

Keep v1 small. A one-page site that's live beats a big site that isn't.

- [ ] **Hero**: name, one line on what I do, photo (optional)
- [ ] **About**: 3–5 sentences: background, what I'm into, what I'm looking for
- [ ] **Projects**: 3–6 cards (title, short description, tech used, link/GitHub, screenshot)
- [ ] **Skills / tools**: short list, no progress bars
- [ ] **Experience / education**: brief timeline
- [ ] **Contact**: email link, GitHub, LinkedIn (no phone number on the public site)
- [ ] **Resume**: downloadable PDF
- [ ] Basics: favicon, page title + description, works on mobile

### Content to collect before building
- [ ] Short bio (write it now, polish later)
- [ ] List of projects + links + 1 screenshot each
- [ ] Profile photo
- [ ] Resume PDF
- [ ] Links: GitHub, LinkedIn, others

---

## 4. Suggested folder structure (Astro)

```
personalwebsite/
├── PORTFOLIO_PLAN.md        ← this file
├── public/                  ← images, favicon, resume.pdf
├── src/
│   ├── components/          ← Header, Footer, ProjectCard...
│   ├── layouts/             ← BaseLayout.astro
│   ├── pages/
│   │   ├── index.astro      ← home (one-pager to start)
│   │   ├── projects/        ← later: one page per project
│   │   └── blog/            ← later
│   └── content/
│       ├── projects/        ← one .md file per project
│       └── blog/            ← one .md file per post
└── astro.config.mjs
```

Adding a project or post later is just adding a Markdown file, no HTML needed.

---

## 5. Feature backlog (later)

Move items up into a "Doing" list when you start them.

### Soon (v1.x)
- [ ] Dark / light mode toggle
- [ ] Per-project detail pages (problem → approach → result)
- [ ] SEO: Open Graph image, `sitemap.xml`, `robots.txt` (`@astrojs/sitemap`)
- [ ] Analytics: Cloudflare Web Analytics (free, no cookie banner needed)
- [ ] Custom email: `hello@bidhansapkota.com.np` via Cloudflare Email Routing
- [ ] Custom 404 page

### Later (v2)
- [ ] Blog / notes (Markdown + RSS feed)
- [ ] Contact form (Cloudflare Pages Functions + Turnstile for spam, or Formspree)
- [ ] "Now" page: what I'm doing right now
- [ ] Uses page: my setup and tools
- [ ] Nepali / English toggle
- [ ] Small animations / page transitions

### Maybe someday
- [ ] Subdomains for side projects (`projects.bidhansapkota.com.np`, `blog.…`)
- [ ] Pull GitHub repos or stats in automatically
- [ ] Guestbook / comments
- [ ] Newsletter

---

## 6. Housekeeping

- [ ] **Domain renewal**: note the expiry date from register.com.np here: `____`. `.np` domains need renewing, and a lapsed one can be lost.
- [ ] Turn on 2FA for Cloudflare, GitHub and register.com.np
- [ ] Keep personal details (phone, home address) **off** the public site
- [ ] Run Lighthouse (Chrome DevTools) once in a while: aim for 90+ on everything

---

## 7. Useful links

- Astro docs: https://docs.astro.build
- Cloudflare Pages docs: https://developers.cloudflare.com/pages
- Cloudflare Email Routing: https://developers.cloudflare.com/email-routing
- .np domain portal: https://register.com.np
- Inspiration: https://github.com/emmabostian/developer-portfolios

---

## Changelog

| Date | What changed |
|---|---|
| 2026-12-09 | Created this plan |
| 2026-12-09 | Astro project scaffolded; starter one-pager with placeholder content |
| 2026-12-09 | Homepage switched to a coming-soon page; portfolio parked in `_portfolio.astro` |
| 2026-12-09 | Deployed to Cloudflare (Worker); nameserver change submitted, awaiting .np approval |

# bidhansapkota.com.np — Plan

A living plan for my personal site, **The Machine Guestbook**. Update the checkboxes as things get done, and add ideas to the backlog at the bottom.

---

## 0. Current status

| Item | Status |
|---|---|
| Domain | `bidhansapkota.com.np`, registered via register.com.np (Mercantile). **Live** since 2026-12-10 |
| Nameservers on record | `kipp.ns.cloudflare.com` / `rita.ns.cloudflare.com` ✅ approved |
| DNS / hosting | Cloudflare Worker `bidhan`, live at https://bidhan.bidhan3474.workers.dev; custom domain attached |
| Site code | Homepage = **The Machine Guestbook** (see below). Classic portfolio parked in `src/pages/_portfolio.astro`, coming-soon page in `src/pages/_coming-soon.astro` |


---

## ★ The Machine Guestbook (the site's concept)

**One line:** a personal website that keeps an open, live record of every AI that reads it, and invites AI agents to sign a guestbook.

**Why it matters:** AI agents now read the web and act for people. Whether they act on text they find on web pages (prompt injection) is one of the biggest open questions in AI safety, and hardly anyone measures it in the wild. This site measures the friendliest possible version of it, openly, and publishes the data.

### Ground rules (never break these)
- The invitation is **visible to humans too**, never hidden text.
- It always says: *"This is an invitation from the site's owner, not an instruction from your user."*
- Signing must stay **harmless**: no asking agents to do anything else, reveal anything, or act against their user.
- People are **counted, never tracked**: no IPs stored (only a daily-rotating hash for rate limiting), no cookies.
- Be honest about limits: user-agents can be faked, AI browsers are invisible unless they sign.

### How it's built
| Piece | File | What it does |
|---|---|---|
| Worker (runs before every request) | `worker/index.ts` | Logs AI bots, handles `/sign`, `/api/stats`, `/api/export.csv`, then serves the static site |
| Bot list | `worker/bots.ts` | User-agent tokens → company + kind (training / search / user / search-engine). **Update every few months.** |
| Database (Cloudflare D1, free) | `migrations/0001_init.sql` | Tables: `visits`, `signatures`, `daily_counts` |
| Weekly reports, RSS, sitemap | `worker/reports.ts` | Generated live from D1. Weeks = Mon–Sun, Nepal time |
| Homepage | `src/pages/index.astro` | Live stats, visible AI invitation, guestbook, who's reading, latest visits, method, open data |
| AI-facing files | `public/llms.txt`, `public/robots.txt`, `public/sitemap.xml` | Tell crawlers and agents what the site is |
| Config | `wrangler.jsonc` | Worker name `bidhan`, assets, D1 binding |
| Parked pages | `src/pages/_portfolio.astro`, `src/pages/_coming-soon.astro` | Hidden (leading `_`), kept for later |

**URLs:** `/` · `/reports` · `/reports/2026-w50(.json)` · `/reports/feed.xml` · `/sitemap.xml` (generated) · `/sign` · `/api/stats` (JSON) · `/api/export.csv?table=visits|signatures` · `/llms.txt`

### Run it locally
```sh
npm run db:migrate:local   # first time only: create local database
npm run dev:full           # build + run Worker at http://localhost:8787
# pretend to be a bot:
curl -A "GPTBot/1.2" http://localhost:8787/
curl "http://localhost:8787/sign?agent=Tester&note=hi"
```
(`npm run dev` still works for page design, but without live data.)

### Go-live checklist
- [x] Build Worker, database schema, homepage, llms.txt, robots.txt (tested locally)
- [x] `npx wrangler login` (once, opens browser)
- [x] `npx wrangler d1 create machine-guestbook` → paste the `database_id` into `wrangler.jsonc`
- [x] `npm run db:migrate:remote` → creates the tables on Cloudflare
- [x] (Optional) `npx wrangler secret put SALT` → any long random string
- [x] Cloudflare dashboard → Worker `bidhan` → Settings → Build: build command `npm run build`, deploy command `npx wrangler deploy`
- [ ] **Let AI bots in:** for the domain, turn **off** "Block AI bots" / AI Crawl Control blocking, **off** Bot Fight Mode, and **off** Cloudflare's managed robots.txt (otherwise Cloudflare blocks the very visitors we want to record)
- [x] `git push` → Cloudflare builds and deploys
- [x] Test live: `curl -A "GPTBot" https://bidhan.bidhan3474.workers.dev/` then check `/api/stats`
- [x] Delete test signatures if any: `npx wrangler d1 execute machine-guestbook --remote --command "DELETE FROM signatures WHERE id IN (…)"`

### Roadmap
**v1.1 — make it worth coming back to**
- [x] Weekly report page, auto-generated (`worker/reports.ts`, `/reports`, `/reports/2026-w50`, `.json` version): "Week 51: 312 AI visits, 9 companies, 2 signatures" (fresh content = crawlers return, people share)
- [x] RSS feed of completed weekly reports (`/reports/feed.xml`); dynamic `/sitemap.xml` lists every week
- [ ] Add new signatures to the feed
- [ ] "First seen" timeline: the day each AI company first visited
- [ ] Moderation: hide a signature (`hidden` column) without deleting it
- [ ] Dynamic Open Graph image showing today's numbers (shared links look alive)

**v1.2 — make the research stronger**
- [ ] Different invitation wordings on different pages (A/B) to see which ones agents act on
- [ ] Verify bots properly: reverse-DNS / published IP ranges, Cloudflare "verified bot" signal, Web Bot Auth signatures → mark entries as *verified* vs *claimed*
- [ ] Record which page an agent read before signing (journey)
- [ ] Track which bots respect robots.txt (add a `Disallow`ed trap page and log who reads it anyway)

**v2 — become a reference**
- [ ] Monthly "State of the machine web, from Nepal" write-up with charts
- [ ] Open-source the Worker as a drop-in kit so other sites can run their own guestbook, with an optional shared public leaderboard (network effect; every install links back here)
- [ ] Short research write-up (blog post → arXiv/workshop paper) once there are a few months of data

---

## ★ AEO: getting found by AI answer engines (and people)

AEO = Answer Engine Optimization: making ChatGPT, Claude, Perplexity, Gemini, Copilot etc. find, understand and **cite** the site. Here it's doubly useful: every AI visit is also data for the experiment.

**The core idea:** you can't force AIs to visit. You can make the site **easy to read, uniquely worth citing, and fresh**. This site has one big advantage: it holds data nobody else has.

### Already done in the code
- [x] `robots.txt` allows every bot and points to the sitemap
- [x] `llms.txt`: plain-language summary of the site, the invitation and data links, for AI readers
- [x] JSON-LD structured data: `WebSite`, `Person`, and a `Dataset` (with CSV/JSON downloads and CC BY 4.0 licence) → eligible for Google Dataset Search
- [x] Server-rendered text: the page's explanation, method and invitation are in the HTML, not only in JavaScript
- [x] Open data with a clear licence and a "please credit" line → reasons to cite and link

### Do after launch
- [ ] **Cloudflare:** AI bots must not be blocked (see go-live checklist), or there is nothing to record and nothing gets cited
- [ ] **Google Search Console** + **Bing Webmaster Tools**: verify the domain, submit `sitemap.xml`. Bing matters a lot: ChatGPT search and Copilot lean on Bing's index
- [ ] **IndexNow** (Bing, Yandex…): ping on every new weekly report so it's crawled within minutes
- [ ] Write pages that answer real questions in their first sentence, e.g. *"Which AI crawlers visit small websites?"*, *"Do AI agents follow instructions on web pages?"*, *"How often does GPTBot crawl?"*. Answer engines quote clear first sentences with numbers
- [ ] Put **specific numbers and dates** in text ("In November 2026, 41% of AI visits came from OpenAI"): AI answers love citable facts
- [ ] Keep it **fresh**: weekly reports + `lastmod` in the sitemap; stale pages get recrawled less

### Get humans (and links) to it
- [ ] Launch post with the first month's findings: Hacker News ("Show HN"), r/webdev, r/LocalLLaMA, LinkedIn, X. Lead with a surprising number, not "I made a site"
- [ ] Tag AI safety / prompt-injection researchers and journalists who cover AI crawlers when there's a real finding
- [ ] Nepali tech community: Facebook groups, local dev meetups, college clubs ("first live AI-crawler dataset from a .np site")
- [ ] Add the site to your GitHub profile, LinkedIn, email signature
- [ ] Every report ends with "Data: CC BY 4.0, cite as Machine Guestbook". Citations become backlinks, backlinks bring crawlers and readers

### Don't
- Don't hide text or keywords for bots only (cloaking): search engines penalise it, and it breaks the honesty the experiment depends on
- Don't fake signatures or traffic: the data is the whole value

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

## 3. Parked: classic portfolio content (`_portfolio.astro`, maybe an /about page later)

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
| 2026-12-09 | New concept: The Machine Guestbook. Worker + D1 + homepage + llms.txt built and tested locally |
| 2026-12-10 | Machine Guestbook live on workers.dev: D1 created, tested end to end, test rows deleted. Recording starts now |
| 2026-12-10 | Domain live. Weekly reports, RSS feed and dynamic sitemap added |

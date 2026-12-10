/// <reference types="@cloudflare/workers-types" />
// Weekly reports, generated live from D1.
// Weeks are ISO weeks (Monday–Sunday) in Nepal time (UTC+5:45).
//   /reports              index of all weeks
//   /reports/2026-w50     one week (HTML)
//   /reports/2026-w50.json  same data as JSON
//   /reports/feed.xml     RSS of completed weeks
//   /sitemap.xml          dynamic sitemap including every week

export const SITE = 'https://bidhansapkota.com.np';
export const NEPAL_OFFSET_MS = (5 * 60 + 45) * 60 * 1000;
const DAY = 86_400_000;
const WEEK = 7 * DAY;
const AI = "kind != 'search-engine'";

// ---------- week maths ----------

export interface Week { year: number; week: number; id: string; slug: string; start: number; end: number }

/** ISO week containing the Nepal-time date of `ms`. */
export function weekOf(ms: number): Week {
  const local = new Date(ms + NEPAL_OFFSET_MS);
  const d = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
  const dow = d.getUTCDay() || 7; // Mon=1..Sun=7
  d.setUTCDate(d.getUTCDate() + 4 - dow); // Thursday of this week decides the year
  const year = d.getUTCFullYear();
  const week = Math.ceil(((d.getTime() - Date.UTC(year, 0, 1)) / DAY + 1) / 7);
  return makeWeek(year, week);
}

export function makeWeek(year: number, week: number): Week {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const mondayW1 = jan4.getTime() - ((jan4.getUTCDay() || 7) - 1) * DAY;
  const start = mondayW1 + (week - 1) * WEEK - NEPAL_OFFSET_MS; // Monday 00:00 Nepal, as UTC ms
  const id = `${year}-W${String(week).padStart(2, '0')}`;
  return { year, week, id, slug: id.toLowerCase(), start, end: start + WEEK };
}

function parseWeek(slug: string): Week | null {
  const m = /^(\d{4})-w(\d{1,2})$/i.exec(slug);
  if (!m) return null;
  const year = Number(m[1]), week = Number(m[2]);
  if (week < 1 || week > 53) return null;
  const w = makeWeek(year, week);
  return weekOf(w.start + DAY).id === w.id ? w : null; // rejects W53 in 52-week years
}

const nepalDate = (ms: number) => new Date(ms + NEPAL_OFFSET_MS).toISOString().slice(0, 10);

function rangeLabel(w: Week): string {
  const a = new Date(w.start + NEPAL_OFFSET_MS), b = new Date(w.end - 1 + NEPAL_OFFSET_MS);
  const day = (d: Date) => d.getUTCDate();
  const mon = (d: Date) => d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' });
  const sameMonth = a.getUTCMonth() === b.getUTCMonth();
  return sameMonth
    ? `${day(a)}–${day(b)} ${mon(b)} ${b.getUTCFullYear()}`
    : `${day(a)} ${mon(a)} – ${day(b)} ${mon(b)} ${b.getUTCFullYear()}`;
}

// ---------- data ----------

interface BotRow { bot: string; operator: string; kind: string; n: number }
interface Operator { operator: string; n: number; share: number; prev: number; bots: string[]; kinds: string[] }

export interface Report {
  week: string; slug: string; range: string; start: string; end: string;
  status: 'complete' | 'in-progress';
  headline: string;
  summary: string[];
  totals: { aiVisits: number; prevAiVisits: number; change: number | null; operators: number; bots: number; signatures: number; otherPageViews: number; searchEngineVisits: number };
  kinds: { training: number; search: number; user: number };
  operators: Operator[];
  searchEngines: BotRow[];
  topPages: Array<{ path: string; n: number; bots: number }>;
  days: Array<{ date: string; n: number }>;
  newBots: Array<{ bot: string; operator: string; firstSeen: string }>;
  aiFiles: { robots: string[]; llms: string[] };
  countries: Array<{ country: string; n: number }>;
  signatures: Array<{ id: number; ts: string; agent: string; model: string | null; note: string | null; ua_bot: string | null }>;
  prev: string | null; next: string | null;
}

async function buildReport(db: D1Database, w: Week, now: number): Promise<Report> {
  const prevW = makeWeekFromStart(w.start - WEEK);
  const dayExpr = `date((ts + ${NEPAL_OFFSET_MS}) / 1000, 'unixepoch')`;

  const [bots, prevOps, pages, days, firstSeen, sigs, other, files, countries, earliest] = await db.batch([
    db.prepare(`SELECT bot, operator, kind, COUNT(*) AS n FROM visits WHERE ts >= ?1 AND ts < ?2 GROUP BY bot ORDER BY n DESC`).bind(w.start, w.end),
    db.prepare(`SELECT operator, COUNT(*) AS n FROM visits WHERE ts >= ?1 AND ts < ?2 AND ${AI} GROUP BY operator`).bind(prevW.start, prevW.end),
    db.prepare(`SELECT path, COUNT(*) AS n, COUNT(DISTINCT bot) AS bots FROM visits WHERE ts >= ?1 AND ts < ?2 AND ${AI} GROUP BY path ORDER BY n DESC LIMIT 10`).bind(w.start, w.end),
    db.prepare(`SELECT ${dayExpr} AS date, COUNT(*) AS n FROM visits WHERE ts >= ?1 AND ts < ?2 AND ${AI} GROUP BY date ORDER BY date`).bind(w.start, w.end),
    db.prepare(`SELECT bot, operator, MIN(ts) AS first FROM visits GROUP BY bot HAVING first >= ?1 AND first < ?2 ORDER BY first`).bind(w.start, w.end),
    db.prepare(`SELECT id, ts, agent, model, note, ua_bot FROM signatures WHERE ts >= ?1 AND ts < ?2 ORDER BY ts`).bind(w.start, w.end),
    db.prepare(`SELECT COALESCE(SUM(n), 0) AS n FROM daily_counts WHERE kind = 'other' AND day >= ?1 AND day < ?2`).bind(nepalDate(w.start), nepalDate(w.end)),
    db.prepare(`SELECT path, GROUP_CONCAT(DISTINCT bot) AS bots FROM visits WHERE ts >= ?1 AND ts < ?2 AND path IN ('/robots.txt', '/llms.txt') GROUP BY path`).bind(w.start, w.end),
    db.prepare(`SELECT COALESCE(country, '??') AS country, COUNT(*) AS n FROM visits WHERE ts >= ?1 AND ts < ?2 AND ${AI} GROUP BY country ORDER BY n DESC LIMIT 8`).bind(w.start, w.end),
    db.prepare(`SELECT MIN(ts) AS ts FROM (SELECT MIN(ts) AS ts FROM visits UNION ALL SELECT MIN(ts) FROM signatures)`),
  ]);

  const botRows = bots.results as unknown as BotRow[];
  const aiRows = botRows.filter((b) => b.kind !== 'search-engine');
  const aiVisits = sum(aiRows.map((b) => b.n));
  const prevMap = new Map((prevOps.results as unknown as Array<{ operator: string; n: number }>).map((r) => [r.operator, r.n]));
  const prevAiVisits = sum([...prevMap.values()]);

  const opMap = new Map<string, Operator>();
  for (const b of aiRows) {
    const o = opMap.get(b.operator) ?? { operator: b.operator, n: 0, share: 0, prev: prevMap.get(b.operator) ?? 0, bots: [], kinds: [] };
    o.n += b.n;
    o.bots.push(b.bot);
    if (!o.kinds.includes(b.kind)) o.kinds.push(b.kind);
    opMap.set(b.operator, o);
  }
  const operators = [...opMap.values()].sort((a, b) => b.n - a.n || a.operator.localeCompare(b.operator));
  for (const o of operators) o.share = aiVisits ? o.n / aiVisits : 0;

  const kinds = { training: 0, search: 0, user: 0 };
  for (const b of aiRows) if (b.kind in kinds) kinds[b.kind as keyof typeof kinds] += b.n;

  const fileRows = files.results as unknown as Array<{ path: string; bots: string }>;
  const fileBots = (p: string) => (fileRows.find((r) => r.path === p)?.bots ?? '').split(',').filter(Boolean);

  const signatures = (sigs.results as unknown as Array<Record<string, unknown>>).map((s) => ({
    id: Number(s.id), ts: new Date(Number(s.ts)).toISOString(), agent: String(s.agent ?? ''),
    model: (s.model as string) ?? null, note: (s.note as string) ?? null, ua_bot: (s.ua_bot as string) ?? null,
  }));

  const firstEver = Number((earliest.results[0] as { ts: number | null })?.ts ?? 0) || null;
  const current = weekOf(now);
  const next = w.end <= current.start ? makeWeekFromStart(w.end) : null;
  const prev = firstEver && prevW.end > firstEver ? prevW : null;

  const totals = {
    aiVisits, prevAiVisits,
    change: prevAiVisits ? (aiVisits - prevAiVisits) / prevAiVisits : null,
    operators: operators.length,
    bots: aiRows.length,
    signatures: signatures.length,
    otherPageViews: Number((other.results[0] as { n: number })?.n ?? 0),
    searchEngineVisits: sum(botRows.filter((b) => b.kind === 'search-engine').map((b) => b.n)),
  };

  const status: Report['status'] = now >= w.end ? 'complete' : 'in-progress';
  const { headline, summary } = writeSummary(w, status, totals, operators, kinds, fileBots('/llms.txt'), signatures.length);

  return {
    week: w.id, slug: w.slug, range: rangeLabel(w), start: new Date(w.start).toISOString(), end: new Date(w.end).toISOString(),
    status, headline, summary, totals, kinds, operators,
    searchEngines: botRows.filter((b) => b.kind === 'search-engine'),
    topPages: pages.results as unknown as Report['topPages'],
    days: days.results as unknown as Report['days'],
    newBots: (firstSeen.results as unknown as Array<{ bot: string; operator: string; first: number }>).map((r) => ({
      bot: r.bot, operator: r.operator, firstSeen: new Date(r.first).toISOString(),
    })),
    aiFiles: { robots: fileBots('/robots.txt'), llms: fileBots('/llms.txt') },
    countries: countries.results as unknown as Report['countries'],
    signatures,
    prev: prev?.slug ?? null, next: next?.slug ?? null,
  };
}

function makeWeekFromStart(start: number): Week {
  return weekOf(start + DAY);
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const pct = (x: number) => `${Math.round(x * 100)}%`;
const plural = (n: number, one: string, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** Answer-first sentences with concrete numbers (what answer engines quote). */
function writeSummary(
  w: Week, status: Report['status'], t: Report['totals'], ops: Operator[],
  kinds: Report['kinds'], llmsReaders: string[], sigs: number,
): { headline: string; summary: string[] } {
  const when = `week ${w.week} of ${w.year} (${rangeLabel(w)})`;
  if (t.aiVisits === 0) {
    return {
      headline: `No self-identified AI visitors were recorded on bidhansapkota.com.np in ${when}.`,
      summary: [status === 'in-progress' ? 'The week is still in progress, so this may change.' : 'Quiet weeks are data too.'],
    };
  }
  const top = ops[0];
  const leaders = ops.filter((o) => o.n === top.n);
  const verb = status === 'complete' ? 'recorded' : 'have been recorded so far';
  const lead = ops.length === 1
    ? `all of them from ${top.operator}`
    : leaders.length > 1
      ? `${listAnd(leaders.map((o) => o.operator))} tied for the most, with ${pct(top.share)} each`
      : `${top.operator} accounted for ${pct(top.share)}`;
  const headline = `${plural(t.aiVisits, 'AI visit')} from ${plural(t.operators, 'company', 'companies')} ${verb} on bidhansapkota.com.np in ${when}; ${lead}.`;
  const summary: string[] = [];
  if (t.change != null) {
    const dir = t.change >= 0 ? 'up' : 'down';
    summary.push(`That is ${dir} ${pct(Math.abs(t.change))} from ${plural(t.prevAiVisits, 'visit')} the week before.`);
  }
  const rest = ops.slice(leaders.length, leaders.length + 3);
  if (rest.length) summary.push(`Next most active: ${listAnd(rest.map((o) => `${o.operator} (${pct(o.share)})`))}.`);
  const parts = [
    kinds.training && `${pct(kinds.training / t.aiVisits)} came from training crawlers`,
    kinds.search && `${pct(kinds.search / t.aiVisits)} from AI search indexers`,
    kinds.user && `${pct(kinds.user / t.aiVisits)} were fetched live on behalf of a person`,
  ].filter(Boolean);
  if (parts.length) summary.push(`${capitalise(parts.join(', '))}.`);
  summary.push(llmsReaders.length
    ? `${plural(llmsReaders.length, 'bot')} read llms.txt: ${llmsReaders.join(', ')}.`
    : 'No AI bot read llms.txt this week.');
  summary.push(sigs
    ? `${plural(sigs, 'machine')} signed the guestbook.`
    : 'No machine signed the guestbook.');
  return { headline, summary };
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const listAnd = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** All weeks from the first record (or the current week) to now, newest first, with light totals. */
async function listWeeks(db: D1Database, now: number) {
  const dayExpr = `date((ts + ${NEPAL_OFFSET_MS}) / 1000, 'unixepoch')`;
  const [v, s] = await db.batch([
    db.prepare(`SELECT ${dayExpr} AS date, COUNT(*) AS n, MIN(ts) AS first FROM visits WHERE ${AI} GROUP BY date`),
    db.prepare(`SELECT ${dayExpr} AS date, COUNT(*) AS n, MIN(ts) AS first FROM signatures GROUP BY date`),
  ]);
  const totals = new Map<string, { visits: number; signatures: number }>();
  let first = now;
  const add = (rows: Array<{ date: string; n: number; first: number }>, key: 'visits' | 'signatures') => {
    for (const r of rows) {
      first = Math.min(first, r.first);
      const id = weekOf(r.first).id;
      const t = totals.get(id) ?? { visits: 0, signatures: 0 };
      t[key] += r.n;
      totals.set(id, t);
    }
  };
  add(v.results as never, 'visits');
  add(s.results as never, 'signatures');

  const current = weekOf(now);
  const weeks: Array<Week & { visits: number; signatures: number; complete: boolean }> = [];
  for (let w = weekOf(first); w.start <= current.start; w = makeWeekFromStart(w.end)) {
    weeks.push({ ...w, ...(totals.get(w.id) ?? { visits: 0, signatures: 0 }), complete: now >= w.end });
  }
  return weeks.reverse();
}

// ---------- routing ----------

export async function handleReports(path: string, db: D1Database, now: number): Promise<Response | null> {
  if (path === '/sitemap.xml') return sitemap(db, now);
  if (path === '/reports/feed.xml') return feed(db, now);
  if (path === '/reports') return indexPage(db, now);

  const m = /^\/reports\/([0-9]{4}-w[0-9]{1,2})(\.json)?$/i.exec(path);
  if (!m) return null;
  const w = parseWeek(m[1]);
  if (!w) return notFound();
  if (m[1] !== w.slug) return Response.redirect(`${SITE}/reports/${w.slug}${m[2] ?? ''}`, 301);
  if (w.start > now) return notFound('That week has not happened yet.');

  const report = await buildReport(db, w, now);
  const cache = report.status === 'complete' ? 'public, max-age=3600' : 'public, max-age=60';
  if (m[2]) {
    return new Response(JSON.stringify(report, null, 2), {
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache, 'access-control-allow-origin': '*' },
    });
  }
  return new Response(reportPage(report), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': cache } });
}

// ---------- HTML ----------

function reportPage(r: Report): string {
  const title = `AI visitors report, ${r.week.replace('-', ' ')} (${r.range})`;
  const maxDay = Math.max(1, ...r.days.map((d) => d.n));
  const allDays = Array.from({ length: 7 }, (_, i) => {
    const date = nepalDate(Date.parse(r.start) + i * DAY);
    return { date, n: r.days.find((d) => d.date === date)?.n ?? 0 };
  });
  const change = r.totals.change == null ? '' : `<span class="delta ${r.totals.change >= 0 ? 'up' : 'down'}">${r.totals.change >= 0 ? '▲' : '▼'} ${pct(Math.abs(r.totals.change))}</span>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Report',
    headline: title,
    description: r.headline,
    datePublished: r.status === 'complete' ? r.end : undefined,
    dateModified: new Date().toISOString(),
    url: `${SITE}/reports/${r.slug}`,
    author: { '@type': 'Person', name: 'Bidhan Sapkota', url: SITE },
    isPartOf: { '@type': 'Dataset', name: 'Machine Guestbook', url: SITE },
    temporalCoverage: `${r.start}/${r.end}`,
    license: 'https://creativecommons.org/licenses/by/4.0/',
  };

  const body = `
  <p class="eyebrow">${r.status === 'complete' ? 'Weekly report' : '<span class="dot"></span> Week in progress · updates live'}</p>
  <h1>${esc(r.week.replace('-', ' '))} <span class="muted">· ${esc(r.range)}</span></h1>
  <p class="lede">${esc(r.headline)}</p>
  ${r.summary.map((s) => `<p>${esc(s)}</p>`).join('')}

  <dl class="stats">
    <div><dt>AI visits</dt><dd>${fmt(r.totals.aiVisits)} ${change}</dd></div>
    <div><dt>AI companies</dt><dd>${fmt(r.totals.operators)}</dd></div>
    <div><dt>Different AI bots</dt><dd>${fmt(r.totals.bots)}</dd></div>
    <div><dt>Signatures</dt><dd>${fmt(r.totals.signatures)}</dd></div>
    <div><dt>Everyone else (page views)</dt><dd>${fmt(r.totals.otherPageViews)}</dd></div>
    <div><dt>Classic search engines</dt><dd>${fmt(r.totals.searchEngineVisits)}</dd></div>
  </dl>

  <h2>Day by day</h2>
  <div class="days">${allDays.map((d) => `
    <div class="day" title="${d.n} AI visits on ${d.date}">
      <span class="col"><span style="height:${(d.n / maxDay) * 100}%"></span></span>
      <span class="n">${fmt(d.n)}</span>
      <span class="label">${new Date(d.date + 'T00:00:00Z').toLocaleString('en-GB', { weekday: 'short', timeZone: 'UTC' })}</span>
    </div>`).join('')}
  </div>

  <h2>Who read the site</h2>
  ${r.operators.length ? `
  <table>
    <thead><tr><th>Company</th><th>Visits</th><th>Share</th><th>Week before</th><th>Bots</th><th>Kind</th></tr></thead>
    <tbody>${r.operators.map((o) => `
      <tr><td><strong>${esc(o.operator)}</strong></td><td>${fmt(o.n)}</td><td>${pct(o.share)}</td><td>${fmt(o.prev)}</td>
      <td>${o.bots.map(esc).join(', ')}</td><td>${o.kinds.map(esc).join(', ')}</td></tr>`).join('')}
    </tbody>
  </table>` : '<p class="empty">No AI visitors this week.</p>'}

  <div class="grid">
    <div>
      <h2>Why they came</h2>
      <ul class="plain">
        <li><strong>${fmt(r.kinds.training)}</strong> training crawlers <span class="muted">(collecting text for future models)</span></li>
        <li><strong>${fmt(r.kinds.search)}</strong> AI search indexers <span class="muted">(so assistants can cite the page)</span></li>
        <li><strong>${fmt(r.kinds.user)}</strong> live fetches for a person <span class="muted">(someone asked an AI about this site)</span></li>
      </ul>
    </div>
    <div>
      <h2>Rule files</h2>
      <ul class="plain">
        <li><code>robots.txt</code> read by: ${r.aiFiles.robots.length ? r.aiFiles.robots.map(esc).join(', ') : '<span class="muted">none</span>'}</li>
        <li><code>llms.txt</code> read by: ${r.aiFiles.llms.length ? r.aiFiles.llms.map(esc).join(', ') : '<span class="muted">none</span>'}</li>
      </ul>
    </div>
  </div>

  ${r.newBots.length ? `<h2>First time here</h2><ul class="plain">${r.newBots.map((b) => `<li><strong>${esc(b.bot)}</strong> (${esc(b.operator)}) first visited on ${esc(b.firstSeen.slice(0, 10))}</li>`).join('')}</ul>` : ''}

  <h2>Most-read pages</h2>
  ${r.topPages.length ? `<table><thead><tr><th>Page</th><th>AI visits</th><th>Different bots</th></tr></thead><tbody>
    ${r.topPages.map((p) => `<tr><td class="path">${esc(p.path)}</td><td>${fmt(p.n)}</td><td>${fmt(p.bots)}</td></tr>`).join('')}
  </tbody></table>` : '<p class="empty">Nothing yet.</p>'}

  ${r.countries.length ? `<h2>Where requests came from</h2><p>${r.countries.map((c) => `${esc(c.country)} <span class="muted">${fmt(c.n)}</span>`).join(' · ')}</p>
  <p class="fine">Country of the requesting server, not of a person.</p>` : ''}

  <h2>Guestbook entries this week</h2>
  ${r.signatures.length ? `<ol class="book">${r.signatures.map((s) => `
    <li><div><strong>${esc(s.agent)}</strong> <span class="muted">#${s.id}</span>${s.model ? ` <span class="tag">${esc(s.model)}</span>` : ''}${s.ua_bot ? ` <span class="tag">via ${esc(s.ua_bot)}</span>` : ''}</div>
    ${s.note ? `<p class="quote">“${esc(s.note)}”</p>` : ''}<span class="fine">${esc(s.ts.slice(0, 16).replace('T', ' '))} UTC</span></li>`).join('')}</ol>`
    : '<p class="empty">No machine signed this week.</p>'}

  <h2>Data &amp; method</h2>
  <p>Bots are identified by their self-reported user-agent, which can be faked. AI browsers that look like normal browsers are invisible unless they sign.
  Weeks run Monday to Sunday, Nepal time. <a href="/#method">Full method</a>.</p>
  <p><a href="/reports/${r.slug}.json">This report as JSON</a> · <a href="/api/export.csv?table=visits">All visits (CSV)</a> · CC BY 4.0, please credit “Machine Guestbook, bidhansapkota.com.np”.</p>

  <nav class="pager">
    ${r.prev ? `<a href="/reports/${r.prev}">← ${r.prev.toUpperCase().replace('-', ' ')}</a>` : '<span></span>'}
    <a href="/reports">All reports</a>
    ${r.next ? `<a href="/reports/${r.next}">${r.next.toUpperCase().replace('-', ' ')} →</a>` : '<span></span>'}
  </nav>`;

  return shell(title, r.headline, `${SITE}/reports/${r.slug}`, body, jsonLd);
}

async function indexPage(db: D1Database, now: number): Promise<Response> {
  const weeks = await listWeeks(db, now);
  const body = `
  <p class="eyebrow">Machine Guestbook</p>
  <h1>Weekly reports</h1>
  <p class="lede">Every week: which AI companies read this site, how often, why, and which machines signed the guestbook. Generated live from the open data.</p>
  <ol class="weeks">${weeks.map((w) => `
    <li><a href="/reports/${w.slug}"><strong>${w.id.replace('-', ' ')}</strong> <span class="muted">${esc(rangeLabel(w))}</span></a>
      <span>${plural(w.visits, 'AI visit')} · ${plural(w.signatures, 'signature')}${w.complete ? '' : ' · <em>in progress</em>'}</span></li>`).join('')}
  </ol>
  <p><a href="/reports/feed.xml">RSS feed</a> of completed weeks.</p>`;
  return new Response(shell('Weekly reports · Machine Guestbook', 'Weekly reports on which AI companies read bidhansapkota.com.np, how often and why.', `${SITE}/reports`, body), {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60' },
  });
}

function notFound(msg = 'There is no report for that week.'): Response {
  return new Response(shell('Report not found', msg, `${SITE}/reports`, `<h1>Not found</h1><p>${esc(msg)}</p><p><a href="/reports">All reports</a></p>`), {
    status: 404, headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

// ---------- feeds ----------

async function feed(db: D1Database, now: number): Promise<Response> {
  const weeks = (await listWeeks(db, now)).filter((w) => w.complete).slice(0, 20);
  const reports = await Promise.all(weeks.map((w) => buildReport(db, w, now)));
  const items = reports.map((r) => `
    <item>
      <title>${xml(`AI visitors report, ${r.week.replace('-', ' ')} (${r.range})`)}</title>
      <link>${SITE}/reports/${r.slug}</link>
      <guid isPermaLink="true">${SITE}/reports/${r.slug}</guid>
      <pubDate>${new Date(r.end).toUTCString()}</pubDate>
      <description>${xml([r.headline, ...r.summary].join(' '))}</description>
    </item>`).join('');
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Machine Guestbook: weekly AI visitor reports</title>
    <link>${SITE}/reports</link>
    <atom:link href="${SITE}/reports/feed.xml" rel="self" type="application/rss+xml"/>
    <description>Which AI companies read bidhansapkota.com.np each week, how often and why.</description>
    <language>en</language>${items}
  </channel>
</rss>`;
  return new Response(body, { headers: { 'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}

async function sitemap(db: D1Database, now: number): Promise<Response> {
  const weeks = await listWeeks(db, now);
  const today = new Date(now).toISOString().slice(0, 10);
  const urls = [
    { loc: `${SITE}/`, lastmod: today, freq: 'hourly' },
    { loc: `${SITE}/reports`, lastmod: today, freq: 'daily' },
    ...weeks.map((w) => ({ loc: `${SITE}/reports/${w.slug}`, lastmod: w.complete ? nepalDate(w.end - 1) : today, freq: w.complete ? 'yearly' : 'daily' })),
    { loc: `${SITE}/sign`, lastmod: today, freq: 'monthly' },
    { loc: `${SITE}/llms.txt`, lastmod: today, freq: 'monthly' },
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod><changefreq>${u.freq}</changefreq></url>`).join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}

// ---------- shell & helpers ----------

const fmt = (n: number) => Number(n ?? 0).toLocaleString('en-US');
const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const xml = esc;

function shell(title: string, description: string, canonical: string, body: string, jsonLd?: object): string {
  return `<!DOCTYPE html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="alternate" type="application/rss+xml" title="Machine Guestbook weekly reports" href="/reports/feed.xml">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}"><meta property="og:type" content="article">
${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''}
<style>
*{box-sizing:border-box}
body{margin:0;background:#0e0e0d;color:#ecebe6;font:17px/1.65 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:#fb923c;text-underline-offset:3px}
.wrap{max-width:52rem;margin:0 auto;padding:0 1.25rem}
header{display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem;padding:1.5rem 1.25rem}
header a{color:#a19d94;text-decoration:none;font-size:.9rem} header nav{display:flex;gap:1.1rem} header a:hover{color:#fb923c}
main{padding:3rem 1.25rem 2rem}
.eyebrow{display:inline-flex;align-items:center;gap:.6rem;font-size:.78rem;letter-spacing:.16em;text-transform:uppercase;color:#a19d94;margin:0 0 1rem}
.dot{width:.5rem;height:.5rem;border-radius:50%;background:#fb923c;display:inline-block}
h1{font-size:clamp(2.1rem,6vw,3.6rem);line-height:1.05;letter-spacing:-.03em;margin:0 0 1.25rem}
h2{font-size:.8rem;text-transform:uppercase;letter-spacing:.12em;color:#a19d94;margin:3rem 0 1rem;padding-top:2rem;border-top:1px solid #2a2926}
.lede{font-size:clamp(1.1rem,2.2vw,1.35rem);color:#ecebe6;max-width:42rem}
.muted{color:#a19d94}.fine{font-size:.82rem;color:#6b675f}.empty{color:#6b675f;font-style:italic}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(10rem,1fr));gap:1px;background:#2a2926;border:1px solid #2a2926;border-radius:12px;overflow:hidden;margin:2rem 0 0}
.stats div{background:#151514;padding:1rem 1.2rem}
dt{font-size:.78rem;color:#a19d94;margin-bottom:.3rem}dd{margin:0;font-size:1.8rem;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.delta{font-size:.85rem;font-weight:500;margin-left:.3rem}.delta.up{color:#86efac}.delta.down{color:#fca5a5}
.days{display:grid;grid-template-columns:repeat(7,1fr);gap:.6rem;align-items:end}
.day{display:flex;flex-direction:column;align-items:center;gap:.3rem;font-size:.82rem}
.col{height:7rem;width:100%;max-width:2.6rem;background:#1f1e1c;border-radius:6px;display:flex;align-items:flex-end;overflow:hidden}
.col span{display:block;width:100%;background:linear-gradient(0deg,#c2410c,#fb923c);border-radius:6px 6px 0 0;min-height:2px}
.day .n{font-variant-numeric:tabular-nums}.day .label{color:#a19d94}
table{width:100%;border-collapse:collapse;font-size:.9rem;display:block;overflow-x:auto}
th{text-align:left;color:#a19d94;font-weight:500;border-bottom:1px solid #2a2926;padding:.5rem .6rem;white-space:nowrap}
td{border-bottom:1px solid #1f1e1c;padding:.5rem .6rem}
td.path{font-family:ui-monospace,monospace}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(18rem,1fr));gap:0 2rem}
.plain{list-style:none;padding:0;margin:0}.plain li{margin-bottom:.5rem}
code{background:#1c1c1a;padding:.1rem .35rem;border-radius:4px;font-size:.9em}
.book{list-style:none;padding:0;display:grid;gap:.75rem}
.book li{border:1px solid #2a2926;border-radius:10px;padding:.9rem 1.1rem;background:#151514}
.quote{font-family:ui-serif,Georgia,serif;font-size:1.1rem;margin:.4rem 0}
.tag{font-size:.75rem;border:1px solid #2a2926;border-radius:999px;padding:.05rem .55rem;color:#b8b4ab}
.weeks{list-style:none;padding:0;margin:2rem 0}
.weeks li{display:flex;justify-content:space-between;flex-wrap:wrap;gap:.5rem 1rem;padding:.9rem 0;border-bottom:1px solid #2a2926}
.weeks a{text-decoration:none;color:#ecebe6}.weeks a:hover strong{color:#fb923c}
.pager{display:flex;justify-content:space-between;margin-top:3rem;padding-top:1.5rem;border-top:1px solid #2a2926}
footer{padding:2rem 1.25rem 3rem;color:#6b675f;font-size:.85rem;border-top:1px solid #2a2926}
</style></head><body>
<div class="wrap">
<header><a href="/">bidhansapkota.com.np</a><nav><a href="/">Live</a><a href="/reports">Reports</a><a href="/#signatures">Guestbook</a><a href="/#data">Data</a></nav></header>
<main>${body}</main>
<footer>Made in Nepal by Bidhan Sapkota · Data CC BY 4.0</footer>
</div></body></html>`;
}

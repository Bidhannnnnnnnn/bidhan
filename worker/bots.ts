// Known AI & search bots, matched by user-agent substring (case-insensitive).
// Order matters: more specific names first. User-agents are self-reported and can be faked.
export type BotKind = 'training' | 'search' | 'user' | 'search-engine';
export interface Bot { bot: string; operator: string; kind: BotKind }

const BOTS: Array<[string, string, BotKind]> = [
  // [user-agent token, operator, kind]
  ['GPTBot', 'OpenAI', 'training'],
  ['OAI-SearchBot', 'OpenAI', 'search'],
  ['ChatGPT-User', 'OpenAI', 'user'],
  ['Claude-SearchBot', 'Anthropic', 'search'],
  ['Claude-User', 'Anthropic', 'user'],
  ['ClaudeBot', 'Anthropic', 'training'],
  ['anthropic-ai', 'Anthropic', 'training'],
  ['Claude-Web', 'Anthropic', 'user'],
  ['Perplexity-User', 'Perplexity', 'user'],
  ['PerplexityBot', 'Perplexity', 'search'],
  ['Google-CloudVertexBot', 'Google', 'user'],
  ['GoogleOther', 'Google', 'training'],
  ['Googlebot', 'Google', 'search-engine'],
  ['bingbot', 'Microsoft', 'search-engine'],
  ['Applebot', 'Apple', 'search'],
  ['meta-externalagent', 'Meta', 'training'],
  ['meta-externalfetcher', 'Meta', 'user'],
  ['FacebookBot', 'Meta', 'training'],
  ['Bytespider', 'ByteDance', 'training'],
  ['Amazonbot', 'Amazon', 'search'],
  ['CCBot', 'Common Crawl', 'training'],
  ['cohere-training-data-crawler', 'Cohere', 'training'],
  ['cohere-ai', 'Cohere', 'user'],
  ['MistralAI-User', 'Mistral', 'user'],
  ['DuckAssistBot', 'DuckDuckGo', 'search'],
  ['YouBot', 'You.com', 'search'],
  ['AI2Bot', 'Allen Institute for AI', 'training'],
  ['Diffbot', 'Diffbot', 'training'],
];

const LOWER = BOTS.map(([token, operator, kind]) => ({ token: token.toLowerCase(), bot: token, operator, kind }));

export function classify(userAgent: string): Bot | null {
  const ua = userAgent.toLowerCase();
  for (const b of LOWER) if (ua.includes(b.token)) return { bot: b.bot, operator: b.operator, kind: b.kind };
  return null;
}

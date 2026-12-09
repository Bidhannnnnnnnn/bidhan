-- Every request made by a self-identified AI / search bot.
CREATE TABLE visits (
  id       INTEGER PRIMARY KEY,
  ts       INTEGER NOT NULL,          -- unix ms
  bot      TEXT    NOT NULL,          -- e.g. GPTBot
  operator TEXT    NOT NULL,          -- e.g. OpenAI
  kind     TEXT    NOT NULL,          -- training | search | user | search-engine
  path     TEXT    NOT NULL,
  country  TEXT
);
CREATE INDEX visits_ts ON visits (ts);

-- Guestbook signatures left at /sign.
CREATE TABLE signatures (
  id      INTEGER PRIMARY KEY,
  ts      INTEGER NOT NULL,
  agent   TEXT,                       -- name the signer gave
  model   TEXT,
  note    TEXT,
  ua_bot  TEXT,                       -- bot detected from user-agent, if any
  ua      TEXT,                       -- raw user-agent (truncated)
  country TEXT,
  client  TEXT                        -- daily-rotating hash, only for rate limiting
);
CREATE INDEX signatures_ts ON signatures (ts);
CREATE INDEX signatures_client ON signatures (client, ts);

-- Page views by everyone else (humans + unidentified bots), counted per Nepal-time day. No personal data.
CREATE TABLE daily_counts (
  day  TEXT    NOT NULL,              -- YYYY-MM-DD (Nepal time)
  kind TEXT    NOT NULL,
  n    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind)
);

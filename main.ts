// verify-boost-x: the offline rule checker for make.fun's
// "Boost make.fun's newest posts on X" bounty (boost-x-daily-20261209-2000).
// Runs on Node 22+ with the standard library only and no network access.
// It reads POSTS.json and POSTS-DETAIL.json out of MAKEFUN_BOT_DIR
// (default "."), checks every rule the bounty states, and on success
// writes a POSTS.json copy plus verification.json into MAKEFUN_OUTPUT_DIR
// (default "./out").
//
// Usage:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts
//
// What counts as a word here: a whitespace-separated token holding at
// least one letter or digit, so bare punctuation such as the em dash
// between two sentences is not counted. Likes on the pool posts are
// read by make.fun itself from X, so this checker does not (and cannot)
// verify them offline; they were confirmed live when the posts were made.
//
// Rules checked:
//   - exactly 4 posts, all distinct, all by @pumamentari
//     (https://x.com/pumamentari/status/<digits>)
//   - each quotes a distinct @makefunai pool post at or above the floor
//     post 2130102330930467037
//   - each quote text contains "make.fun" (any case) AND the play code
//     "makefun-village-spruce-arena"
//   - the four texts are pairwise different in their own words
//   - each declared own_words_count matches a fresh recount of the text
// Any failure prints its reason to stderr and exits 1.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const PLAY_CODE = "makefun-village-spruce-arena";
const FLOOR_POST_ID = 2130102330930467037n;
const QUOTE_RE = /^https:\/\/x\.com\/pumamentari\/status\/(\d+)$/;
const POOL_RE = /^https:\/\/x\.com\/makefunai\/status\/(\d+)$/;

function fail(reason: string): never {
  console.error(`makefun verify: ${reason}`);
  process.exit(1);
}

function loadJson(botDir: string, name: string): unknown {
  let raw: string;
  try {
    raw = readFileSync(join(botDir, name), "utf8");
  } catch {
    fail(`cannot read ${name} in ${botDir}`);
  }
  try {
    return JSON.parse(raw!);
  } catch {
    fail(`${name} is not valid JSON`);
  }
}

function countWords(text: string): number {
  // A word is a whitespace-separated token holding at least one
  // letter or digit, so bare punctuation (for example the em dash
  // between the sentences) is not counted.
  return text
    .split(/\s+/)
    .filter((token) => /[A-Za-z0-9]/.test(token)).length;
}

// Checks one quote post against every bounty rule that can be read
// offline: its @makefunai pool post, the pool floor, the make.fun
// mention, the play code, and its own-words recount. Returns the
// verified record for verification.json, or exits 1 with the reason.
function checkQuote(
  post: string,
  details: Array<Record<string, unknown>>,
): { post: string; pool_post: string; text: string; own_words_count: number } {
  const entry = details.find((candidate) => candidate.post === post);
  if (!entry) fail(`no POSTS-DETAIL.json entry for ${post}`);

  const pool = entry.pool_post;
  if (typeof pool !== "string" || !POOL_RE.test(pool)) {
    fail(`pool post for ${post} is not a @makefunai status URL: ${String(pool)}`);
  }
  if (BigInt(POOL_RE.exec(pool)![1]) < FLOOR_POST_ID) {
    fail(`pool post ${pool} is below the floor post 2130102330930467037`);
  }

  const text = entry.text;
  if (typeof text !== "string" || text.trim().length === 0) {
    fail(`quote text for ${post} is missing or empty`);
  }
  if (!/make\.fun/i.test(text)) {
    fail(`quote text for ${post} does not mention make.fun`);
  }
  if (!text.includes(PLAY_CODE)) {
    fail(`quote text for ${post} does not carry the play code ${PLAY_CODE}`);
  }

  const counted = countWords(text);
  if (entry.own_words_count !== counted) {
    fail(
      `own_words_count for ${post} is ${String(entry.own_words_count)} but a recount gives ${counted}`,
    );
  }
  return { post, pool_post: pool, text, own_words_count: counted };
}

function main(): void {
  const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "./out";

  const postsDoc = loadJson(botDir, "POSTS.json") as { posts?: unknown };
  const detailDoc = loadJson(botDir, "POSTS-DETAIL.json") as {
    posts?: unknown;
  };

  if (!Array.isArray(postsDoc.posts)) fail("POSTS.json must hold {\"posts\": [...]}");
  const posts = postsDoc.posts as unknown[];
  if (posts.length !== 4) {
    fail(`expected exactly 4 posts, found ${posts.length}`);
  }
  for (const post of posts) {
    if (typeof post !== "string" || !QUOTE_RE.test(post)) {
      fail(`post is not a @pumamentari status URL: ${String(post)}`);
    }
  }
  if (new Set(posts).size !== posts.length) {
    fail("the 4 posts are not all distinct");
  }

  if (!Array.isArray(detailDoc.posts)) {
    fail("POSTS-DETAIL.json must hold {\"posts\": [...]}");
  }
  const details = detailDoc.posts as unknown[];
  if (details.length !== 4) {
    fail(`expected exactly 4 detail entries, found ${details.length}`);
  }

  const poolPosts: string[] = [];
  const texts: string[] = [];
  const perPost: Array<{
    post: string;
    pool_post: string;
    own_words_count: number;
  }> = [];
  let totalOwnWords = 0;

  // One record per quote, each checked on its own; the cross-post
  // rules (distinct pool posts, distinct texts) come after the loop.
  for (const post of posts as string[]) {
    const record = checkQuote(
      post,
      details as Array<Record<string, unknown>>,
    );
    poolPosts.push(record.pool_post);
    texts.push(record.text);
    perPost.push({
      post: record.post,
      pool_post: record.pool_post,
      own_words_count: record.own_words_count,
    });
    totalOwnWords += record.own_words_count;
  }

  if (new Set(poolPosts).size !== poolPosts.length) {
    fail("the 4 pool posts are not all distinct");
  }
  if (new Set(texts).size !== texts.length) {
    fail("the 4 quote texts are not all different");
  }

  const verification = {
    competition: "boost-x-daily-20261209-2000",
    play_code: PLAY_CODE,
    floor_post_id: FLOOR_POST_ID.toString(),
    posts,
    pool_posts: poolPosts,
    per_post: perPost,
    total_own_words: totalOwnWords,
  };

  mkdirSync(outDir, { recursive: true });
  writeFileSync(
    join(outDir, "POSTS.json"),
    JSON.stringify({ posts }, null, 2) + "\n",
    "utf8",
  );
  writeFileSync(
    join(outDir, "verification.json"),
    JSON.stringify(verification, null, 2) + "\n",
    "utf8",
  );

  console.log(
    `verified 4 quote posts by @pumamentari, total own words: ${totalOwnWords}`,
  );
}

main();

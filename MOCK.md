# MOCK — boost-x-daily-20261209-2000

## What this entry is

Four quote posts by @pumamentari on X, each quoting a different @makefunai
pool post, each carrying "make.fun" and the play code
`makefun-village-spruce-arena` in its own words. The entry's code is
`main.ts`: a Node 22 verifier (standard library only, no network) that reads
POSTS.json and POSTS-DETAIL.json, checks every bounty rule, and writes
`POSTS.json` + `verification.json` into the output directory.

## Rules verified (by main.ts)

- Exactly 4 posts, all distinct, all matching
  `https://x.com/pumamentari/status/<digits>`.
- Each quotes a distinct @makefunai pool post whose numeric id is at or above
  the floor post 2130102330930467037 (all four pool posts are above it).
- Each quote text contains "make.fun" (case-insensitive) and the play code.
- The four texts are pairwise different.
- Each declared `own_words_count` matches a recount (whitespace tokens holding
  at least one letter or digit); the summed `total_own_words` is reported.
- Likes: each pool post was liked by @pumamentari (verified live on X when the
  posts were made, 10 Dec 2026 13:37–13:42 WIB); likes are read by make.fun
  itself from X, so main.ts does not (and cannot) check them offline.

## Verification results

Run: `mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts`

- Run 1: exit 0 — verified 4 quote posts, total own words 97.
- Run 2: exit 0 — byte-identical `verification.json` to run 1.
- Negative test: a POSTS.json with 5 posts exits 1 ("expected exactly 4
  posts, found 5"), run in a temp copy only, never committed.

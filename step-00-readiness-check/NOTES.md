# Step 00: Readiness check: my notes

## Tool versions

| Tool | Version |
| --- | --- |
| node | v26.14.0 |
| npm | 11.21.3 |
| git | 2.37.1 |
| wrangler (`npx wrangler --version`) | 4.172.1 |

Node meets the "24.22.1 or later" requirement. The bootcamp targets Node 24 LTS, so if something breaks in a later step, switching to Node 24 is the first thing to try.

## The seven checks

| Check | Passed? | What I read |
| --- | --- | --- |
| 1. Git and GitHub | Yes: forked and cloned in GitHub Desktop; commit, tag `step-00-done` and push done by me | — |
| 2. The terminal | Yes, first try | — |
| 3. Reading TypeScript | Yes, with a hint on question 3 (what `checkStock` returns on a 404) | — |
| 4. HTTP, JSON and APIs | Yes, first try | — |
| 5. SQL basics | Yes, first try | — |
| 6. Keeping secrets safe | Yes, on the second try (mixed up `.env`/`process.env` with `.dev.vars`/`env.NEON_URL`, and missed `wrangler secret put`) | — |
| 7. Working with Claude in a Claude project | Yes: started `build-mcp-server` myself (answer: remote server over Streamable HTTP) and checked Claude's permissions against my project settings | — |

## Reflection

- **What I learned:** it refreshed my memory about typescript and sql.
- **What was hard and how I got past it:** I got confused about env variables used in typescript and by wrangler of cloudfares.
- **What I'll learn next on my own:** sql

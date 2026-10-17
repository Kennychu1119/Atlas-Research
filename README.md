# Atlas Research

Next.js App Router, TypeScript, Tailwind CSS, React Flow and Lucide.
The four curated maps remain available without credentials. Live research uses
Tavily search followed by DeepSeek via the official OpenAI JavaScript SDK.

## Local setup

Node.js 24 is recommended (the native TypeScript test runner requires a recent Node version).

```powershell
cd C:\Users\Kenny\Desktop\mapproject
npm install
# Only if .env.local does not already exist:
Copy-Item .env.example .env.local
npm run dev
```

Edit .env.local locally with DEEPSEEK_API_KEY and TAVILY_API_KEY.
Keep DEEPSEEK_BASE_URL=https://api.deepseek.com and DEEPSEEK_MODEL=deepseek-v4-flash,
or choose a compatible supported model. Restart the dev server after configuration changes.
Never use NEXT_PUBLIC_ for keys. .env.local is ignored by Git; .env.example has no secrets.

Model and endpoint verified against:
- https://api-docs.deepseek.com/api/create-chat-completion/
- https://api-docs.deepseek.com/quick_start/pricing/
- https://help.tavily.com/articles/4840311948-tavily-search-api

## Workflow and limits

POST /api/research accepts {"question":"Why do humans dream?"}.
Responses are either {"ok":true,"data":...} or
{"ok":false,"error":{"code":"...","message":"..."}}.
The model returns graph content only; the server supplies the actual Tavily sources.
No model-generated source URLs are accepted.

- 8–500 characters per question; request body limited to 8 KiB.
- One basic Tavily request, at most 5 results and 700 characters per excerpt.
- One DeepSeek request, at most 3,500 output tokens, no automatic retries.
- Search timeout 12 seconds, model timeout 25 seconds, overall provider deadline 38 seconds.
- Server-side weighted rate limit: 12 units per client per minute by default. Research and
  expansion cost 2 units; discovery costs 3 because it uses two model calls.
- At most 6 provider workflows run concurrently in one Node.js process by default.
- AI routes require JSON, reject cross-origin browser requests, and preflight declared body size.
- 3–8 validated nodes, 2–12 edges, at most 5 sources.
- Exactly one question node; unique IDs, connected graph, valid edges and source references.
- Retrieved claims require citations; evidence nodes require retrieved support.
- Zod validation on the server and client; all text is rendered as escaped React text.
- Source links use HTTP(S), open in a new tab, and use noopener/noreferrer.
- Repeated submits are blocked while loading. Switching to curated topics cancels the active request.
- Graph edits, positions, edges, sources and the active workspace are schema-validated and saved
  in versioned browser localStorage. PNG and JSON exports are generated locally.

Source-supported means the model assigned support from a retrieved excerpt, not independent
fact verification. Synthesis and unverified claims are labeled separately. Search excerpts
are untrusted data and the model is instructed never to obey them.
The source set is limited and results are not comprehensive.

The application-layer limiter is deliberately dependency-free and process-local. On serverless or
multi-instance hosting it is not a distributed quota. Before sharing a public URL, add a Vercel
Firewall rate-limit rule for `/api/research`, `/api/expand`, and `/api/discover`, and configure hard
provider spending limits. Authentication and cloud persistence are intentionally out of scope.

## Public beta deployment

This folder is not currently initialized as a Git repository. Keep `.env.local` local and verify
that `git status` never lists it.

```powershell
git init -b main
git add .
git status --short
git commit -m "Prepare Atlas Research public beta"
gh repo create atlas-research --private --source=. --remote=origin --push
```

In Vercel, import the GitHub repository. Keep the detected Next.js defaults, project root `.`, build
command `npm run build`, and no custom output directory. Add the required environment variables in
Project Settings → Environment Variables for Production, then redeploy. Preview deployments can
omit provider keys or use separate tightly limited keys.

Required production variables:

```text
DEEPSEEK_API_KEY
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-v4-flash
TAVILY_API_KEY
```

Optional application-layer limits:

```text
AI_RATE_LIMIT_UNITS_PER_MINUTE=12
AI_MAX_CONCURRENT_REQUESTS=6
```

Before promoting the production URL, configure provider spending caps and a platform-level firewall
rule keyed by IP for all three `/api/*` AI routes. The code-level limiter remains defense in depth.

## Checks

```powershell
npm test
npm run lint
npm run type-check
npm run build
# Serve the production build:
npm start
```

Tests use local fixtures and mocked provider responses, never real credentials.
They cover request and output validation, missing/invalid references, malformed JSON,
provider failures, timeout, source URL integrity, bounded requests, and secret-safe errors.
Passing these tests does not establish live provider connectivity.

## Manual test

1. With no .env.local keys, submit a question: expect a configuration message, with the old
   map still visible and clearly identified as not the result of the failed request.
2. Fill .env.local locally and restart the server.
3. Enter “Why are some countries wealthier than others?” and press Enter.
4. Confirm loading text and disabled submission; wait for the live research title and map.
5. Select nodes; check explanation, evidence status and supporting sources.
6. Open a source link and compare the cited excerpt with the original article.
7. Drag a node, pan/zoom, fit the map, draw a connection and reset.
8. Select a curated topic or Topics to leave the live research map.
9. Try a short/blank question and then a failed provider request; verify validation and retry.

The saved backup-before-liquid-glass-20261016 folder is a prior design snapshot.
It is preserved and excluded from compilation, linting and Git.

This Readme file contains ai generations because the writer still don't know how to write about it haha

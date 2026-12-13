# Free AI SEO Tool (repo: clickshield-seo)

A Google-style home page where you enter a page URL and get an edited title tag, meta description, H1 and opening copy written to earn the click an AI search summary would otherwise answer, plus specific copy recommendations and ready-to-paste JSON-LD.

## How it works
- `dist/index.html`, `home.js`, `optimize.js`: the home screen and the copy engine. The engine is rule-based (no AI service, no API key): it reads the page's own title, meta description, H1, opening paragraphs, subheads, and whether it has a tool, table, checklist or structured data, then writes edits from templates that never claim a feature the page lacks.
- `functions/api/fetch.js`: Cloudflare Pages Function (`GET /api/fetch?url=...`) that fetches a public page server-side so there are no CORS errors. It allows only http/https on default ports, blocks credentials, IP literals, localhost and internal TLDs, revalidates every redirect (max 5), times out at 8 seconds, caps responses at 1.5 MB, accepts HTML only, and returns `{ url, status, html }`.
- If a site blocks the fetch (403, timeout, bot check), the page shows one line and opens the paste box (HTML or plain copy).
- `dist/playbook/`: ten industry playbooks plus a hub, linked from the home page. `dist/workbench/` keeps the previous audit, title rewriter and AI Summary Gap tools (noindex).
- Scoring is a structural estimate, not a measurement of rankings, AI Overviews or CTR.

## Develop and deploy
- `node scripts/build.cjs` regenerates the playbook pages, `robots.txt` and `sitemap.xml`. Then run `node test.cjs`.
- Deploy from this directory so the `functions/` folder is bundled: `npx wrangler pages deploy dist --project-name clickshield-seo --branch main`. No build command, no dependencies.
- Canonical URLs and the sitemap use https://freeaiseotool.com; update `BASE` in `scripts/build.cjs` and the canonical in `dist/index.html` when a custom domain is attached.

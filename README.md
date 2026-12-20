# Bulk PageSpeed Insights & Core Web Vitals Checker: MCP server and agent skill

<img src="https://raw.githubusercontent.com/plinth-labs-dev/bulk-pagespeed-mcp/main/assets/icon.png" alt="" width="96" height="96" align="right">

[![Glama MCP server](https://img.shields.io/badge/Glama-MCP%20server-6D5DFC)](https://glama.ai/mcp/servers/plinth-labs-dev/bulk-pagespeed-mcp)
[![npm](https://img.shields.io/npm/v/bulk-pagespeed-mcp)](https://www.npmjs.com/package/bulk-pagespeed-mcp)

Check **PageSpeed scores and Core Web Vitals for hundreds of URLs, or a whole sitemap, in one call**, instead of pasting pages into PageSpeed Insights one at a time. Each URL gets:

- the Lighthouse performance score (plus accessibility, best-practices and SEO if you ask),
- real-user Chrome UX Report (CrUX) field data: p75 **LCP, INP, CLS**, FCP, TTFB with GOOD / NEEDS_IMPROVEMENT / POOR ratings,
- a **PASSED / FAILED** Core Web Vitals assessment using Google's thresholds,
- the top fixes, ranked by estimated time saved.

The audits run on the [Bulk PageSpeed Insights & Core Web Vitals Checker](https://apify.com/plinth-labs/core-web-vitals-pagespeed-bulk-auditor) Actor on Apify, under your own free Google API key. This repo makes it easy to use from AI agents:

| | What it is | Use it with |
|---|---|---|
| [`src/`](src) | A small MCP server with one tool, `audit_core_web_vitals` | Claude Desktop, Claude Code, Cursor, any MCP client |
| [`skills/bulk-pagespeed-audit/`](skills/bulk-pagespeed-audit/SKILL.md) | An agent skill (`SKILL.md`) with the steps and an API example | Claude Code / Agent Skills, or any agent that can run `curl` |

## You need
1. An **Apify API token** (free account; Console → Settings → API & Integrations). Audits cost about **$0.004 per URL per device** with Lighthouse, or **$0.001** for a field-data-only check. See the [Pricing tab](https://apify.com/plinth-labs/core-web-vitals-pagespeed-bulk-auditor/pricing).
2. A free **Google API key** with *PageSpeed Insights API* and *Chrome UX Report API* enabled (about 2 minutes; steps in the [Actor README](https://apify.com/plinth-labs/core-web-vitals-pagespeed-bulk-auditor)).

Both are read from environment variables only. Don't paste them into chat.

## MCP server

Nothing to clone: it runs from npm with `npx`.

Claude Code:

```bash
claude mcp add bulk-pagespeed -e APIFY_TOKEN=... -e GOOGLE_API_KEY=... -- npx -y bulk-pagespeed-mcp
```

Claude Desktop / Cursor (`mcpServers` config):

```json
{
  "mcpServers": {
    "bulk-pagespeed": {
      "command": "npx",
      "args": ["-y", "bulk-pagespeed-mcp"],
      "env": { "APIFY_TOKEN": "your-apify-token", "GOOGLE_API_KEY": "your-google-key" }
    }
  }
}
```

Then ask: *"Check Core Web Vitals for every page in https://example.com/sitemap.xml, mobile and desktop, max $2."*

### Tool: `audit_core_web_vitals`

| Argument | Type | |
|---|---|---|
| `urls` | string[] | **Required.** Pages, or a `sitemap.xml` (expanded into its pages) |
| `strategies` | `"mobile"` / `"desktop"`[] | Default `["mobile"]` |
| `maxUrls` | integer | Cap for large sitemaps. Default 50 |
| `includeLabData` | boolean | `false` = fast, cheaper real-user (CrUX) check only |
| `categories` | string[] | Extra Lighthouse scores: `accessibility`, `best-practices`, `seo` |
| `maxTotalChargeUsd` | number | Spending cap for the run |

It returns a one-line summary (how many pages passed or failed) and the full rows as JSON.

### No install: Apify's hosted MCP server

If you'd rather not run anything locally, Apify's own MCP server can expose the Actor directly:

```json
{ "mcpServers": { "apify": { "url": "https://mcp.apify.com?tools=plinth-labs/core-web-vitals-pagespeed-bulk-auditor" } } }
```

Pass your Google key as `apiKey` in the tool input.

## Agent skill

Copy `skills/bulk-pagespeed-audit/` into your skills folder (for Claude Code: `~/.claude/skills/` or `.claude/skills/` in a project). The agent then knows when to run a bulk audit, how to call it, and how to read the results.

## Example row

```json
{
  "url": "https://example.com/",
  "strategy": "mobile",
  "status": "OK",
  "cwvAssessment": "FAILED",
  "performanceScore": 62,
  "fieldLcpMs": 2900, "fieldLcpRating": "NEEDS_IMPROVEMENT",
  "fieldInpMs": 180,  "fieldInpRating": "GOOD",
  "fieldCls": 0.04,   "fieldClsRating": "GOOD",
  "opportunities": [{ "id": "render-blocking-insight", "title": "Render blocking requests", "savingsMs": 850 }]
}
```

## Development

```bash
npm install && npm test   # runs the MCP server against a local mock of the Apify API
```

MIT licensed. Made by Plinth Labs. Questions or bugs: open an issue here or on the [Actor's Issues tab](https://apify.com/plinth-labs/core-web-vitals-pagespeed-bulk-auditor/issues).

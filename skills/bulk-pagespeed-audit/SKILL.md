---
name: bulk-pagespeed-audit
description: Check PageSpeed Insights scores and Core Web Vitals (LCP, INP, CLS) for many URLs or a whole sitemap at once, with real-user CrUX field data, pass/fail and top fixes. Use when asked to audit site speed, run a bulk PageSpeed test, check Core Web Vitals for a list of pages, or monitor performance regressions.
---

# Bulk PageSpeed & Core Web Vitals audit

Runs the [Bulk PageSpeed Insights & Core Web Vitals Checker](https://apify.com/plinth-labs/core-web-vitals-pagespeed-bulk-auditor) Actor on Apify. One row per URL and device.

## Needs
- `APIFY_TOKEN` in the environment (Apify Console → Settings → API & Integrations). Runs are billed to that account: about $0.004 per URL per device with a Lighthouse audit, $0.001 for a field-data-only check.
- `GOOGLE_API_KEY` in the environment: a free Google Cloud key with **PageSpeed Insights API** and **Chrome UX Report API** enabled. Without it the Actor returns a single `SAMPLE` row and audits nothing.
- Never print either value or put it in a file.

## Steps
1. Collect the URLs. A sitemap URL (`https://site.com/sitemap.xml`) can go in the list; it's expanded into its pages. Set `maxUrls` to cap a large sitemap (default 50).
2. Pick the input. Only `urls` is required.
   - Fast, cheap real-user check: `"includeLabData": false`.
   - Mobile and desktop: `"strategies": ["mobile", "desktop"]` (doubles the audits).
   - Always pass a spending cap with `maxTotalChargeUsd` when the list is long.
3. Run it. If the `audit_core_web_vitals` MCP tool from this repo is available, call it. Otherwise use the API:

```bash
curl -s -X POST "https://api.apify.com/v2/acts/plinth-labs~core-web-vitals-pagespeed-bulk-auditor/run-sync-get-dataset-items?maxTotalChargeUsd=1" \
  -H "Authorization: Bearer $APIFY_TOKEN" -H "Content-Type: application/json" \
  -d "{\"urls\":[\"https://example.com/\",\"https://example.com/pricing\"],\"apiKey\":\"$GOOGLE_API_KEY\"}"
```

   `run-sync-get-dataset-items` waits up to 5 minutes. A Lighthouse audit takes 10–30 s and 5 run in parallel, so use it for up to ~50 audits; for more, start the run with `/runs`, poll `/v2/actor-runs/{id}?waitForFinish=60`, then read `/v2/datasets/{defaultDatasetId}/items`.
4. Report. Lead with how many pages PASSED / FAILED Core Web Vitals (`cwvAssessment`), then the worst pages by `performanceScore` and their failing field metrics (`fieldLcpRating`, `fieldInpRating`, `fieldClsRating`), then the top `opportunities` (ranked by `savingsMs`). Say when `fieldDataLevel` is `origin` (whole-site data, the page has too little traffic) or `INSUFFICIENT_DATA`.

## Reading the rows
- `status`: `OK`, `PARTIAL` (lab or field part failed, see `errors`), `ERROR` (not charged), `SAMPLE` (no Google key).
- Core Web Vitals pass when p75 LCP ≤ 2500 ms, INP ≤ 200 ms and CLS ≤ 0.1.
- Lab scores move a few points between runs. Judge with field data; treat score changes under 10 points as noise.

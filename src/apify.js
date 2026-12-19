// Thin Apify API client: start the Actor, wait for it, return the dataset items.
export const ACTOR_ID = 'plinth-labs~core-web-vitals-pagespeed-bulk-auditor';
const API = process.env.APIFY_API_BASE_URL || 'https://api.apify.com';
const TERMINAL = new Set(['SUCCEEDED', 'FAILED', 'TIMED-OUT', 'ABORTED']);

async function call(path, { token, method = 'GET', body, fetchImpl = fetch } = {}) {
    const res = await fetchImpl(`${API}${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (!res.ok) {
        let msg = text;
        try { msg = JSON.parse(text).error?.message ?? text; } catch { /* keep raw text */ }
        throw new Error(`Apify API ${res.status}: ${String(msg).slice(0, 300)}`);
    }
    return JSON.parse(text);
}

/**
 * @param {object} args tool arguments (urls, strategies, maxUrls, includeLabData, categories, maxTotalChargeUsd)
 * @param {{apifyToken?: string, googleApiKey?: string, fetchImpl?: typeof fetch, maxWaitMs?: number}} opts
 */
export async function runAudit(args, { apifyToken, googleApiKey, fetchImpl = fetch, maxWaitMs = 20 * 60_000 } = {}) {
    if (!apifyToken) throw new Error('Set the APIFY_TOKEN environment variable (Apify Console → Settings → API & Integrations).');
    if (!Array.isArray(args?.urls) || !args.urls.length) throw new Error('Give at least one URL in "urls".');
    const input = {
        urls: args.urls,
        ...(googleApiKey ? { apiKey: googleApiKey } : {}),
        ...(args.strategies ? { strategies: args.strategies } : {}),
        ...(args.maxUrls ? { maxUrls: args.maxUrls } : {}),
        ...(typeof args.includeLabData === 'boolean' ? { includeLabData: args.includeLabData } : {}),
        ...(args.categories ? { categories: args.categories } : {}),
    };
    const q = new URLSearchParams({ waitForFinish: '60' });
    if (args.maxTotalChargeUsd) q.set('maxTotalChargeUsd', String(args.maxTotalChargeUsd));
    const opts = { token: apifyToken, fetchImpl };
    let run = (await call(`/v2/acts/${ACTOR_ID}/runs?${q}`, { ...opts, method: 'POST', body: input })).data;
    const deadline = Date.now() + maxWaitMs;
    while (!TERMINAL.has(run.status)) {
        if (Date.now() > deadline) throw new Error(`Run ${run.id} is still ${run.status}. Results will be in dataset ${run.defaultDatasetId} when it finishes.`);
        run = (await call(`/v2/actor-runs/${run.id}?waitForFinish=60`, opts)).data;
    }
    const items = await call(`/v2/datasets/${run.defaultDatasetId}/items?clean=true&format=json`, opts);
    if (run.status !== 'SUCCEEDED' && !items.length) throw new Error(`Run ${run.id} ended ${run.status}: ${run.statusMessage ?? 'no results'}`);
    return { run: { id: run.id, status: run.status, statusMessage: run.statusMessage }, items };
}

export function summarize(items) {
    const rows = items.filter((i) => i.status !== 'SAMPLE');
    if (!rows.length && items.length) return 'Only a SAMPLE row came back: set GOOGLE_API_KEY (PageSpeed Insights API + Chrome UX Report API enabled).';
    const count = (s) => rows.filter((r) => r.cwvAssessment === s).length;
    const errors = rows.filter((r) => r.status === 'ERROR').length;
    return `${rows.length} results: ${count('PASSED')} passed Core Web Vitals, ${count('FAILED')} failed, `
        + `${count('INSUFFICIENT_DATA')} without enough real-user data, ${errors} errors (not charged).`;
}

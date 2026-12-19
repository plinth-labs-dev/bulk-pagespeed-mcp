#!/usr/bin/env node
// MCP server: bulk PageSpeed Insights + Core Web Vitals audits through the
// "Bulk PageSpeed Insights & Core Web Vitals Checker" Actor on Apify.
// Secrets come only from environment variables: APIFY_TOKEN and GOOGLE_API_KEY.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { runAudit, summarize } from './apify.js';

const server = new McpServer({ name: 'bulk-pagespeed-core-web-vitals', version: '0.1.0' });

server.registerTool(
    'audit_core_web_vitals',
    {
        title: 'Bulk PageSpeed & Core Web Vitals audit',
        description:
            'Check PageSpeed Insights scores and Core Web Vitals for many URLs (or a sitemap.xml) at once. '
            + 'Returns one row per URL and device: Lighthouse performance score, real-user CrUX field data '
            + '(p75 LCP, INP, CLS, FCP, TTFB) with GOOD/NEEDS_IMPROVEMENT/POOR ratings, a PASSED/FAILED '
            + 'Core Web Vitals assessment, and the top fixes ranked by time saved. Paid per audit on Apify '
            + '(about $0.004 per URL per device with lab data, $0.001 field-only).',
        inputSchema: {
            urls: z.array(z.string().min(1)).min(1)
                .describe('Required. Pages to audit, e.g. ["https://example.com/", "example.com/pricing"]. A sitemap URL (…/sitemap.xml) is expanded into its pages.'),
            strategies: z.array(z.enum(['mobile', 'desktop'])).min(1).optional()
                .describe('Devices to test. Default ["mobile"].'),
            maxUrls: z.number().int().min(1).max(10000).optional()
                .describe('Upper limit on unique URLs (sitemaps can be large). Default 50.'),
            includeLabData: z.boolean().optional()
                .describe('Run a Lighthouse lab audit (slower, ~10–30 s per URL). Set false for a fast, cheaper real-user field-data-only check. Default true.'),
            categories: z.array(z.enum(['accessibility', 'best-practices', 'seo'])).optional()
                .describe('Extra Lighthouse category scores besides performance.'),
            maxTotalChargeUsd: z.number().positive().optional()
                .describe('Spending cap for this run in USD. The Actor stops starting audits before it would exceed it.'),
        },
    },
    async (args) => {
        try {
            const { items, run } = await runAudit(args, { apifyToken: process.env.APIFY_TOKEN, googleApiKey: process.env.GOOGLE_API_KEY });
            const summary = summarize(items);
            return {
                content: [
                    { type: 'text', text: `${summary}\nRun ${run.id} ${run.status}.` },
                    { type: 'text', text: JSON.stringify(items, null, 2) },
                ],
                isError: run.status !== 'SUCCEEDED' && items.length === 0,
            };
        } catch (e) {
            return { content: [{ type: 'text', text: `Audit failed: ${e.message}` }], isError: true };
        }
    },
);

await server.connect(new StdioServerTransport());

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { startMock } from './mock-apify.mjs';
import { summarize } from '../src/apify.js';

async function connect(env) {
    const client = new Client({ name: 'test', version: '1.0.0' });
    await client.connect(new StdioClientTransport({ command: process.execPath, args: ['src/index.js'], env: { PATH: process.env.PATH, ...env } }));
    return client;
}

test('lists one tool with urls required', async () => {
    const client = await connect({});
    const { tools } = await client.listTools();
    assert.equal(tools.length, 1);
    assert.equal(tools[0].name, 'audit_core_web_vitals');
    assert.deepEqual(tools[0].inputSchema.required, ['urls']);
    await client.close();
});

test('runs the Actor, polls, returns rows and a summary; key goes in input, token in header', async () => {
    const { server, calls, base } = await startMock();
    const client = await connect({ APIFY_TOKEN: 'good', GOOGLE_API_KEY: 'gkey', APIFY_API_BASE_URL: base });
    const r = await client.callTool({ name: 'audit_core_web_vitals', arguments: { urls: ['a.com', 'b.com', 'bad'], strategies: ['mobile'], maxTotalChargeUsd: 0.5 } });
    assert.equal(r.isError, false);
    assert.match(r.content[0].text, /3 results: 1 passed Core Web Vitals, 1 failed, 0 without enough real-user data, 1 errors/);
    assert.equal(JSON.parse(r.content[1].text).length, 3);
    const start = calls.find((c) => c.method === 'POST');
    assert.match(start.url, /maxTotalChargeUsd=0.5/);
    assert.equal(start.body.apiKey, 'gkey');
    assert.deepEqual(start.body.urls, ['a.com', 'b.com', 'bad']);
    assert.ok(calls.every((c) => !c.url.includes('token=')));
    await client.close(); server.close();
});

test('clear errors: missing token, bad token, empty urls', async () => {
    const { server, base } = await startMock();
    let client = await connect({ APIFY_API_BASE_URL: base });
    let r = await client.callTool({ name: 'audit_core_web_vitals', arguments: { urls: ['a.com'] } });
    assert.equal(r.isError, true); assert.match(r.content[0].text, /APIFY_TOKEN/);
    await client.close();
    client = await connect({ APIFY_TOKEN: 'wrong', APIFY_API_BASE_URL: base });
    r = await client.callTool({ name: 'audit_core_web_vitals', arguments: { urls: ['a.com'] } });
    assert.equal(r.isError, true); assert.match(r.content[0].text, /401/);
    r = await client.callTool({ name: 'audit_core_web_vitals', arguments: { urls: [] } });
    assert.equal(r.isError, true);
    await client.close(); server.close();
});

test('summarize flags a SAMPLE-only result (no Google key)', () => {
    assert.match(summarize([{ status: 'SAMPLE' }]), /GOOGLE_API_KEY/);
});

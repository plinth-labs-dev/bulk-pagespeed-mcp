// Local stand-in for the Apify API used by the tests.
import http from 'node:http';
export function startMock() {
    const calls = [];
    let polls = 0;
    const server = http.createServer((req, res) => {
        let body = '';
        req.on('data', (c) => { body += c; });
        req.on('end', () => {
            calls.push({ method: req.method, url: req.url, auth: req.headers.authorization, body: body ? JSON.parse(body) : null });
            const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
            if (req.headers.authorization !== 'Bearer good') return send(401, { error: { type: 'user-or-token-not-found', message: 'User was not found or authentication token is not valid' } });
            if (req.method === 'POST' && req.url.startsWith('/v2/acts/plinth-labs~core-web-vitals-pagespeed-bulk-auditor/runs')) return send(201, { data: { id: 'run1', status: 'RUNNING', defaultDatasetId: 'ds1' } });
            if (req.url.startsWith('/v2/actor-runs/run1')) { polls++; return send(200, { data: { id: 'run1', status: polls > 1 ? 'SUCCEEDED' : 'RUNNING', defaultDatasetId: 'ds1' } }); }
            if (req.url.startsWith('/v2/datasets/ds1/items')) return send(200, [
                { url: 'https://a.com/', strategy: 'mobile', status: 'OK', cwvAssessment: 'PASSED', performanceScore: 91 },
                { url: 'https://b.com/', strategy: 'mobile', status: 'OK', cwvAssessment: 'FAILED', performanceScore: 40 },
                { url: 'bad', status: 'ERROR', errors: ['Not a valid URL: bad'] },
            ]);
            send(404, { error: { message: 'not found' } });
        });
    });
    return new Promise((r) => server.listen(0, '127.0.0.1', () => r({ server, calls, base: `http://127.0.0.1:${server.address().port}` })));
}

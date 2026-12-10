const test = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const path = require('node:path');
const loadPackage = createRequire(path.join(process.env.NSTDATA_TEST_PACKAGE_ROOT || path.resolve(__dirname, '..'), 'package.json'));
const { NstdataCrawl } = loadPackage('./dist/nodes/NstdataCrawl/NstdataCrawl.node.js');

function context(parameters, request, count = 1) {
	return {
		getInputData: () => Array.from({ length: count }, () => ({ json: {} })),
		getNodeParameter: (name, i) => typeof parameters[name] === 'function' ? parameters[name](i) : parameters[name],
		getNode: () => ({ name: 'Nstdata Crawl', type: '@nstdata-ai/n8n-nodes-nstdata.nstdataCrawl', typeVersion: 1, parameters: {} }),
		getExecutionCancelSignal: () => undefined,
		continueOnFail: () => true,
		helpers: { httpRequestWithAuthentication: (_, options) => request(options) },
	};
}
const envelope = (data) => ({ err: false, code: 200, data });
const run = (ctx) => new NstdataCrawl().execute.call(ctx);

test('processing/success:false is pending, not failed; resume the same task and read Markdown', async () => {
	let submissions = 0;
	let polls = 0;
	let reads = 0;
	const ctx = context({
		operation: 'scrape', formats: ['markdown'], url: 'https://example.org/', options: {}, resultMode: 'wait',
	}, (request) => {
		if (request.method === 'POST') {
			submissions++;
			return envelope({ id: 'task-1', status: 'processing' });
		}
		if (request.url.endsWith('/task-1')) {
			polls++;
			if (polls === 1) return envelope({ status: 'processing', success: false });
			return envelope({ status: 'completed', success: true, data: { markdownRef: 'ref', truncated: true } });
		}
		assert.equal(request.qs.st, 'ref');
		reads++;
		return Buffer.from('# Page');
	});
	const [[item]] = await run(ctx);
	assert.equal(item.json.markdown, '# Page');
	assert.equal(item.json.truncated, true);
	assert.deepEqual([submissions, polls, reads], [1, 2, 1]);
});

test('invalid URL does not block the next item under Continue on Error; submit-only performs no reads', async () => {
	let calls = 0;
	const ctx = context({
		operation: 'scrape', formats: ['markdown'], url: (i) => ['invalid', 'https://example.com'][i],
		options: {}, resultMode: 'submit',
	}, (req) => {
		assert.equal(req.method, 'POST');
		calls++;
		return envelope({ id: 'task-2', status: 'processing' });
	}, 2);
	const [[bad, ok]] = await run(ctx);
	assert.match(bad.json.error, /URL/);
	assert.deepEqual([bad.pairedItem.item, ok.pairedItem.item], [0, 1]);
	assert.equal(ok.json.taskId, 'task-2');
	assert.equal(calls, 1);
});

test('return the existing task ID when the polling window expires', async () => {
	const ctx = context({
		operation: 'scrape', formats: ['markdown'], url: 'https://example.org/', options: { waitSeconds: 1 }, resultMode: 'wait',
	}, (req) => envelope(req.method === 'POST' ? { id: 'keep-this-task' } : { status: 'processing', success: false }));
	const [[item]] = await run(ctx);
	assert.equal(item.json.taskId, 'keep-this-task');
	assert.equal(item.json.timedOut, true);
	assert.equal(item.json.error, undefined);
});

test('the default connection uses the saved Crawl credential and only tests account information', async () => {
	const { NstdataCrawlApi } = loadPackage('./dist/credentials/NstdataCrawlApi.credentials.js');
	const credential = new NstdataCrawlApi();
	const description = new NstdataCrawl().description;
	const auth = description.properties.find((p) => p.name === 'authType').default;
	assert.equal(auth, credential.name);
	assert.ok(description.credentials.find((c) => c.name === auth && c.required));
	assert.deepEqual(credential.authenticate.properties.headers, { 'X-API-Key': '={{$credentials.apiKey}}' });
	const probe = credential.test.request;
	assert.equal(probe.method, 'GET');
	assert.equal(new URL(probe.url, probe.baseURL).href, 'https://api.nstdata.io/api/v1/api/user/info');
	assert.equal(probe.disableFollowRedirect, true);

	const ctx = context({ authType: auth, operation: 'getResult', taskId: 'task-3', resolveRefs: false });
	ctx.helpers.httpRequestWithAuthentication = (name, opts) => {
		assert.equal(name, auth);
		assert.equal(opts.url, 'https://api.nstdata.io/api/v1/crawl/scrape/task-3');
		return envelope({ status: 'processing' });
	};
	const [[item]] = await run(ctx);
	assert.equal(item.json.status, 'processing');
});

test('knowledge documents preserve item links, headings, table and fenced code while resolving Markdown refs', async () => {
	const urls = ['https://example.org/a', 'https://example.org/b'];
	const fixture = '# Guide\n## Setup [¶](#setup)\nInstall it.\n\n~~~md\n# literal\n\n~~~\n\n| Size | Price |\n|---|---|\n| L | 10 |';
	let submits = 0;
	const ctx = context({ operation: 'knowledge', url: i => urls[i], options: {} }, req => {
		if (req.method === 'POST') {
			assert.deepEqual(req.body, { url: urls[submits], formats: ['markdown'], onlyMainContent: true });
			return envelope({ id: 'task-' + ++submits });
		}
		if (req.url.endsWith('/storage/read')) return Buffer.from(fixture);
		return envelope({ status: 'completed', data: { markdownRef: 'ref' } });
	}, 2);
	const [items] = await run(ctx);
	assert.equal(submits, 2);
	for (const [i, {json, pairedItem}] of items.entries()) {
		assert.equal(pairedItem.item, i);
		assert.equal(json.knowledgeStatus, 'ready');
		assert.equal(json.title, 'Guide');
		assert.equal(json.chunkCount, 1);
		assert.deepEqual(json.chunks[0].headings, ['Guide', 'Setup']);
		assert.equal(json.chunks[0].citation, urls[i] + '#setup');
		assert.equal(json.chunks[0].text, fixture.split('#setup)\n')[1]);
	}
});

test('resuming a knowledge task uses no new submission and excludes unusable pages', async () => {
	for (const [data, status] of [
		[{ markdown: 'Partial content', truncated: true }, 'partial'],
		[{ markdown: '# Empty heading' }, 'empty'],
		[{ markdown: 'Not found', metadata: { statusCode: 404 } }, 'httpError'],
	]) {
		const ctx = context({ operation: 'knowledge', url: 'https://example.org/doc', options: {}, existingTaskId: 'existing' }, req => {
			assert.equal(req.method, 'GET');
			assert.ok(req.url.endsWith('/scrape/existing'));
			return envelope({ status: 'completed', data });
		});
		const [[{json}]] = await run(ctx);
		assert.equal(json.knowledgeStatus, status);
		assert.equal(json.taskId, 'existing');
		assert.deepEqual(json.chunks, []);
	}
});

test('oversized blocks survive intact and pending knowledge tasks emit no chunks', async () => {
	const text = 'x'.repeat(1750);
	const params = { operation: 'knowledge', url: 'https://example.org/doc#old', existingTaskId: 'known', options: { waitSeconds: 1 } };
	const [[{json: ready}]] = await run(context(params, () => envelope({ status: 'completed', data: { markdown: '# Start\n'+text+'\n\nNext paragraph.' } })));
	assert.deepEqual(ready.chunks.map(c => [c.text, c.oversize]), [[text, true], ['Next paragraph.', false]]);
	assert.equal(ready.chunks[0].citation, 'https://example.org/doc');
	const [[{json: pending}]] = await run(context(params, () => envelope({ status: 'processing' })));
	assert.equal(pending.knowledgeStatus, 'pending');
	assert.equal(pending.timedOut, true);
	assert.deepEqual(pending.chunks, []);
});

test('site submission sends bounded discovery and conditional rendering in a single POST', async () => {
 for (const enable of [false, true]) {
  const params = {operation: 'site', url: 'https://example.org/', maxPages: 2, maxDepth: 1, jsRender: enable, jsWaitMs: 2300};
  const calls = [];
  const [[item]] = await run(context(params, req => { calls.push(req); return envelope({id: 'crawl-1'}); }));
  assert.equal(item.json.crawlId, 'crawl-1');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.nstdata.io/api/v1/crawl');
  assert.deepEqual(calls[0].body, {url: params.url, formats: ['markdown'], onlyMainContent: false, maxPages: 2, maxDepth: 1, ...(enable ? {jsRender: {waitFor: 2300}} : {})});
 }
});

test('site results preserve readable pages when another Markdown reference fails, and forward the cursor', async () => {
 const [[item]] = await run(context({operation: 'siteResults', crawlId: 'c1', afterCursor: 'batch-2'}, req => {
  if (req.url.endsWith('/pages')) {
   assert.deepEqual(req.qs, {limit: 2, afterCursor: 'batch-2'});
   return envelope({data: [{status: 'completed', data: {markdownRef: 'expired'}}, {status: 'completed', data: {markdown: '# Valid'}}], nextCursor: 'batch-3'});
  }
  if (req.url.endsWith('/storage/read')) throw new Error('expired reference');
  return envelope({status: 'completed'});
 }));
 assert.equal(item.json.nextCursor, 'batch-3');
 assert.match(item.json.pages[0].error, /reference/);
 assert.equal(item.json.pages[1].markdown, '# Valid');
});

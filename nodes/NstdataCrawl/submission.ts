import { NodeOperationError } from 'n8n-workflow';
import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';

function cookiesForUrl(ctx: IExecuteFunctions, raw: unknown, url: string): IDataObject[] {
	const target = new URL(url);
	if (target.protocol !== 'https:' || target.username || target.password || target.port || /[\\\s]/.test(url)) {
		throw new NodeOperationError(ctx.getNode(), 'Cookies require a matching HTTPS URL on port 443 without embedded credentials');
	}
	const invalid = () => new NodeOperationError(ctx.getNode(), 'Use a Cookies JSON array in the Nstdata credential with name, value and the exact target domain');
	if (typeof raw !== 'string' || raw.length > 32768) throw invalid();
	let list: unknown;
	try {
		list = JSON.parse(raw);
	} catch {
		throw invalid();
	}
	if (!Array.isArray(list) || !list.length || list.length > 100) throw invalid();
	return list.map((entry: unknown) => {
		if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw invalid();
		const cookie = entry as Record<string, unknown>;
		const { domain, name, value, path = '/', httpOnly = true, secure = true } = cookie;
		if (Object.keys(cookie).some(k => !['domain', 'name', 'value', 'path', 'secure', 'httpOnly'].includes(k))
			|| typeof domain !== 'string' || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z][a-z0-9-]+$/i.test(domain)
			|| domain.toLowerCase() !== target.hostname
			|| typeof name !== 'string' || !/^[!#$%&'*+.^_`|~0-9a-z-]+$/i.test(name)
			|| typeof value !== 'string' || value.length > 8192 || /[^!-~]|[",;\\]/.test(value)
			|| typeof path !== 'string' || !path.startsWith('/') || /[^!-~]|;/.test(path)
			|| typeof httpOnly !== 'boolean' || secure !== true) throw invalid();
		return { domain: target.hostname, name, value, path, secure, httpOnly };
	});
}

// Only new submissions may read cookie credentials. Result lookups never rebuild a request.
export async function submissionOptions(ctx: IExecuteFunctions, i: number, url: string): Promise<IDataObject> {
	const body: IDataObject = {};
	const text = (name: string) => String(ctx.getNodeParameter(name, i, '') ?? '').trim();
	const country = text('proxyCountry');
	if (country) {
		if (!/^[a-zA-Z]{2}$/.test(country)) throw new NodeOperationError(ctx.getNode(), 'Enter a two-letter proxy country code or leave it empty');
		body.proxy = { country: country.toUpperCase() };
	}
	const selectors = text('removeSelectors').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
	if (selectors.length > 100 || selectors.some(s => s.length > 8192)) {
		throw new NodeOperationError(ctx.getNode(), 'Use up to 100 CSS selectors of at most 8192 characters each');
	}
	if (selectors.length) body.removeSelectors = selectors;
	if (ctx.getNodeParameter('jsRender', i, false) === true) {
		const waitFor = ctx.getNodeParameter('jsWaitMs', i, 5000);
		if (typeof waitFor !== 'number' || !Number.isInteger(waitFor) || waitFor < 1000 || waitFor > 30000) {
			throw new NodeOperationError(ctx.getNode(), 'jsWaitMs must be a whole number between 1000 and 30000');
		}
		const selector = text('waitForSelector');
		if (selector.length > 8192) throw new NodeOperationError(ctx.getNode(), 'Use a CSS selector of at most 8192 characters');
		body.jsRender = { waitFor, ...(selector ? { waitForSelector: selector } : {}) };
		if (waitFor > 20000) body.timeout = waitFor + 10000;
	}
	if (ctx.getNodeParameter('useCookies', i, false) === true && ctx.getNodeParameter('authType', i) === 'nstdataCrawlApi') {
		const credentials = await ctx.getCredentials('nstdataCrawlApi', i);
		body.cookies = cookiesForUrl(ctx, credentials.cookieSecret, url);
	}
	return body;
}

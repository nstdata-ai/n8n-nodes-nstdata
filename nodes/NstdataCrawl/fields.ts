import type { INodeProperties } from 'n8n-workflow';

export const fields: INodeProperties[] = [
	{
		displayName: 'Credential Type', name: 'authType', type: 'options', noDataExpression: true,
		options: [
			{ name: 'Nstdata API Key', value: 'nstdataCrawlApi' },
			{ name: 'Reuse HTTP Request Credential (Simplified Custom Auth)', value: 'httpTemplatedCustomAuth' },
		], default: 'nstdataCrawlApi',
	},
	{
		displayName: 'Operation', name: 'operation', type: 'options', noDataExpression: true,
		options: [
			{ name: 'Crawl Website', value: 'site', action: 'Crawl a website' },
			{ name: 'Get Scrape Result', value: 'getResult', action: 'Get a scrape result' },
			{ name: 'Get Website Crawl Results', value: 'siteResults', action: 'Get website crawl results' },
			{ name: 'Prepare Knowledge Document', value: 'knowledge', action: 'Prepare a knowledge document' },
			{ name: 'Read Referenced Content', value: 'read', action: 'Read referenced content' },
			{ name: 'Scrape a Page', value: 'scrape', action: 'Scrape a page' },
		], default: 'scrape',
	},
	{
		displayName: 'URL', name: 'url', type: 'string', required: true, default: '', placeholder: 'https://example.com/',
		description: 'Enter a URL or map the URL field from each incoming item',
		displayOptions: { show: { operation: ['scrape', 'knowledge', 'site'] } },
	},
	{
		displayName: 'Proxy Country', name: 'proxyCountry', type: 'string', default: '', placeholder: 'US',
		description: 'Two-letter exit country code such as US, DE or JP. Leave empty for automatic routing. Proxy traffic may be billed separately.',
		displayOptions: { show: { operation: ['scrape', 'knowledge', 'site'] } },
	},
	{
		displayName: 'Use Cookies', name: 'useCookies', type: 'boolean', default: false, noDataExpression: true,
		description: 'Whether to send the cookies saved in your Nstdata credential to Crawl for this HTTPS host. Use only authorized cookies.',
		displayOptions: { show: { operation: ['scrape', 'knowledge', 'site'], authType: ['nstdataCrawlApi'] } },
	},
	{
		displayName: 'Remove Selectors', name: 'removeSelectors', type: 'string', default: '', typeOptions: { rows: 2 },
		placeholder: 'nav, footer, .ad',
		description: 'CSS selectors for elements to remove before extraction. Use one per line or a comma-separated CSS selector list.',
		displayOptions: { show: { operation: ['scrape', 'knowledge', 'site'] } },
	},
	{
		displayName: 'Render JavaScript', name: 'jsRender', type: 'boolean', default: false,
		displayOptions: { show: { operation: ['scrape', 'knowledge', 'site'] } },
		description: 'Whether to render JavaScript before extracting content from newly submitted pages',
	},
	{
		displayName: 'JS Wait (Milliseconds)', name: 'jsWaitMs', type: 'number', default: 5000,
		typeOptions: { minValue: 1000, maxValue: 30000, numberPrecision: 0 },
		displayOptions: { show: { operation: ['scrape', 'knowledge', 'site'], jsRender: [true] } },
	},
	{
		displayName: 'Wait for Selector', name: 'waitForSelector', type: 'string', default: '', placeholder: '#product-price',
		description: 'Optional CSS selector to wait for during JavaScript rendering',
		displayOptions: { show: { operation: ['scrape', 'knowledge', 'site'], jsRender: [true] } },
	},
	{
		displayName: 'Maximum Pages', name: 'maxPages', type: 'number', default: 3,
		typeOptions: { minValue: 1, maxValue: 10, numberPrecision: 0 },
		description: 'Maximum number of pages including the seed URL',
		displayOptions: { show: { operation: ['site'] } },
	},
	{
		displayName: 'Maximum Depth', name: 'maxDepth', type: 'number', default: 1,
		typeOptions: { minValue: 0, maxValue: 10, numberPrecision: 0 },
		displayOptions: { show: { operation: ['site'] } },
	},
	{
		displayName: 'Crawl ID', name: 'crawlId', type: 'string', required: true, default: '={{ $json.crawlId }}',
		displayOptions: { show: { operation: ['siteResults'] } },
	},
	{
		displayName: 'After Cursor', name: 'afterCursor', type: 'string', default: '',
		description: 'Leave empty for the first batch. Use nextCursor to read subsequent pages.',
		displayOptions: { show: { operation: ['siteResults'] } },
	},
	{
		displayName: 'Output Formats', name: 'formats', type: 'multiOptions', default: ['markdown'], required: true,
		options: [{ name: 'HTML', value: 'html' }, { name: 'Links', value: 'links' }, { name: 'Markdown', value: 'markdown' }],
		displayOptions: { show: { operation: ['scrape'] } },
	},
	{
		displayName: 'Return', name: 'resultMode', type: 'options', default: 'wait',
		options: [{ name: 'Wait for Content', value: 'wait' }, { name: 'Task ID Immediately', value: 'submit' }],
		displayOptions: { show: { operation: ['scrape'] } },
	},
	{
		displayName: 'Options', name: 'options', type: 'collection', default: {}, placeholder: 'Add Option',
		displayOptions: { show: { operation: ['scrape', 'knowledge'] } },
		options: [
			{ displayName: 'Maximum Wait (Seconds)', name: 'waitSeconds', type: 'number', default: 60,
				typeOptions: { minValue: 1, maxValue: 300 }, description: 'In Wait for Content mode, return a pending task ID when this polling window ends' },
			{ displayName: 'Only Main Content', name: 'onlyMainContent', type: 'boolean', default: true,
				description: 'Whether to request only the main content of the page' },
		],
	},
	{
		displayName: 'Existing Task ID', name: 'existingTaskId', type: 'string', default: '',
		description: 'Optional. Resume the previous scrape for this URL without submitting the page again.',
		displayOptions: { show: { operation: ['knowledge'] } },
	},
	{
		displayName: 'Task ID', name: 'taskId', type: 'string', required: true, default: '={{ $json.taskId }}',
		displayOptions: { show: { operation: ['getResult'] } },
	},
	{
		displayName: 'Read Text References', name: 'resolveRefs', type: 'boolean', default: true,
		description: 'Whether to fetch Markdown or HTML when only a reference is returned',
		displayOptions: { show: { operation: ['getResult'] } },
	},
	{
		displayName: 'Content Type', name: 'contentType', type: 'options', default: 'markdown',
		options: [{ name: 'HTML', value: 'html' }, { name: 'Markdown', value: 'markdown' }],
		displayOptions: { show: { operation: ['read'] } },
	},
	{
		displayName: 'Reference', name: 'reference', type: 'string', required: true, default: '',
		placeholder: 'Map markdownRef or htmlRef from a previous node',
		displayOptions: { show: { operation: ['read'] } },
	},
];

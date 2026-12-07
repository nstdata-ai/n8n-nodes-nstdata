import type { IDataObject } from 'n8n-workflow';

// Keep paragraphs, Markdown tables and fenced code intact, even when a block exceeds this target.
const chunkTarget = 1600;
const heading = /^ {0,3}(#{1,6})(?:[ \t]+(.*)|$)/;
const fence = /^ {0,3}(`{3,}|~{3,})/;
const permalink = /\s*\[(?:¶|#|🔗)\]\((#[^\s)]+)\)\s*$/u;

function* blocks(lines: string[]) {
	let i = 0;
	while (i < lines.length) {
		const start = i++;
		const line = lines[start];
		if (!line.trim()) continue;
		const match = line.match(heading);
		const marker = line.match(fence)?.[1];
		if (marker) {
			const close = new RegExp('^ {0,3}' + marker[0] + '{' + marker.length + ',}[ \\t]*$');
			while (i < lines.length) {
				if (close.test(lines[i++])) break;
			}
		} else if (!match) {
			while (i < lines.length && lines[i].trim() && !heading.test(lines[i]) && !fence.test(lines[i])) i++;
		}
		yield { start, end: i, heading: match };
	}
}

export function prepareDocument(result: IDataObject, requestedUrl: string): IDataObject {
	const source = new URL(requestedUrl);
	source.hash = '';
	const sourceUrl = source.href;
	const chunks: IDataObject[] = [];
	const metadata = result.metadata as IDataObject | undefined;
	const statusCode = Number(metadata?.statusCode ?? metadata?.httpStatus);
	const title = typeof result.title === 'string' ? result.title.trim() : '';
	const document = { sourceUrl, title: title || sourceUrl, chunks, chunkCount: 0 };
	if (result.status !== 'completed') return { ...document, knowledgeStatus: 'pending' };
	if (result.truncated === true) return { ...document, knowledgeStatus: 'partial' };
	if (statusCode >= 400) return { ...document, knowledgeStatus: 'httpError' };
	if (typeof result.markdown !== 'string' || !result.markdown.trim()) return { ...document, knowledgeStatus: 'empty' };

	const lines = result.markdown.replace(/\r\n?/g, '\n').split('\n');
	const offsets = [0];
	for (const line of lines) offsets.push(offsets[offsets.length - 1] + line.length + 1);
	let levels: { level: number; label: string }[] = [];
	let citation = sourceUrl;
	let first = -1;
	let end = 0;
	let firstHeading = '';
	function flush() {
		if (first < 0) return;
		const text = lines.slice(first, end).join('\n');
		chunks.push({ index: chunks.length, text, headings: levels.map(h => h.label), citation, sourceUrl, oversize: text.length > chunkTarget });
		first = -1;
	}
	for (const block of blocks(lines)) {
		if (block.heading) {
			flush();
			const level = block.heading[1].length;
			const label = (block.heading[2] ?? '').replace(/[ \t]+#+[ \t]*$/, '').trim();
			const anchor = label.match(permalink);
			const clean = label.replace(permalink, '').trim();
			levels = levels.filter(h => h.level < level);
			if (clean) levels.push({ level, label: clean });
			if (!firstHeading) firstHeading = clean;
			citation = anchor ? new URL(anchor[1], sourceUrl).href : sourceUrl;
		} else {
			if (first >= 0 && offsets[block.end] - offsets[first] - 1 > chunkTarget) flush();
			if (first < 0) first = block.start;
			end = block.end;
		}
	}
	flush();
	return { ...document, title: title || firstHeading || sourceUrl, chunkCount: chunks.length, knowledgeStatus: chunks.length ? 'ready' : 'empty' };
}

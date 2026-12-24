const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(__dirname, '..', 'docs', 'workflows', 'competitor-price-monitoring');
const workflow = JSON.parse(fs.readFileSync(path.join(dir, 'monitor-prices-and-quotas.json')));
const node = name => workflow.nodes.find(n => n.name === name);
const cfg = Object.fromEntries(node('Monitor settings').parameters.assignments.assignments.map(a => [a.name, a.value]));
const wrap = json => ({json});
function step(name, rows, prior = {}, source = '') {
	const view = rows => ({all: () => rows.map(wrap), first: () => wrap(rows[0]), isExecuted: !!rows.length});
	const code = new Function('$input', '$', '$prevNode', '$runIndex', node(name).parameters.jsCode);
	return code(view(rows), key => view(prior[key] || []), {name:source}, 0).map(i => i.json);
}
const settings = {...cfg, maxPolls:5, firstPollSeconds:1};
const batch = ['left','right'].map(monitor_id => ({monitor_id, canFetch:true, source_url:'https://example.org/'+monitor_id, render:false}));
const context = {'Validate settings':[settings], 'Capture in batches':batch};
function submit(sent, outputs) {
	return step('Match tasks to monitors', outputs, {...context,'Select new captures':sent});
}
const sent = step('Select new captures', batch);
const receipts = sent.map(x => ({url:x.source_url, taskId:'task_'+x.monitor_id}));
const initial = () => submit(sent, receipts);
function poll(waiting, outputs, config = settings) {
	return step('Keep completed captures', outputs, {'Validate settings':[config],'Wait before next poll':waiting});
}
const finish = state => step('Finish capture batch', state,context);
const failed = {taskId:'task_right', status:'failed', error:'Scrape task failed (internal_error)'};
const success = {taskId:'task_left', status:'completed', markdown:'Here are the prices. '.repeat(15),metadata:{statusCode:200}};

test('only the confirmed failed page is resubmitted once, keeping its sibling and both task IDs', () => {
	const waiting = poll(initial(),[failed,success]);
	assert.equal(waiting.length,1);
	assert.equal(waiting[0].repeatCapture,true);
	const again = step('Select new captures',waiting);
	assert.equal(again[0].monitor_id,'right');
	const next = submit(again,[{taskId:'another_id',url:again[0].source_url}]);
	const [left,right] = finish(poll(next,[{...failed,taskId:'another_id'}]));
	assert.equal(left.capture.markdown,success.markdown);
	assert.equal(left.polling.polls,1);
	assert.equal(right.polling.taskId,'another_id');
	assert.equal(right.polling.priorAttempts[0].taskId,'task_right');
	assert.equal(right.polling.submissions,2);
	assert.match(right.captureIssue,/internal_error.*another_id.*task_right/);
	assert.equal(step('Check capture and fingerprint',[right])[0].state,'Review');
});

test('polling 503s, missing replies and duplicate responses reuse the same task', () => {
	const temporary = {taskId:failed.taskId,error:'Nstdata request failed (HTTP 503)'};
	for (const items of [[temporary],[],[temporary,temporary]]) {
		const next = poll(initial(),[success,...items]);
		assert.equal(next[0].task,failed.taskId);
		assert.equal(next[0].repeatCapture,false);
		const [,right] = finish(poll(next,[{...success,taskId:failed.taskId}]));
		assert.equal(right.polling.submissions,1);
		assert.equal(right.polling.polls,2);
	}
	const [,pending] = finish(poll(initial(),[success,temporary],{...settings,maxPolls:1}));
	const row = step('Check capture and fingerprint',[pending])[0];
	assert.equal(row.pending_task,failed.taskId);
	assert.equal(row.state,'Waiting');
	assert.match(row.issue,/API HTTP 503/);
});

test('never blindly retry ambiguous submits, authorization errors, disabled retries or resumed jobs', () => {
	const [,unknown] = finish(poll(submit(sent,[receipts[0],{error:'Timeout connecting /sensitive-string'}]),[success]));
	assert.equal(unknown.polling.submissions,1);
	assert.match(unknown.captureIssue,/submit.*transport_error/);
	assert.doesNotMatch(JSON.stringify(unknown),/sensitive-string/);
	const [,denied] = finish(poll(initial(),[success,{taskId:failed.taskId,error:'Nstdata request failed (HTTP 401)'}]));
	assert.equal(denied.polling.apiHttp,401);
	assert.equal(denied.polling.submissions,1);
	assert.equal(finish(poll(initial(),[success,failed],{...settings,retryFailedCapture:false}))[1].polling.status,'error');
	const resumed = initial();
	resumed[0].checkpoint.entries[1].resumed=true;
	assert.equal(finish(poll(resumed,[success,failed]))[1].polling.status,'error');
});

test('empty, truncated, blocked and challenge pages cannot create a baseline', () => {
	for (const [override,reason] of [
		[{markdown:''},'empty_markdown'],[{truncated:true},'truncated'],
		[{metadata:{statusCode:403}},'target_http_403'],
		[{metadata:{title:'Human Verification',statusCode:200}},'access_challenge'],
	]) {
		const [,row] = finish(poll(initial(),[success,{...success,...override,taskId:failed.taskId}]));
		assert.equal(row.polling.errorCode,reason);
		const result = step('Check capture and fingerprint',[row])[0];
		assert.equal(result.analyze,false);
		assert.equal(result.state,'Review');
	}
});

test('monthly price and request allowance require evidence from the same card', () => {
	const row = {...batch[0],focus:'Monthly API cards. Expected plans: Starter, Plus'};
	const page = [
		'Public subscriptions for our exchange rate product', '### Starter','**$0** / month',
		'API requests / month **5,000**','### Plus','#### $21 / month','- **10,000** monthly API requests',
	];
	const check = lines => step('Check capture and fingerprint',[{...row,capture:{...success,markdown:lines.join('\n')}}])[0];
	const parsed=check(page);
	assert.deepEqual(parsed.reconciliation.choices.map(x=>[x.price,x.limit]),[[0,5000],[21,10000]]);
	for(const bad of [page.filter((_,i)=>i!==3),[...page,'$29 / month'],[...page,'### Plus']]) {
		assert.equal(check(bad).state,'Review');
	}
	const validate = plans => step('Validate plan evidence',[{choices:[{message:{content:{plans}}}]}],{'Choose next step':[parsed]})[0];
	const offers = [{id:1,price:0,billing:'free'},{id:2,price:21,billing:'monthly'}];
	assert.equal(validate(offers).state,'Verified');
	assert.equal(validate([offers[0]]).state,'Review');
	assert.equal(validate([offers[0],{...offers[1],price:99}]).state,'Review');
});

test('fresh setup checks the two starter rows, confirms both and catches a partially created tab', () => {
	const settings = {...cfg,spreadsheetId:'A'.repeat(30)};
	const refs = {'Validate settings':[settings]};
	const op = step('Plan sheet operation',[{next:'seedState'}],refs,'Continue workflow')[0];
	assert.deepEqual(op.rows.map(r => r.monitor_id),['fx_beacon','fx_open']);
	const quote = v => /[",\n]/.test(v) ? '"'+v.replaceAll('"','""')+'"' : v;
	const csv = [Object.keys(op.rows[0]),...op.rows.map(r=>Object.values(r))].map(line=>line.map(quote).join(',')).join('\n');
	assert.equal(csv,fs.readFileSync(path.join(dir,'State.csv'),'utf8').replace(/\r/g,'').trimEnd());
	const verify = rows => step('Verify sheet result',rows, {...refs,'Plan sheet operation':[{step:'checkState'}]});
	assert.equal(verify(op.rows)[0].next,'seedLog');
	assert.throws(()=>verify(op.rows.slice(0,1)),/Could not confirm starter rows/);
	assert.equal(verify([{}])[0].next,'retryState');
});

test('a row with an unconfirmed submission stays paused on later runs', () => {
	const refs={'Validate settings':[settings]};
	const op = step('Plan sheet operation',[{next:'seedState'}],refs,'Continue workflow')[0];
	const cfg = step('Validate settings',[{...settings,spreadsheetId:'A'.repeat(30)}],{'Check now':[{}]});
	const issue = 'submit | transport_error | Check Crawl history before resubmitting.';
	const check = last_issue => step('Prepare monitors',[],{'Validate settings':cfg,'Read sheet rows':[{...op.rows[0],last_issue},op.rows[1]]});
	const paused=check(issue);
	assert.equal(paused[0].configError,issue);
	assert.deepEqual(step('Select new captures',paused).map(x=>x.monitor_id),['fx_open']);
	assert.equal(step('Select new captures',check('')).length,2);
});

test('preview is safe to import, with one loop for each retry decision', () => {
	assert.equal(workflow.active,false);
	assert.equal(cfg.mode,'preview');
	assert.equal(cfg.retryFailedCapture,true);
	assert.equal(cfg.spreadsheetId,'PASTE_SHEET_URL_OR_ID');
	assert.ok(workflow.nodes.every(n=>!n.credentials));
	assert.ok(node('Notify Slack').disabled&&node('Notify Email').disabled);
	assert.equal(workflow.nodes.filter(n=>n.type.endsWith('.stickyNote')).length,7);
	assert.equal(new Set(workflow.nodes.map(n=>n.id)).size,workflow.nodes.length);
	const next = label => workflow.connections[label].main.map(edges=>edges.map(e=>e.node));
	assert.deepEqual(next('Wait before next poll'),[['Retry failed capture?']]);
	assert.deepEqual(next('Retry failed capture?'),[['Select new captures'],['Fetch by task ID']]);
	assert.ok(!node('Submit pricing tasks').retryOnFail);
	for(const n of workflow.nodes.filter(n=>n.type.endsWith('.code'))) {
		assert.doesNotThrow(()=>new Function(n.parameters.jsCode),n.name);
	}
});

test('a good first baseline and an unsuccessful sibling produce a visible partial run with no alert', () => {
	const rows=finish(poll(initial(),[success,failed],{...settings,retryFailedCapture:false}));
	const before={monitor_id:'right',revision:'r3',plans_json:'[{"name":"Previous"}]',summary:'Previous snapshot'};
	const bad=step('Check capture and fingerprint',[rows[1]])[0];
	const review=step('Compare prices and allowances',[{...bad,old:before,previous:[],readGuard:['right']}])[0];
	assert.equal(review.snapshot,null);
	assert.match(review.status.last_issue,/capture.*internal_error.*task_right/);
	const good={monitor_id:'left',guard:['left'],success:true,status:{monitor_id:'left',state:'Baseline'},
		snapshot:{monitor_id:'left',revision:'r1',plans_json:'[]',summary:'Fresh snapshot'},events:[]};
	const refs={
		'Validate settings':[{...settings,inputFields:['monitor_id'],snapshotFields:['revision','plans_json','summary'],statusFields:[]}],
		'Read sheet rows':[{monitor_id:'left'},before],
		'Prepare monitors':[{initialRows:[{monitor_id:'left'},before]}],
		'Check one website':[good,review],
		'Capture in batches':rows,
	};
	const [changes]=step('Prepare changes',[{}],refs);
	assert.equal(changes.writes[1].plans_json,before.plans_json);
	assert.equal(changes.writes[1].revision,before.revision);
	const [summary]=step('Run summary',[],{...refs,'Prepare changes':[changes]});
	assert.equal(summary.outcome,'Partial');
	assert.equal(summary.needsReview,1);
	assert.equal(summary.snapshots,1);
	assert.equal(summary.events,0);
	assert.equal(summary.delivery,'Not sent');
});

test('a recovered lookup exposes its HTTP error without repeating the capture', () => {
	const waited=poll(initial(),[success,{taskId:failed.taskId,error:'Nstdata request failed (HTTP 429)'}]);
	const [,right]=finish(poll(waited,[{...success,taskId:failed.taskId}]));
	assert.equal(right.polling.submissions,1);
	assert.equal(right.polling.errorCode,null);
	assert.equal(right.polling.lookupErrors.length,1);
	assert.equal(right.polling.lookupErrors[0].apiHttp,429);
	assert.equal(right.polling.lookupErrors[0].taskId,failed.taskId);
});

test('an empty setup read followed by valid seed and log reads still monitors the final initial sheet', () => {
	const refs={'Validate settings':[settings]};
	const seeded=step('Plan sheet operation',[{next:'seedState'}],refs,'Continue workflow')[0].rows;
	const fields=step('Validate settings',[{...settings,spreadsheetId:'A'.repeat(30)}],{'Check now':[{}]});
	const values=[[{}],seeded,[{}],[{event_id:'_setup'}],seeded];
	const $ = name => ({
		first:()=>wrap(fields[0]),
		all:(_,index)=>{assert.equal(name,'Read sheet rows');return values.at(index).map(wrap);},
	});
	const prepare=new Function('$input','$',node('Prepare monitors').parameters.jsCode);
	const jobs=prepare({},$).map(x=>x.json);
	assert.deepEqual(jobs.map(j=>j.monitor_id),['fx_beacon','fx_open']);
	assert.deepEqual(jobs[0].initialRows,seeded);
	assert.equal(step('Select new captures',jobs).length,2);
	const ctx={
		'Check one website':jobs.map(j=>({...j,guard:j.readGuard,status:{monitor_id:j.monitor_id,state:'Baseline'},events:[],success:true})),
		'Validate settings':fields,'Prepare monitors':jobs,'Read sheet rows':seeded,
	};
	assert.equal(step('Prepare changes',[{}],ctx)[0].updates.length,2);
	const edited=structuredClone(seeded);
	edited[1].focus='Changed during capture';
	const [run]=step('Prepare changes',[{}],{...ctx,'Read sheet rows':edited});
	assert.deepEqual(run.updates.map(x=>x.monitor_id),['fx_beacon']);
	assert.equal(run.warnings.length,1);
});

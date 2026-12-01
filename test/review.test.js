import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.js';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a0sAAAAASUVORK5CYII=','base64');
const valid = (status = 'Manual check') => ({status,observed:'Visible element',location:'Upper left',fix:'Check the source artwork.'});
async function start(options) { const server = createApp(options).listen(0,'127.0.0.1'); await new Promise(resolve => server.once('listening',resolve)); return {server, url:`http://127.0.0.1:${server.address().port}/api/review`}; }
function form(type='corporate', bytes=png, mime='image/png', name='flyer.png') { const f = new FormData(); f.append('flyer',new Blob([bytes],{type:mime}),name); f.append('flyerType',type); f.append('descriptor','Freight Management'); return f; }
test('mocked compliant, mistakes, and corrected reviews keep rule order and applicability', async () => {
  const {server,url} = await start({review:async ({file}) => { const bad=file.originalname === 'mistakes.png'; return { placement:valid(), descriptor:valid(), logo:valid(bad?'Needs a fix':'Looks consistent'), colour:valid(bad?'Needs a fix':'Looks consistent') }; }});
  try { for (const name of ['compliant.png','mistakes.png','corrected.png']) { const response=await fetch(url,{method:'POST',body:form('corporate',png,'image/png',name)}); assert.equal(response.status,200); const {results}=await response.json(); assert.deepEqual(results.map(x=>x.id),['placement','logo','colour']); assert.equal(results[0].checks[0].ruleId,'RQ_LOGO_PLACEMENT'); assert.equal(results[0].checks[1].status,'Not applicable'); assert.equal(results[1].checks[0].status,name==='mistakes.png'?'Needs a fix':'Looks consistent'); assert.equal(results[2].checks[0].page,3); }
    const service=await fetch(url,{method:'POST',body:form('service')}); const body=await service.json(); assert.equal(body.results[0].checks[1].status,'Manual check'); assert.match(body.results[0].checks[1].fix,/approved descriptor/);
  } finally { server.close(); }
});
test('missing key and unsupported or oversized uploads return useful errors without analysis', async () => {
  const {server,url}=await start({apiKey:''}); try {
    let response=await fetch(url,{method:'POST',body:form()}); assert.equal(response.status,503); assert.match((await response.json()).error,/API key is missing/);
    response=await fetch(url,{method:'POST',body:form('corporate',Buffer.from('not a png'),'image/png')}); assert.equal(response.status,400);
    response=await fetch(url,{method:'POST',body:form('corporate',Buffer.alloc(8*1024*1024+1),'image/jpeg')}); assert.equal(response.status,400);
  } finally { server.close(); }
});
test('incomplete model responses produce a retryable error', async () => { const {server,url}=await start({review:async()=>({})}); try { const response=await fetch(url,{method:'POST',body:form()}); assert.equal(response.status,502); assert.match((await response.json()).error,/try again/i); } finally { server.close(); } });


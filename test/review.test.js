import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { GoogleGenAI } from '@google/genai';
import { createApp } from '../server.js';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a0sAAAAASUVORK5CYII=','base64');
const valid = (status = 'Manual check') => ({status,observed:'Visible element',location:'Upper left',fix:'Check the source artwork.'});
async function start(options) { const server = createApp({accessCode:'test-code-only',...options}).listen(0,'127.0.0.1'); await new Promise(resolve => server.once('listening',resolve)); return {server, url:`http://127.0.0.1:${server.address().port}/api/review`}; }
function post(url,body,code='test-code-only',origin=new URL(url).origin) { return fetch(url,{method:'POST',headers:{Origin:origin,'X-Demo-Access-Code':code},body}); }
function form(type='corporate', bytes=png, mime='image/png', name='flyer.png') { const f = new FormData(); f.append('flyer',new Blob([bytes],{type:mime}),name); f.append('flyerType',type); f.append('descriptor','Freight Management'); return f; }
test('mocked compliant, mistakes, and corrected reviews keep rule order and applicability', async () => {
  const {server,url} = await start({review:async ({file}) => { const bad=file.originalname === 'mistakes.png'; return { placement:valid(), descriptor:valid(), logo:valid(bad?'Needs a fix':'Looks consistent'), colour:valid(bad?'Needs a fix':'Looks consistent') }; }});
  try { for (const name of ['compliant.png','mistakes.png','corrected.png']) { const response=await post(url,form('corporate',png,'image/png',name)); assert.equal(response.status,200); const {results}=await response.json(); assert.deepEqual(results.map(x=>x.id),['placement','logo','colour']); assert.equal(results[0].checks[0].ruleId,'RQ_LOGO_PLACEMENT'); assert.equal(results[0].checks[1].status,'Not applicable'); assert.equal(results[1].checks[0].status,name==='mistakes.png'?'Needs a fix':'Looks consistent'); assert.equal(results[2].checks[0].page,3); }
    const service=await post(url,form('service')); const body=await service.json(); assert.equal(body.results[0].checks[1].status,'Manual check'); assert.match(body.results[0].checks[1].fix,/approved descriptor/);
  } finally { server.close(); }
});
test('missing key and unsupported or oversized uploads return useful errors without analysis', async () => {
  const {server,url}=await start({apiKey:''}); try {
    let response=await post(url,form()); assert.equal(response.status,503); assert.match((await response.json()).error,/API key is missing/);
    response=await post(url,form('corporate',Buffer.from('not a png'),'image/png')); assert.equal(response.status,400);
    response=await post(url,form('corporate',Buffer.alloc(8*1024*1024+1),'image/jpeg')); assert.equal(response.status,400);
  } finally { server.close(); }
});
test('incomplete model responses produce a retryable error', async () => { const {server,url}=await start({review:async()=>({})}); try { const response=await post(url,form()); assert.equal(response.status,502); assert.match((await response.json()).error,/try again/i); } finally { server.close(); } });

test('hosted mode serves the app, rejects incorrect codes before analysis, and accepts an authorised same-origin review', async () => {
  let calls=0; const origin='https://relayquay-test.onrender.com';
  const {server,url}=await start({hosted:true,externalUrl:origin,review:async()=>{ calls++; return {placement:valid(),descriptor:valid(),logo:valid(),colour:valid()}; }});
  try {
    const home=await fetch(new URL('/',url)); assert.equal(home.status,200); assert.match(await home.text(),/RelayQuay Brand Assistant/);
    let response=await post(url,form(),'wrong-code',origin); assert.equal(response.status,401); assert.equal(calls,0);
    response=await post(url,form(),'test-code-only','https://attacker.example'); assert.equal(response.status,403); assert.equal(calls,0);
    response=await post(url,form(),'test-code-only',origin); assert.equal(response.status,200); assert.equal(calls,1); assert.equal((await response.json()).results.length,3);
  } finally { server.close(); }
});
test('failed attempts are capped before a review can be called', async () => {
  let calls=0; const {server,url}=await start({review:async()=>{calls++; return {};}});
  try { for(let i=0;i<5;i++) assert.equal((await post(url,form(),'wrong-code')).status,401); const response=await post(url,form(),'test-code-only'); assert.equal(response.status,429); assert.ok(response.headers.get('retry-after')); assert.equal(calls,0); }
  finally { server.close(); }
});
test('missing demo code fails closed', async () => {
  let calls=0; const {server,url}=await start({accessCode:'',review:async()=>{calls++;return {};}});
  try { assert.equal((await post(url,form())).status,503); assert.equal(calls,0); } finally { server.close(); }
});

test('Gemini receives the image and rules and returns validated assessments without an OpenAI key', async () => {
  let request;
  const geminiClient={models:{generateContent:async input=>{request=input; return {candidates:[{finishReason:'STOP'}],text:JSON.stringify({placement:valid(),descriptor:valid(),logo:valid(),colour:valid()})};}}};
  const {server,url}=await start({provider:'gemini',apiKey:'',geminiKey:'test',geminiModel:'gemini-test',geminiClient});
  try { const response=await post(url,form('service')); assert.equal(response.status,200); assert.equal(request.model,'gemini-test'); assert.equal(request.config.responseMimeType,'application/json'); assert.equal(request.contents[0].parts[1].inlineData.data,png.toString('base64')); assert.match(request.contents[0].parts[0].text,/RQ_LOGO_PLACEMENT/); assert.equal((await response.json()).results[0].checks[1].status,'Manual check'); } finally {server.close();}
});

test('Gemini rejects invalid output and reports provider failures', async () => {
  for (const [error,pattern] of [[{status:400,message:'API key not valid'},/credentials/],[{status:404},/model is unavailable/],[{status:429},/quota or rate limit/],[null,/try again/i]]) {
    const geminiClient={models:{generateContent:async()=>{if(error) throw error; return {candidates:[{finishReason:'STOP'}],text:'{}'};}}};
    const {server,url}=await start({provider:'gemini',geminiKey:'test',geminiClient});
    try { const response=await post(url,form()); assert.equal(response.status,502); assert.match((await response.json()).error,pattern); } finally {server.close();}
  }
});


test('Gemini failures identify the failed stage without exposing raw provider text', async () => {
  const cases = [
    [{status: 400, message: 'private-detail'}, null, /request \(400\)/i],
    [{status: 400, message: 'Free tier unavailable for private-detail'}, null, /eligibility/i],
    [{status: 400, message: 'Unable to process input image private-detail'}, null, /fresh PNG or JPEG/i],
    [{status: 400, message: 'generation_config.response_schema private-detail'}, null, /output settings/i],
    [{status: 503, message: 'private-detail'}, null, /service error \(503\)/i],
    [new Error('private-detail'), null, /API connection/i],
    [null, {candidates: [{finishReason: 'MAX_TOKENS'}]}, /output limit/i],
    [null, {promptFeedback: {blockReason: 'SAFETY'}}, /blocked/i],
    [null, {candidates: [{finishReason: 'STOP'}], text: ''}, /empty review/i],
    [null, {candidates: [{finishReason: 'STOP'}], text: 'private-detail'}, /unreadable/i],
    [null, {candidates: [{finishReason: 'STOP'}], text: '{}'}, /required brand review format/i],
  ];
  for (const [error, reply, expected] of cases) {
    const geminiClient = {models: {generateContent: async () => {
      if (error) throw error;
      return reply;
    }}};
    const {server, url} = await start({provider: 'gemini', geminiKey: 'test', geminiClient});
    try {
      const response = await post(url, form());
      assert.equal(response.status, 502);
      const {error: message} = await response.json();
      assert.match(message, expected);
      assert.doesNotMatch(message, /private-detail/);
    } finally {
      server.close();
    }
  }
});

test('installed Gemini SDK sends one JSON-mode image request and accepts a complete review', async () => {
  const requests = [];
  const review = {placement:valid(), descriptor:valid(), logo:valid(), colour:valid()};
  const upstream = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    requests.push(JSON.parse(Buffer.concat(chunks).toString()));
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({candidates: [{finishReason:'STOP', content: {
      role:'model', parts:[{text:JSON.stringify(review)}],
    }}]}));
  }).listen(0, '127.0.0.1');
  await new Promise(resolve => upstream.once('listening', resolve));
  const client = new GoogleGenAI({
    apiKey: 'offline-test-key',
    httpOptions: {baseUrl: 'http://127.0.0.1:' + upstream.address().port},
  });
  const {server, url} = await start({provider:'gemini', geminiKey:'test', geminiClient:client, geminiModel:'gemini-3.5-flash-lite'});
  try {
    const response = await post(url, form());
    assert.equal(response.status, 200);
    assert.equal((await response.json()).results.length, 3);
    assert.equal(requests.length, 1);
    const [request] = requests;
    assert.equal(request.generationConfig.responseMimeType, 'application/json');
    assert.equal(request.generationConfig.responseJsonSchema, undefined);
    assert.equal(request.generationConfig.responseSchema, undefined);
    assert.match(request.systemInstruction.parts[0].text, /"required":\["placement","descriptor","logo","colour"\]/);
    assert.deepEqual(request.contents[0].parts[1].inlineData, {mimeType:'image/png', data:png.toString('base64')});
  } finally {
    server.close();
    upstream.close();
  }
});

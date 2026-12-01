const storageKey = 'relayquay-checklist-v1';
const keys = ['placement','logo','colour','type','layout','imagery','message','output'];
let saved = {};
try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch (_) {}
let current = 0, busy = false;
const cards = [...document.querySelectorAll('[data-card]')];
const stepButtons = [...document.querySelectorAll('[data-step]')];
const radios = [...document.querySelectorAll('[name="flyer-type"]')];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
radios.forEach(radio => { radio.checked = radio.value === (saved.flyerType || 'corporate'); });
function save() { try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch (_) {} }
function updateProgress() {
  const count = keys.filter(key => saved[key] === true).length;
  document.getElementById('progress-text').textContent = `${count} of 8 checked`;
  document.getElementById('progress-bar').style.width = `${count / 8 * 100}%`;
  document.querySelector('[role="progressbar"]').setAttribute('aria-valuenow', count);
  stepButtons.forEach((button, i) => { const done = saved[keys[i]] === true; button.querySelector('.node').textContent = done ? '✓' : String(i + 1).padStart(2,'0'); button.classList.toggle('done',done); button.classList.toggle('active',i === current); if (i === current) button.setAttribute('aria-current','step'); else button.removeAttribute('aria-current'); });
  return count;
}
function showStep(index, focus = false) {
  current = index;
  cards.forEach((card,i) => { card.hidden = i !== index; card.classList.remove('entering'); });
  const finished = index === 8;
  document.getElementById('completion').hidden = !finished;
  document.getElementById('walk-actions').hidden = finished;
  document.getElementById('mobile-current').textContent = finished ? 'Walkthrough complete' : `Step ${index + 1} of 8`;
  document.getElementById('back-step').disabled = index === 0;
  const count = updateProgress();
  if (finished) { document.getElementById('completion-count').textContent = `${count} of 8 checks marked complete.`; document.getElementById('revisit').hidden = count === 8; }
  const active = finished ? document.getElementById('completion') : cards[index];
  active.classList.add('entering');
  if (focus) { const heading = active.querySelector('h2'); heading.tabIndex = -1; heading.focus({preventScroll:true}); }
}
function move(index, checked = false) {
  if (busy) return;
  if (checked && current < 8) { saved[keys[current]] = true; save(); updateProgress(); }
  const old = current;
  if (reducedMotion.matches) { showStep(index, true); return; }
  busy = true;
  if (checked && old < 7 && index === old + 1) stepButtons[old].parentElement.classList.add('drawing');
  document.getElementById('cards').classList.add('leaving');
  window.setTimeout(() => { document.getElementById('cards').classList.remove('leaving'); stepButtons.forEach(button => button.parentElement.classList.remove('drawing')); showStep(index, true); busy = false; }, 180);
}
stepButtons.forEach((button,i) => button.addEventListener('click', () => { move(i); document.getElementById('step-list').classList.remove('open'); document.getElementById('toggle-steps').setAttribute('aria-expanded','false'); }));
document.getElementById('complete-step').addEventListener('click', () => move(current + 1, true));
document.getElementById('skip-step').addEventListener('click', () => move(current + 1));
document.getElementById('back-step').addEventListener('click', () => move(current - 1));
document.getElementById('revisit').addEventListener('click', () => move(keys.findIndex(key => saved[key] !== true)));
document.getElementById('revisit-all').addEventListener('click', () => move(0));
document.getElementById('reset-checklist').addEventListener('click', () => { keys.forEach(key => delete saved[key]); delete saved.flyerType; radios.forEach(radio => radio.checked = radio.value === 'corporate'); updatePlacement(); save(); showStep(0, true); });
document.getElementById('toggle-steps').addEventListener('click', event => { const open = document.getElementById('step-list').classList.toggle('open'); event.currentTarget.setAttribute('aria-expanded',String(open)); });
function updatePlacement() { document.querySelector('.placement-visual').classList.toggle('service', radios.find(radio => radio.checked)?.value === 'service'); }
radios.forEach(radio => radio.addEventListener('change', () => { saved.flyerType = radio.value; save(); updatePlacement(); }));
updatePlacement(); showStep(0);
document.getElementById('preview-colour').addEventListener('click', event => { const on = event.currentTarget.getAttribute('aria-pressed') !== 'true'; event.currentTarget.setAttribute('aria-pressed',String(on)); event.currentTarget.textContent = on ? 'Show original' : 'Preview correction'; document.getElementById('colour-highlight').classList.toggle('corrected',on); document.getElementById('colour-label').textContent = on ? 'SIGNAL CYAN · CORRECTED' : 'OFF-BRAND HIGHLIGHT'; });
function navigate() { const screen = location.hash === '#sample' ? 'sample' : location.hash === '#live' ? 'live' : 'before'; document.querySelectorAll('.screen').forEach(section => section.hidden = section.id !== screen); document.querySelectorAll('[data-nav]').forEach(link => { if (link.dataset.nav === screen) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current'); }); if (location.hash === '#sample' || location.hash === '#before' || location.hash === '#live') window.scrollTo(0,0); }
window.addEventListener('hashchange', navigate); navigate();
async function copyHex(value) { try { if (!navigator.clipboard || !window.isSecureContext) throw Error('fallback'); await navigator.clipboard.writeText(value); return true; } catch (_) { const field = document.createElement('textarea'); field.value = value; field.setAttribute('readonly',''); field.className = 'clipboard-helper'; document.body.append(field); field.select(); let success = false; try { success = document.execCommand('copy'); } catch (_) {} field.remove(); return success; } }
document.querySelectorAll('.swatch').forEach(button => button.addEventListener('click', async () => { const hex = button.dataset.hex; const ok = await copyHex(hex); document.getElementById('copy-status').textContent = ok ? `${hex} copied to clipboard.` : `Could not copy automatically. Select and copy ${hex}.`; button.focus(); }));
const sampleStart = document.getElementById('sample-start'), sampleContent = document.getElementById('sample-content'), waiting = document.getElementById('review-waiting'), findings = document.getElementById('findings');
document.getElementById('try-sample').addEventListener('click', () => { sampleStart.hidden = true; sampleContent.hidden = false; document.getElementById('review').focus(); });
document.getElementById('review').addEventListener('click', () => { waiting.hidden = true; findings.hidden = false; });
document.getElementById('restart-sample').addEventListener('click', () => { sampleStart.hidden = false; sampleContent.hidden = true; waiting.hidden = false; findings.hidden = true; document.getElementById('try-sample').focus(); });

const fileInput = document.getElementById('flyer-file'), liveForm = document.getElementById('live-form');
const liveResults = document.getElementById('live-results'), liveEmpty = document.getElementById('live-empty'), liveStatus = document.getElementById('live-status'), runReview = document.getElementById('run-review');
let previewURL = '', activeRequest = null, revision = 0;
function clearLiveReview() { revision++; if (activeRequest) activeRequest.abort(); activeRequest = null; liveResults.replaceChildren(); liveResults.hidden = true; liveEmpty.hidden = false; liveStatus.textContent = ''; runReview.textContent = 'Run brand review →'; const file = fileInput.files[0]; runReview.disabled = !file || !['image/png','image/jpeg'].includes(file.type) || file.size > 8 * 1024 * 1024; }
fileInput.addEventListener('change', () => {
  clearLiveReview(); if (previewURL) URL.revokeObjectURL(previewURL); previewURL = '';
  const file = fileInput.files[0], wrap = document.getElementById('preview-wrap'); wrap.hidden = true;
  if (!file) return;
  if (!['image/png','image/jpeg'].includes(file.type) || file.size > 8 * 1024 * 1024) { liveStatus.textContent = 'Choose a PNG or JPEG image no larger than 8 MB.'; runReview.disabled = true; return; }
  previewURL = URL.createObjectURL(file); document.getElementById('flyer-preview').src = previewURL; document.getElementById('file-name').textContent = file.name; wrap.hidden = false;
});
liveForm.querySelectorAll('[name="review-type"]').forEach(input => input.addEventListener('change', clearLiveReview));
document.getElementById('intended-descriptor').addEventListener('input', clearLiveReview);
function makeElement(tag, className, content) { const el = document.createElement(tag); if (className) el.className = className; if (content !== undefined) el.textContent = content; return el; }
function renderReview(data) {
  for (const group of data.results) {
    const article = makeElement('article','live-group'); article.append(makeElement('h3','',group.title));
    for (const check of group.checks) {
      const item = makeElement('div','live-check'); const title = group.id === 'placement' ? (check.ruleId === 'RQ_DESCRIPTOR' ? 'Service descriptor' : 'Logo placement') : '';
      if (title) item.append(makeElement('h4','',title)); item.append(makeElement('span','result-label',check.status));
      for (const [label,value] of [['Observed',check.observed],['Where',check.location],['Rule',check.rule],['Next step',check.fix]]) { const p = makeElement('p'); p.append(makeElement('strong','',`${label}: `),document.createTextNode(value)); item.append(p); }
      const link = makeElement('a','guide-link',`Guide page ${check.page} ↗`); link.href = check.guideUrl; link.target = '_blank'; link.rel = 'noopener'; item.append(link); article.append(item);
    } liveResults.append(article);
  }
}
liveForm.addEventListener('submit', async event => {
  event.preventDefault(); const file = fileInput.files[0]; if (!file || runReview.disabled) return;
  clearLiveReview(); const requestRevision = revision; const controller = new AbortController(); activeRequest = controller; runReview.disabled = true; runReview.textContent = 'Reviewing…'; liveStatus.textContent = 'Sending artwork to the configured AI provider and reviewing the three priority checks. This may take a moment.';
  const codeField = document.getElementById('demo-access-code'); const accessCode = codeField.value; codeField.value = ''; const data = new FormData(); data.append('flyer',file); data.append('flyerType',liveForm.querySelector('[name="review-type"]:checked').value); data.append('descriptor',document.getElementById('intended-descriptor').value.trim());
  try { if (location.protocol === 'file:') throw new Error('Start the local server and open http://127.0.0.1:3000 to run a review.'); const response = await fetch('/api/review',{method:'POST',body:data,headers:{'X-Demo-Access-Code':accessCode},signal:controller.signal}); const body = await response.json(); if (!response.ok) throw new Error(body.error || 'The review failed. Please try again.'); if (requestRevision !== revision) return; renderReview(body); liveEmpty.hidden = true; liveResults.hidden = false; liveStatus.textContent = 'Review complete. Replace the flyer to review a revised version.'; }
  catch (error) { if (error.name !== 'AbortError' && requestRevision === revision) liveStatus.textContent = `${error.message || 'Could not reach the local server.'} You can retry with the same flyer.`; }
  finally { if (requestRevision === revision) { activeRequest = null; runReview.disabled = false; runReview.textContent = 'Run brand review →'; } }
});


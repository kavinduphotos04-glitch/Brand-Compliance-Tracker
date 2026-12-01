const checks = [...document.querySelectorAll('[data-check]')];
const storageKey = 'relayquay-checklist-v1';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch (_) {}
checks.forEach(input => { input.checked = saved[input.dataset.check] === true; });
const radios = [...document.querySelectorAll('[name="flyer-type"]')];
radios.forEach(input => { input.checked = input.value === saved.flyerType; });
function updateProgress() {
  const count = checks.filter(input => input.checked).length;
  document.getElementById('progress-text').textContent = `${count} of 8 checked`;
  document.getElementById('progress-bar').style.width = `${count / 8 * 100}%`;
  document.querySelector('[role="progressbar"]').setAttribute('aria-valuenow', count);
}
function save() {
  const data = Object.fromEntries(checks.map(input => [input.dataset.check, input.checked]));
  data.flyerType = radios.find(input => input.checked)?.value || '';
  try { localStorage.setItem(storageKey, JSON.stringify(data)); } catch (_) {}
  updateProgress();
}
checks.forEach(input => input.addEventListener('change', save));
radios.forEach(input => input.addEventListener('change', save));
document.getElementById('reset-checklist').addEventListener('click', () => { checks.forEach(input => input.checked = false); radios.forEach(input => input.checked = false); save(); });
updateProgress();
function navigate() {
  const screen = location.hash === '#sample' ? 'sample' : 'before';
  document.querySelectorAll('.screen').forEach(section => section.hidden = section.id !== screen);
  document.querySelectorAll('[data-nav]').forEach(link => { if (link.dataset.nav === screen) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current'); });
  if (location.hash === '#sample' || location.hash === '#before') window.scrollTo(0, 0);
}
window.addEventListener('hashchange', navigate); navigate();
async function copyHex(value) {
  try { if (!navigator.clipboard || !window.isSecureContext) throw Error('fallback'); await navigator.clipboard.writeText(value); return true; }
  catch (_) { const field = document.createElement('textarea'); field.value = value; field.setAttribute('readonly',''); field.style.position = 'fixed'; field.style.left = '-9999px'; document.body.append(field); field.select(); let success = false; try { success = document.execCommand('copy'); } catch (_) {} field.remove(); return success; }
}
document.querySelectorAll('.swatch').forEach(button => button.addEventListener('click', async () => { const hex = button.dataset.hex; const ok = await copyHex(hex); document.getElementById('copy-status').textContent = ok ? `${hex} copied to clipboard.` : `Could not copy automatically. Select and copy ${hex}.`; button.focus(); }));
const sampleStart = document.getElementById('sample-start'), sampleContent = document.getElementById('sample-content'), waiting = document.getElementById('review-waiting'), findings = document.getElementById('findings');
document.getElementById('try-sample').addEventListener('click', () => { sampleStart.hidden = true; sampleContent.hidden = false; document.getElementById('review').focus(); });
document.getElementById('review').addEventListener('click', () => { waiting.hidden = true; findings.hidden = false; });
document.getElementById('restart-sample').addEventListener('click', () => { sampleStart.hidden = false; sampleContent.hidden = true; waiting.hidden = false; findings.hidden = true; document.getElementById('try-sample').focus(); });


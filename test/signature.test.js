import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../signature.js', import.meta.url), 'utf8');

function setup({denyClipboard = false} = {}) {
  const ids = ['form', 'name', 'title', 'email', 'phone', 'preview', 'status', 'fallback', 'sample', 'select'];
  const elements = Object.fromEntries(ids.map(id => [id, {
    value: '', hidden: true, handlers: {}, error: '',
    setCustomValidity(message) { this.error = message; },
    addEventListener(type, callback) { this.handlers[type] = callback; },
    focus() { this.focused = true; }
  }]));
  const copyButton = {disabled: false};
  elements.form.querySelector = () => copyButton;
  elements.form.reportValidity = () =>
    ['name', 'title', 'email', 'phone'].every(key => !elements[key].error);
  const writes = [];
  let selected;
  runInNewContext(source, {
    Blob,
    ClipboardItem: class { constructor(data) { this.data = data; } },
    navigator: {clipboard: {async write(items) {
      if (denyClipboard) throw new Error('Permission denied');
      writes.push(items);
    }}},
    document: {
      getElementById: id => elements[id.slice('signature-'.length)],
      createRange: () => ({selectNodeContents: node => { selected = node; }})
    },
    window: {getSelection: () => ({removeAllRanges() {}, addRange() {}})}
  });

  return {
    elements,
    writes,
    loadSample: () => elements.sample.handlers.click(),
    input: (field, value) => {
      elements[field].value = value;
      elements.form.handlers.input();
    },
    copy: () => elements.form.handlers.submit({preventDefault() {}}),
    selected: () => selected
  };
}

test('sample loads the mock details and editing updates the escaped live preview', () => {
  const app = setup();
  app.loadSample();
  assert.match(app.elements.preview.innerHTML, /Alex Morgan/);
  assert.match(app.elements.preview.innerHTML, /Brand Communications Executive/);
  assert.match(app.elements.preview.innerHTML, /href="tel:\+94115550142"/);
  app.input('name', 'A & B <img src=x onerror=alert(1)>');
  assert.match(app.elements.preview.innerHTML, /A &amp; B &lt;img/);
  assert.doesNotMatch(app.elements.preview.innerHTML, /<img/);
});

test('copy writes both formatted HTML and plain text without a blank phone row', async () => {
  const app = setup();
  app.loadSample();
  app.input('phone', '   ');
  assert.doesNotMatch(app.elements.preview.innerHTML, /tel:|555 0142/);
  await app.copy();
  assert.equal(app.writes.length, 1);
  const {data} = app.writes[0][0];
  const html = await data['text/html'].text();
  assert.equal(html, app.elements.preview.innerHTML);
  assert.match(html, /<table role="presentation"/);
  assert.match(html, /font-family:Arial/);
  assert.match(html, /#181B5E/);
  assert.match(html, /border-left:4px solid #00B7F1/);
  assert.match(html, /href="mailto:alex.morgan@relayquay.example"/);
  assert.equal((html.match(/<tr>/g) || []).length, 5);
  assert.equal(await data['text/plain'].text(),
    'Alex Morgan\nBrand Communications Executive\nRelayQuay\nalex.morgan@relayquay.example');
});

test('invalid email and whitespace-only required values prevent copying', async () => {
  const app = setup();
  app.loadSample();
  app.input('email', 'invalid@email');
  await app.copy();
  assert.ok(app.elements.email.error);
  assert.equal(app.writes.length, 0);
  assert.doesNotMatch(app.elements.preview.innerHTML, /mailto:/);
  app.input('email', 'alex+demo@relayquay.example');
  app.input('name', '  ');
  await app.copy();
  assert.ok(app.elements.name.error);
  assert.equal(app.writes.length, 0);
});

test('clipboard denial selects the formatted preview and reveals manual copy instructions', async () => {
  const app = setup({denyClipboard: true});
  app.loadSample();
  await app.copy();
  assert.equal(app.elements.fallback.hidden, false);
  assert.equal(app.selected(), app.elements.preview);
  assert.equal(app.elements.preview.focused, true);
});

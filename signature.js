(() => {
  'use strict';

  const sample = {
    name: 'Alex Morgan',
    title: 'Brand Communications Executive',
    email: 'alex.morgan@relayquay.example',
    phone: '+94 11 555 0142'
  };
  const navy = '#181B5E';
  const cyan = '#00B7F1';
  const font = 'font-family:Arial,sans-serif;';
  const bodyStyle = font + 'font-size:13px;line-height:19px;color:' + navy + ';overflow-wrap:anywhere;';
  const escapeHtml = value => value.replace(/[&<>"']/g, char =>
    ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);

  function validateEmail(value) {
    const [local, domain, ...rest] = value.split('@');
    return !rest.length && Boolean(domain) && local.length <= 64 &&
      /^[A-Za-z0-9!#$%&'*+/=?^_\x60{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_\x60{|}~-]+)*$/.test(local) &&
      /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(domain);
  }

  function dialNumber(value) {
    const digits = value.replace(/\D/g, '');
    if (!/^\+?[\d ().-]+$/.test(value) || digits.length < 7 || digits.length > 15) return '';
    return (value.startsWith('+') ? '+' : '') + digits;
  }

  function buildSignature({name, title, email, phone}) {
    const row = (content, style = bodyStyle) => '<tr><td style="' + style + '">' + content + '</td></tr>';
    const contact = (href, value) => href
      ? '<a href="' + escapeHtml(href) + '" style="color:' + navy + ';">' + escapeHtml(value) + '</a>'
      : escapeHtml(value);
    const telephone = dialNumber(phone);
    const at = email.lastIndexOf('@');
    const mailto = validateEmail(email)
      ? 'mailto:' + encodeURIComponent(email.slice(0, at)) + email.slice(at)
      : '';

    const html = [
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="' + font + 'background-color:#FFFFFF;color:' + navy + ';">',
      '<tr><td style="padding:12px 16px;border-left:4px solid ' + cyan + ';">',
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0">',
      row(escapeHtml(name), font + 'font-size:16px;line-height:22px;font-weight:bold;color:' + navy + ';'),
      row(escapeHtml(title)),
      row('RelayQuay', font + 'padding:12px 0;font-size:22px;line-height:28px;font-weight:bold;color:' + navy + ';'),
      phone ? row(contact(telephone && 'tel:' + telephone, phone)) : '',
      row(contact(mailto, email)),
      '</table></td></tr></table>'
    ].join('');
    const plain = [name, title, 'RelayQuay', phone, email].filter(Boolean).join('\n');
    return {html, plain};
  }

  function makeClipboardItem(signature) {
    return new ClipboardItem({
      'text/html': new Blob([signature.html], {type: 'text/html'}),
      'text/plain': new Blob([signature.plain], {type: 'text/plain'})
    });
  }

  const form = document.getElementById('signature-form');
  const fields = Object.fromEntries(Object.keys(sample).map(key => [key, document.getElementById('signature-' + key)]));
  const preview = document.getElementById('signature-preview');
  const status = document.getElementById('signature-status');
  const fallback = document.getElementById('signature-fallback');
  const copyButton = form.querySelector('button[type="submit"]');
  let revision = 0;

  function readDetails() {
    return Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value.trim()]));
  }

  function updatePreview() {
    revision++;
    const details = readDetails();
    fields.name.setCustomValidity(details.name ? '' : 'Enter your full name.');
    fields.title.setCustomValidity(details.title ? '' : 'Enter your job title.');
    fields.email.setCustomValidity(validateEmail(details.email) ? '' : 'Enter a valid work email address.');
    fields.phone.setCustomValidity(!details.phone || dialNumber(details.phone) ? '' : 'Enter a phone number with 7 to 15 digits.');
    preview.innerHTML = buildSignature({
      ...details,
      name: details.name || 'Full name',
      title: details.title || 'Job title',
      email: details.email || 'Work email'
    }).html;
    fallback.hidden = true;
    status.textContent = '';
  }

  function selectSignature() {
    preview.focus();
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(preview);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  form.addEventListener('input', updatePreview);
  document.getElementById('signature-sample').addEventListener('click', () => {
    for (const [key, value] of Object.entries(sample)) fields[key].value = value;
    updatePreview();
    status.textContent = 'Sample details loaded.';
  });
  document.getElementById('signature-select').addEventListener('click', selectSignature);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    updatePreview();
    if (!form.reportValidity()) return;

    const signature = buildSignature(readDetails());
    const copyRevision = revision;
    copyButton.disabled = true;
    try {
      await navigator.clipboard.write([makeClipboardItem(signature)]);
      if (copyRevision === revision) status.textContent = 'Signature copied. Paste it into your email signature settings.';
    } catch {
      if (copyRevision !== revision) return;
      fallback.hidden = false;
      status.textContent = 'Clipboard access is unavailable. Copy the selected preview manually.';
      selectSignature();
    } finally {
      copyButton.disabled = false;
    }
  });
  updatePreview();
})();

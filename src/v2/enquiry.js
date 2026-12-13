(() => {
  'use strict';
  const q = selector => document.querySelector(selector);
  const settings = window.VARDHAMAN_SITE || {};
  const number = settings.privateReview !== true && typeof settings.whatsappNumber === 'string' && /^[1-9]\d{7,14}$/.test(settings.whatsappNumber) ? settings.whatsappNumber : null;
  // WhatsApp opens with a ready message (same text as the phone bar, from the build settings).
  const waHref = () => `https://wa.me/${number}` + (typeof settings.whatsappText === 'string' && settings.whatsappText ? `?text=${encodeURIComponent(settings.whatsappText)}` : '');

  // Enquiries are captured by the shared form (popup.js). Call, WhatsApp and directions sit in the
  // footer, beside the inline form, and (on phones) in the sticky bar rendered at build time.
  // The number is the owner-approved one from content/v2-settings.json.
  const footerContact = q('#footerContact');
  if (number) {
    const national = /^91(\d{10})$/.exec(number)?.[1];
    const readable = national ? `+91 ${national.slice(0, 5)} ${national.slice(5)}` : `+${number}`;
    if (footerContact) {
      const call = document.createElement('a');
      call.className = 'footer-action';
      call.href = `tel:+${number}`;
      call.textContent = `Call ${readable}`;
      const chat = document.createElement('a');
      chat.className = 'footer-action';
      chat.href = waHref();
      chat.target = '_blank';
      chat.rel = 'noopener';
      chat.textContent = '💬 WhatsApp us';
      footerContact.append(call, chat);
    }
    // Beside the inline form: parents who would rather talk can call or WhatsApp straight away.
    const alt = q('#enquiryAlt');
    if (alt) {
      const link = (href, text, external) => { const a = document.createElement('a'); a.href = href; a.textContent = text; if (external) { a.target = '_blank'; a.rel = 'noopener'; } return a; };
      alt.append('Prefer to talk? ', link(`tel:+${number}`, `Call ${readable}`), ' · ', link(waHref(), 'WhatsApp us', true));
      if (typeof settings.mapUrl === 'string' && /^https:/.test(settings.mapUrl)) alt.append(' · ', link(settings.mapUrl, 'Get directions ↗', true));
    }
  }

  // Call fallback. Some in-app browsers (opened from Instagram, Facebook, Gmail and similar apps) cannot
  // open the phone dialer, so a Call tap silently does nothing. If the page is still in front 1.2 s after
  // a tap, show the number with a Copy button so the parent can still call.
  if (number) {
    const national = /^91(\d{10})$/.exec(number)?.[1];
    const readable = national ? `+91 ${national.slice(0, 5)} ${national.slice(5)}` : `+${number}`;
    let timer = 0, toast = null;
    const cancel = () => { clearTimeout(timer); timer = 0; };
    const hide = () => { if (toast) { toast.remove(); toast = null; } };
    const show = () => {
      hide();
      toast = document.createElement('div');
      toast.className = 'call-toast';
      toast.setAttribute('role', 'status');
      const text = document.createElement('p');
      text.innerHTML = 'Couldn\'t open your phone app? Call us on <strong></strong>';
      text.querySelector('strong').textContent = readable;
      const copy = document.createElement('button');
      copy.type = 'button'; copy.className = 'call-toast-copy'; copy.textContent = 'Copy number';
      copy.addEventListener('click', () => {
        // Clipboard can be refused or hang in in-app browsers: then just show the number to dial by hand.
        let settled = false;
        const finish = text => { if (!settled) { settled = true; copy.textContent = text; } };
        setTimeout(() => finish(readable), 1500);
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(readable).then(() => finish('Copied ✓'), () => finish(readable));
        else finish(readable);
      });
      const close = document.createElement('button');
      close.type = 'button'; close.className = 'call-toast-x'; close.setAttribute('aria-label', 'Close'); close.textContent = '×';
      close.addEventListener('click', hide);
      toast.append(text, copy, close);
      document.body.append(toast);
      setTimeout(hide, 12000);
    };
    document.addEventListener('click', event => {
      const link = event.target?.closest?.('a[href^="tel:"]');
      if (!link) return;
      cancel();
      timer = setTimeout(() => { timer = 0; if (document.visibilityState === 'visible' && document.hasFocus()) show(); }, 1200);
    });
    // The dialer opening hides or blurs the page: then the call worked and no help is needed.
    for (const type of ['blur', 'pagehide']) window.addEventListener(type, cancel);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') cancel(); });
  }

  // Footer directions link uses the owner-approved map link.
  const footerMap = q('#footerMap');
  if (footerMap && typeof settings.mapUrl === 'string' && /^https:/.test(settings.mapUrl)) {
    const directions = document.createElement('a');
    directions.href = settings.mapUrl;
    directions.target = '_blank';
    directions.rel = 'noopener';
    directions.textContent = 'Get directions ↗';
    footerMap.append(directions);
  }
})();

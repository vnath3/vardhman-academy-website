(() => {
  'use strict';
  const q = selector => document.querySelector(selector);
  const settings = window.VARDHAMAN_SITE || {};
  const number = settings.privateReview !== true && typeof settings.whatsappNumber === 'string' && /^[1-9]\d{7,14}$/.test(settings.whatsappNumber) ? settings.whatsappNumber : null;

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
      chat.href = `https://wa.me/${number}`;
      chat.target = '_blank';
      chat.rel = 'noopener';
      chat.textContent = '💬 WhatsApp us';
      footerContact.append(call, chat);
    }
    // Beside the inline form: parents who would rather talk can call or WhatsApp straight away.
    const alt = q('#enquiryAlt');
    if (alt) {
      const link = (href, text, external) => { const a = document.createElement('a'); a.href = href; a.textContent = text; if (external) { a.target = '_blank'; a.rel = 'noopener'; } return a; };
      alt.append('Prefer to talk? ', link(`tel:+${number}`, `Call ${readable}`), ' · ', link(`https://wa.me/${number}`, 'WhatsApp us', true));
      if (typeof settings.mapUrl === 'string' && /^https:/.test(settings.mapUrl)) alt.append(' · ', link(settings.mapUrl, 'Get directions ↗', true));
    }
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

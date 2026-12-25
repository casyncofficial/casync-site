/* CASync: navigation and explicit, user-sent enquiry drafts.
   This site deliberately has no submission backend and stores no enquiry data. */
(function () {
  'use strict';

  const CONTACT_EMAIL = 'casyncofficial@gmail.com';
  const CONTACT_WHATSAPP = '919958447709';
  const SERVICE_LABELS = {
    healthcheck: 'Financial Health Check',
    cleanup: 'Accounting and reconciliation clean-up',
    monthly: 'Outsourced monthly accounting',
    managed: 'Managed finance department',
    other: 'Other finance operations / discussion'
  };

  const SOURCE_LABELS = Object.freeze({chatgpt:'ChatGPT', google:'Google', gemini:'Gemini', perplexity:'Perplexity', linkedin:'LinkedIn', website:'Website resource', referral:'Referral', other:'Other'});

  function enquiryMessage(service, company, name, details, source) {
    if (!Object.prototype.hasOwnProperty.call(SERVICE_LABELS, service)) return null;
    const lines = [
      'Hello CASync,',
      '',
      'I would like to discuss: ' + SERVICE_LABELS[service]
    ];
    if (company.trim()) lines.push('Company: ' + company.trim());
    if (name.trim()) lines.push('Name: ' + name.trim());
    if (details.trim()) lines.push('Requirements: ' + details.trim());
    if (Object.prototype.hasOwnProperty.call(SOURCE_LABELS, source)) lines.push('How I found CASync: ' + SOURCE_LABELS[source]);
    lines.push('', 'Please let me know how we can discuss scope and pricing.', 'Thank you.');
    return lines.join('\n');
  }

  function enquiryUrl(channel, message) {
    if (channel === 'email') {
      return 'mailto:' + CONTACT_EMAIL + '?subject=' +
        encodeURIComponent('CASync service enquiry') + '&body=' + encodeURIComponent(message);
    }
    if (channel === 'whatsapp') {
      return 'https://wa.me/' + CONTACT_WHATSAPP + '?text=' + encodeURIComponent(message);
    }
    return null;
  }

  function init() {
    const toggle = document.querySelector('.nav-toggle');
    const links = document.querySelector('.nav-links');
    if (toggle && links) {
      function setMenu(open) {
        links.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', String(open));
      }
      toggle.addEventListener('click', () => setMenu(!links.classList.contains('open')));
      links.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && links.classList.contains('open')) {
          setMenu(false);
          toggle.focus();
        }
      });
    }

    const hours = document.getElementById('workload-hours');
    const rate = document.getElementById('workload-rate');
    const result = document.getElementById('workload-output');
    if (hours && rate && result) {
      const format = new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR', maximumFractionDigits:0});
      const calculate = () => {
        const h = hours.valueAsNumber, r = rate.valueAsNumber;
        result.textContent = hours.validity.valid && rate.validity.valid && Number.isFinite(h) && Number.isFinite(r) ? format.format(h * r) : 'Enter valid amounts';
      };
      hours.addEventListener('input', calculate);
      rate.addEventListener('input', calculate);
      calculate();
    }
    // Carry only a recognized, non-personal discovery source to same-site quote links.
    // No storage, referrer collection, external request or automatic submission.
    const params = new URLSearchParams(window.location.search);
    const sourceParam = params.get('utm_source');
    const normalizedSource = sourceParam === 'chatgpt.com' ? 'chatgpt' : sourceParam;
    if (Object.prototype.hasOwnProperty.call(SOURCE_LABELS, normalizedSource)) {
      document.querySelectorAll('a[href]').forEach(link => {
        try {
          const url = new URL(link.getAttribute('href'), window.location.href);
          if (url.origin !== window.location.origin || url.pathname !== '/pricing.html') return;
          url.searchParams.set('utm_source', normalizedSource);
          link.setAttribute('href', url.pathname + url.search + url.hash);
        } catch (_) { /* Invalid URLs are left unchanged. */ }
      });
    }
    const form = document.getElementById('quote-form');
    if (!form) return;
    const service = document.getElementById('f-service');
    const company = document.getElementById('f-company');
    const name = document.getElementById('f-name');
    const details = document.getElementById('f-details');
    const status = document.getElementById('quote-status');

    // Prevent ordinary form submissions; the visitor must choose a message channel.
    form.addEventListener('submit', e => e.preventDefault());

    const initialService = params.get('service');
    const sourceField = document.getElementById('f-source');
    if (sourceField && Object.prototype.hasOwnProperty.call(SOURCE_LABELS, normalizedSource)) sourceField.value = normalizedSource;
    if (Object.prototype.hasOwnProperty.call(SERVICE_LABELS, initialService)) service.value = initialService;

    document.querySelectorAll('[data-plan]').forEach(link => {
      link.addEventListener('click', () => {
        const value = link.getAttribute('data-plan');
        if (Object.prototype.hasOwnProperty.call(SERVICE_LABELS, value)) service.value = value;
      });
    });

    form.querySelectorAll('[data-channel]').forEach(button => {
      button.addEventListener('click', () => {
        if (!form.reportValidity()) return;
        const msg = enquiryMessage(service.value, company.value, name.value, details.value, sourceField ? sourceField.value : normalizedSource);
        const channel = button.getAttribute('data-channel');
        if (channel === 'copy' && msg) {
          const box = document.getElementById('copy-fallback');
          const field = document.getElementById('copy-enquiry');
          if (box && field) {
            box.hidden = false;
            field.value = msg;
            field.focus();
            field.select();
            status.textContent = 'Copy the selected text and send it to the business email or WhatsApp below. Nothing has been submitted.';
            status.classList.add('show');
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(msg).then(() => {
                status.textContent = 'Copied. Paste the message into your email or WhatsApp and send it. Nothing has been submitted.';
              }).catch(() => {});
            }
          }
          return;
        }
        const url = msg && enquiryUrl(channel, msg);
        if (!url) return;
        status.textContent = channel === 'email'
          ? 'Send the prepared message from your email app to complete your enquiry. If it does not open, use the direct email or WhatsApp link below. Nothing has been submitted automatically.'
          : 'Send the prepared message in WhatsApp to complete your enquiry. Nothing has been submitted automatically.';
        status.classList.add('show');
        // WhatsApp stays in the current tab. Email opens the configured mail handler.
        window.location.href = url;
      });
    });
  }

  // Exports for Node-based tests only; not present in the ordinary browser environment.
  if (typeof module === 'object' && module.exports) {
    module.exports = { enquiryMessage, enquiryUrl };
  }
  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', init);
}());

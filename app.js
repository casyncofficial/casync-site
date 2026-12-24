/* CASync: navigation and explicit, user-sent enquiry drafts.
   This site deliberately has no submission backend and stores no enquiry data. */
(function () {
  'use strict';

  const CONTACT_EMAIL = 'casyncofficial@gmail.com';
  const CONTACT_WHATSAPP = '919958447709';
  const SERVICE_LABELS = {
    cleanup: 'Accounting and reconciliation clean-up',
    monthly: 'Outsourced monthly accounting',
    managed: 'Managed finance department',
    other: 'Other finance operations / discussion'
  };

  function enquiryMessage(service, company, name, details) {
    if (!Object.prototype.hasOwnProperty.call(SERVICE_LABELS, service)) return null;
    const lines = [
      'Hello CASync,',
      '',
      'I would like to discuss: ' + SERVICE_LABELS[service]
    ];
    if (company.trim()) lines.push('Company: ' + company.trim());
    if (name.trim()) lines.push('Name: ' + name.trim());
    if (details.trim()) lines.push('Requirements: ' + details.trim());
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

    const form = document.getElementById('quote-form');
    if (!form) return;
    const service = document.getElementById('f-service');
    const company = document.getElementById('f-company');
    const name = document.getElementById('f-name');
    const details = document.getElementById('f-details');
    const status = document.getElementById('quote-status');

    // Prevent ordinary form submissions; the visitor must choose a message channel.
    form.addEventListener('submit', e => e.preventDefault());

    const initialService = new URLSearchParams(window.location.search).get('service');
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
        const msg = enquiryMessage(service.value, company.value, name.value, details.value);
        const channel = button.getAttribute('data-channel');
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

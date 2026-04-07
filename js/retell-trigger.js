/**
 * Universal Retell Callback Trigger
 * Add this to ANY lead gen site to trigger instant Retell callbacks on form submit.
 * 
 * Listens for form submissions, extracts phone/name/email, 
 * and POSTs to n8n Retell webhook + ACC LTV database.
 *
 * CONFIGURATION: Set VERTICAL and DOMAIN below per site.
 */
(function() {
  'use strict';

  // ============================================
  // CONFIGURE PER SITE
  // ============================================
  var VERTICAL = 'hvac';  // Change per site: dumpster, porta_potty, hvac, tree_service, chimney, etc.
  var DOMAIN = window.location.hostname;
  var RETELL_WEBHOOK = 'https://n8n.agencycommandcenter.ai/webhook/fb-lead-retell';
  var LTV_WEBHOOK = 'https://agencycommandcenter.ai/api/leads/webhook/form-submit';
  // ============================================

  function extractFormData(form) {
    var data = {};
    var inputs = form.querySelectorAll('input, select, textarea');
    for (var i = 0; i < inputs.length; i++) {
      var el = inputs[i];
      var name = (el.name || el.id || el.placeholder || '').toLowerCase();
      var val = el.value || '';
      if (!val) continue;

      if (name.match(/phone|tel|mobile|cell/)) data.phone = val;
      else if (name.match(/name|full.?name/)) data.name = val;
      else if (name.match(/first.?name/)) data.firstName = val;
      else if (name.match(/last.?name/)) data.lastName = val;
      else if (name.match(/email/)) data.email = val;
      else if (name.match(/zip|postal/)) data.zip = val;
      else if (name.match(/city/)) data.city = val;
      else if (name.match(/state/)) data.state = val;
      else if (name.match(/size|type|service/)) data.serviceType = val;
      else if (name.match(/message|comment|note/)) data.message = val;
    }

    // Build full name
    if (!data.name && data.firstName) {
      data.name = data.firstName + (data.lastName ? ' ' + data.lastName : '');
    }

    return data;
  }

  function triggerRetell(formData) {
    if (!formData.phone) return; // No phone = can't call

    // Clean phone
    var phone = formData.phone.replace(/[^0-9+]/g, '');
    if (phone.length === 10) phone = '+1' + phone;
    else if (phone.length === 11 && phone.charAt(0) === '1') phone = '+' + phone;
    else if (!phone.startsWith('+')) phone = '+1' + phone;

    // POST to Retell webhook
    try {
      navigator.sendBeacon(RETELL_WEBHOOK, JSON.stringify({
        full_name: formData.name || 'there',
        phone_number: phone,
        email: formData.email || '',
        zip_code: formData.zip || '',
        dumpster_size: formData.serviceType || 'Not specified',
        source: DOMAIN
      }));
    } catch(e) {
      // Fallback to fetch
      fetch(RETELL_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: formData.name || 'there',
          phone_number: phone,
          email: formData.email || '',
          zip_code: formData.zip || '',
          source: DOMAIN
        }),
        keepalive: true
      }).catch(function(){});
    }

    // POST to LTV database
    try {
      navigator.sendBeacon(LTV_WEBHOOK, JSON.stringify({
        phone: phone,
        name: formData.name || '',
        email: formData.email || '',
        zip: formData.zip || '',
        vertical: VERTICAL,
        domain: DOMAIN,
        source: 'website'
      }));
    } catch(e) {
      fetch(LTV_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phone,
          name: formData.name || '',
          email: formData.email || '',
          vertical: VERTICAL,
          domain: DOMAIN,
          source: 'website'
        }),
        keepalive: true
      }).catch(function(){});
    }
  }

  // Listen for all form submissions
  document.addEventListener('submit', function(e) {
    var form = e.target;
    if (form.tagName !== 'FORM') return;
    
    var formData = extractFormData(form);
    if (formData.phone) {
      triggerRetell(formData);
    }
  }, true);

  // Also listen for click events on submit buttons (for JS-handled forms)
  document.addEventListener('click', function(e) {
    var btn = e.target.closest('button[type="submit"], input[type="submit"], .submit-btn, [data-submit]');
    if (!btn) return;
    
    var form = btn.closest('form');
    if (!form) return;
    
    var formData = extractFormData(form);
    if (formData.phone) {
      // Small delay to let the form's own handler fire first
      setTimeout(function() { triggerRetell(formData); }, 100);
    }
  }, true);
})();

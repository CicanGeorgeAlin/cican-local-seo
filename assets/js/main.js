const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.primary-nav');

if (menuButton && navigation) {
  menuButton.addEventListener('click', () => {
    const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
    menuButton.setAttribute('aria-expanded', String(!isOpen));
    menuButton.setAttribute('aria-label', isOpen ? 'Open navigation' : 'Close navigation');
    navigation.classList.toggle('open', !isOpen);
  });

  navigation.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.setAttribute('aria-label', 'Open navigation');
      navigation.classList.remove('open');
    });
  });
}

const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();

const form = document.querySelector('#contact-form');
const status = document.querySelector('#form-status');
const apiBase = (document.querySelector('meta[name="cican-api-base"]')?.content || '').trim().replace(/\/$/, '');

if (form) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const payload = {
      business: String(data.get('business') || '').trim(),
      website: String(data.get('website') || '').trim(),
      location: String(data.get('location') || '').trim(),
      email: String(data.get('email') || '').trim(),
      privacy_consent: data.get('privacy_consent') === 'on',
      company_website: String(data.get('company_website') || '').trim()
    };

    if (apiBase) {
      const submit = form.querySelector('button[type="submit"]');
      if (submit) submit.disabled = true;
      if (status) status.textContent = 'Sending your enquiry securely…';
      try {
        const result = await fetch(apiBase + '/api/enquiries', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const body = await result.json().catch(() => ({}));
        if (!result.ok || !body.ok) throw new Error(body.error || 'Please try again.');
        form.reset();
        if (status) status.textContent = 'Thank you. Your enquiry has been received. We will review it and respond.';
      } catch (error) {
        if (status) status.textContent = error.message || 'We could not submit your enquiry. Please try again later.';
      } finally {
        if (submit) submit.disabled = false;
      }
      return;
    }

    // Until the private API is deployed and configured, preserve a safe email-draft fallback.
    const subject = encodeURIComponent('Free visibility check — ' + payload.business);
    const body = encodeURIComponent(
      'Hello CICAN LOCAL SEO,\n\nI would like to ask about a free visibility check.\n\n' +
      'Business: ' + payload.business + '\nWebsite: ' + (payload.website || 'Not provided') +
      '\nTown / area: ' + payload.location + '\nMy email: ' + payload.email +
      '\n\nThank you.'
    );
    if (status) status.textContent = 'The secure form service is not connected yet. Your email app should open with a draft; please review it before sending.';
    window.location.href = 'mailto:?subject=' + subject + '&body=' + body;
  });
}

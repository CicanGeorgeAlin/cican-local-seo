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

if (form) {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const business = String(data.get('business') || '').trim();
    const website = String(data.get('website') || '').trim();
    const location = String(data.get('location') || '').trim();
    const email = String(data.get('email') || '').trim();

    const subject = encodeURIComponent('Free visibility check — ' + business);
    const body = encodeURIComponent(
      'Hello CICAN LOCAL SEO,\n\nI would like to ask about a free visibility check.\n\n' +
      'Business: ' + business + '\nWebsite: ' + (website || 'Not provided') +
      '\nTown / area: ' + location + '\nMy email: ' + email +
      '\n\nThank you.'
    );

    if (status) status.textContent = 'Your email app should open with a draft. Please review it before sending.';
    window.location.href = 'mailto:hello@cicanlocalseo.ie?subject=' + subject + '&body=' + body;
  });
}

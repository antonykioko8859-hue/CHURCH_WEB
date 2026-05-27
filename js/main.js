/* ============================================================
   THE LIVING WORD CHURCH – KYUMBI
   Main JavaScript
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {

  /* ── SCROLL REVEAL ── */
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        revealObserver.unobserve(e.target);
      }
    });
  }, { threshold: 0.1 });
  document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

  /* ── NAVBAR SCROLL SHADOW ── */
  const navbar = document.querySelector('.navbar');
  if (navbar) {
    window.addEventListener('scroll', () => {
      navbar.classList.toggle('scrolled', window.scrollY > 40);
    });
  }

  /* ── ACTIVE NAV LINK ── */
  const navLinks  = document.querySelectorAll('.nav-menu a[href^="#"]');
  const sections  = document.querySelectorAll('section[id]');
  window.addEventListener('scroll', () => {
    let current = '';
    sections.forEach(s => {
      if (window.scrollY >= s.offsetTop - 130) current = s.id;
    });
    navLinks.forEach(a => {
      a.classList.remove('active');
      if (a.getAttribute('href') === '#' + current) a.classList.add('active');
    });
  });

  /* ── MOBILE HAMBURGER ── */
  const hamburger  = document.getElementById('hamburger');
  const mobileMenu = document.getElementById('mobileMenu');
  if (hamburger && mobileMenu) {
    hamburger.addEventListener('click', () => {
      hamburger.classList.toggle('open');
      mobileMenu.classList.toggle('open');
    });
    mobileMenu.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        hamburger.classList.remove('open');
        mobileMenu.classList.remove('open');
      });
    });
  }

  /* ── GALLERY LIGHTBOX ── */
  const lightbox      = document.getElementById('lightbox');
  const lightboxImg   = document.getElementById('lightboxImg');
  const lightboxClose = document.getElementById('lightboxClose');

  document.querySelectorAll('.gallery-item[data-src]').forEach(item => {
    item.addEventListener('click', () => {
      if (lightbox && lightboxImg) {
        lightboxImg.src = item.dataset.src;
        lightbox.classList.add('open');
        document.body.style.overflow = 'hidden';
      }
    });
  });

  if (lightboxClose) {
    lightboxClose.addEventListener('click', closeLightbox);
  }
  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
  });

  function closeLightbox() {
    if (lightbox) {
      lightbox.classList.remove('open');
      document.body.style.overflow = '';
    }
  }

  /* ── GALLERY: Load images from localStorage ── */
  loadGallery();

  /* ── CONTACT FORM ── */
  const contactForm = document.getElementById('contactForm');
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const btn = contactForm.querySelector('[type="submit"]');
      btn.textContent = 'Sending…';
      btn.disabled = true;
      setTimeout(() => {
        showToast('✅ Message sent! We will get back to you soon.', 'success');
        contactForm.reset();
        btn.textContent = 'Send Message →';
        btn.disabled = false;
      }, 1200);
    });
  }

  /* ── SMOOTH SCROLL for anchor links ── */
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', (e) => {
      const target = document.querySelector(a.getAttribute('href'));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  /* ── CURRENT YEAR in footer ── */
  const yearEl = document.getElementById('footerYear');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

});

/* ============================================================
   GALLERY LOADER (reads from localStorage saved by admin)
   ============================================================ */
function loadGallery() {
  const grid = document.getElementById('galleryGrid');
  if (!grid) return;

  const saved = JSON.parse(localStorage.getItem('tlwc_gallery') || '[]');
  if (saved.length === 0) return; // keep placeholder items

  // Clear placeholders
  grid.innerHTML = '';
  saved.forEach((item, i) => {
    const div = document.createElement('div');
    div.className = 'gallery-item reveal';
    div.dataset.src = item.src;
    if (i === 0) div.style.gridColumn = 'span 2';
    div.innerHTML = `<img src="${item.src}" alt="${item.caption || 'Church photo'}" loading="lazy">`;
    grid.appendChild(div);
  });

  // Re-observe new items
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('visible'); revealObserver.unobserve(e.target); }
    });
  }, { threshold: 0.1 });
  grid.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
}

/* ============================================================
   TOAST HELPER
   ============================================================ */
function showToast(message, type = 'info') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}


/* ============================================================
   EVENTS DISPLAY — reads events saved by the Admin Dashboard
   ============================================================ */
const EVENTS_KEY = 'tlwc_events';
const THUMB_CLASSES = ['t-black', 't-gold', 't-dark'];

function renderEventsGrid() {
  const grid  = document.getElementById('eventsGrid');
  const empty = document.getElementById('eventsEmpty');
  if (!grid) return;

  const events = JSON.parse(localStorage.getItem(EVENTS_KEY) || '[]');
  grid.innerHTML = '';

  if (events.length === 0) {
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  // Sort by date ascending
  events.sort((a, b) => new Date(a.date) - new Date(b.date));

  events.forEach((ev, i) => {
    const d     = ev.date ? new Date(ev.date + 'T00:00:00') : null;
    const day   = d ? d.getDate().toString().padStart(2, '0') : '—';
    const month = d ? d.toLocaleString('default', { month: 'short' }) : '';
    const thumb = THUMB_CLASSES[i % THUMB_CLASSES.length];

    const card = document.createElement('div');
    card.className = 'event-card reveal';
    if (i > 0) card.style.animationDelay = `${i * 0.1}s`;

    // Admin saves: name, category, date, time, desc
    card.innerHTML = `
      <div class="event-thumb ${thumb}">
        <div class="event-chip">
          <div class="event-chip-day">${day}</div>
          <div class="event-chip-month">${month}</div>
        </div>
      </div>
      <div class="event-body">
        <p class="event-cat">${ev.category || 'Church Event'}</p>
        <h4 class="event-name">${ev.name || ev.title || ''}</h4>
        <p class="event-desc">${ev.desc || ''}</p>
      </div>
      <div class="event-foot">
        <span class="event-time">🕗 ${ev.time || ''}</span>
        <a href="#contact" class="event-more">Learn More →</a>
      </div>`;
    grid.appendChild(card);
  });

  // Re-observe for scroll reveal
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); }
    });
  }, { threshold: 0.1 });
  grid.querySelectorAll('.reveal').forEach(el => obs.observe(el));
}

document.addEventListener('DOMContentLoaded', () => {
  renderEventsGrid();
});

/* ================================================================
   THE LIVING WORD CHURCH – KYUMBI
   Admin Auth System  |  admin.js
   - Max 3 authorized admins
   - Pre-seeded Super Admin (Slot 1)
   - Registration requires invite code + slot available
   - Login: active accounts only
   - Role-based access: superadmin / editor / viewer
   ================================================================ */

'use strict';

/* ── Constants ── */
const SALT         = 'tlwc_kyumbi_2025';
const MAX_ADMINS   = 3;
const INVITE_CODE  = 'TLWCKYUMBI2025';   // Share only with trusted people
const STORAGE_USERS = 'tlwc_admin_users';

/* ── Pre-seeded Super Admin (always Slot 1) ── */
const SEED_ADMIN = {
  id:        1,
  firstName: 'Church',
  lastName:  'Admin',
  email:     'admin@tlwckyumbi.co.ke',
  phone:     '+254 720 221 125',
  role:      'superadmin',
  password:  _hash('LivingWord@2025', 'admin@tlwckyumbi.co.ke'),
  status:    'active',
  slot:      1,
  builtIn:   true,
  createdAt: '2025-01-01T00:00:00.000Z',
  lastLogin: null,
};

/* ================================================================
   UTILITY
   ================================================================ */
function _hash(pass, email) {
  return btoa(unescape(encodeURIComponent(pass + '::' + email + '::' + SALT)));
}

function getUsers() {
  return JSON.parse(localStorage.getItem(STORAGE_USERS) || '[]');
}

function saveUsers(users) {
  localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
}

function getActiveSlots() {
  return getUsers().filter(u => u.status !== 'deleted').length;
}

function currentUser() {
  return JSON.parse(sessionStorage.getItem('tlwc_session_user') || 'null');
}

function isLoggedIn() {
  return sessionStorage.getItem('tlwc_session_active') === 'true' && currentUser() !== null;
}

function isSuperAdmin() {
  const u = currentUser();
  return u && u.role === 'superadmin' && u.status === 'active';
}

/* ── Ensure seed admin always exists ── */
function seedAdmin() {
  const users = getUsers();
  if (!users.find(u => u.email === SEED_ADMIN.email)) {
    users.unshift(SEED_ADMIN);
    saveUsers(users);
  }
}

/* ── Next available slot number ── */
function nextSlot() {
  const users = getUsers().filter(u => u.status !== 'deleted');
  const used  = users.map(u => u.slot).filter(Boolean);
  for (let i = 1; i <= MAX_ADMINS; i++) {
    if (!used.includes(i)) return i;
  }
  return null;
}

/* ================================================================
   AUTH MESSAGES HELPER
   ================================================================ */
function showAuthMsg(id, text, type) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML  = text;
  el.className  = `auth-msg ${type} show`;
}

function clearAuthMsg(id) {
  const el = document.getElementById(id);
  if (el) { el.className = 'auth-msg'; el.innerHTML = ''; }
}

/* ================================================================
   LOGIN
   ================================================================ */
function initLogin() {
  seedAdmin();

  const form = document.getElementById('loginForm');
  if (!form) return;

  /* Auto-fill remembered email */
  const rem = localStorage.getItem('tlwc_remember');
  if (rem) {
    const el = document.getElementById('loginEmail');
    if (el) { el.value = rem; }
    const cb = document.getElementById('rememberMe');
    if (cb) cb.checked = true;
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    clearAuthMsg('loginMsg');

    const emailEl = document.getElementById('loginEmail');
    const passEl  = document.getElementById('loginPass');
    const remEl   = document.getElementById('rememberMe');

    const email   = (emailEl?.value || '').trim().toLowerCase();
    const pass    = passEl?.value || '';
    const remember = remEl?.checked || false;

    if (!email || !pass) {
      showAuthMsg('loginMsg', '⚠ Please enter your email and password.', 'error');
      return;
    }

    const users = getUsers();
    const user  = users.find(u => u.email === email);

    /* ── Validation chain ── */
    if (!user) {
      showAuthMsg('loginMsg',
        '⚠ No admin account found with that email.<br><small>Contact the Super Admin if you need access.</small>',
        'error');
      return;
    }

    if (user.status === 'suspended') {
      showAuthMsg('loginMsg',
        '🚫 Your account has been suspended.<br><small>Contact the Super Admin for assistance.</small>',
        'error');
      return;
    }

    if (user.status === 'pending') {
      showAuthMsg('loginMsg',
        '⏳ Your account is awaiting approval.<br><small>The Super Admin will activate it shortly.</small>',
        'info');
      return;
    }

    if (user.password !== _hash(pass, email)) {
      showAuthMsg('loginMsg', '⚠ Incorrect password. Please try again.', 'error');
      return;
    }

    /* ── SUCCESS ── */
    // Update lastLogin
    const idx = users.findIndex(u => u.email === email);
    users[idx].lastLogin = new Date().toISOString();
    saveUsers(users);

    // Start session
    sessionStorage.setItem('tlwc_session_active', 'true');
    sessionStorage.setItem('tlwc_session_user',   JSON.stringify(users[idx]));

    if (remember) localStorage.setItem('tlwc_remember', email);
    else          localStorage.removeItem('tlwc_remember');

    showAuthMsg('loginMsg', '✅ Signed in! Redirecting…', 'success');
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 700);
  });
}

/* ================================================================
   REGISTER
   ================================================================ */
function initRegister() {
  const form = document.getElementById('registerForm');
  if (!form) return;

  form.addEventListener('submit', e => {
    e.preventDefault();
    clearAuthMsg('registerMsg');

    const first  = (document.getElementById('regFirst')?.value  || '').trim();
    const last   = (document.getElementById('regLast')?.value   || '').trim();
    const email  = (document.getElementById('regEmail')?.value  || '').trim().toLowerCase();
    const phone  = (document.getElementById('regPhone')?.value  || '').trim();
    const role   = document.getElementById('regRole')?.value    || 'editor';
    const pass   = document.getElementById('regPass')?.value    || '';
    const conf   = document.getElementById('regConf')?.value    || '';
    const invite = (document.getElementById('regInvite')?.value || '').trim().toUpperCase();

    /* ── Validate invite code FIRST ── */
    if (invite !== INVITE_CODE) {
      showAuthMsg('registerMsg',
        '🚫 Invalid invite code.<br><small>Only authorized people can register. Contact the Super Admin.</small>',
        'error');
      return;
    }

    /* ── Check slot availability ── */
    const slots = getActiveSlots();
    if (slots >= MAX_ADMINS) {
      showAuthMsg('registerMsg',
        `🚫 Maximum of ${MAX_ADMINS} admins reached.<br><small>No more slots are available. Contact the current Super Admin.</small>`,
        'error');
      return;
    }

    /* ── Field validation ── */
    if (!first || !last) {
      showAuthMsg('registerMsg', '⚠ Please enter your full name.', 'error'); return;
    }
    if (!email || !email.includes('@')) {
      showAuthMsg('registerMsg', '⚠ Please enter a valid email address.', 'error'); return;
    }
    if (pass.length < 8) {
      showAuthMsg('registerMsg', '⚠ Password must be at least 8 characters.', 'error'); return;
    }
    if (pass !== conf) {
      showAuthMsg('registerMsg', '⚠ Passwords do not match.', 'error'); return;
    }

    /* ── Check duplicate email ── */
    const users = getUsers();
    if (users.find(u => u.email === email)) {
      showAuthMsg('registerMsg',
        '⚠ An account with this email already exists.<br><small>Try logging in instead.</small>',
        'error');
      return;
    }

    /* ── Create account ── */
    const slot    = nextSlot();
    const newUser = {
      id:        Date.now(),
      firstName: first,
      lastName:  last,
      email,
      phone,
      role,
      password:  _hash(pass, email),
      status:    'active',   // invite code = instant active
      slot,
      builtIn:   false,
      createdAt: new Date().toISOString(),
      lastLogin: null,
    };

    users.push(newUser);
    saveUsers(users);

    /* ── Show success ── */
    document.getElementById('regFields').style.display   = 'none';
    document.getElementById('regSuccess').style.display  = 'block';
  });
}

/* ================================================================
   DASHBOARD GUARD
   ================================================================ */
function guardDashboard() {
  if (!isLoggedIn()) {
    window.location.href = 'index.html';
    return false;
  }
  return true;
}

/* ================================================================
   DASHBOARD INIT
   ================================================================ */
function initDashboard() {
  if (!guardDashboard()) return;

  const user = currentUser();

  /* ── Topbar user info ── */
  const nameEl   = document.getElementById('adminUserName');
  const avatarEl = document.getElementById('adminAvatar');
  const roleEl   = document.getElementById('adminRolePill');
  const slotEl   = document.getElementById('adminSlot');

  if (nameEl)   nameEl.textContent   = `${user.firstName} ${user.lastName}`;
  if (avatarEl) avatarEl.textContent = user.firstName.charAt(0).toUpperCase();
  if (roleEl)   {
    roleEl.textContent = user.role;
    roleEl.className   = `role-pill rp-${user.role}`;
  }
  if (slotEl) slotEl.textContent = `Admin ${user.slot || ''}`;

  /* ── Hide super-only items for non-supers ── */
  if (!isSuperAdmin()) {
    document.querySelectorAll('[data-superonly]').forEach(el => {
      el.style.display = 'none';
    });
  }

  /* ── Sidebar navigation ── */
  const links  = document.querySelectorAll('.sidebar-link[data-panel]');
  const panels = document.querySelectorAll('.panel');

  const meta = {
    dashboard: { title: 'Dashboard',         sub: `Welcome back, ${user.firstName}` },
    gallery:   { title: 'Gallery Manager',   sub: 'Upload & manage church photos' },
    events:    { title: 'Events Manager',    sub: 'Add & manage upcoming events' },
    schedule:  { title: 'Service Schedule',  sub: 'Edit service times' },
    giving:    { title: 'Giving Details',    sub: 'Update payment information' },
    settings:  { title: 'Site Settings',     sub: 'General church info' },
    users:     { title: 'Admin Users',       sub: 'Manage the 3 admin accounts' },
  };

  function activatePanel(id) {
    /* Role gate */
    if ((id === 'users' || id === 'settings') && !isSuperAdmin()) {
      showAdminToast('🚫 Only the Super Admin can access this section.', 'error');
      return;
    }
    panels.forEach(p => p.classList.toggle('active', p.id === 'panel-' + id));
    links.forEach(l  => l.classList.toggle('active',  l.dataset.panel  === id));
    const pt = document.getElementById('pageTitle');
    const ps = document.getElementById('pageSub');
    if (pt && meta[id]) pt.textContent = meta[id].title;
    if (ps && meta[id]) ps.textContent = meta[id].sub;
    history.replaceState(null, '', '#' + id);
    if (id === 'users') renderUsersPanel();
  }

  links.forEach(l => l.addEventListener('click', () => activatePanel(l.dataset.panel)));

  const hash = location.hash.replace('#', '') || 'dashboard';
  activatePanel(meta[hash] ? hash : 'dashboard');

  /* ── Logout ── */
  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    sessionStorage.removeItem('tlwc_session_active');
    sessionStorage.removeItem('tlwc_session_user');
    window.location.href = 'index.html';
  });

  /* ── Init all panels ── */
  updateStats();
  initGalleryPanel();
  initEventsPanel();
  initSchedulePanel();
  initGivingPanel();
  initSettingsPanel();
  initUsersPanel();
}

/* ================================================================
   STATS
   ================================================================ */
function updateStats() {
  const gallery  = JSON.parse(localStorage.getItem('tlwc_gallery') || '[]');
  const events   = JSON.parse(localStorage.getItem('tlwc_events')  || '[]');
  const users    = getUsers().filter(u => u.status !== 'deleted');
  const slotsLeft = MAX_ADMINS - users.length;

  const s = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  s('stat-photos',    gallery.length);
  s('stat-events',    events.length);
  s('stat-admins',    `${users.length} / ${MAX_ADMINS}`);
  s('stat-slots',     slotsLeft);

  /* Pending badge on sidebar */
  const pending = users.filter(u => u.status === 'pending').length;
  const badge   = document.getElementById('pendingBadge');
  if (badge) {
    badge.textContent   = pending;
    badge.style.display = pending > 0 ? 'inline-flex' : 'none';
  }
}

/* ================================================================
   GALLERY PANEL
   ================================================================ */
function initGalleryPanel() {
  const zone  = document.getElementById('uploadZone');
  const input = document.getElementById('galleryFileInput');
  const grid  = document.getElementById('adminGalleryGrid');
  if (!zone || !grid) return;

  renderAdminGallery();

  zone.addEventListener('click', () => input.click());
  zone.addEventListener('dragover',  e => { e.preventDefault(); zone.classList.add('drag-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', e => {
    e.preventDefault(); zone.classList.remove('drag-over');
    handleGalleryFiles(e.dataTransfer.files);
  });
  input.addEventListener('change', () => handleGalleryFiles(input.files));

  function handleGalleryFiles(files) {
    Array.from(files).forEach(file => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = ev => {
        const g = JSON.parse(localStorage.getItem('tlwc_gallery') || '[]');
        g.push({ src: ev.target.result, caption: file.name.replace(/\.[^.]+$/, ''), date: new Date().toISOString() });
        localStorage.setItem('tlwc_gallery', JSON.stringify(g));
        renderAdminGallery();
        updateStats();
        showAdminToast('📸 Photo uploaded!', 'success');
      };
      reader.readAsDataURL(file);
    });
    input.value = '';
  }
}

function renderAdminGallery() {
  const grid = document.getElementById('adminGalleryGrid');
  if (!grid) return;
  const g = JSON.parse(localStorage.getItem('tlwc_gallery') || '[]');
  grid.innerHTML = '';
  if (!g.length) {
    grid.innerHTML = '<p style="color:rgba(255,255,255,.3);font-size:.85rem;padding:1rem 0;">No photos yet. Upload your first photo above.</p>';
    return;
  }
  g.forEach((item, i) => {
    const div = document.createElement('div');
    div.className = 'admin-gallery-item';
    div.innerHTML = `
      <img src="${item.src}" alt="${item.caption}" loading="lazy"/>
      <span class="item-label">${item.caption}</span>
      <div class="item-overlay">
        <button class="item-btn-view"   title="Preview" onclick="previewGalleryItem('${item.src}')">👁</button>
        <button class="item-btn-delete" title="Delete"  onclick="deleteGalleryItem(${i})">🗑</button>
      </div>`;
    grid.appendChild(div);
  });
}

window.deleteGalleryItem = function(i) {
  if (!confirm('Delete this photo?')) return;
  const g = JSON.parse(localStorage.getItem('tlwc_gallery') || '[]');
  g.splice(i, 1);
  localStorage.setItem('tlwc_gallery', JSON.stringify(g));
  renderAdminGallery();
  updateStats();
  showAdminToast('Photo deleted.', 'info');
};

window.previewGalleryItem = function(src) {
  const lb  = document.getElementById('adminLightbox');
  const img = document.getElementById('adminLightboxImg');
  if (lb && img) { img.src = src; lb.classList.add('open'); }
};

/* ================================================================
   EVENTS PANEL  — Full CRUD (Create · Edit · Update · Delete)
   ================================================================ */

let _editingEventId = null;   // null = "Add" mode, number = "Edit" mode

function initEventsPanel() {
  const form  = document.getElementById('eventForm');
  const tbody = document.getElementById('eventsTableBody');
  if (!form || !tbody) return;

  renderEventsTable();

  /* Cancel edit button */
  const cancelBtn = document.getElementById('evCancelEdit');
  if (cancelBtn) {
    cancelBtn.addEventListener('click', () => {
      _editingEventId = null;
      form.reset();
      _setFormMode('add');
    });
  }

  form.addEventListener('submit', e => {
    e.preventDefault();

    const name     = document.getElementById('ev-name').value.trim();
    const category = document.getElementById('ev-cat').value;
    const date     = document.getElementById('ev-date').value;
    const time     = document.getElementById('ev-time').value.trim();
    const desc     = document.getElementById('ev-desc').value.trim();

    if (!name) { showAdminToast('⚠ Please enter an event name.', 'error'); return; }
    if (!date) { showAdminToast('⚠ Please select a date.', 'error'); return; }

    let evts = JSON.parse(localStorage.getItem('tlwc_events') || '[]');

    if (_editingEventId !== null) {
      /* ── UPDATE existing event ── */
      const idx = evts.findIndex(ev => ev.id === _editingEventId);
      if (idx > -1) {
        evts[idx] = { ...evts[idx], name, category, date, time, desc };
        showAdminToast('✅ Event updated!', 'success');
      }
      _editingEventId = null;
      _setFormMode('add');
    } else {
      /* ── CREATE new event ── */
      evts.push({ id: Date.now(), name, category, date, time, desc });
      showAdminToast('✅ Event added!', 'success');
    }

    localStorage.setItem('tlwc_events', JSON.stringify(evts));
    renderEventsTable();
    updateStats();
    form.reset();
  });
}

/* Switch form between Add and Edit modes */
function _setFormMode(mode) {
  const title     = document.getElementById('evFormTitle');
  const submitBtn = document.getElementById('evSubmitBtn');
  const cancelBtn = document.getElementById('evCancelEdit');

  if (mode === 'edit') {
    if (title)     title.textContent    = '✏ Edit Event';
    if (submitBtn) submitBtn.textContent = 'Update Event';
    if (cancelBtn) cancelBtn.style.display = 'block';
  } else {
    if (title)     title.textContent    = 'Add New Event';
    if (submitBtn) submitBtn.textContent = '+ Save Event';
    if (cancelBtn) cancelBtn.style.display = 'none';
  }
}

function renderEventsTable() {
  const tbody = document.getElementById('eventsTableBody');
  if (!tbody) return;

  const evts = JSON.parse(localStorage.getItem('tlwc_events') || '[]');
  tbody.innerHTML = '';

  /* Update count badge */
  const countEl = document.getElementById('evCount');
  if (countEl) countEl.textContent = `${evts.length} event${evts.length !== 1 ? 's' : ''}`;

  if (!evts.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="color:rgba(255,255,255,.3);text-align:center;padding:2rem 1rem;">No events yet. Add your first event using the form.</td></tr>';
    return;
  }

  evts.sort((a, b) => new Date(a.date) - new Date(b.date)).forEach(ev => {
    const d  = new Date(ev.date + 'T00:00:00');
    const ds = isNaN(d) ? ev.date : d.toLocaleDateString('en-KE', { day:'numeric', month:'short', year:'numeric' });
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <div style="font-weight:600;color:#fff;">${ev.name}</div>
        <div style="font-size:.74rem;color:rgba(255,255,255,.35);margin-top:.2rem;">${ev.desc ? ev.desc.substring(0,60) + (ev.desc.length>60?'…':'') : '—'}</div>
      </td>
      <td><span class="badge badge-gold">${ev.category}</span></td>
      <td style="white-space:nowrap;">${ds}</td>
      <td style="white-space:nowrap;">${ev.time || '—'}</td>
      <td>
        <div style="display:flex;gap:.4rem;">
          <button class="btn btn-dark btn-sm" onclick="editEvent(${ev.id})">✏ Edit</button>
          <button class="btn btn-danger btn-sm" onclick="deleteEvent(${ev.id})">🗑 Delete</button>
        </div>
      </td>`;
    tbody.appendChild(tr);
  });
}

/* Load event data into the form for editing */
window.editEvent = function(id) {
  const evts = JSON.parse(localStorage.getItem('tlwc_events') || '[]');
  const ev   = evts.find(e => e.id === id);
  if (!ev) return;

  _editingEventId = id;

  document.getElementById('ev-name').value = ev.name     || '';
  document.getElementById('ev-cat').value  = ev.category || 'Prayer Night';
  document.getElementById('ev-date').value = ev.date     || '';
  document.getElementById('ev-time').value = ev.time     || '';
  document.getElementById('ev-desc').value = ev.desc     || '';

  _setFormMode('edit');

  /* Scroll the form into view smoothly */
  const form = document.getElementById('eventForm');
  if (form) form.closest('.card').scrollIntoView({ behavior: 'smooth', block: 'start' });

  showAdminToast('Editing event — make your changes and click Update.', 'info');
};

window.deleteEvent = function(id) {
  if (!confirm('Delete this event? This cannot be undone.')) return;
  let evts = JSON.parse(localStorage.getItem('tlwc_events') || '[]');
  evts = evts.filter(e => e.id !== id);
  localStorage.setItem('tlwc_events', JSON.stringify(evts));
  /* If we were editing this event, cancel the edit */
  if (_editingEventId === id) {
    _editingEventId = null;
    document.getElementById('eventForm')?.reset();
    _setFormMode('add');
  }
  renderEventsTable();
  updateStats();
  showAdminToast('Event deleted.', 'info');
};

/* ================================================================
   SCHEDULE PANEL
   ================================================================ */
function initSchedulePanel() {
  const form = document.getElementById('scheduleForm');
  if (!form) return;
  const defaults = {
    devotion:  'Mon – Fri: 5:00 AM – 6:00 AM & 1:00 PM – 2:00 PM',
    monday:    'Bible Study — 8:00 PM – 9:00 PM',
    tuesday:   "Men's Service — 8:00 PM – 10:00 PM",
    wednesday: 'Midweek Service — 8:00 PM – 9:00 PM',
    thursday:  'Youth Service — 8:00 PM – 9:00 PM',
    friday:    'Friday Kesha — 8:00 PM – 3:00 AM',
    sunday1:   'First Service — 8:00 AM – 10:30 AM',
    sunday2:   'Second Service — 10:30 AM – 1:30 PM',
  };
  const saved = JSON.parse(localStorage.getItem('tlwc_schedule') || 'null') || defaults;
  Object.keys(defaults).forEach(k => {
    const el = document.getElementById('sched-' + k);
    if (el) el.value = saved[k] || '';
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const d = {};
    Object.keys(defaults).forEach(k => { const el = document.getElementById('sched-' + k); if (el) d[k] = el.value.trim(); });
    localStorage.setItem('tlwc_schedule', JSON.stringify(d));
    showAdminToast('✅ Schedule updated!', 'success');
  });
}

/* ================================================================
   GIVING PANEL
   ================================================================ */
function initGivingPanel() {
  const form = document.getElementById('givingForm');
  if (!form) return;
  const defaults = { paybill:'222111', account:'201233', bank:'Family Bank', branch:'Nairobi' };
  const saved = JSON.parse(localStorage.getItem('tlwc_giving') || 'null') || defaults;
  Object.keys(defaults).forEach(k => { const el = document.getElementById('giving-' + k); if (el) el.value = saved[k] || ''; });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const d = {};
    Object.keys(defaults).forEach(k => { const el = document.getElementById('giving-' + k); if (el) d[k] = el.value.trim(); });
    localStorage.setItem('tlwc_giving', JSON.stringify(d));
    showAdminToast('✅ Giving details saved!', 'success');
  });
}

/* ================================================================
   SETTINGS PANEL
   ================================================================ */
function initSettingsPanel() {
  const form = document.getElementById('settingsForm');
  if (!form) return;
  const defaults = {
    phone:    '+254 (0) 720 221 125',
    email:    'kyumbilivingword@gmail.com',
    pobox:    'P.O. Box 20859 – 00100, Nairobi',
    facebook: 'https://www.facebook.com/share/18U3gv475a/',
    youtube:  'https://youtube.com/@thelivingwordchurchkyumbi2911',
    tiktok:   'https://www.tiktok.com/@livingword_church_kyumbi',
  };
  const saved = JSON.parse(localStorage.getItem('tlwc_settings') || 'null') || defaults;
  Object.keys(defaults).forEach(k => { const el = document.getElementById('set-' + k); if (el) el.value = saved[k] || ''; });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const d = {};
    Object.keys(defaults).forEach(k => { const el = document.getElementById('set-' + k); if (el) d[k] = el.value.trim(); });
    localStorage.setItem('tlwc_settings', JSON.stringify(d));
    showAdminToast('✅ Settings saved!', 'success');
  });
}

/* ================================================================
   USERS PANEL  (Super Admin only)
   ================================================================ */
function initUsersPanel() {
  /* Change own password */
  const cpForm = document.getElementById('changePassForm');
  if (cpForm) {
    cpForm.addEventListener('submit', e => {
      e.preventDefault();
      const me      = currentUser();
      if (!me) return;
      const cur  = document.getElementById('cp-current')?.value || '';
      const nw   = document.getElementById('cp-new')?.value     || '';
      const conf = document.getElementById('cp-conf')?.value    || '';

      if (_hash(cur, me.email) !== me.password) {
        showAdminToast('⚠ Current password is incorrect.', 'error'); return;
      }
      if (nw.length < 8) { showAdminToast('⚠ New password must be at least 8 characters.', 'error'); return; }
      if (nw !== conf)   { showAdminToast('⚠ Passwords do not match.', 'error'); return; }

      const users = getUsers();
      const idx   = users.findIndex(u => u.email === me.email);
      if (idx > -1) {
        users[idx].password = _hash(nw, me.email);
        saveUsers(users);
        sessionStorage.setItem('tlwc_session_user', JSON.stringify(users[idx]));
      }
      cpForm.reset();
      showAdminToast('✅ Password updated successfully!', 'success');
    });
  }
}

function renderUsersPanel() {
  const tbody = document.getElementById('usersTableBody');
  if (!tbody) return;

  const users  = getUsers().filter(u => u.status !== 'deleted');
  const me     = currentUser();
  const slotsUsed = users.length;

  /* Update mini stats */
  const s = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  s('us-total',   `${slotsUsed} / ${MAX_ADMINS}`);
  s('us-active',  users.filter(u => u.status === 'active').length);
  s('us-pending', users.filter(u => u.status === 'pending').length);
  s('us-free',    MAX_ADMINS - slotsUsed);

  tbody.innerHTML = '';
  if (!users.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="color:rgba(255,255,255,.3);text-align:center;padding:2rem;">No users found.</td></tr>';
    return;
  }

  users.forEach(u => {
    const isSelf    = me && me.email === u.email;
    const joined    = new Date(u.createdAt).toLocaleDateString('en-KE', { day:'numeric', month:'short', year:'numeric' });
    const lastLogin = u.lastLogin ? new Date(u.lastLogin).toLocaleDateString('en-KE', { day:'numeric', month:'short' }) : 'Never';
    const roleClass = { superadmin:'badge-gold', editor:'badge-green', viewer:'badge-blue' }[u.role] || '';
    const statClass = { active:'badge-green', pending:'badge-gold', suspended:'badge-red' }[u.status] || '';

    let actions = '';
    if (u.builtIn) {
      actions = '<span style="font-size:.72rem;color:rgba(255,255,255,.2);">Protected</span>';
    } else {
      if (u.status === 'pending')   actions += `<button class="btn btn-dark btn-sm" onclick="approveUser(${u.id})">✅ Approve</button> `;
      if (u.status === 'active' && !isSelf) actions += `<button class="btn btn-dark btn-sm" onclick="suspendUser(${u.id})">🚫 Suspend</button> `;
      if (u.status === 'suspended') actions += `<button class="btn btn-dark btn-sm" onclick="reactivateUser(${u.id})">♻ Restore</button> `;
      if (!isSelf)                  actions += `<button class="btn btn-danger btn-sm" onclick="removeUser(${u.id})">🗑 Remove</button>`;
    }

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="color:rgba(255,255,255,.4);font-size:.8rem;text-align:center;">${u.slot || '—'}</td>
      <td>
        <div style="font-weight:600;color:#fff;">${u.firstName} ${u.lastName} ${isSelf ? '<span style="font-size:.62rem;color:var(--gold2);">(you)</span>':''}</div>
        <div style="font-size:.74rem;color:rgba(255,255,255,.35);">${u.email}</div>
      </td>
      <td><span class="badge ${roleClass}" style="text-transform:capitalize;">${u.role}</span></td>
      <td><span class="badge ${statClass}" style="text-transform:capitalize;">${u.status}</span></td>
      <td style="font-size:.78rem;color:rgba(255,255,255,.45);">${joined}</td>
      <td style="font-size:.78rem;color:rgba(255,255,255,.45);">${lastLogin}</td>
      <td><div style="display:flex;gap:.4rem;flex-wrap:wrap;">${actions}</div></td>`;
    tbody.appendChild(tr);
  });
}

window.approveUser = function(id) {
  _mutate(id, u => { u.status = 'active'; });
  renderUsersPanel(); updateStats();
  showAdminToast('✅ User approved — they can now sign in.', 'success');
};
window.suspendUser = function(id) {
  if (!confirm('Suspend this admin account?')) return;
  _mutate(id, u => { u.status = 'suspended'; });
  renderUsersPanel(); updateStats();
  showAdminToast('Account suspended.', 'info');
};
window.reactivateUser = function(id) {
  _mutate(id, u => { u.status = 'active'; });
  renderUsersPanel(); updateStats();
  showAdminToast('✅ Account reactivated.', 'success');
};
window.removeUser = function(id) {
  if (!confirm('Permanently remove this admin? A new person can register in their slot.')) return;
  let users = getUsers();
  users = users.filter(u => u.id !== id);
  saveUsers(users);
  renderUsersPanel(); updateStats();
  showAdminToast('Admin removed. Slot is now free.', 'info');
};

function _mutate(id, fn) {
  const users = getUsers();
  const idx   = users.findIndex(u => u.id === id);
  if (idx > -1) { fn(users[idx]); saveUsers(users); }
}

/* ================================================================
   ADMIN TOAST
   ================================================================ */
function showAdminToast(msg, type = 'info') {
  let c = document.querySelector('.toast-container');
  if (!c) { c = document.createElement('div'); c.className = 'toast-container'; document.body.appendChild(c); }
  const t   = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => t.remove(), 4200);
}

/* ================================================================
   BOOT
   ================================================================ */
document.addEventListener('DOMContentLoaded', () => {
  seedAdmin();

  /* Login page */
  if (document.getElementById('loginForm'))    initLogin();

  /* Register page */
  if (document.getElementById('registerForm')) initRegister();

  /* Dashboard */
  if (document.getElementById('adminContent')) initDashboard();

  /* Admin lightbox close */
  document.getElementById('adminLightbox')?.addEventListener('click', e => {
    if (e.target.id === 'adminLightbox' || e.target.id === 'adminLightboxClose')
      document.getElementById('adminLightbox').classList.remove('open');
  });
});

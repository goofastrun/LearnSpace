// STATE
const API = '/api';
let state = {
  user: null,
  accessToken: null,
  refreshToken: null,
  currentView: null,
  courses: [],
  bookings: [],
  users: [],
  stats: null,
};

// API HELPERS
async function api(method, path, body = null, retry = true) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (state.accessToken) opts.headers['Authorization'] = 'Bearer ' + state.accessToken;
  if (body) opts.body = JSON.stringify(body);

  let res = await fetch(API + path, opts);

  if (res.status === 401 && retry && state.refreshToken) {
    const refreshed = await doRefresh();
    if (refreshed) {
      opts.headers['Authorization'] = 'Bearer ' + state.accessToken;
      res = await fetch(API + path, opts);
    } else {
      doLogout(); return null;
    }
  }
  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Ошибка запроса');
  return data;
}

async function doRefresh() {
  try {
    const res = await fetch(API + '/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: state.refreshToken }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    state.accessToken = data.access_token;
    state.refreshToken = data.refresh_token;
    localStorage.setItem('ls_access', data.access_token);
    localStorage.setItem('ls_refresh', data.refresh_token);
    return true;
  } catch { return false; }
}

// AUTH
let regRole = 'student';
function selectRole(role, el) {
  regRole = role;
  document.getElementById('reg-role').value = role;
  document.querySelectorAll('.role-card').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
}
function switchAuthTab(tab) {
  document.querySelectorAll('.auth-tab').forEach((t,i) => t.classList.toggle('active', (i===0&&tab==='login')||(i===1&&tab==='register')));
  document.getElementById('tab-login').classList.toggle('hidden', tab !== 'login');
  document.getElementById('tab-register').classList.toggle('hidden', tab !== 'register');
  setAuthError('');
}
function setAuthError(msg) {
  const el = document.getElementById('auth-error');
  el.textContent = msg;
  el.classList.toggle('hidden', !msg);
}

async function doLogin() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  if (!email || !password) { setAuthError('Введите email и пароль'); return; }
  try {
    const tokens = await api('POST', '/auth/login', { email, password }, false);
    state.accessToken = tokens.access_token;
    state.refreshToken = tokens.refresh_token;
    localStorage.setItem('ls_access', tokens.access_token);
    localStorage.setItem('ls_refresh', tokens.refresh_token);
    const user = await api('GET', '/auth/me');
    state.user = user;
    bootApp();
  } catch (e) { setAuthError(e.message); }
}

async function doRegister() {
  const full_name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const username = document.getElementById('reg-username').value.trim();
  const password = document.getElementById('reg-password').value;
  const role = regRole;
  if (!full_name || !email || !username || !password) { setAuthError('Заполните все поля'); return; }
  try {
    await api('POST', '/auth/register', { full_name, email, username, password, role }, false);
    showToast('Аккаунт создан! Войдите в систему', 'success');
    switchAuthTab('login');
    document.getElementById('login-email').value = email;
  } catch (e) { setAuthError(e.message); }
}

async function doLogout() {
  try { await api('POST', '/auth/logout', { refresh_token: state.refreshToken }); } catch {}
  state.user = null; state.accessToken = null; state.refreshToken = null;
  localStorage.removeItem('ls_access'); localStorage.removeItem('ls_refresh');
  document.getElementById('auth-screen').classList.remove('hidden');
  document.getElementById('app-screen').classList.add('hidden');
  document.getElementById('login-email').value = '';
  document.getElementById('login-password').value = '';
}

// BOOT
function bootApp() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.remove('hidden');
  const u = state.user;
  document.getElementById('nav-avatar').textContent = u.avatar_initials || u.full_name.substring(0,2).toUpperCase();
  document.getElementById('nav-name').textContent = u.full_name;
  const roleLabels = {admin:'Администратор', instructor:'Преподаватель', student:'Студент'};
  document.getElementById('nav-role').textContent = roleLabels[u.role] || u.role;
  buildNav();
  const defaultView = u.role === 'student' ? 'catalog' : 'dashboard';
  navigate(defaultView);
}

function buildNav() {
  const role = state.user.role;
  const menu = document.getElementById('nav-menu');
  let html = '';

  if (role === 'admin') {
    html += navSection('Обзор', [
      {id:'dashboard', icon:'fa-chart-pie', label:'Панель управления'},
      {id:'courses-admin', icon:'fa-book-open', label:'Курсы'},
      {id:'bookings-admin', icon:'fa-calendar-check', label:'Бронирования', badge:'pending'},
      {id:'users', icon:'fa-users', label:'Пользователи'},
    ]);
  } else if (role === 'instructor') {
    html += navSection('Курсы', [
      {id:'my-courses-inst', icon:'fa-book-open', label:'Мои курсы'},
      {id:'bookings-inst', icon:'fa-calendar-check', label:'Записи'},
    ]);
  } else {
    html += navSection('Каталог', [
      {id:'catalog', icon:'fa-th-large', label:'Все курсы'},
      {id:'my-bookings', icon:'fa-bookmark', label:'Мои записи'},
    ]);
  }
  menu.innerHTML = html;
}

function navSection(label, items) {
  return `<div class="nav-section">
    <div class="nav-label">${label}</div>
    ${items.map(i => `<button class="nav-item" id="nav-${i.id}" onclick="navigate('${i.id}')">
      <i class="fas ${i.icon}"></i> ${i.label}
      ${i.badge ? `<span class="nav-badge" id="badge-${i.badge}"></span>` : ''}
    </button>`).join('')}
  </div>`;
}

function setActiveNav(view) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const el = document.getElementById('nav-'+view);
  if (el) el.classList.add('active');
}

async function navigate(view) {
  state.currentView = view;
  setActiveNav(view);
  const main = document.getElementById('main-area');
  main.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i> Загрузка...</div>';
  try {
    if (view === 'dashboard') await renderDashboard(main);
    else if (view === 'catalog') await renderCatalog(main);
    else if (view === 'courses-admin') await renderCoursesAdmin(main);
    else if (view === 'bookings-admin') await renderBookingsAdmin(main);
    else if (view === 'users') await renderUsers(main);
    else if (view === 'my-bookings') await renderMyBookings(main);
    else if (view === 'my-courses-inst') await renderMyCoursesInst(main);
    else if (view === 'bookings-inst') await renderBookingsInst(main);
  } catch(e) {
    main.innerHTML = `<div class="content"><div class="empty-state"><i class="fas fa-exclamation-triangle"></i><p>Ошибка загрузки: ${e.message}</p></div></div>`;
  }
}

// VIEWS — ADMIN DASHBOARD
async function renderDashboard(main) {
  const stats = await api('GET', '/users/stats/dashboard');
  main.innerHTML = `
  <div class="topbar"><h1>Панель управления</h1></div>
  <div class="content">
    <div class="stats-row">
      <div class="stat-card"><div class="stat-label">Курсов</div><div class="stat-val">${stats.total_courses}</div><div class="stat-sub">Всего в системе</div></div>
      <div class="stat-card"><div class="stat-label">Бронирований</div><div class="stat-val">${stats.total_bookings}</div><div class="stat-sub">${stats.pending_bookings} ожидают</div></div>
      <div class="stat-card"><div class="stat-label">Студентов</div><div class="stat-val">${stats.total_students}</div><div class="stat-sub">Зарегистрировано</div></div>
      <div class="stat-card"><div class="stat-label">Выручка</div><div class="stat-val">₽${Number(stats.total_revenue).toLocaleString('ru')}</div><div class="stat-sub down">${stats.confirmed_bookings} подтверждено</div></div>
    </div>
    <div class="section-row"><span class="section-title">Быстрые действия</span></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn btn-primary" onclick="openCourseModal()"><i class="fas fa-plus"></i> Новый курс</button>
      <button class="btn btn-secondary" onclick="navigate('bookings-admin')"><i class="fas fa-calendar-check"></i> Все бронирования</button>
      <button class="btn btn-secondary" onclick="navigate('users')"><i class="fas fa-users"></i> Пользователи</button>
    </div>
  </div>`;
}

// VIEWS — CATALOG (student)
let catalogFilter = 'all';
let catalogSearch = '';

async function renderCatalog(main) {
  state.courses = await api('GET', '/courses?published_only=true');
  main.innerHTML = `
  <div class="topbar">
    <h1>Каталог курсов</h1>
    <div class="search-box"><i class="fas fa-search"></i>
      <input type="text" placeholder="Поиск..." id="cat-search" oninput="catalogSearch=this.value;renderCatalogCards()" value="${catalogSearch}">
    </div>
  </div>
  <div class="content">
    <div class="section-row">
      <span class="section-title">Доступные курсы</span>
      <div class="filters">
        <button class="chip ${catalogFilter==='all'?'active':''}" onclick="setCatalogFilter('all',this)">Все</button>
        <button class="chip ${catalogFilter==='dev'?'active':''}" onclick="setCatalogFilter('dev',this)">Разработка</button>
        <button class="chip ${catalogFilter==='design'?'active':''}" onclick="setCatalogFilter('design',this)">Дизайн</button>
        <button class="chip ${catalogFilter==='data'?'active':''}" onclick="setCatalogFilter('data',this)">Data</button>
        <button class="chip ${catalogFilter==='mgmt'?'active':''}" onclick="setCatalogFilter('mgmt',this)">Менеджмент</button>
      </div>
    </div>
    <div class="courses-grid" id="catalog-grid"></div>
  </div>`;
  renderCatalogCards();
}

function setCatalogFilter(f, el) {
  catalogFilter = f;
  document.querySelectorAll('#main-area .filters .chip').forEach(c=>c.classList.remove('active'));
  el.classList.add('active');
  renderCatalogCards();
}

function renderCatalogCards() {
  const grid = document.getElementById('catalog-grid');
  if (!grid) return;
  let list = state.courses;
  if (catalogFilter !== 'all') list = list.filter(c=>c.category===catalogFilter);
  if (catalogSearch) list = list.filter(c=>c.title.toLowerCase().includes(catalogSearch.toLowerCase()));
  if (!list.length) { grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><i class="fas fa-search"></i><p>Курсы не найдены</p></div>'; return; }
  grid.innerHTML = list.map(c=>courseCardHtml(c, true)).join('');
}

function courseCardHtml(c, showBookBtn = false) {
  const pct = Math.round(c.booked_count / c.max_slots * 100);
  const full = c.booked_count >= c.max_slots;
  const fillCls = full ? 'danger' : pct >= 80 ? 'warn' : '';
  const catLabels = {dev:'Разработка',design:'Дизайн',data:'Data',mgmt:'Менеджмент',other:'Другое'};
  const dt = new Date(c.start_date).toLocaleDateString('ru',{day:'numeric',month:'short'});
  return `<div class="course-card">
    <div class="course-card-head">
      <span class="cat-badge cat-${c.category}">${catLabels[c.category]||c.category}</span>
      <span class="slots-text">${c.booked_count}/${c.max_slots}</span>
    </div>
    <div class="course-title">${c.title}</div>
    ${c.description?`<div class="course-desc">${c.description}</div>`:''}
    <div class="course-meta-row">
      <span class="meta-item"><i class="fas fa-user"></i>${c.instructor?.full_name||'—'}</span>
      <span class="meta-item"><i class="fas fa-clock"></i>${c.duration_weeks} нед.</span>
      <span class="meta-item"><i class="fas fa-calendar"></i>${dt}</span>
    </div>
    <div class="prog-bar"><div class="prog-fill ${fillCls}" style="width:${Math.min(pct,100)}%"></div></div>
    <div class="course-foot">
      <span class="price-tag">₽${Number(c.price).toLocaleString('ru')}</span>
      ${showBookBtn ? `<button class="btn btn-sm ${full?'btn-secondary':'btn-primary'}" ${full?'disabled':''} onclick="openBookModal('${c.id}','${c.title}',${c.price})">${full?'Мест нет':'Записаться'}</button>` : ''}
    </div>
  </div>`;
}

// VIEWS — MY BOOKINGS (student)
async function renderMyBookings(main) {
  const bookings = await api('GET', '/bookings');
  main.innerHTML = `
  <div class="topbar"><h1>Мои записи</h1></div>
  <div class="content">
    ${!bookings?.length ? '<div class="empty-state"><i class="fas fa-bookmark"></i><p>Вы ещё не записались ни на один курс</p><br><button class="btn btn-primary" onclick="navigate(\'catalog\')">Перейти в каталог</button></div>' :
    bookings.map(b => `
      <div class="my-booking-card">
        <div>
          <div style="font-weight:600;margin-bottom:4px">${b.course?.title}</div>
          <div style="font-size:12px;color:var(--text2);margin-bottom:6px">
            <span>${b.course?.category}</span> ·
            <span>Оплата: ${{card:'Карта',invoice:'Счёт',cash:'Наличные'}[b.payment_method]}</span> ·
            <span>${new Date(b.created_at).toLocaleDateString('ru')}</span>
          </div>
          <span class="status-pill s-${b.status}">${{pending:'Ожидает',confirmed:'Подтверждено',cancelled:'Отменено',completed:'Завершено'}[b.status]}</span>
        </div>
        <div style="text-align:right">
          <div style="font-weight:600;margin-bottom:8px">₽${Number(b.amount_paid||0).toLocaleString('ru')}</div>
          ${b.status==='pending'||b.status==='confirmed' ? `<button class="btn btn-sm btn-danger" onclick="cancelBooking('${b.id}')">Отменить</button>` : ''}
        </div>
      </div>`).join('')}
  </div>`;
}

async function cancelBooking(id) {
  if (!confirm('Отменить бронирование?')) return;
  try {
    await api('PATCH', `/bookings/${id}/status`, { status: 'cancelled' });
    showToast('Бронирование отменено');
    navigate('my-bookings');
  } catch(e) { showToast(e.message, 'error'); }
}

// VIEWS — COURSES ADMIN
async function renderCoursesAdmin(main) {
  state.courses = await api('GET', '/courses?published_only=false');
  main.innerHTML = `
  <div class="topbar">
    <h1>Курсы</h1>
    <button class="btn btn-primary" onclick="openCourseModal()"><i class="fas fa-plus"></i> Добавить</button>
  </div>
  <div class="content">
    <div class="courses-grid" id="admin-courses-grid"></div>
  </div>`;
  renderAdminCourseCards();
}

function renderAdminCourseCards() {
  const grid = document.getElementById('admin-courses-grid');
  if (!grid) return;
  grid.innerHTML = state.courses.map(c => `
    <div class="course-card">
      ${courseCardHtml(c, false)}
      <div style="display:flex;gap:6px;margin-top:8px;padding-top:8px;border-top:1px solid var(--border)">
        <button class="btn btn-sm btn-secondary" style="flex:1" onclick="openCourseModal('${c.id}')"><i class="fas fa-edit"></i> Изменить</button>
        <button class="btn btn-sm btn-danger" onclick="deleteCourse('${c.id}')"><i class="fas fa-trash"></i></button>
        ${!c.is_published ? `<button class="btn btn-sm btn-primary" onclick="publishCourse('${c.id}')">Опубликовать</button>` : `<span class="status-pill s-confirmed" style="padding:5px 10px">✓ Опубликован</span>`}
      </div>
    </div>`).join('');
}

async function publishCourse(id) {
  try { await api('PATCH', `/courses/${id}`, {is_published: true}); navigate('courses-admin'); } catch(e) { showToast(e.message,'error'); }
}
async function deleteCourse(id) {
  if (!confirm('Удалить курс и все его бронирования?')) return;
  try { await api('DELETE', `/courses/${id}`); showToast('Курс удалён'); navigate('courses-admin'); } catch(e) { showToast(e.message,'error'); }
}

// VIEWS — BOOKINGS ADMIN
let adminBookingFilter = 'all';
let selectedBookingId = null;

async function renderBookingsAdmin(main) {
  state.bookings = await api('GET', '/bookings');
  main.innerHTML = `
  <div class="topbar"><h1>Бронирования</h1></div>
  <div class="content">
    <div class="section-row">
      <span class="section-title">Все записи</span>
      <div class="filters" id="booking-filters">
        ${['all','confirmed','pending','cancelled'].map(s=>`
          <button class="chip ${adminBookingFilter===s?'active':''}" onclick="setAdminBookingFilter('${s}',this)">${{all:'Все',confirmed:'Подтверждено',pending:'Ожидание',cancelled:'Отменено'}[s]}</button>`).join('')}
      </div>
    </div>
    <div class="panel-layout">
      <div>
        <div class="table-wrap">
          <div class="table-head" style="grid-template-columns:1.5fr 1.2fr .7fr .7fr .8fr">
            <span>Студент</span><span>Курс</span><span>Дата</span><span>Сумма</span><span>Статус</span>
          </div>
          <div id="bookings-tbody"></div>
        </div>
      </div>
      <div class="detail-card" id="booking-detail">
        <div class="detail-head">Детали</div>
        <div class="detail-empty">Выберите строку</div>
      </div>
    </div>
  </div>`;
  renderBookingRows();
  updatePendingBadge();
}

function setAdminBookingFilter(f, el) {
  adminBookingFilter = f;
  document.querySelectorAll('#booking-filters .chip').forEach(c=>c.classList.remove('active'));
  el.classList.add('active');
  renderBookingRows();
}

function renderBookingRows() {
  const tbody = document.getElementById('bookings-tbody');
  if (!tbody) return;
  let list = state.bookings;
  if (adminBookingFilter !== 'all') list = list.filter(b=>b.status===adminBookingFilter);
  if (!list.length) { tbody.innerHTML = '<div class="loading">Нет записей</div>'; return; }
  tbody.innerHTML = list.map(b=>`
    <div class="table-row ${selectedBookingId===b.id?'active-row':''}" style="grid-template-columns:1.5fr 1.2fr .7fr .7fr .8fr" onclick="selectBooking('${b.id}')">
      <span class="cell-name">${b.student?.full_name||'—'}</span>
      <span style="color:var(--text2);font-size:12px">${b.course?.title||'—'}</span>
      <span style="color:var(--text2);font-size:12px">${new Date(b.created_at).toLocaleDateString('ru')}</span>
      <span>₽${Number(b.amount_paid||0).toLocaleString('ru')}</span>
      <span class="status-pill s-${b.status}">${{pending:'Ожидание',confirmed:'Подтверждено',cancelled:'Отменено',completed:'Завершено'}[b.status]}</span>
    </div>`).join('');
}

function selectBooking(id) {
  selectedBookingId = id;
  renderBookingRows();
  const b = state.bookings.find(x=>x.id===id);
  if (!b) return;
  const panel = document.getElementById('booking-detail');
  panel.innerHTML = `
    <div class="detail-head">Детали бронирования</div>
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:.75rem">
      <div class="avatar">${b.student?.avatar_initials||'??'}</div>
      <div><div style="font-size:13px;font-weight:500">${b.student?.full_name}</div><div style="font-size:11px;color:var(--text3)">${b.student?.email}</div></div>
    </div>
    <div class="detail-row"><span class="detail-key">Курс</span><span class="detail-val" style="font-size:12px">${b.course?.title}</span></div>
    <div class="detail-row"><span class="detail-key">Сумма</span><span class="detail-val">₽${Number(b.amount_paid||0).toLocaleString('ru')}</span></div>
    <div class="detail-row"><span class="detail-key">Оплата</span><span class="detail-val">${{card:'Карта',invoice:'Счёт',cash:'Наличные'}[b.payment_method]}</span></div>
    <div class="detail-row"><span class="detail-key">Статус</span><span class="status-pill s-${b.status}">${{pending:'Ожидание',confirmed:'Подтверждено',cancelled:'Отменено',completed:'Завершено'}[b.status]}</span></div>
    ${b.notes ? `<div class="detail-row"><span class="detail-key">Примечание</span><span class="detail-val" style="font-size:12px">${b.notes}</span></div>` : ''}
    <div style="display:flex;gap:6px;margin-top:.75rem;flex-wrap:wrap">
      ${b.status==='pending'?`<button class="btn btn-sm btn-primary" onclick="changeBookingStatus('${b.id}','confirmed')">Подтвердить</button>`:''}
      ${b.status!=='cancelled'&&b.status!=='completed'?`<button class="btn btn-sm btn-danger" onclick="changeBookingStatus('${b.id}','cancelled')">Отменить</button>`:''}
      ${b.status==='confirmed'?`<button class="btn btn-sm btn-secondary" onclick="changeBookingStatus('${b.id}','completed')">Завершить</button>`:''}
    </div>`;
}

async function changeBookingStatus(id, status) {
  try {
    const updated = await api('PATCH', `/bookings/${id}/status`, { status });
    const idx = state.bookings.findIndex(b=>b.id===id);
    if (idx>=0) state.bookings[idx].status = status;
    showToast('Статус обновлён', 'success');
    renderBookingRows();
    selectBooking(id);
    updatePendingBadge();
  } catch(e) { showToast(e.message,'error'); }
}

function updatePendingBadge() {
  const badge = document.getElementById('badge-pending');
  if (!badge) return;
  const cnt = state.bookings.filter(b=>b.status==='pending').length;
  badge.textContent = cnt || '';
  badge.style.display = cnt ? '' : 'none';
}

// VIEWS — USERS (admin)
async function renderUsers(main) {
  state.users = await api('GET', '/users');
  main.innerHTML = `
  <div class="topbar"><h1>Пользователи</h1></div>
  <div class="content">
    <div class="users-grid" id="users-grid"></div>
  </div>`;
  renderUserCards();
}

function renderUserCards() {
  const grid = document.getElementById('users-grid');
  if (!grid) return;
  const roleLabels = {admin:'Администратор',instructor:'Преподаватель',student:'Студент'};
  const roleCls = {admin:'rb-admin',instructor:'rb-instructor',student:'rb-student'};
  grid.innerHTML = state.users.map(u=>`
    <div class="user-card">
      <div class="avatar">${u.avatar_initials||u.full_name.substring(0,2).toUpperCase()}</div>
      <div class="uc-info">
        <div class="uc-name">${u.full_name} ${!u.is_active?'<span style="color:var(--red);font-size:10px">(деактивирован)</span>':''}</div>
        <div class="uc-email">${u.email}</div>
        <div style="margin-top:4px"><span class="role-badge ${roleCls[u.role]||''}">${roleLabels[u.role]||u.role}</span></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:4px">
        <button class="btn btn-sm btn-secondary" onclick="openEditUserModal('${u.id}')"><i class="fas fa-edit"></i></button>
        ${u.id !== state.user.id ? `<button class="btn btn-sm btn-danger" onclick="deleteUser('${u.id}')"><i class="fas fa-trash"></i></button>` : ''}
      </div>
    </div>`).join('');
}

async function deleteUser(id) {
  if (!confirm('Удалить пользователя?')) return;
  try { await api('DELETE', `/users/${id}`); showToast('Пользователь удалён'); navigate('users'); } catch(e) { showToast(e.message,'error'); }
}

// VIEWS — INSTRUCTOR
async function renderMyCoursesInst(main) {
  state.courses = await api('GET', '/courses?published_only=false');
  const mine = state.courses.filter(c=>c.instructor?.id === state.user.id);
  main.innerHTML = `
  <div class="topbar"><h1>Мои курсы</h1><button class="btn btn-primary" onclick="openCourseModal()"><i class="fas fa-plus"></i> Добавить</button></div>
  <div class="content">
    <div class="courses-grid">${mine.length ? mine.map(c=>`
      <div class="course-card">
        ${courseCardHtml(c,false)}
        <div style="display:flex;gap:6px;margin-top:8px;padding-top:8px;border-top:1px solid var(--border)">
          <button class="btn btn-sm btn-secondary" style="flex:1" onclick="openCourseModal('${c.id}')"><i class="fas fa-edit"></i> Изменить</button>
          ${!c.is_published ? `<button class="btn btn-sm btn-primary" onclick="publishCourse('${c.id}')">Опубликовать</button>`:
          `<span class="status-pill s-confirmed" style="padding:5px 10px">✓ Опубликован</span>`}
        </div>
      </div>`).join('') : '<div class="empty-state" style="grid-column:1/-1"><i class="fas fa-book-open"></i><p>У вас пока нет курсов</p></div>'}
    </div>
  </div>`;
}

async function renderBookingsInst(main) {
  state.bookings = await api('GET', '/bookings');
  main.innerHTML = `
  <div class="topbar"><h1>Записи на курсы</h1></div>
  <div class="content">
    <div class="table-wrap">
      <div class="table-head" style="grid-template-columns:1.5fr 1.2fr .7fr .8fr .8fr">
        <span>Студент</span><span>Курс</span><span>Дата</span><span>Сумма</span><span>Статус</span>
      </div>
      <div>${state.bookings.map(b=>`
        <div class="table-row" style="grid-template-columns:1.5fr 1.2fr .7fr .8fr .8fr">
          <span class="cell-name">${b.student?.full_name}</span>
          <span style="color:var(--text2);font-size:12px">${b.course?.title}</span>
          <span style="color:var(--text2);font-size:12px">${new Date(b.created_at).toLocaleDateString('ru')}</span>
          <span>₽${Number(b.amount_paid||0).toLocaleString('ru')}</span>
          <div style="display:flex;align-items:center;gap:6px">
            <span class="status-pill s-${b.status}">${{pending:'Ожидание',confirmed:'Подтверждено',cancelled:'Отменено',completed:'Завершено'}[b.status]}</span>
            ${b.status==='pending'?`<button class="btn btn-sm btn-primary" onclick="instConfirmBooking('${b.id}')">✓</button>`:''}
          </div>
        </div>`).join('')}
      </div>
    </div>
  </div>`;
}

async function instConfirmBooking(id) {
  try { await api('PATCH',`/bookings/${id}/status`,{status:'confirmed'}); showToast('Подтверждено','success'); navigate('bookings-inst'); } catch(e) { showToast(e.message,'error'); }
}

// MODALS
function openModal() { document.getElementById('overlay').classList.remove('hidden'); }
function closeModal(e) { if (!e || e.target===document.getElementById('overlay')) { document.getElementById('overlay').classList.add('hidden'); } }

// Book course (student)
function openBookModal(courseId, title, price) {
  document.getElementById('modal-box').innerHTML = `
    <div class="modal-head"><span class="modal-title">Запись на курс</span><button class="close-x" onclick="closeModal()">×</button></div>
    <div style="background:var(--surface2);border-radius:var(--radius-sm);padding:10px 12px;margin-bottom:1rem">
      <div style="font-weight:600">${title}</div>
      <div style="font-size:12px;color:var(--text2);margin-top:2px">Стоимость: ₽${Number(price).toLocaleString('ru')}</div>
    </div>
    <div class="form-group"><label class="form-label">Метод оплаты</label>
      <select id="bk-payment"><option value="card">Банковская карта</option><option value="invoice">Счёт (юр. лица)</option><option value="cash">Наличные</option></select>
    </div>
    <div class="form-group"><label class="form-label">Примечание (необязательно)</label>
      <textarea id="bk-notes" rows="2" placeholder="Дополнительная информация..."></textarea>
    </div>
    <button class="btn btn-primary btn-block" onclick="submitBooking('${courseId}')">Подтвердить запись — ₽${Number(price).toLocaleString('ru')}</button>`;
  openModal();
}

async function submitBooking(courseId) {
  const payment_method = document.getElementById('bk-payment').value;
  const notes = document.getElementById('bk-notes').value;
  try {
    await api('POST', '/bookings', { course_id: courseId, payment_method, notes });
    closeModal();
    showToast('Вы успешно записались на курс!', 'success');
    navigate('my-bookings');
  } catch(e) { showToast(e.message, 'error'); }
}

// Add/Edit course
async function openCourseModal(id = null) {
  let course = null;
  if (id) course = state.courses.find(c=>c.id===id);
  const isEdit = !!course;
  document.getElementById('modal-box').innerHTML = `
    <div class="modal-head"><span class="modal-title">${isEdit?'Редактировать курс':'Новый курс'}</span><button class="close-x" onclick="closeModal()">×</button></div>
    <div class="form-group"><label class="form-label">Название</label><input type="text" id="cm-title" value="${isEdit?course.title:''}"></div>
    <div class="form-group"><label class="form-label">Описание</label><textarea id="cm-desc" rows="2">${isEdit?course.description||'':''}</textarea></div>
    <div class="form-row-2">
      <div class="form-group"><label class="form-label">Категория</label>
        <select id="cm-cat">
          ${['dev','design','data','mgmt','other'].map(c=>`<option value="${c}" ${isEdit&&course.category===c?'selected':''}>${{dev:'Разработка',design:'Дизайн',data:'Data',mgmt:'Менеджмент',other:'Другое'}[c]}</option>`).join('')}
        </select>
      </div>
      <div class="form-group"><label class="form-label">Цена (₽)</label><input type="number" id="cm-price" value="${isEdit?course.price:0}"></div>
    </div>
    <div class="form-row-2">
      <div class="form-group"><label class="form-label">Мест</label><input type="number" id="cm-slots" value="${isEdit?course.max_slots:20}"></div>
      <div class="form-group"><label class="form-label">Длительность (нед)</label><input type="number" id="cm-weeks" value="${isEdit?course.duration_weeks:4}"></div>
    </div>
    <div class="form-group"><label class="form-label">Дата начала</label><input type="date" id="cm-date" value="${isEdit?course.start_date:''}"></div>
    <div class="form-group" style="display:flex;align-items:center;gap:8px">
      <input type="checkbox" id="cm-pub" style="width:auto" ${isEdit&&course.is_published?'checked':''}> <label for="cm-pub" style="font-size:13px">Опубликовать сразу</label>
    </div>
    <button class="btn btn-primary btn-block" onclick="submitCourse(${isEdit?`'${id}'`:'null'})">${isEdit?'Сохранить':'Создать курс'}</button>`;
  openModal();
}

async function submitCourse(id) {
  const body = {
    title: document.getElementById('cm-title').value.trim(),
    description: document.getElementById('cm-desc').value.trim() || null,
    category: document.getElementById('cm-cat').value,
    price: parseFloat(document.getElementById('cm-price').value),
    max_slots: parseInt(document.getElementById('cm-slots').value),
    duration_weeks: parseInt(document.getElementById('cm-weeks').value),
    start_date: document.getElementById('cm-date').value,
    is_published: document.getElementById('cm-pub').checked,
  };
  if (!body.title || !body.start_date) { showToast('Заполните обязательные поля','error'); return; }
  try {
    if (id) await api('PATCH', `/courses/${id}`, body);
    else await api('POST', '/courses', body);
    closeModal();
    showToast(id?'Курс обновлён':'Курс создан','success');
    navigate(state.user.role==='instructor'?'my-courses-inst':'courses-admin');
  } catch(e) { showToast(e.message,'error'); }
}

// Edit user (admin)
function openEditUserModal(id) {
  const u = state.users.find(x=>x.id===id);
  if (!u) return;
  document.getElementById('modal-box').innerHTML = `
    <div class="modal-head"><span class="modal-title">Редактировать пользователя</span><button class="close-x" onclick="closeModal()">×</button></div>
    <div class="form-group"><label class="form-label">Полное имя</label><input type="text" id="eu-name" value="${u.full_name}"></div>
    <div class="form-group"><label class="form-label">Роль</label>
      <select id="eu-role">
        <option value="student" ${u.role==='student'?'selected':''}>Студент</option>
        <option value="instructor" ${u.role==='instructor'?'selected':''}>Преподаватель</option>
        <option value="admin" ${u.role==='admin'?'selected':''}>Администратор</option>
      </select>
    </div>
    <div class="form-group" style="display:flex;align-items:center;gap:8px">
      <input type="checkbox" id="eu-active" style="width:auto" ${u.is_active?'checked':''}> <label for="eu-active" style="font-size:13px">Активен</label>
    </div>
    <button class="btn btn-primary btn-block" onclick="submitEditUser('${id}')">Сохранить</button>`;
  openModal();
}

async function submitEditUser(id) {
  const body = {
    full_name: document.getElementById('eu-name').value.trim(),
    role: document.getElementById('eu-role').value,
    is_active: document.getElementById('eu-active').checked,
  };
  try {
    await api('PATCH', `/users/${id}`, body);
    closeModal(); showToast('Пользователь обновлён','success'); navigate('users');
  } catch(e) { showToast(e.message,'error'); }
}

// TOAST
function showToast(msg, type='') {
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(()=>t.remove(), 3000);
}

// INIT — restore session
(async () => {
  const access = localStorage.getItem('ls_access');
  const refresh = localStorage.getItem('ls_refresh');
  if (!access || !refresh) return;
  state.accessToken = access;
  state.refreshToken = refresh;
  try {
    const user = await api('GET', '/auth/me');
    state.user = user;
    bootApp();
  } catch {
    state.accessToken = null; state.refreshToken = null;
    localStorage.removeItem('ls_access'); localStorage.removeItem('ls_refresh');
  }
})();
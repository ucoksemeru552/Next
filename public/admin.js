(() => {
  'use strict';

  const VIBES = ['Lover', 'Manly', 'Girly', 'Feminist', 'Musician', 'Funny', 'Perfectionist', 'Athlete'];

  const VIEW_META = {
    overview: ['Overview', 'Live platform health, swipe engagement & match metrics'],
    users: ['Users & Profiles', 'Search, edit, verify, spotlight boost, or moderate dating profiles'],
    photos: ['Photo Moderation', 'Inspect and remove uploaded profile photos'],
    matches: ['Cupid & Matches', 'Manual Cupid matchmaking, active pairs & live swipe feed'],
    messages: ['Chat Moderation', 'Search and moderate real-time match messages'],
    interests: ['Interests & Vibes', 'Manage dating interest tags and merge duplicates'],
    reports: ['Safety & Audit Logs', 'Review trust & safety reports and admin audit history'],
    settings: ['Admin Settings', 'Update password and manage admin / moderator accounts'],
  };

  const state = {
    admin: null,
    view: 'overview',
    usersFilter: { q: '', status: 'all', gender: 'all', sort: 'newest', page: 1 },
    photosFilter: { q: '', page: 1 },
    swipesFilter: 'all',
    messagesQuery: '',
    messagesSortDesc: true,
    chatSortDesc: false,
    reportsStatus: 'all',
    userCache: [],
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const SVG_PATHS = {
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.2 2.9-5.5 6.5-5.5s6.5 2.3 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.8c2.6.4 5 2.2 5 5.2"/>',
    activity: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
    flame: '<path d="M12 3c2.5 3.2 5.5 5.8 5.5 9.7a5.5 5.5 0 1 1-11 0c0-2.4 1.2-4.6 2.8-6.4.4 1.6 1.5 2.5 2.7 2.5 0-2.1.4-4 0-5.8z"/>',
    sparkles: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>',
    message: '<path d="M4 5h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>',
    shield: '<path d="M12 3 4 6.5V12c0 4.8 3.4 8.7 8 9.8 4.6-1.1 8-5 8-9.8V6.5L12 3z"/><path d="M12 8v5"/><circle cx="12" cy="16.5" r=".7"/>',
    heart: '<path d="M12 20s-7.5-4.7-7.5-10.2A4.3 4.3 0 0 1 8.8 5.5c1.5 0 2.6.8 3.2 1.8.6-1 1.7-1.8 3.2-1.8a4.3 4.3 0 0 1 4.3 4.3C19.5 15.3 12 20 12 20z"/>',
    zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
    check: '<path d="m5 12.5 4.2 4.2L19 7"/>',
    checkDouble: '<path d="m2.5 12.5 4 4L15 8"/><path d="m9.5 14.5 2 2L20 8"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.2 2.3 2.3 4.7-4.8"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5-6 6-2.5-2.5L3 19"/>',
    cameraOff: '<path d="M3 3l18 18"/><path d="M10 5h5l2 2h3a2 2 0 0 1 2 2v9"/><path d="M18 19H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h2"/>',
    alert: '<path d="M12 4 3 19h18L12 4z"/><path d="M12 10v4"/><circle cx="12" cy="16.5" r=".7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.3"/><path d="M21 4v5h-5"/>',
    arrowLeft: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    arrowDown: '<path d="M12 5v14"/><path d="m6 13 6 6 6-6"/>',
    arrowUp: '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>',
    arrowsH: '<path d="M4 12h16"/><path d="m8 8-4 4 4 4"/><path d="m16 8 4 4-4 4"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/>',
    external: '<path d="M7 17 17 7"/><path d="M9 7h8v8"/>',
  };

  function icon(name, cls = 'w-4 h-4') {
    const body = SVG_PATHS[name] || SVG_PATHS.checkCircle;
    return `<svg class="${cls} inline-block flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  // Gabungkan daerah (kota) + lokasi/kampus, tanpa duplikat
  function placeLabel(u) {
    const region = String(u.region || '').trim();
    const loc = String(u.location || '').trim();
    if (region && loc && region.toLowerCase() === loc.toLowerCase()) return region;
    return [region, loc].filter(Boolean).join(' · ');
  }

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseUtcDate(raw) {
    if (!raw) return null;
    const d = new Date(String(raw).replace(' ', 'T') + (String(raw).includes('T') ? '' : 'Z'));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function fmtDate(raw) {
    if (!raw) return '—';
    const d = parseUtcDate(raw);
    if (!d) return String(raw);
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function fmtExactTime(raw) {
    if (!raw) return '—';
    const d = parseUtcDate(raw);
    if (!d) return String(raw);
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function fmtDateWithSec(raw) {
    if (!raw) return '—';
    const d = parseUtcDate(raw);
    if (!d) return String(raw);
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function fmtDayLabel(raw) {
    if (!raw) return '';
    const d = parseUtcDate(raw);
    if (!d) return String(raw);
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  }

  function avatarHtml(url, name, size = 'w-10 h-10') {
    const initial = esc((name || '?').trim().charAt(0).toUpperCase() || '?');
    if (url) {
      return `<img src="${esc(url)}" alt="${esc(name)}" class="${size} rounded-full object-cover border border-[#edd8f8] flex-shrink-0 bg-[#fdeeff]">`;
    }
    return `<div class="${size} rounded-full next-gradient-bg text-white font-bold flex items-center justify-center flex-shrink-0 text-sm shadow-sm">${initial}</div>`;
  }

  function toast(message, type = 'success') {
    const el = document.createElement('div');
    const styles = type === 'error'
      ? 'bg-rose-600 text-white'
      : 'bg-[#1e122b] text-white border border-pink-400/30';
    el.className = `toast pointer-events-auto px-4 py-3 rounded-2xl shadow-xl text-xs font-medium flex items-center gap-2 ${styles}`;
    el.innerHTML = `${icon(type === 'error' ? 'alert' : 'checkCircle', 'w-4 h-4')}<span>${esc(message)}</span>`;
    $('#toast-container').appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  async function api(path, options = {}) {
    const opts = {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    };
    if (opts.body && typeof opts.body !== 'string') {
      opts.body = JSON.stringify(opts.body);
    }
    const res = await fetch(`/api/admin${path}`, opts);
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== '/auth/login') {
      state.admin = null;
      showLogin();
      throw new Error(data.error || 'Session expired');
    }
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function openModal(id) {
    $(`#${id}`).classList.remove('hidden');
  }

  function closeModal(id) {
    $(`#${id}`).classList.add('hidden');
  }

  function showLogin() {
    $('#admin-shell').classList.add('hidden');
    $('#admin-login-screen').classList.remove('hidden');
    $('#admin-login-error').classList.add('hidden');
  }

  function showShell() {
    $('#admin-login-screen').classList.add('hidden');
    $('#admin-shell').classList.remove('hidden');
    $('#sidebar-admin-name').textContent = state.admin.username;
    $('#sidebar-admin-role').textContent = state.admin.role;
  }

  function toggleSidebar(open) {
    const sb = $('#admin-sidebar');
    const bd = $('#mobile-sidebar-backdrop');
    if (open) {
      sb.classList.remove('-translate-x-full');
      bd.classList.remove('hidden');
    } else {
      sb.classList.add('-translate-x-full');
      bd.classList.add('hidden');
    }
  }

  function setView(view) {
    state.view = view;
    $$('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    const [title, subtitle] = VIEW_META[view] || ['Dashboard', ''];
    $('#page-title').textContent = title;
    $('#page-subtitle').textContent = subtitle;
    toggleSidebar(false);
    renderCurrentView();
  }

  async function refreshHeaderMetrics() {
    try {
      const data = await api('/overview');
      $('#live-online-count').textContent = data.kpis.onlineUsers;
      const badge = $('#nav-reports-badge');
      if (data.kpis.pendingReports > 0) {
        badge.textContent = data.kpis.pendingReports;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
      return data;
    } catch {
      return null;
    }
  }

  async function renderCurrentView() {
    const main = $('#admin-main');
    main.innerHTML = `<div class="card p-10 text-center text-sm text-[#7c6d89]">Loading ${esc(VIEW_META[state.view]?.[0] || '')}...</div>`;
    try {
      if (state.view === 'overview') await renderOverview(main);
      else if (state.view === 'users') await renderUsers(main);
      else if (state.view === 'photos') await renderPhotos(main);
      else if (state.view === 'matches') await renderMatches(main);
      else if (state.view === 'messages') await renderMessages(main);
      else if (state.view === 'interests') await renderInterests(main);
      else if (state.view === 'reports') await renderReports(main);
      else if (state.view === 'settings') await renderSettings(main);
    } catch (err) {
      main.innerHTML = `<div class="card p-8 text-center text-sm text-rose-600">${esc(err.message)}</div>`;
    }
  }

  // ==========================================================================
  // VIEW 1: OVERVIEW
  // ==========================================================================
  async function renderOverview(main) {
    const data = await api('/overview');
    const k = data.kpis;
    $('#live-online-count').textContent = k.onlineUsers;
    const badge = $('#nav-reports-badge');
    if (k.pendingReports > 0) {
      badge.textContent = k.pendingReports;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }

    const kpiCards = [
      { label: 'Total Users', val: k.totalUsers, sub: `+${k.newUsersToday} today · +${k.newUsers7d} (7d)`, ic: 'users' },
      { label: 'Online Right Now', val: k.onlineUsers, sub: `${k.verifiedUsers} verified · ${k.boostedUsers} boosted`, ic: 'activity' },
      { label: 'Total Swipes', val: k.totalSwipes, sub: `${k.totalLikes} likes · ${k.likeRate}% like rate`, ic: 'flame' },
      { label: 'Mutual Matches', val: k.totalMatches, sub: `${k.matchConversionRate}% match conversion`, ic: 'sparkles' },
      { label: 'Chat Messages', val: k.totalMessages, sub: `${k.unreadMessages} unread across pairs`, ic: 'message' },
      { label: 'Safety Queue', val: k.pendingReports, sub: `${k.bannedUsers} banned · ${k.totalPhotos} photos`, ic: 'shield' },
    ];

    const maxAct = Math.max(
      1,
      ...data.dailyActivity.map((d) => Math.max(d.signups, d.likes, d.passes, d.matches, d.messages))
    );

    const renderBars = (items, colorClass = 'next-gradient-bg') => {
      if (!items.length) return '<p class="text-xs text-[#8e7f9b]">No data yet.</p>';
      const total = items.reduce((a, b) => a + b.count, 0) || 1;
      return items.map((item) => {
        const pct = Math.round((item.count / total) * 100);
        return `
          <div class="space-y-1">
            <div class="flex justify-between text-xs">
              <span class="font-medium capitalize text-[#2d2436]">${esc(item.label)}</span>
              <span class="text-[#7c6d89] font-semibold">${item.count} (${pct}%)</span>
            </div>
            <div class="h-2 rounded-full bg-[#f5ebf9] overflow-hidden">
              <div class="h-full rounded-full ${colorClass}" style="width:${Math.max(4, pct)}%"></div>
            </div>
          </div>
        `;
      }).join('');
    };

    main.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        ${kpiCards.map((c) => `
          <div class="kpi-card flex items-start justify-between gap-3">
            <div>
              <div class="text-xs font-semibold uppercase tracking-wider text-[#847491]">${esc(c.label)}</div>
              <div class="text-3xl font-extrabold text-[#1e1b24] mt-1">${c.val}</div>
              <div class="text-xs text-[#7c6d89] mt-1">${esc(c.sub)}</div>
            </div>
            <div class="w-11 h-11 rounded-2xl bg-[#fdf0ff] border border-[#f2d6fb] flex items-center justify-center text-[#c74de6] flex-shrink-0">
              ${icon(c.ic, 'w-5 h-5')}
            </div>
          </div>
        `).join('')}
      </div>

      <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <!-- 7-Day Activity Chart -->
        <div class="card p-6 xl:col-span-2 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-bold">7-Day Dating Activity</h2>
              <p class="text-xs text-[#7c6d89]">Daily signups, right-swipes, matches, and chat messages</p>
            </div>
            <div class="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
              <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-[#a855f7]"></span>Signups</span>
              <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-[#ec4899]"></span>Likes</span>
              <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-[#f59e0b]"></span>Matches</span>
              <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-[#10b981]"></span>Messages</span>
            </div>
          </div>
          <div class="grid grid-cols-7 gap-2 pt-3 items-end h-52 border-b border-[#f2e6f8] pb-3">
            ${data.dailyActivity.map((d) => {
              const h = (v) => Math.max(v > 0 ? 8 : 2, Math.round((v / maxAct) * 100));
              const shortDay = d.date.slice(5);
              return `
                <div class="flex flex-col items-center gap-2 h-full justify-end">
                  <div class="flex items-end justify-center gap-1 w-full h-36">
                    <div title="Signups: ${d.signups}" class="w-2.5 rounded-t-md bg-[#a855f7]" style="height:${h(d.signups)}%"></div>
                    <div title="Likes: ${d.likes}" class="w-2.5 rounded-t-md bg-[#ec4899]" style="height:${h(d.likes)}%"></div>
                    <div title="Matches: ${d.matches}" class="w-2.5 rounded-t-md bg-[#f59e0b]" style="height:${h(d.matches)}%"></div>
                    <div title="Messages: ${d.messages}" class="w-2.5 rounded-t-md bg-[#10b981]" style="height:${h(d.messages)}%"></div>
                  </div>
                  <span class="text-[11px] font-medium text-[#7c6d89]">${esc(shortDay)}</span>
                </div>
              `;
            }).join('')}
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center pt-1">
            <div class="rounded-xl bg-[#faf5fc] p-2.5">
              <div class="text-[11px] text-[#7c6d89]">7d Signups</div>
              <div class="text-base font-bold text-[#9333ea]">${data.dailyActivity.reduce((s, x) => s + x.signups, 0)}</div>
            </div>
            <div class="rounded-xl bg-[#faf5fc] p-2.5">
              <div class="text-[11px] text-[#7c6d89]">7d Likes</div>
              <div class="text-base font-bold text-[#db2777]">${data.dailyActivity.reduce((s, x) => s + x.likes, 0)}</div>
            </div>
            <div class="rounded-xl bg-[#faf5fc] p-2.5">
              <div class="text-[11px] text-[#7c6d89]">7d Matches</div>
              <div class="text-base font-bold text-[#d97706]">${data.dailyActivity.reduce((s, x) => s + x.matches, 0)}</div>
            </div>
            <div class="rounded-xl bg-[#faf5fc] p-2.5">
              <div class="text-[11px] text-[#7c6d89]">7d Messages</div>
              <div class="text-base font-bold text-[#059669]">${data.dailyActivity.reduce((s, x) => s + x.messages, 0)}</div>
            </div>
          </div>
        </div>

        <!-- Trending Interests -->
        <div class="card p-6 space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="text-base font-bold">Trending Interests</h2>
              <p class="text-xs text-[#7c6d89]">${k.totalInterests} total tags in catalog</p>
            </div>
            <button data-goto-view="interests" class="text-xs font-semibold text-[#c74de6] hover:underline cursor-pointer inline-flex items-center gap-1"><span>Manage</span>${icon('arrowRight', 'w-3.5 h-3.5')}</button>
          </div>
          <div class="flex flex-wrap gap-2">
            ${data.topInterests.map((i) => `
              <span class="px-3 py-1.5 rounded-full bg-[#fdeeff] border border-[#f1d1fa] text-xs font-semibold text-[#9e29c5]">
                #${esc(i.name)} <span class="text-[#7c6d89] font-normal ml-1">(${i.count})</span>
              </span>
            `).join('') || '<p class="text-xs text-[#7c6d89]">No interests yet.</p>'}
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div class="card p-6 space-y-3">
          <h3 class="text-sm font-bold">Gender Breakdown</h3>
          <div class="space-y-2.5">${renderBars(data.demographics.gender)}</div>
        </div>
        <div class="card p-6 space-y-3">
          <h3 class="text-sm font-bold">Personality Vibes</h3>
          <div class="space-y-2.5">${renderBars(data.demographics.userType.slice(0, 6), 'bg-gradient-to-r from-[#a855f7] to-[#ec4899]')}</div>
        </div>
        <div class="card p-6 space-y-3">
          <h3 class="text-sm font-bold">Age Brackets</h3>
          <div class="space-y-2.5">${renderBars(data.demographics.ageGroups, 'bg-gradient-to-r from-[#f43f5e] to-[#ec5ef9]')}</div>
        </div>
      </div>

      <!-- Most Desired Profiles Leaderboard -->
      <div class="card p-6 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-base font-bold">Most Desired Profiles</h2>
            <p class="text-xs text-[#7c6d89]">Top accounts ranked by right-swipes received</p>
          </div>
          <button data-goto-view="users" class="btn-outline-pink px-4 py-1.5 text-xs">View All Users</button>
        </div>
        <div class="table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Profile</th>
                <th>Vibe</th>
                <th>Likes Received</th>
                <th>Matches</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${data.topProfiles.map((u) => `
                <tr>
                  <td>
                    <div class="flex items-center gap-3">
                      ${avatarHtml(u.avatar, u.name)}
                      <div>
                        <div class="font-semibold flex items-center gap-1.5">
                          <span>${esc(u.name)}</span>
                          <span class="text-xs text-[#7c6d89] font-normal">${u.age}</span>
                          ${u.isVerified ? `<span title="Verified" class="text-sky-500 inline-flex">${icon('checkCircle', 'w-3.5 h-3.5')}</span>` : ''}
                          ${u.isBoosted ? `<span title="Boosted" class="text-amber-500 inline-flex">${icon('zap', 'w-3.5 h-3.5')}</span>` : ''}
                        </div>
                        <div class="text-xs text-[#7c6d89]">@${esc(u.username)} · ${esc(u.gender)}</div>
                      </div>
                    </div>
                  </td>
                  <td>${u.userType ? `<span class="badge bg-[#fdeeff] text-[#a332c7]">${esc(u.userType)}</span>` : '<span class="text-xs text-[#9c8ea9]">—</span>'}</td>
                  <td class="font-bold text-[#db2777]"><span class="inline-flex items-center gap-1">${icon('heart', 'w-3.5 h-3.5')} ${u.likesReceived}</span></td>
                  <td class="font-semibold"><span class="inline-flex items-center gap-1 text-[#9333ea]">${icon('sparkles', 'w-3.5 h-3.5')} ${u.matchesCount}</span></td>
                  <td>
                    ${u.isBanned
                      ? '<span class="badge bg-rose-100 text-rose-700">Banned</span>'
                      : '<span class="badge bg-emerald-100 text-emerald-700">Active</span>'}
                  </td>
                  <td class="text-right">
                    <button data-inspect-user="${u.id}" class="btn-outline-pink px-3 py-1 text-xs">Inspect</button>
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="6" class="text-center text-xs text-[#7c6d89] py-6">No profiles found.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    $$('[data-goto-view]', main).forEach((b) => b.addEventListener('click', () => setView(b.dataset.gotoView)));
    $$('[data-inspect-user]', main).forEach((b) => b.addEventListener('click', () => openUserInspector(Number(b.dataset.inspectUser))));
  }

  // ==========================================================================
  // VIEW 2: USERS & PROFILES
  // ==========================================================================
  async function renderUsers(main) {
    const f = state.usersFilter;
    const qs = new URLSearchParams({
      q: f.q,
      status: f.status,
      gender: f.gender,
      sort: f.sort,
      page: String(f.page),
      limit: '20',
    });
    const data = await api(`/users?${qs.toString()}`);

    const statuses = [
      ['all', 'All'],
      ['online', `${icon('activity', 'w-3.5 h-3.5')} Online`],
      ['verified', `${icon('checkCircle', 'w-3.5 h-3.5')} Verified`],
      ['boosted', `${icon('zap', 'w-3.5 h-3.5')} Boosted`],
      ['banned', `${icon('ban', 'w-3.5 h-3.5')} Banned`],
      ['nophotos', `${icon('cameraOff', 'w-3.5 h-3.5')} No Photos`],
    ];

    main.innerHTML = `
      <div class="card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <form id="users-search-form" class="flex flex-1 min-w-[240px] gap-2">
            <input id="users-search-input" type="search" value="${esc(f.q)}" placeholder="Search @username, name, email, phone, campus..." class="input-box">
            <button type="submit" class="btn-pink px-5 py-2 text-xs flex-shrink-0">Search</button>
          </form>
          <div class="flex flex-wrap items-center gap-2">
            <select id="users-gender-select" class="input-box !w-auto text-xs">
              <option value="all" ${f.gender === 'all' ? 'selected' : ''}>All Genders</option>
              <option value="woman" ${f.gender === 'woman' ? 'selected' : ''}>Women</option>
              <option value="man" ${f.gender === 'man' ? 'selected' : ''}>Men</option>
              <option value="nonbinary" ${f.gender === 'nonbinary' ? 'selected' : ''}>Non-binary</option>
            </select>
            <select id="users-sort-select" class="input-box !w-auto text-xs">
              <option value="newest" ${f.sort === 'newest' ? 'selected' : ''}>Newest First</option>
              <option value="likes" ${f.sort === 'likes' ? 'selected' : ''}>Most Liked</option>
              <option value="matches" ${f.sort === 'matches' ? 'selected' : ''}>Most Matches</option>
              <option value="name" ${f.sort === 'name' ? 'selected' : ''}>Name A-Z</option>
            </select>
            <button id="btn-open-create-user" class="btn-pink px-4 py-2 text-xs">+ Create Profile</button>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          ${statuses.map(([val, label]) => `
            <button data-status-pill="${val}" class="pill-filter inline-flex items-center gap-1.5 ${f.status === val ? 'active' : ''}">${label}</button>
          `).join('')}
          <span class="ml-auto text-xs text-[#7c6d89] font-medium">${data.total} user${data.total === 1 ? '' : 's'}</span>
        </div>
      </div>

      <div class="card overflow-hidden">
        <div class="table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Contact</th>
                <th>Vibe / Campus</th>
                <th>Engagement</th>
                <th>Flags</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${data.users.map((u) => `
                <tr>
                  <td>
                    <div class="flex items-center gap-3">
                      <div class="relative">
                        ${avatarHtml(u.avatar, u.name)}
                        ${u.isOnline ? '<span title="Online now" class="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white"></span>' : ''}
                      </div>
                      <div class="min-w-0">
                        <div class="font-semibold flex items-center gap-1.5">
                          <span class="truncate max-w-[140px]">${esc(u.name)}</span>
                          <span class="text-xs text-[#7c6d89] font-normal">${u.age}</span>
                        </div>
                        <div class="text-xs text-[#7c6d89] inline-flex items-center gap-1">@${esc(u.username)} · ${esc(u.gender)} ${icon('arrowRight', 'w-3 h-3')} ${esc(u.interestedIn)}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div class="text-xs font-medium text-[#2d2436]">${esc(u.email)}</div>
                    <div class="text-[11px] text-[#7c6d89]">${esc(u.phone || 'No phone')}</div>
                  </td>
                  <td>
                    <div class="flex flex-wrap gap-1 items-center">
                      ${u.userType ? `<span class="badge bg-[#fdeeff] text-[#a332c7]">${esc(u.userType)}</span>` : ''}
                      <span class="text-xs text-[#6b5a75]">${esc(placeLabel(u) || '—')}</span>
                    </div>
                    <div class="text-[11px] text-[#8e7f9b] truncate max-w-[180px]">${esc(u.job || '')}</div>
                  </td>
                  <td>
                    <div class="text-xs font-semibold flex items-center gap-2.5">
                      <span class="inline-flex items-center gap-1 text-[#db2777]">${icon('heart', 'w-3.5 h-3.5')} ${u.likesReceived}</span>
                      <span class="inline-flex items-center gap-1 text-[#9333ea]">${icon('sparkles', 'w-3.5 h-3.5')} ${u.matchesCount}</span>
                      <span class="inline-flex items-center gap-1 text-[#5a4b66]">${icon('image', 'w-3.5 h-3.5')} ${u.photoCount}</span>
                    </div>
                    <div class="text-[11px] text-[#7c6d89]">Joined ${fmtDate(u.createdAt)}</div>
                  </td>
                  <td>
                    <div class="flex flex-wrap gap-1">
                      ${u.isVerified ? `<span class="badge bg-sky-100 text-sky-700">${icon('checkCircle', 'w-3 h-3')} Verified</span>` : ''}
                      ${u.isBoosted ? `<span class="badge bg-amber-100 text-amber-700">${icon('zap', 'w-3 h-3')} Boosted</span>` : ''}
                      ${u.isBanned ? `<span class="badge bg-rose-100 text-rose-700">${icon('ban', 'w-3 h-3')} Banned</span>` : ''}
                      ${u.pendingReports > 0 ? `<span class="badge bg-orange-100 text-orange-700">${icon('alert', 'w-3 h-3')} ${u.pendingReports} report</span>` : ''}
                      ${!u.isVerified && !u.isBoosted && !u.isBanned && !u.pendingReports ? '<span class="text-xs text-[#9c8ea9]">Standard</span>' : ''}
                    </div>
                  </td>
                  <td>
                    <div class="flex items-center justify-end gap-1.5">
                      <button data-quick-verify="${u.id}" title="Toggle Verified" class="p-1.5 rounded-full border ${u.isVerified ? 'bg-sky-50 border-sky-300 text-sky-700' : 'bg-white border-[#e6d6f0] text-[#6b5a75]'} cursor-pointer">${icon('checkCircle', 'w-3.5 h-3.5')}</button>
                      <button data-quick-boost="${u.id}" title="Toggle Spotlight Boost" class="p-1.5 rounded-full border ${u.isBoosted ? 'bg-amber-50 border-amber-300 text-amber-700' : 'bg-white border-[#e6d6f0] text-[#6b5a75]'} cursor-pointer">${icon('zap', 'w-3.5 h-3.5')}</button>
                      <button data-inspect-user="${u.id}" class="btn-outline-pink px-3 py-1 text-xs">Inspect</button>
                    </div>
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="6" class="text-center py-10 text-xs text-[#7c6d89]">No matching users found.</td></tr>'}
            </tbody>
          </table>
        </div>

        <div class="px-5 py-3.5 border-t border-[#f2e6f8] flex items-center justify-between text-xs">
          <span class="text-[#7c6d89]">Page ${data.page} of ${data.totalPages}</span>
          <div class="flex gap-2">
            <button id="users-prev-page" ${data.page <= 1 ? 'disabled' : ''} class="btn-outline-pink px-3.5 py-1 disabled:opacity-40 inline-flex items-center gap-1">${icon('arrowLeft', 'w-3.5 h-3.5')} <span>Prev</span></button>
            <button id="users-next-page" ${data.page >= data.totalPages ? 'disabled' : ''} class="btn-outline-pink px-3.5 py-1 disabled:opacity-40 inline-flex items-center gap-1"><span>Next</span> ${icon('arrowRight', 'w-3.5 h-3.5')}</button>
          </div>
        </div>
      </div>
    `;

    $('#users-search-form', main).addEventListener('submit', (e) => {
      e.preventDefault();
      state.usersFilter.q = $('#users-search-input', main).value.trim();
      state.usersFilter.page = 1;
      renderUsers(main);
    });
    $('#users-gender-select', main).addEventListener('change', (e) => {
      state.usersFilter.gender = e.target.value;
      state.usersFilter.page = 1;
      renderUsers(main);
    });
    $('#users-sort-select', main).addEventListener('change', (e) => {
      state.usersFilter.sort = e.target.value;
      state.usersFilter.page = 1;
      renderUsers(main);
    });
    $$('[data-status-pill]', main).forEach((b) => b.addEventListener('click', () => {
      state.usersFilter.status = b.dataset.statusPill;
      state.usersFilter.page = 1;
      renderUsers(main);
    }));
    $('#btn-open-create-user', main).addEventListener('click', () => openModal('modal-create-user'));
    $('#users-prev-page', main).addEventListener('click', () => {
      if (state.usersFilter.page > 1) { state.usersFilter.page--; renderUsers(main); }
    });
    $('#users-next-page', main).addEventListener('click', () => {
      if (data.page < data.totalPages) { state.usersFilter.page++; renderUsers(main); }
    });
    $$('[data-inspect-user]', main).forEach((b) => b.addEventListener('click', () => openUserInspector(Number(b.dataset.inspectUser))));
    $$('[data-quick-verify]', main).forEach((b) => b.addEventListener('click', async () => {
      try {
        const res = await api(`/users/${b.dataset.quickVerify}/verify`, { method: 'POST', body: {} });
        toast(res.isVerified ? 'Profile verified' : 'Verification removed');
        renderUsers(main);
      } catch (err) { toast(err.message, 'error'); }
    }));
    $$('[data-quick-boost]', main).forEach((b) => b.addEventListener('click', async () => {
      try {
        const res = await api(`/users/${b.dataset.quickBoost}/boost`, { method: 'POST', body: {} });
        toast(res.isBoosted ? 'Spotlight boost enabled' : 'Spotlight boost disabled');
        renderUsers(main);
      } catch (err) { toast(err.message, 'error'); }
    }));
  }

  // ==========================================================================
  // USER INSPECTOR MODAL
  // ==========================================================================
  async function openUserInspector(userId) {
    openModal('modal-user');
    $('#modal-user-title').textContent = 'Loading profile...';
    $('#modal-user-sub').textContent = '';
    $('#modal-user-body').innerHTML = '<div class="py-10 text-center text-xs text-[#7c6d89]">Fetching user details...</div>';

    try {
      const data = await api(`/users/${userId}`);
      const u = data.user;
      const s = data.stats;
      $('#modal-user-title').textContent = `${u.name} (@${u.username})`;
      $('#modal-user-sub').textContent = `User #${u.id} · Joined ${fmtDate(u.createdAt)} · ${u.isOnline ? 'Online right now' : 'Offline'}`;

      $('#modal-user-body').innerHTML = `
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
          <div class="rounded-2xl bg-[#faf5fc] p-3 border border-[#f2e6f8]">
            <div class="text-[11px] text-[#7c6d89]">Likes Received</div>
            <div class="text-lg font-bold text-[#db2777] inline-flex items-center justify-center gap-1.5 mt-0.5">${icon('heart', 'w-4 h-4')} ${s.likesReceived}</div>
          </div>
          <div class="rounded-2xl bg-[#faf5fc] p-3 border border-[#f2e6f8]">
            <div class="text-[11px] text-[#7c6d89]">Likes Sent</div>
            <div class="text-lg font-bold mt-0.5">${s.likesSent}</div>
          </div>
          <div class="rounded-2xl bg-[#faf5fc] p-3 border border-[#f2e6f8]">
            <div class="text-[11px] text-[#7c6d89]">Passes Sent</div>
            <div class="text-lg font-bold mt-0.5">${s.passesSent}</div>
          </div>
          <div class="rounded-2xl bg-[#faf5fc] p-3 border border-[#f2e6f8]">
            <div class="text-[11px] text-[#7c6d89]">Matches</div>
            <div class="text-lg font-bold text-[#9333ea] inline-flex items-center justify-center gap-1.5 mt-0.5">${icon('sparkles', 'w-4 h-4')} ${s.matchesCount}</div>
          </div>
          <div class="rounded-2xl bg-[#faf5fc] p-3 border border-[#f2e6f8]">
            <div class="text-[11px] text-[#7c6d89]">Messages Sent</div>
            <div class="text-lg font-bold text-[#059669] inline-flex items-center justify-center gap-1.5 mt-0.5">${icon('message', 'w-4 h-4')} ${s.messagesSent}</div>
          </div>
        </div>

        <!-- Quick Moderation Actions -->
        <div class="flex flex-wrap items-center gap-2 bg-[#fdf8ff] border border-[#f2e6f8] p-3.5 rounded-2xl">
          <button id="insp-verify" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${u.isVerified ? 'bg-sky-500 text-white' : 'bg-white border border-[#e6d6f0] text-[#3f3548]'}">
            ${icon('checkCircle', 'w-3.5 h-3.5')} <span>${u.isVerified ? 'Verified' : 'Verify Profile'}</span>
          </button>
          <button id="insp-boost" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${u.isBoosted ? 'bg-amber-500 text-white' : 'bg-white border border-[#e6d6f0] text-[#3f3548]'}">
            ${icon('zap', 'w-3.5 h-3.5')} <span>${u.isBoosted ? 'Boosted' : 'Spotlight Boost'}</span>
          </button>
          <button id="insp-ban" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${u.isBanned ? 'bg-emerald-600 text-white' : 'bg-rose-100 text-rose-700'}">
            ${icon(u.isBanned ? 'checkCircle' : 'ban', 'w-3.5 h-3.5')} <span>${u.isBanned ? 'Unban Account' : 'Ban Account'}</span>
          </button>
          <button id="insp-reset-swipes" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white border border-[#e6d6f0] text-[#3f3548] cursor-pointer">
            ${icon('refresh', 'w-3.5 h-3.5')} <span>Reset Swipes</span>
          </button>
          <button id="insp-delete" class="ml-auto px-3.5 py-1.5 rounded-full text-xs font-semibold bg-rose-600 text-white cursor-pointer">
            Delete Account
          </button>
        </div>

        ${u.isBanned ? `<div class="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700"><strong>Suspended:</strong> ${esc(u.banReason || 'No reason provided')}</div>` : ''}

        <!-- Photos Gallery -->
        <div class="space-y-2">
          <div class="text-xs font-bold uppercase tracking-wider text-[#7c6d89]">Photos (${u.photos.length})</div>
          <div class="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            ${u.photos.map((p) => `
              <div class="relative group rounded-xl overflow-hidden aspect-[3/4] bg-[#fdeeff] border border-[#edd8f8]">
                <img src="${esc(p.url)}" alt="Photo" class="w-full h-full object-cover cursor-pointer" data-preview-url="${esc(p.url)}">
                <button data-del-photo="${p.id}" title="Remove photo"
                  class="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center opacity-90 hover:bg-rose-600 cursor-pointer">${icon('x', 'w-3.5 h-3.5')}</button>
              </div>
            `).join('') || '<p class="col-span-full text-xs text-[#8e7f9b]">No photos uploaded.</p>'}
          </div>
        </div>

        <!-- Edit Form -->
        <form id="insp-edit-form" class="space-y-3 border-t border-[#f2e6f8] pt-4">
          <div class="text-xs font-bold uppercase tracking-wider text-[#7c6d89]">Edit Profile Details</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-semibold mb-1">Username</label>
              <input name="username" value="${esc(u.username)}" required class="input-box text-xs">
            </div>
            <div>
              <label class="block text-[11px] font-semibold mb-1">Display Name</label>
              <input name="name" value="${esc(u.name)}" required class="input-box text-xs">
            </div>
            <div>
              <label class="block text-[11px] font-semibold mb-1">Email</label>
              <input name="email" type="email" value="${esc(u.email)}" required class="input-box text-xs">
            </div>
            <div>
              <label class="block text-[11px] font-semibold mb-1">Phone</label>
              <input name="phone" value="${esc(u.phone)}" class="input-box text-xs">
            </div>
            <div>
              <label class="block text-[11px] font-semibold mb-1">Birthday</label>
              <input name="birthdate" type="date" value="${esc(u.birthdate)}" required class="input-box text-xs">
            </div>
            <div>
              <label class="block text-[11px] font-semibold mb-1">Gender</label>
              <select name="gender" class="input-box text-xs">
                <option value="woman" ${u.gender === 'woman' ? 'selected' : ''}>Woman</option>
                <option value="man" ${u.gender === 'man' ? 'selected' : ''}>Man</option>
                <option value="nonbinary" ${u.gender === 'nonbinary' ? 'selected' : ''}>Non-binary</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold mb-1">Interested In</label>
              <select name="interestedIn" class="input-box text-xs">
                <option value="everyone" ${u.interestedIn === 'everyone' ? 'selected' : ''}>Everyone</option>
                <option value="woman" ${u.interestedIn === 'woman' ? 'selected' : ''}>Women</option>
                <option value="man" ${u.interestedIn === 'man' ? 'selected' : ''}>Men</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold mb-1">Personality Vibe</label>
              <select name="userType" class="input-box text-xs">
                <option value="">None</option>
                ${VIBES.map((v) => `<option value="${v}" ${u.userType === v ? 'selected' : ''}>${v}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold mb-1">Daerah (kota)</label>
              <input name="region" value="${esc(u.region)}" placeholder="Jakarta" class="input-box text-xs">
            </div>
            <div>
              <label class="block text-[11px] font-semibold mb-1">Location / Campus</label>
              <input name="location" value="${esc(u.location)}" class="input-box text-xs">
            </div>
            <div>
              <label class="block text-[11px] font-semibold mb-1">Job / Major</label>
              <input name="job" value="${esc(u.job)}" class="input-box text-xs">
            </div>
          </div>
          <div>
            <label class="block text-[11px] font-semibold mb-1">Bio</label>
            <textarea name="bio" rows="2" class="input-box text-xs">${esc(u.bio)}</textarea>
          </div>
          <div>
            <label class="block text-[11px] font-semibold mb-1">Reset Password (optional, leave blank to keep)</label>
            <input name="newPassword" type="password" minlength="6" placeholder="New password (min 6 chars)" class="input-box text-xs">
          </div>
          <div class="flex justify-end gap-2 pt-1">
            <button type="submit" class="btn-pink px-6 py-2 text-xs">Save Profile Changes</button>
          </div>
        </form>

        ${data.matches.length ? `
          <div class="border-t border-[#f2e6f8] pt-4 space-y-2">
            <div class="text-xs font-bold uppercase tracking-wider text-[#7c6d89]">Recent Matches (${data.matches.length})</div>
            <div class="flex flex-wrap gap-2">
              ${data.matches.map((m) => `
                <button data-open-match-chat="${m.id}" class="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#faf5fc] hover:bg-[#fdeeff] border border-[#edd8f8] text-xs cursor-pointer">
                  ${avatarHtml(m.otherUser.avatar, m.otherUser.name, 'w-5 h-5')}
                  <span class="font-medium">@${esc(m.otherUser.username)}</span>
                  <span class="text-[#7c6d89]">(${m.messageCount} msgs)</span>
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}
      `;

      const body = $('#modal-user-body');
      $$('[data-preview-url]', body).forEach((img) => img.addEventListener('click', () => {
        $('#lightbox-img').src = img.dataset.previewUrl;
        $('#lightbox-caption').textContent = `@${u.username}`;
        openModal('modal-lightbox');
      }));

      $$('[data-del-photo]', body).forEach((btn) => btn.addEventListener('click', async () => {
        if (!confirm('Delete this photo permanently?')) return;
        try {
          await api(`/photos/${btn.dataset.delPhoto}`, { method: 'DELETE' });
          toast('Photo deleted');
          await openUserInspector(userId);
          renderCurrentView();
        } catch (err) { toast(err.message, 'error'); }
      }));

      $$('[data-open-match-chat]', body).forEach((btn) => btn.addEventListener('click', () => {
        openChatTranscript(Number(btn.dataset.openMatchChat));
      }));

      $('#insp-verify', body).addEventListener('click', async () => {
        try {
          const res = await api(`/users/${userId}/verify`, { method: 'POST', body: {} });
          toast(res.isVerified ? 'Profile verified' : 'Verification removed');
          await openUserInspector(userId);
          renderCurrentView();
        } catch (err) { toast(err.message, 'error'); }
      });

      $('#insp-boost', body).addEventListener('click', async () => {
        try {
          const res = await api(`/users/${userId}/boost`, { method: 'POST', body: {} });
          toast(res.isBoosted ? 'Spotlight boost enabled' : 'Spotlight boost disabled');
          await openUserInspector(userId);
          renderCurrentView();
        } catch (err) { toast(err.message, 'error'); }
      });

      $('#insp-ban', body).addEventListener('click', async () => {
        try {
          if (u.isBanned) {
            await api(`/users/${userId}/ban`, { method: 'POST', body: { banned: false } });
            toast('Account unbanned');
          } else {
            const reason = prompt('Ban reason for @' + u.username + ':', 'Violation of Next community guidelines');
            if (reason === null) return;
            await api(`/users/${userId}/ban`, { method: 'POST', body: { banned: true, reason } });
            toast('Account banned & disconnected');
          }
          await openUserInspector(userId);
          renderCurrentView();
        } catch (err) { toast(err.message, 'error'); }
      });

      $('#insp-reset-swipes', body).addEventListener('click', async () => {
        try {
          const res = await api(`/users/${userId}/reset-swipes`, { method: 'POST', body: {} });
          toast(`Reset ${res.cleared} swipes for @${u.username}`);
        } catch (err) { toast(err.message, 'error'); }
      });

      $('#insp-delete', body).addEventListener('click', async () => {
        if (!confirm(`Permanently delete @${u.username} and all their photos, matches, and messages?`)) return;
        try {
          await api(`/users/${userId}`, { method: 'DELETE' });
          toast(`Deleted @${u.username}`);
          closeModal('modal-user');
          renderCurrentView();
        } catch (err) { toast(err.message, 'error'); }
      });

      $('#insp-edit-form', body).addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const payload = Object.fromEntries(fd.entries());
        if (!payload.newPassword) delete payload.newPassword;
        try {
          await api(`/users/${userId}`, { method: 'PUT', body: payload });
          toast('Profile updated');
          await openUserInspector(userId);
          renderCurrentView();
        } catch (err) { toast(err.message, 'error'); }
      });
    } catch (err) {
      $('#modal-user-body').innerHTML = `<div class="py-8 text-center text-xs text-rose-600">${esc(err.message)}</div>`;
    }
  }

  // ==========================================================================
  // VIEW 3: PHOTO MODERATION
  // ==========================================================================
  async function renderPhotos(main) {
    const f = state.photosFilter;
    const qs = new URLSearchParams({ q: f.q, page: String(f.page), limit: '36' });
    const data = await api(`/photos?${qs.toString()}`);

    main.innerHTML = `
      <div class="card p-5 flex flex-wrap items-center justify-between gap-3">
        <form id="photos-search-form" class="flex flex-1 min-w-[220px] gap-2">
          <input id="photos-search-input" type="search" value="${esc(f.q)}" placeholder="Filter photos by @username, name, or email..." class="input-box">
          <button type="submit" class="btn-pink px-5 py-2 text-xs">Filter</button>
        </form>
        <span class="text-xs font-medium text-[#7c6d89]">${data.total} photo${data.total === 1 ? '' : 's'} total</span>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
        ${data.photos.map((p) => `
          <div class="card overflow-hidden flex flex-col">
            <div class="relative aspect-[3/4] bg-[#fdeeff] overflow-hidden">
              <img src="${esc(p.url)}" alt="${esc(p.username)}" class="w-full h-full object-cover cursor-pointer" data-lightbox="${esc(p.url)}" data-caption="@${esc(p.username)} · Photo #${p.id}">
              ${p.isBanned ? '<span class="absolute top-2 left-2 badge bg-rose-600 text-white">Banned</span>' : ''}
              ${p.isVerified ? `<span class="absolute top-2 right-2 badge bg-sky-500 text-white">${icon('checkCircle', 'w-3 h-3')}</span>` : ''}
            </div>
            <div class="p-3 space-y-2 flex-1 flex flex-col justify-between">
              <button data-inspect-user="${p.userId}" class="text-left hover:underline cursor-pointer">
                <div class="text-xs font-bold truncate">${esc(p.name)}</div>
                <div class="text-[11px] text-[#7c6d89] truncate">@${esc(p.username)}</div>
              </button>
              <button data-delete-photo="${p.id}" class="w-full py-1.5 rounded-full bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 text-[11px] font-semibold transition cursor-pointer">
                Remove Photo
              </button>
            </div>
          </div>
        `).join('') || '<div class="col-span-full card p-10 text-center text-xs text-[#7c6d89]">No photos found.</div>'}
      </div>

      ${data.totalPages > 1 ? `
        <div class="flex items-center justify-between text-xs">
          <span class="text-[#7c6d89]">Page ${data.page} of ${data.totalPages}</span>
          <div class="flex gap-2">
            <button id="photos-prev" ${data.page <= 1 ? 'disabled' : ''} class="btn-outline-pink px-4 py-1.5 disabled:opacity-40 inline-flex items-center gap-1">${icon('arrowLeft', 'w-3.5 h-3.5')} <span>Prev</span></button>
            <button id="photos-next" ${data.page >= data.totalPages ? 'disabled' : ''} class="btn-outline-pink px-4 py-1.5 disabled:opacity-40 inline-flex items-center gap-1"><span>Next</span> ${icon('arrowRight', 'w-3.5 h-3.5')}</button>
          </div>
        </div>
      ` : ''}
    `;

    $('#photos-search-form', main).addEventListener('submit', (e) => {
      e.preventDefault();
      state.photosFilter.q = $('#photos-search-input', main).value.trim();
      state.photosFilter.page = 1;
      renderPhotos(main);
    });
    $$('[data-lightbox]', main).forEach((img) => img.addEventListener('click', () => {
      $('#lightbox-img').src = img.dataset.lightbox;
      $('#lightbox-caption').textContent = img.dataset.caption;
      openModal('modal-lightbox');
    }));
    $$('[data-inspect-user]', main).forEach((b) => b.addEventListener('click', () => openUserInspector(Number(b.dataset.inspectUser))));
    $$('[data-delete-photo]', main).forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Remove this photo from the user profile?')) return;
      try {
        await api(`/photos/${b.dataset.deletePhoto}`, { method: 'DELETE' });
        toast('Photo removed');
        renderPhotos(main);
      } catch (err) { toast(err.message, 'error'); }
    }));
    $('#photos-prev', main)?.addEventListener('click', () => {
      if (state.photosFilter.page > 1) { state.photosFilter.page--; renderPhotos(main); }
    });
    $('#photos-next', main)?.addEventListener('click', () => {
      if (data.page < data.totalPages) { state.photosFilter.page++; renderPhotos(main); }
    });
  }

  // ==========================================================================
  // VIEW 4: CUPID MATCHMAKER, MATCHES & SWIPES
  // ==========================================================================
  async function renderMatches(main) {
    const [matchesData, swipesData, usersData] = await Promise.all([
      api('/matches'),
      api(`/swipes?filter=${encodeURIComponent(state.swipesFilter)}&limit=60`),
      api('/users?limit=100&sort=name'),
    ]);

    const activeUsers = usersData.users.filter((u) => !u.isBanned);
    const userOptions = activeUsers.map((u) => `<option value="${u.id}">@${esc(u.username)} — ${esc(u.name)} (${esc(u.gender)})</option>`).join('');

    main.innerHTML = `
      <!-- Manual Cupid Matchmaker -->
      <div class="card p-6 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-base font-bold inline-flex items-center gap-2"><span class="text-[#db2777]">${icon('heart', 'w-4 h-4')}</span> <span>Manual Cupid Matchmaker</span></h2>
            <p class="text-xs text-[#7c6d89]">Pair any two active users instantly, trigger live WebSocket match alerts, and optionally send an icebreaker.</p>
          </div>
        </div>
        <form id="form-cupid-match" class="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label class="block text-xs font-semibold mb-1">User A</label>
            <select name="user1Id" required class="input-box text-xs">${userOptions}</select>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">User B</label>
            <select name="user2Id" required class="input-box text-xs">${userOptions}</select>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Optional Icebreaker Message</label>
            <input name="icebreaker" placeholder="Hey! Cupid matched us" class="input-box text-xs">
          </div>
          <button type="submit" class="btn-pink py-2.5 px-5 text-xs inline-flex items-center justify-center gap-1.5">${icon('sparkles', 'w-3.5 h-3.5')} <span>Create Match</span></button>
        </form>
      </div>

      <!-- Active Matches -->
      <div class="card overflow-hidden">
        <div class="px-6 py-4 border-b border-[#f2e6f8] flex items-center justify-between">
          <div>
            <h2 class="text-base font-bold">Active Matches (${matchesData.matches.length})</h2>
            <p class="text-xs text-[#7c6d89]">Inspect transcripts or dissolve pairs</p>
          </div>
        </div>
        <div class="table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Match Pair</th>
                <th>Messages</th>
                <th>Last Activity</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${matchesData.matches.map((m) => `
                <tr>
                  <td>
                    <div class="flex items-center gap-2.5">
                      ${avatarHtml(m.user1.avatar, m.user1.name, 'w-8 h-8')}
                      <button data-inspect-user="${m.user1.id}" class="font-semibold hover:underline cursor-pointer">@${esc(m.user1.username)}</button>
                      <span class="text-[#db2777] inline-flex">${icon('heart', 'w-4 h-4')}</span>
                      ${avatarHtml(m.user2.avatar, m.user2.name, 'w-8 h-8')}
                      <button data-inspect-user="${m.user2.id}" class="font-semibold hover:underline cursor-pointer">@${esc(m.user2.username)}</button>
                    </div>
                  </td>
                  <td>
                    <span class="font-semibold">${m.messageCount}</span>
                    ${m.unreadCount > 0 ? `<span class="badge bg-pink-100 text-pink-700 ml-1">${m.unreadCount} unread</span>` : ''}
                  </td>
                  <td>
                    <div class="text-xs text-[#3f3548] truncate max-w-[260px]">${m.lastMessage ? esc(m.lastMessage.body) : '<span class="italic text-[#8e7f9b]">No messages yet</span>'}</div>
                    <div class="text-[11px] text-[#8e7f9b]">${fmtDate(m.lastMessage?.createdAt || m.createdAt)}</div>
                  </td>
                  <td class="text-right">
                    <div class="flex items-center justify-end gap-2">
                      <button data-open-chat="${m.id}" class="btn-outline-pink px-3 py-1 text-xs">Chat Log</button>
                      <button data-unmatch="${m.id}" class="px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 text-xs font-semibold transition cursor-pointer">Unmatch</button>
                    </div>
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="4" class="text-center py-8 text-xs text-[#7c6d89]">No matches yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Recent Swipes Feed -->
      <div class="card overflow-hidden">
        <div class="px-6 py-4 border-b border-[#f2e6f8] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-base font-bold">Live Swipe Feed</h2>
            <p class="text-xs text-[#7c6d89]">Latest right-swipes and left-passes across the app</p>
          </div>
          <div class="flex gap-2">
            ${[['all', 'All'], ['likes', `${icon('heart', 'w-3.5 h-3.5')} Likes`], ['passes', `${icon('x', 'w-3.5 h-3.5')} Passes`], ['mutual', `${icon('sparkles', 'w-3.5 h-3.5')} Mutual`]].map(([val, lbl]) => `
              <button data-swipe-filter="${val}" class="pill-filter inline-flex items-center gap-1.5 ${state.swipesFilter === val ? 'active' : ''}">${lbl}</button>
            `).join('')}
          </div>
        </div>
        <div class="table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Swiper</th>
                <th>Decision</th>
                <th>Target</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              ${swipesData.swipes.map((s) => `
                <tr>
                  <td class="font-semibold">@${esc(s.swiperUsername)} <span class="text-xs text-[#7c6d89] font-normal">(${esc(s.swiperName)})</span></td>
                  <td>
                    ${s.liked
                      ? `<span class="badge bg-pink-100 text-pink-700">${icon('heart', 'w-3 h-3')} Liked${s.isMutual ? ` &middot; Mutual ${icon('sparkles', 'w-3 h-3')}` : ''}</span>`
                      : `<span class="badge bg-slate-100 text-slate-600">${icon('x', 'w-3 h-3')} Passed</span>`}
                  </td>
                  <td class="font-semibold">@${esc(s.swipeeUsername)} <span class="text-xs text-[#7c6d89] font-normal">(${esc(s.swipeeName)})</span></td>
                  <td class="text-xs text-[#7c6d89]">${fmtDate(s.createdAt)}</td>
                </tr>
              `).join('') || '<tr><td colspan="4" class="text-center py-8 text-xs text-[#7c6d89]">No swipes recorded yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const sel2 = $('#form-cupid-match select[name="user2Id"]', main);
    if (sel2 && sel2.options.length > 1) sel2.selectedIndex = 1;

    $('#form-cupid-match', main).addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const res = await api('/matches', { method: 'POST', body: Object.fromEntries(fd.entries()) });
        toast(res.created ? 'Cupid match created' : 'Match already exists (updated)');
        renderMatches(main);
      } catch (err) { toast(err.message, 'error'); }
    });

    $$('[data-inspect-user]', main).forEach((b) => b.addEventListener('click', () => openUserInspector(Number(b.dataset.inspectUser))));
    $$('[data-open-chat]', main).forEach((b) => b.addEventListener('click', () => openChatTranscript(Number(b.dataset.openChat))));
    $$('[data-unmatch]', main).forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Dissolve this match and delete its chat history?')) return;
      try {
        await api(`/matches/${b.dataset.unmatch}`, { method: 'DELETE' });
        toast('Match dissolved');
        renderMatches(main);
      } catch (err) { toast(err.message, 'error'); }
    }));
    $$('[data-swipe-filter]', main).forEach((b) => b.addEventListener('click', () => {
      state.swipesFilter = b.dataset.swipeFilter;
      renderMatches(main);
    }));
  }

  // ==========================================================================
  // CHAT TRANSCRIPT MODAL
  // ==========================================================================
  async function openChatTranscript(matchId) {
    openModal('modal-chat');
    $('#modal-chat-title').textContent = `Match #${matchId} Transcript`;
    $('#modal-chat-sub').textContent = 'Loading messages...';
    $('#modal-chat-legend').innerHTML = '';
    $('#modal-chat-body').innerHTML = '<div class="py-8 text-center text-xs text-[#7c6d89]">Loading...</div>';

    try {
      const data = await api(`/matches/${matchId}/messages`);
      const u1 = data.match.user1;
      const u2 = data.match.user2;
      const u1Avatar = u1?.photos?.[0]?.url || '';
      const u2Avatar = u2?.photos?.[0]?.url || '';
      const u1Name = u1?.username || `user${u1?.id || '1'}`;
      const u2Name = u2?.username || `user${u2?.id || '2'}`;

      $('#modal-chat-title').innerHTML = `@${esc(u1Name)} ${icon('arrowsH', 'w-4 h-4 mx-1 text-[#c74de6]')} @${esc(u2Name)}`;
      $('#modal-chat-sub').textContent = `Match #${matchId} · ${data.messages.length} message${data.messages.length === 1 ? '' : 's'} · Matched ${fmtDate(data.match.createdAt)}`;

      function renderTranscriptBody() {
        const desc = state.chatSortDesc;
        $('#modal-chat-legend').innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#faf5fc] border border-[#f0e3f7] text-xs">
            <div class="flex flex-wrap items-center gap-3">
              <span class="inline-flex items-center gap-1.5 font-semibold text-[#1e1b24]">
                ${avatarHtml(u1Avatar, u1Name, 'w-5 h-5')}
                <span class="px-2 py-0.5 rounded-full bg-white border border-[#e6d6f0] text-[11px]">Left: @${esc(u1Name)}</span>
              </span>
              <span class="inline-flex items-center gap-1.5 font-semibold text-[#1e1b24]">
                ${avatarHtml(u2Avatar, u2Name, 'w-5 h-5')}
                <span class="px-2 py-0.5 rounded-full next-gradient-bg text-white text-[11px]">Right: @${esc(u2Name)}</span>
              </span>
            </div>
            <button id="btn-chat-sort-toggle" class="btn-outline-pink px-3 py-1 text-[11px] inline-flex items-center gap-1.5">
              ${icon(desc ? 'arrowUp' : 'arrowDown', 'w-3.5 h-3.5')}
              <span>${desc ? 'Newest at top' : 'Oldest at top (Chat order)'}</span>
            </button>
          </div>
        `;

        $('#btn-chat-sort-toggle').addEventListener('click', () => {
          state.chatSortDesc = !state.chatSortDesc;
          renderTranscriptBody();
        });

        const chatBody = $('#modal-chat-body');
        if (!data.messages.length) {
          chatBody.innerHTML = '<div class="py-10 text-center text-xs text-[#7c6d89]">No messages in this match yet.</div>';
          return;
        }

        const ordered = data.messages.map((m, idx) => ({ ...m, seq: idx + 1 }));
        if (desc) ordered.reverse();

        let lastDay = '';
        const chunks = [];

        chunks.push(`
          <div class="flex justify-center">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-[#e8d7f3] text-[11px] font-medium text-[#7c6d89] shadow-sm">
              ${icon(desc ? 'arrowDown' : 'arrowDown', 'w-3 h-3 text-[#c74de6]')}
              <span>${desc ? 'Latest messages first (scrolling down goes older)' : `Matched ${fmtDate(data.match.createdAt)} · Start of conversation`}</span>
            </span>
          </div>
        `);

        for (const m of ordered) {
          const day = fmtDayLabel(m.createdAt);
          if (day && day !== lastDay) {
            lastDay = day;
            chunks.push(`
              <div class="flex items-center gap-3 py-1">
                <div class="flex-1 h-px bg-[#e6d6f0]"></div>
                <span class="text-[10px] font-semibold uppercase tracking-wider text-[#847491] bg-[#f7f1fb] px-2">${esc(day)}</span>
                <div class="flex-1 h-px bg-[#e6d6f0]"></div>
              </div>
            `);
          }

          const isRight = u1 && Number(m.senderId) !== Number(u1.id);
          const senderAvatar = isRight ? u2Avatar : u1Avatar;

          if (isRight) {
            chunks.push(`
              <div class="flex items-end justify-end gap-2 group">
                <button data-del-msg="${m.id}" title="Delete message"
                  class="opacity-70 group-hover:opacity-100 p-1.5 rounded-full bg-white/90 border border-rose-200 text-rose-600 hover:bg-rose-600 hover:text-white transition cursor-pointer flex-shrink-0 mb-4" aria-label="Delete message">
                  ${icon('trash', 'w-3.5 h-3.5')}
                </button>
                <div class="max-w-[78%] flex flex-col items-end">
                  <div class="px-3.5 py-2.5 rounded-2xl rounded-br-sm next-gradient-bg text-white text-sm shadow-sm break-words">
                    ${esc(m.body)}
                  </div>
                  <div class="mt-1 flex items-center gap-1.5 text-[10.5px] text-[#7c6d89]">
                    <span class="font-semibold text-[#a332c7]">#${m.seq}</span>
                    <span>&middot;</span>
                    <span class="font-medium">@${esc(m.senderUsername)}</span>
                    <span>&middot;</span>
                    <span>${esc(fmtExactTime(m.createdAt))}</span>
                    <span class="text-[#a332c7] inline-flex" title="${m.isRead ? 'Read' : 'Sent'}">${icon(m.isRead ? 'checkDouble' : 'check', 'w-3.5 h-3.5')}</span>
                  </div>
                </div>
                ${avatarHtml(senderAvatar, m.senderUsername, 'w-7 h-7 mb-4')}
              </div>
            `);
          } else {
            chunks.push(`
              <div class="flex items-end justify-start gap-2 group">
                ${avatarHtml(senderAvatar, m.senderUsername, 'w-7 h-7 mb-4')}
                <div class="max-w-[78%] flex flex-col items-start">
                  <div class="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-white border border-[#e6d6f0] text-[#1e1b24] text-sm shadow-sm break-words">
                    ${esc(m.body)}
                  </div>
                  <div class="mt-1 flex items-center gap-1.5 text-[10.5px] text-[#7c6d89]">
                    <span class="font-semibold text-[#a332c7]">#${m.seq}</span>
                    <span>&middot;</span>
                    <span class="font-medium">@${esc(m.senderUsername)}</span>
                    <span>&middot;</span>
                    <span>${esc(fmtExactTime(m.createdAt))}</span>
                    <span class="text-[#a332c7] inline-flex" title="${m.isRead ? 'Read' : 'Sent'}">${icon(m.isRead ? 'checkDouble' : 'check', 'w-3.5 h-3.5')}</span>
                  </div>
                </div>
                <button data-del-msg="${m.id}" title="Delete message"
                  class="opacity-70 group-hover:opacity-100 p-1.5 rounded-full bg-white/90 border border-rose-200 text-rose-600 hover:bg-rose-600 hover:text-white transition cursor-pointer flex-shrink-0 mb-4" aria-label="Delete message">
                  ${icon('trash', 'w-3.5 h-3.5')}
                </button>
              </div>
            `);
          }
        }

        chunks.push(`
          <div class="flex justify-center pt-1">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-[#e8d7f3] text-[11px] font-medium text-[#7c6d89]">
              ${icon(desc ? 'clock' : 'checkCircle', 'w-3 h-3 text-[#c74de6]')}
              <span>${desc ? `Start of conversation · Matched ${fmtDate(data.match.createdAt)}` : 'Latest message'}</span>
            </span>
          </div>
        `);

        chatBody.innerHTML = chunks.join('');
        chatBody.scrollTop = desc ? 0 : chatBody.scrollHeight;

        $$('[data-del-msg]', chatBody).forEach((b) => b.addEventListener('click', async () => {
          if (!confirm('Delete this message?')) return;
          try {
            await api(`/messages/${b.dataset.delMsg}`, { method: 'DELETE' });
            toast('Message deleted');
            openChatTranscript(matchId);
            if (state.view === 'messages' || state.view === 'matches') renderCurrentView();
          } catch (err) { toast(err.message, 'error'); }
        }));
      }

      renderTranscriptBody();
    } catch (err) {
      $('#modal-chat-body').innerHTML = `<div class="py-8 text-center text-xs text-rose-600">${esc(err.message)}</div>`;
    }
  }

  // ==========================================================================
  // VIEW 5: CHAT MODERATION
  // ==========================================================================
  async function renderMessages(main) {
    const qs = new URLSearchParams({ q: state.messagesQuery, limit: '80' });
    const data = await api(`/messages?${qs.toString()}`);
    const list = state.messagesSortDesc ? data.messages : [...data.messages].reverse();

    main.innerHTML = `
      <div class="card p-5 flex flex-wrap items-center justify-between gap-3">
        <form id="msg-search-form" class="flex flex-1 min-w-[240px] gap-2">
          <input id="msg-search-input" type="search" value="${esc(state.messagesQuery)}" placeholder="Search message text or @username..." class="input-box">
          <button type="submit" class="btn-pink px-5 py-2 text-xs">Search</button>
        </form>
        <div class="flex items-center gap-2.5">
          <button id="btn-msg-sort-toggle" class="btn-outline-pink px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5">
            ${icon(state.messagesSortDesc ? 'arrowDown' : 'arrowUp', 'w-3.5 h-3.5')}
            <span>${state.messagesSortDesc ? 'Order: Newest at top' : 'Order: Oldest at top'}</span>
          </button>
          <span class="text-xs font-medium text-[#7c6d89]">${list.length} messages</span>
        </div>
      </div>

      <div class="card overflow-hidden">
        <div class="table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th><span class="inline-flex items-center gap-1">From ${icon('arrowRight', 'w-3 h-3')} To</span></th>
                <th>Message</th>
                <th>Status &amp; Time</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${list.map((m) => `
                <tr>
                  <td class="whitespace-nowrap">
                    <span class="font-semibold text-[#a332c7]">@${esc(m.senderUsername)}</span>
                    <span class="text-[#8e7f9b] mx-1 inline-flex">${icon('arrowRight', 'w-3.5 h-3.5')}</span>
                    <span class="font-semibold">@${esc(m.receiverUsername)}</span>
                    <div class="text-[11px] text-[#7c6d89]">Match #${m.matchId} &middot; Msg #${m.id}</div>
                  </td>
                  <td class="max-w-md break-words text-sm">${esc(m.body)}</td>
                  <td class="whitespace-nowrap">
                    <div class="text-xs font-semibold inline-flex items-center gap-1">${icon(m.isRead ? 'checkDouble' : 'check', 'w-3.5 h-3.5 text-[#a332c7]')} ${m.isRead ? 'Read' : 'Unread'}</div>
                    <div class="text-[11px] text-[#7c6d89]">${fmtDateWithSec(m.createdAt)}</div>
                  </td>
                  <td class="text-right whitespace-nowrap">
                    <div class="flex items-center justify-end gap-2">
                      <button data-open-chat="${m.matchId}" class="btn-outline-pink px-3 py-1 text-xs">Thread</button>
                      <button data-del-msg="${m.id}" class="px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 text-xs font-semibold cursor-pointer">Delete</button>
                    </div>
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="4" class="text-center py-8 text-xs text-[#7c6d89]">No messages found.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    $('#msg-search-form', main).addEventListener('submit', (e) => {
      e.preventDefault();
      state.messagesQuery = $('#msg-search-input', main).value.trim();
      renderMessages(main);
    });
    $('#btn-msg-sort-toggle', main).addEventListener('click', () => {
      state.messagesSortDesc = !state.messagesSortDesc;
      renderMessages(main);
    });
    $$('[data-open-chat]', main).forEach((b) => b.addEventListener('click', () => openChatTranscript(Number(b.dataset.openChat))));
    $$('[data-del-msg]', main).forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Delete this chat message?')) return;
      try {
        await api(`/messages/${b.dataset.delMsg}`, { method: 'DELETE' });
        toast('Message deleted');
        renderMessages(main);
      } catch (err) { toast(err.message, 'error'); }
    }));
  }

  // ==========================================================================
  // VIEW 6: INTERESTS & VIBES CATALOG
  // ==========================================================================
  async function renderInterests(main) {
    const data = await api('/interests');

    main.innerHTML = `
      <div class="card p-6 space-y-4">
        <div>
          <h2 class="text-base font-bold">Add Interest Tag</h2>
          <p class="text-xs text-[#7c6d89]">Create new interests or rename/merge existing tags across all dating profiles.</p>
        </div>
        <form id="form-add-interest" class="flex flex-wrap gap-2">
          <input name="name" required placeholder="e.g. matcha, indie music, padel..." class="input-box flex-1 min-w-[220px]">
          <button type="submit" class="btn-pink px-6 py-2.5 text-xs">+ Add Interest</button>
        </form>
      </div>

      <div class="card overflow-hidden">
        <div class="px-6 py-4 border-b border-[#f2e6f8]">
          <h2 class="text-base font-bold">All Interests (${data.interests.length})</h2>
        </div>
        <div class="table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Interest Tag</th>
                <th>Users Subscribed</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${data.interests.map((i) => `
                <tr>
                  <td><span class="px-3 py-1 rounded-full bg-[#fdeeff] text-[#a332c7] text-xs font-semibold">#${esc(i.name)}</span></td>
                  <td class="font-semibold">${i.userCount}</td>
                  <td class="text-right">
                    <div class="flex items-center justify-end gap-2">
                      <button data-rename-int="${i.id}" data-old-name="${esc(i.name)}" class="btn-outline-pink px-3 py-1 text-xs">Rename / Merge</button>
                      <button data-del-int="${i.id}" data-old-name="${esc(i.name)}" class="px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 text-xs font-semibold cursor-pointer">Delete</button>
                    </div>
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="3" class="text-center py-8 text-xs text-[#7c6d89]">No interests yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    $('#form-add-interest', main).addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = new FormData(e.target).get('name');
      try {
        await api('/interests', { method: 'POST', body: { name } });
        toast('Interest added');
        renderInterests(main);
      } catch (err) { toast(err.message, 'error'); }
    });

    $$('[data-rename-int]', main).forEach((b) => b.addEventListener('click', async () => {
      const next = prompt(`Rename or merge "#${b.dataset.oldName}" into:`, b.dataset.oldName);
      if (!next || next.trim() === b.dataset.oldName) return;
      try {
        const res = await api(`/interests/${b.dataset.renameInt}`, { method: 'PUT', body: { name: next } });
        toast(res.merged ? `Merged into #${res.name}` : `Renamed to #${res.name}`);
        renderInterests(main);
      } catch (err) { toast(err.message, 'error'); }
    }));

    $$('[data-del-int]', main).forEach((b) => b.addEventListener('click', async () => {
      if (!confirm(`Delete interest "#${b.dataset.oldName}" from all users?`)) return;
      try {
        await api(`/interests/${b.dataset.delInt}`, { method: 'DELETE' });
        toast('Interest deleted');
        renderInterests(main);
      } catch (err) { toast(err.message, 'error'); }
    }));
  }

  // ==========================================================================
  // VIEW 7: SAFETY REPORTS & AUDIT LOGS
  // ==========================================================================
  async function renderReports(main) {
    const [reportsData, logsData, usersData] = await Promise.all([
      api(`/reports?status=${encodeURIComponent(state.reportsStatus)}`),
      api('/logs'),
      api('/users?limit=100&sort=name'),
    ]);

    state.userCache = usersData.users;

    main.innerHTML = `
      <div class="card p-5 flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap gap-2">
          ${[['all', 'All Reports'], ['pending', `${icon('clock', 'w-3.5 h-3.5')} Pending`], ['resolved', `${icon('checkCircle', 'w-3.5 h-3.5')} Resolved`], ['dismissed', 'Dismissed']].map(([val, lbl]) => `
            <button data-report-status="${val}" class="pill-filter inline-flex items-center gap-1.5 ${state.reportsStatus === val ? 'active' : ''}">${lbl}</button>
          `).join('')}
        </div>
        <button id="btn-open-report-create" class="btn-pink px-4 py-2 text-xs">+ Log Safety Incident</button>
      </div>

      <div class="card overflow-hidden">
        <div class="px-6 py-4 border-b border-[#f2e6f8]">
          <h2 class="text-base font-bold">Trust &amp; Safety Queue (${reportsData.reports.length})</h2>
        </div>
        <div class="table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Reported User</th>
                <th>Reporter</th>
                <th>Reason &amp; Details</th>
                <th>Status</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${reportsData.reports.map((r) => `
                <tr>
                  <td>
                    <div class="flex items-center gap-2.5">
                      ${avatarHtml(r.reported.avatar, r.reported.name, 'w-8 h-8')}
                      <div>
                        <button data-inspect-user="${r.reported.id}" class="font-semibold hover:underline cursor-pointer">@${esc(r.reported.username)}</button>
                        ${r.reported.isBanned ? ' <span class="badge bg-rose-100 text-rose-700">Banned</span>' : ''}
                        <div class="text-[11px] text-[#7c6d89]">${esc(r.reported.name)}</div>
                      </div>
                    </div>
                  </td>
                  <td class="text-xs">${r.reporter ? `@${esc(r.reporter.username)}` : '<span class="text-[#8e7f9b]">Admin Staff</span>'}</td>
                  <td class="max-w-sm">
                    <div class="flex flex-wrap items-center gap-1.5 mb-1">
                      ${r.targetType === 'message'
                        ? `<span class="badge bg-purple-100 text-purple-700">${icon('message', 'w-3 h-3')} Message Report</span>`
                        : `<span class="badge bg-[#fdeeff] text-[#a332c7]">${icon('users', 'w-3 h-3')} Account Report</span>`}
                      <span class="text-xs font-bold">${esc(r.reason)}</span>
                    </div>
                    ${(r.targetType === 'message' || r.messageExcerpt) ? `
                      <div class="bg-[#faf5fc] border-l-2 border-[#d946ef] px-2.5 py-1.5 rounded-r-lg text-xs text-[#1e1b24] mt-1 break-words">
                        <div class="text-[10px] font-semibold uppercase tracking-wider text-[#847491] mb-0.5">
                          Message #${r.messageId || '—'} &middot; ${r.messageExists ? 'Live' : 'Deleted'}
                        </div>
                        "${esc(r.messageExcerpt || '')}"
                      </div>
                    ` : ''}
                    ${r.details ? `<div class="text-xs text-[#6b5a75] break-words mt-1">${esc(r.details)}</div>` : ''}
                    ${r.adminNote ? `<div class="text-[11px] text-[#9e29c5] mt-1">Note: ${esc(r.adminNote)}</div>` : ''}
                  </td>
                  <td>
                    <span class="badge ${r.status === 'pending' ? 'bg-amber-100 text-amber-800' : r.status === 'resolved' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}">${esc(r.status)}</span>
                    <div class="text-[11px] text-[#8e7f9b] mt-0.5">${fmtDate(r.createdAt)}</div>
                  </td>
                  <td class="text-right whitespace-nowrap">
                    <div class="flex items-center justify-end gap-1.5 flex-wrap">
                      ${r.matchId ? `<button data-open-chat="${r.matchId}" class="btn-outline-pink px-3 py-1 text-xs">Chat Log</button>` : ''}
                      ${r.status === 'pending' ? `
                        ${r.targetType === 'message' && r.messageExists ? `<button data-resolve-del-msg="${r.id}" class="px-3 py-1 rounded-full bg-[#a332c7] text-white text-xs font-semibold cursor-pointer">Delete Msg &amp; Resolve</button>` : ''}
                        <button data-resolve-ban="${r.id}" class="px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-semibold cursor-pointer">Resolve &amp; Ban</button>
                        <button data-resolve-ok="${r.id}" class="px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer">Resolve</button>
                        <button data-dismiss="${r.id}" class="btn-outline-pink px-3 py-1 text-xs">Dismiss</button>
                      ` : `<button data-reopen="${r.id}" class="btn-outline-pink px-3 py-1 text-xs">Reopen</button>`}
                    </div>
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="5" class="text-center py-8 text-xs text-[#7c6d89]">No safety reports in this queue.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Audit Log -->
      <div class="card overflow-hidden">
        <div class="px-6 py-4 border-b border-[#f2e6f8]">
          <h2 class="text-base font-bold">Admin Audit Trail</h2>
          <p class="text-xs text-[#7c6d89]">Latest 150 staff moderation &amp; system actions</p>
        </div>
        <div class="table-wrap max-h-[420px] overflow-y-auto">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Admin</th>
                <th>Action</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              ${logsData.logs.map((l) => `
                <tr>
                  <td class="text-xs text-[#7c6d89] whitespace-nowrap">${fmtDate(l.createdAt)}</td>
                  <td class="text-xs font-semibold">${esc(l.adminName)}</td>
                  <td><span class="badge bg-[#fdeeff] text-[#a332c7]">${esc(l.action)}</span></td>
                  <td class="text-xs text-[#2d2436]">${esc(l.details)}</td>
                </tr>
              `).join('') || '<tr><td colspan="4" class="text-center py-8 text-xs text-[#7c6d89]">No audit logs yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    $$('[data-report-status]', main).forEach((b) => b.addEventListener('click', () => {
      state.reportsStatus = b.dataset.reportStatus;
      renderReports(main);
    }));
    $$('[data-open-chat]', main).forEach((b) => b.addEventListener('click', () => openChatTranscript(Number(b.dataset.openChat))));
    $$('[data-inspect-user]', main).forEach((b) => b.addEventListener('click', () => openUserInspector(Number(b.dataset.inspectUser))));
    $('#btn-open-report-create', main).addEventListener('click', () => {
      $('#report-target-select').innerHTML = state.userCache.map((u) => `<option value="${u.id}">@${esc(u.username)} — ${esc(u.name)}</option>`).join('');
      openModal('modal-report-create');
    });

    const handleReportUpdate = async (id, status, banUser = false, deleteMessage = false) => {
      const note = banUser
        ? prompt('Ban / resolution note:', 'Suspended due to safety report')
        : deleteMessage
          ? prompt('Resolution note (message will be deleted):', 'Removed offending message')
          : prompt('Admin resolution note (optional):', '');
      if (note === null) return;
      try {
        await api(`/reports/${id}`, { method: 'PUT', body: { status, adminNote: note, banUser, deleteMessage } });
        toast(banUser ? 'Report resolved & user banned' : deleteMessage ? 'Message deleted & report resolved' : `Report marked ${status}`);
        await refreshHeaderMetrics();
        renderReports(main);
      } catch (err) { toast(err.message, 'error'); }
    };

    $$('[data-resolve-del-msg]', main).forEach((b) => b.addEventListener('click', () => handleReportUpdate(b.dataset.resolveDelMsg, 'resolved', false, true)));
    $$('[data-resolve-ban]', main).forEach((b) => b.addEventListener('click', () => handleReportUpdate(b.dataset.resolveBan, 'resolved', true, false)));
    $$('[data-resolve-ok]', main).forEach((b) => b.addEventListener('click', () => handleReportUpdate(b.dataset.resolveOk, 'resolved', false, false)));
    $$('[data-dismiss]', main).forEach((b) => b.addEventListener('click', () => handleReportUpdate(b.dataset.dismiss, 'dismissed', false, false)));
    $$('[data-reopen]', main).forEach((b) => b.addEventListener('click', async () => {
      try {
        await api(`/reports/${b.dataset.reopen}`, { method: 'PUT', body: { status: 'pending', adminNote: 'Reopened' } });
        toast('Report reopened');
        await refreshHeaderMetrics();
        renderReports(main);
      } catch (err) { toast(err.message, 'error'); }
    }));
  }

  // ==========================================================================
  // VIEW 8: ADMIN SETTINGS
  // ==========================================================================
  async function renderSettings(main) {
    let adminsHtml = '';
    if (state.admin.role === 'superadmin') {
      const data = await api('/admins');
      adminsHtml = `
        <div class="card p-6 space-y-5">
          <div>
            <h2 class="text-base font-bold">Staff &amp; Moderator Accounts</h2>
            <p class="text-xs text-[#7c6d89]">Superadmins can provision or revoke admin dashboard access.</p>
          </div>

          <form id="form-create-admin" class="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label class="block text-xs font-semibold mb-1">Username</label>
              <input name="username" required placeholder="mod_sara" class="input-box text-xs">
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">Password</label>
              <input name="password" type="password" required minlength="6" placeholder="Min 6 chars" class="input-box text-xs">
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">Role</label>
              <select name="role" class="input-box text-xs">
                <option value="moderator">Moderator</option>
                <option value="superadmin">Superadmin</option>
              </select>
            </div>
            <button type="submit" class="btn-pink py-2.5 px-5 text-xs">+ Add Staff</button>
          </form>

          <div class="table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Role</th>
                  <th>Last Login</th>
                  <th>Created</th>
                  <th class="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                ${data.admins.map((a) => `
                  <tr>
                    <td class="font-semibold">${esc(a.username)} ${a.id === state.admin.id ? '<span class="badge bg-[#fdeeff] text-[#a332c7] ml-1">You</span>' : ''}</td>
                    <td><span class="badge ${a.role === 'superadmin' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-700'}">${esc(a.role)}</span></td>
                    <td class="text-xs text-[#7c6d89]">${fmtDate(a.lastLoginAt)}</td>
                    <td class="text-xs text-[#7c6d89]">${fmtDate(a.createdAt)}</td>
                    <td class="text-right">
                      ${a.id !== state.admin.id
                        ? `<button data-del-admin="${a.id}" class="px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 text-xs font-semibold cursor-pointer">Remove</button>`
                        : '<span class="text-xs text-[#9c8ea9]">Active</span>'}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    main.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="card p-6 space-y-4">
          <div>
            <h2 class="text-base font-bold">Change Your Admin Password</h2>
            <p class="text-xs text-[#7c6d89]">Signed in as <strong>${esc(state.admin.username)}</strong> (${esc(state.admin.role)})</p>
          </div>
          <form id="form-change-pwd" class="space-y-3">
            <div>
              <label class="block text-xs font-semibold mb-1">Current Password</label>
              <input name="currentPassword" type="password" required class="input-box text-xs">
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">New Password (min 6 chars)</label>
              <input name="newPassword" type="password" required minlength="6" class="input-box text-xs">
            </div>
            <button type="submit" class="btn-pink px-6 py-2.5 text-xs">Update Password</button>
          </form>
        </div>

        <div class="card p-6 space-y-4 flex flex-col justify-between">
          <div class="space-y-2">
            <h2 class="text-base font-bold">Platform Quick Links</h2>
            <p class="text-xs text-[#7c6d89]">Access the user-facing dating app or sign out of the staff console.</p>
          </div>
          <div class="flex flex-wrap gap-3">
            <a href="/" target="_blank" rel="noopener" class="btn-outline-pink px-5 py-2.5 text-xs inline-flex items-center gap-1.5"><span>Open next.cmryhazelnut.net</span> ${icon('external', 'w-3.5 h-3.5')}</a>
            <button id="settings-logout" class="px-5 py-2.5 rounded-full bg-rose-600 text-white text-xs font-semibold cursor-pointer">Sign Out</button>
          </div>
        </div>
      </div>
      ${adminsHtml}
    `;

    $('#form-change-pwd', main).addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await api('/settings/password', { method: 'PUT', body: Object.fromEntries(fd.entries()) });
        toast('Password updated successfully');
        e.target.reset();
      } catch (err) { toast(err.message, 'error'); }
    });

    $('#settings-logout', main).addEventListener('click', doLogout);

    $('#form-create-admin', main)?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await api('/admins', { method: 'POST', body: Object.fromEntries(fd.entries()) });
        toast('Staff account created');
        renderSettings(main);
      } catch (err) { toast(err.message, 'error'); }
    });

    $$('[data-del-admin]', main).forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Remove this admin account?')) return;
      try {
        await api(`/admins/${b.dataset.delAdmin}`, { method: 'DELETE' });
        toast('Admin account removed');
        renderSettings(main);
      } catch (err) { toast(err.message, 'error'); }
    }));
  }

  // ==========================================================================
  // GLOBAL EVENT WIRING & BOOTSTRAP
  // ==========================================================================
  async function doLogout() {
    await api('/auth/logout', { method: 'POST', body: {} }).catch(() => {});
    state.admin = null;
    showLogin();
  }

  function bindGlobalEvents() {
    $('#form-admin-login').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = $('#admin-login-error');
      errBox.classList.add('hidden');
      const username = $('#admin-login-username').value.trim();
      const password = $('#admin-login-password').value;
      try {
        const res = await api('/auth/login', { method: 'POST', body: { username, password } });
        state.admin = res.admin;
        showShell();
        setView('overview');
        toast(`Welcome back, ${res.admin.username}`);
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      }
    });

    $$('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });

    $('#btn-open-sidebar').addEventListener('click', () => toggleSidebar(true));
    $('#btn-close-sidebar').addEventListener('click', () => toggleSidebar(false));
    $('#mobile-sidebar-backdrop').addEventListener('click', () => toggleSidebar(false));
    $('#btn-admin-logout').addEventListener('click', doLogout);
    $('#btn-refresh-view').addEventListener('click', () => renderCurrentView());

    $$('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    $$('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) bd.classList.add('hidden');
      });
    });

    $('#form-create-user').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = Object.fromEntries(fd.entries());
      payload.isVerified = fd.get('isVerified') === 'on';
      payload.isBoosted = fd.get('isBoosted') === 'on';
      try {
        const res = await api('/users', { method: 'POST', body: payload });
        toast(`Created profile @${res.user.username}`);
        e.target.reset();
        closeModal('modal-create-user');
        if (state.view === 'users' || state.view === 'overview') renderCurrentView();
      } catch (err) { toast(err.message, 'error'); }
    });

    $('#form-report-create').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await api('/reports', { method: 'POST', body: Object.fromEntries(fd.entries()) });
        toast('Safety incident logged');
        e.target.reset();
        closeModal('modal-report-create');
        await refreshHeaderMetrics();
        if (state.view === 'reports') renderCurrentView();
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  async function init() {
    bindGlobalEvents();
    try {
      const res = await api('/auth/me');
      state.admin = res.admin;
      showShell();
      setView('overview');
    } catch {
      showLogin();
    }
  }

  init();
})();


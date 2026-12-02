// Next · Kampus Match — Frontend Application

(function () {
  'use strict';

  const CORE_TYPES = [
    'Manly',
    'Girly',
    'Feminist',
    'Musician',
    'Funny',
    'Perfectionist',
    'Lover',
    'Athlete',
  ];

  const DEFAULT_TAGS = [
    'Music', 'Meme', 'Sports',
    'Gaming', 'Anime', 'K-Pop', 'Movies', 'Drama Korea', 'Reading', 'Writing',
    'Traveling', 'Hiking', 'Camping', 'Beach', 'Coffee', 'Foodie', 'Cooking', 'Thrifting',
    'Photography', 'Art', 'Drawing', 'Fashion', 'Skincare',
    'Fitness', 'Gym', 'Running', 'Cycling', 'Swimming', 'Futsal', 'Football', 'Basketball', 'Badminton',
    'Singing', 'Guitar', 'Dancing', 'Karaoke', 'Podcast',
    'Tech', 'Coding', 'Board Games', 'Volunteering', 'Pets', 'Cats', 'Dogs', 'Nongkrong',
  ];

  // Kota-kota di seluruh Indonesia (urut dari barat ke timur)
  const REGIONS_RAW = [
    // Sumatera
    'Banda Aceh', 'Lhokseumawe', 'Medan', 'Pematangsiantar', 'Binjai', 'Padang', 'Bukittinggi',
    'Pekanbaru', 'Dumai', 'Batam', 'Tanjungpinang', 'Jambi', 'Palembang', 'Pangkalpinang',
    'Bengkulu', 'Bandar Lampung',
    // Jawa
    'Jakarta', 'Depok', 'Bogor', 'Bekasi', 'Tangerang', 'Tangerang Selatan', 'Serang', 'Cilegon',
    'Bandung', 'Cimahi', 'Cirebon', 'Sukabumi', 'Tasikmalaya',
    'Semarang', 'Solo', 'Salatiga', 'Magelang', 'Purwokerto', 'Tegal', 'Pekalongan',
    'Yogyakarta',
    'Surabaya', 'Sidoarjo', 'Malang', 'Kediri', 'Jember', 'Madiun', 'Banyuwangi',
    // Bali & Nusa Tenggara
    'Denpasar', 'Singaraja', 'Mataram', 'Kupang',
    // Kalimantan
    'Pontianak', 'Palangka Raya', 'Banjarmasin', 'Balikpapan', 'Samarinda', 'Tarakan',
    // Sulawesi
    'Manado', 'Gorontalo', 'Palu', 'Mamuju', 'Makassar', 'Parepare', 'Kendari',
    // Maluku
    'Ambon', 'Ternate',
    // Papua
    'Jayapura', 'Manokwari', 'Sorong', 'Merauke', 'Timika', 'Wamena',
    'Lainnya',
  ];

  // Urut abjad (A-Z); "Lainnya" selalu paling bawah
  const REGIONS = [
    ...REGIONS_RAW.filter((r) => r !== 'Lainnya').sort((x, y) => x.localeCompare(y, 'id')),
    'Lainnya',
  ];

  // Cocokkan nilai region tersimpan ke opsi dropdown (case-insensitive)
  function regionToProvince(v) {
    const s = String(v || '').trim().toLowerCase();
    if (!s) return '';
    return REGIONS.find((r) => r.toLowerCase() === s) || '';
  }

  const AVATAR_DATA_URI =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
        '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0%" stop-color="#ff8cf9"/><stop offset="100%" stop-color="#cf5dff"/></linearGradient></defs>' +
        '<rect width="120" height="120" rx="60" fill="url(#g)"/>' +
        '<circle cx="60" cy="44" r="19" fill="#ffffff"/>' +
        '<path d="M26 102c5-20 19-30 34-30s29 10 34 30z" fill="#ffffff"/>' +
      '</svg>'
    );

  // --- STATE ---
  let currentUser = null;
  let socket = null;
  let currentScreen = 'login';
  let deferredInstallPrompt = null;

  let activeFilter = { type: '', interest: '', q: '', label: '' };
  let activeRegion = (() => { try { return localStorage.getItem('next_region') || ''; } catch { return ''; } })();
  let captchaCode = '';
  let onbGender = '';
  let deckProfiles = [];
  let currentCardIndex = 0;
  let currentPhotoIndex = 0;
  let activeCardEl = null;

  let matchesList = [];
  let activeMatch = null;
  let typingTimeout = null;
  let popularInterests = [];

  let detailProfilePhotos = [];
  let detailPhotoIdx = 0;
  let pendingMatch = null;
  let reportContext = null;
  let selectedReportReason = '';

  const REPORT_ACCOUNT_REASONS = [
    'Fake profile or catfishing',
    'Inappropriate photos or bio',
    'Harassment or abusive behavior',
    'Spam or scam account',
    'Underage user',
    'Other safety concern',
  ];

  const REPORT_MESSAGE_REASONS = [
    'Harassment or bullying',
    'Explicit or unwanted content',
    'Spam, scam, or suspicious link',
    'Threats or hate speech',
    'Off-platform solicitation',
    'Other safety concern',
  ];

  const FLAG_SVG = '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4"/><path d="M5 4h11l-2 4.5L16 13H5"/></svg>';

  const el = {};

  function initElements() {
    el.screens = {
      login: document.getElementById('screen-login'),
      register: document.getElementById('screen-register'),
      onboarding: document.getElementById('screen-onboarding'),
      'for-you': document.getElementById('screen-for-you'),
      search: document.getElementById('screen-search'),
      'what-type': document.getElementById('screen-what-type'),
      profile: document.getElementById('screen-profile'),
      'chat-list': document.getElementById('screen-chat-list'),
      'chat-thread': document.getElementById('screen-chat-thread'),
    };

    el.bottomNavWrap = document.getElementById('bottom-nav-wrap');
    el.desktopSidebar = document.getElementById('desktop-sidebar');
    el.desktopChatEmpty = document.getElementById('desktop-chat-empty');
    el.btnSidebarBrand = document.getElementById('btn-sidebar-brand');
    el.btnSidebarProfile = document.getElementById('btn-sidebar-profile');
    el.btnSidebarLogout = document.getElementById('btn-sidebar-logout');
    el.sidebarUserAvatar = document.getElementById('sidebar-user-avatar');
    el.sidebarUserName = document.getElementById('sidebar-user-name');
    el.sidebarUserHandle = document.getElementById('sidebar-user-handle');
    el.navTabBtns = document.querySelectorAll('.nav-tab-btn');
    el.navUnreadDot = document.getElementById('nav-unread-dot');
    el.navUnreadDots = document.querySelectorAll('.nav-unread-dot');
    el.btnDesktopPass = document.getElementById('btn-desktop-pass');
    el.btnDesktopInfo = document.getElementById('btn-desktop-info');
    el.btnDesktopReport = document.getElementById('btn-desktop-report');
    el.btnDesktopLike = document.getElementById('btn-desktop-like');

    // Login
    el.formLogin = document.getElementById('form-login');
    el.loginUsername = document.getElementById('login-username');
    el.loginPassword = document.getElementById('login-password');
    el.loginPhone = document.getElementById('login-phone');
    el.loginCaptcha = document.getElementById('login-captcha');
    el.captchaCanvas = document.getElementById('captcha-canvas');
    el.btnCaptchaRefresh = document.getElementById('btn-captcha-refresh');
    el.loginError = document.getElementById('login-error');
    el.btnGotoRegister = document.getElementById('btn-goto-register');
    el.installBtns = document.querySelectorAll('.btn-install-pwa');

    // Register
    el.btnBackLogin = document.getElementById('btn-back-login');
    el.formRegister = document.getElementById('form-register');
    el.regUsername = document.getElementById('reg-username');
    el.regPassword = document.getElementById('reg-password');
    el.regPhone = document.getElementById('reg-phone');
    el.regEmail = document.getElementById('reg-email');
    el.regBirthday = document.getElementById('reg-birthday');
    el.regError = document.getElementById('reg-error');
    el.btnOauthGoogle = document.getElementById('btn-oauth-google');
    el.btnOauthFacebook = document.getElementById('btn-oauth-facebook');

    // Onboarding (edit profil wajib)
    el.formOnboarding = document.getElementById('form-onboarding');
    el.onbAvatarBox = document.getElementById('onb-avatar-box');
    el.onbAvatarImg = document.getElementById('onb-avatar-img');
    el.onbAvatarPlaceholder = document.getElementById('onb-avatar-placeholder');
    el.onbAvatarInput = document.getElementById('onb-avatar-input');
    el.onbUsername = document.getElementById('onb-username');
    el.onbGenderBtns = document.querySelectorAll('#form-onboarding .gender-btn');
    el.onbGenderHint = document.getElementById('onb-gender-hint');
    el.onbRegion = document.getElementById('onb-region');
    el.onbBio = document.getElementById('onb-bio');
    el.onbError = document.getElementById('onb-error');
    el.btnOnbLogout = document.getElementById('btn-onb-logout');

    // For You
    el.btnForyouLogo = document.getElementById('btn-foryou-logo');
    el.btnForyouSearch = document.getElementById('btn-foryou-search');
    el.activeFilterChip = document.getElementById('active-filter-chip');
    el.activeFilterLabel = document.getElementById('active-filter-label');
    el.filterRegionChips = document.getElementById('filter-region-chips');
    el.btnApplyFilter = document.getElementById('btn-apply-filter');
    el.cardDeck = document.getElementById('card-deck');
    el.deckEmpty = document.getElementById('deck-empty');
    el.emptyUserAvatar = document.getElementById('empty-user-avatar');
    el.btnDeckRewind = document.getElementById('btn-deck-rewind');
    el.btnDeckReset = document.getElementById('btn-deck-reset');

    // Search / What's Your Type
    el.typeSearchInput = document.getElementById('type-search-input');
    el.btnRunSearch = document.getElementById('btn-run-search');
    el.whatsYourTypeList = document.getElementById('whats-your-type-list');
    el.searchInterestsSection = document.getElementById('search-interests-section');
    el.searchInterestsList = document.getElementById('search-interests-list');

    // What Type You Are
    el.whattypeSearchInput = document.getElementById('whattype-search-input');
    el.fannedCardsStage = document.getElementById('fanned-cards-stage');
    el.fannedImgs = [
      document.getElementById('fanned-img-1'),
      document.getElementById('fanned-img-2'),
      document.getElementById('fanned-img-3'),
    ];
    el.fannedUploadIcon = document.getElementById('fanned-upload-icon');
    el.whattypePillsWrap = document.getElementById('whattype-pills-wrap');
    el.btnOpenAddInterest = document.getElementById('btn-open-add-interest');
    el.btnWhattypeNext = document.getElementById('btn-whattype-next');

    // Profile
    el.profileSearchInput = document.getElementById('profile-search-input');
    el.btnLogout = document.getElementById('btn-logout');
    el.profileAvatarBox = document.getElementById('profile-avatar-box');
    el.profileAvatarImg = document.getElementById('profile-avatar-img');
    el.profileAvatarPlaceholder = document.getElementById('profile-avatar-placeholder');
    el.profileAvatarInput = document.getElementById('profile-avatar-input');
    el.profUsername = document.getElementById('prof-username');
    el.profBirthday = document.getElementById('prof-birthday');
    el.profPhone = document.getElementById('prof-phone');
    el.profName = document.getElementById('prof-name');
    el.profJob = document.getElementById('prof-job');
    el.profLocation = document.getElementById('prof-location');
    el.profRegion = document.getElementById('prof-region');
    el.profBio = document.getElementById('prof-bio');
    el.profUserType = document.getElementById('prof-user-type');
    el.profGender = document.getElementById('prof-gender');
    el.btnSaveProfile = document.getElementById('btn-save-profile');
    el.profilePhotoGrid = document.getElementById('profile-photo-grid');
    el.profileMultiPhotoInput = document.getElementById('profile-multi-photo-input');

    // Chat List & Thread
    el.chatSearchInput = document.getElementById('chat-search-input');
    el.newMatchHighlightWrap = document.getElementById('new-match-highlight-wrap');
    el.newMatchHighlightRow = document.getElementById('new-match-highlight-row');
    el.newMatchAvatar = document.getElementById('new-match-avatar');
    el.newMatchTitle = document.getElementById('new-match-title');
    el.chatConversationsList = document.getElementById('chat-conversations-list');

    el.btnChatBack = document.getElementById('btn-chat-back');
    el.btnChatProfile = document.getElementById('btn-chat-profile');
    el.chatThreadAvatar = document.getElementById('chat-thread-avatar');
    el.chatThreadName = document.getElementById('chat-thread-name');
    el.chatThreadHandle = document.getElementById('chat-thread-handle');
    el.btnChatReport = document.getElementById('btn-chat-report');
    el.btnChatUnmatch = document.getElementById('btn-chat-unmatch');
    el.chatSharedBanner = document.getElementById('chat-shared-banner');
    el.chatSharedChips = document.getElementById('chat-shared-chips');
    el.chatMessagesBox = document.getElementById('chat-messages-box');
    el.chatTypingRow = document.getElementById('chat-typing-row');
    el.chatTypingText = document.getElementById('chat-typing-text');
    el.formChatSend = document.getElementById('form-chat-send');
    el.chatMessageInput = document.getElementById('chat-message-input');

    // Modals
    el.modalAddInterest = document.getElementById('modal-add-interest');
    el.btnCloseAddInterest = document.getElementById('btn-close-add-interest');
    el.formAddCustomInterest = document.getElementById('form-add-custom-interest');
    el.inputCustomInterest = document.getElementById('input-custom-interest');
    el.btnLoadSampleInterests = document.getElementById('btn-load-sample-interests');
    el.interestFileDropzone = document.getElementById('interest-file-dropzone');
    el.interestFileInput = document.getElementById('interest-file-input');
    el.interestFileName = document.getElementById('interest-file-name');
    el.btnUploadInterestFile = document.getElementById('btn-upload-interest-file');

    el.modalShowcaseUpload = document.getElementById('modal-showcase-upload');
    el.btnCloseShowcase = document.getElementById('btn-close-showcase');
    el.formShowcaseUpload = document.getElementById('form-showcase-upload');
    el.showcaseInterestInput = document.getElementById('showcase-interest-input');
    el.showcaseDropzone = document.getElementById('showcase-dropzone');
    el.showcasePreviewImg = document.getElementById('showcase-preview-img');
    el.showcaseDropLabel = document.getElementById('showcase-drop-label');
    el.showcaseFileInput = document.getElementById('showcase-file-input');

    el.modalProfileDetail = document.getElementById('modal-profile-detail');
    el.btnCloseDetail = document.getElementById('btn-close-detail');
    el.detailCarouselTrack = document.getElementById('detail-carousel-track');
    el.detailIndicators = document.getElementById('detail-indicators');
    el.detailCarouselPrev = document.getElementById('detail-carousel-prev');
    el.detailCarouselNext = document.getElementById('detail-carousel-next');
    el.detailNameAge = document.getElementById('detail-name-age');
    el.detailHandle = document.getElementById('detail-handle');
    el.detailJobLoc = document.getElementById('detail-job-loc');
    el.detailTypeBadge = document.getElementById('detail-type-badge');
    el.detailBio = document.getElementById('detail-bio');
    el.detailInterestsCloud = document.getElementById('detail-interests-cloud');
    el.detailActionBar = document.getElementById('detail-action-bar');
    el.detailBtnPass = document.getElementById('detail-btn-pass');
    el.detailBtnLike = document.getElementById('detail-btn-like');
    el.btnDetailReport = document.getElementById('btn-detail-report');

    el.modalReport = document.getElementById('modal-report');
    el.reportModalTitle = document.getElementById('report-modal-title');
    el.reportModalSub = document.getElementById('report-modal-sub');
    el.btnCloseReport = document.getElementById('btn-close-report');
    el.btnCancelReport = document.getElementById('btn-cancel-report');
    el.reportMsgQuoteBox = document.getElementById('report-msg-quote-box');
    el.reportMsgQuoteText = document.getElementById('report-msg-quote-text');
    el.formReport = document.getElementById('form-report');
    el.reportReasonsList = document.getElementById('report-reasons-list');
    el.reportDetailsInput = document.getElementById('report-details-input');
    el.reportExtraWrap = document.getElementById('report-extra-action-wrap');
    el.reportExtraCheckbox = document.getElementById('report-extra-checkbox');
    el.reportExtraLabel = document.getElementById('report-extra-label');
    el.reportError = document.getElementById('report-error');
    el.btnSubmitReport = document.getElementById('btn-submit-report');

    el.modalMatch = document.getElementById('modal-match');
    el.confettiContainer = document.getElementById('confetti-container');
    el.matchSubtitle = document.getElementById('match-subtitle');
    el.matchMyAvatar = document.getElementById('match-my-avatar');
    el.matchTheirAvatar = document.getElementById('match-their-avatar');
    el.matchQuickInput = document.getElementById('match-quick-input');
    el.btnMatchSend = document.getElementById('btn-match-send');
    el.btnMatchKeepSwiping = document.getElementById('btn-match-keep-swiping');

    el.toast = document.getElementById('toast');
  }

  // --- HELPERS ---
  async function api(path, options = {}) {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Network error');
    return data;
  }

  function showToast(msg, duration = 2400) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(el.toast._timer);
    el.toast._timer = setTimeout(() => el.toast.classList.add('hidden'), duration);
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (m) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[m]);
  }

  function fallbackPhoto() {
    return AVATAR_DATA_URI;
  }

  function formatBirthdayDisplay(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '';
    const [y, m, d] = iso.split('-');
    return `${m}/${d}/${y}`;
  }

  function paperPlaneSvg() {
    return `
      <svg class="w-5 h-5 flex-shrink-0 transition-transform group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="url(#next-pink-grad)">
        <path d="M2.5 4.2l19 7.8-19 7.8 3.6-7.8-3.6-7.8zm4.8 8.8l-1.9 4.1L17.9 12 5.4 6.9l1.9 4.1 6.7 1-6.7 1z"/>
      </svg>
    `;
  }

  function pinkAvatarFallbackSvg() {
    return `
      <div class="w-12 h-12 rounded-full pink-gradient-bg flex items-center justify-center flex-shrink-0 shadow-sm">
        <svg class="w-7 h-7 text-white" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="8.5" r="3.5"/>
          <path d="M5.5 19.5c1.1-3.3 3.6-5 6.5-5s5.4 1.7 6.5 5H5.5z"/>
        </svg>
      </div>
    `;
  }

  // --- NAVIGATION ---
  function isDesktopViewport() {
    return window.innerWidth >= 1024;
  }

  function syncDesktopChatPanes() {
    const isChatView = currentScreen === 'chat-list' || currentScreen === 'chat-thread';
    if (!isChatView) {
      if (el.desktopChatEmpty) {
        el.desktopChatEmpty.classList.add('hidden');
        el.desktopChatEmpty.classList.remove('flex');
      }
      return;
    }

    if (isDesktopViewport()) {
      el.screens['chat-list']?.classList.remove('hidden');
      const showThread = currentScreen === 'chat-thread' && Boolean(activeMatch);
      el.screens['chat-thread']?.classList.toggle('hidden', !showThread);
      if (el.desktopChatEmpty) {
        el.desktopChatEmpty.classList.toggle('hidden', showThread);
        el.desktopChatEmpty.classList.toggle('flex', !showThread);
      }
    } else {
      el.screens['chat-list']?.classList.toggle('hidden', currentScreen !== 'chat-list');
      el.screens['chat-thread']?.classList.toggle('hidden', currentScreen !== 'chat-thread');
      if (el.desktopChatEmpty) {
        el.desktopChatEmpty.classList.add('hidden');
        el.desktopChatEmpty.classList.remove('flex');
      }
    }
  }

  function switchScreen(target) {
    if (target === 'login') refreshCaptcha();
    currentScreen = target;
    Object.keys(el.screens).forEach((key) => {
      if (el.screens[key]) {
        el.screens[key].classList.toggle('hidden', key !== target);
      }
    });

    const showNav = ['for-you', 'search', 'what-type', 'profile', 'chat-list'].includes(target);
    const isLoggedInView = showNav || target === 'chat-thread';
    el.bottomNavWrap.classList.toggle('hidden', !showNav);
    if (el.desktopSidebar) {
      el.desktopSidebar.classList.toggle('lg:flex', isLoggedInView);
    }

    el.navTabBtns.forEach((btn) => {
      const isDesktopBtn = btn.classList.contains('desktop-nav-btn');
      let mapped = target;
      if (target === 'chat-thread') mapped = 'chat-list';
      else if (!isDesktopBtn && target === 'search') mapped = 'for-you';
      btn.classList.toggle('active-tab', btn.dataset.screen === mapped);
    });

    syncDesktopChatPanes();

    if (target === 'for-you') {
      renderDeckCards();
    } else if (target === 'search') {
      loadPopularInterests();
      renderWhatsYourType(el.typeSearchInput.value);
    } else if (target === 'what-type') {
      renderWhatTypeYouAre();
    } else if (target === 'profile') {
      populateProfileScreen();
    } else if (target === 'chat-list') {
      loadMatches();
    }
  }

  // --- AUTH ---
  async function checkAuth() {
    try {
      const data = await api('/api/auth/me');
      currentUser = data.user;
      onAuthSuccess();
    } catch {
      switchScreen('login');
    }
  }

  // --- GENDER HELPERS ---
  function normalizeGender(v) {
    const g = String(v || '').trim().toLowerCase();
    if (['male', 'm', 'man', 'men', 'laki-laki', 'laki', 'pria', 'cowok'].includes(g)) return 'male';
    if (['female', 'f', 'woman', 'women', 'perempuan', 'wanita', 'cewek'].includes(g)) return 'female';
    return '';
  }

  // Gender milik user yang login. Fallback ke localStorage kalau server belum mengembalikan field `gender`.
  function userGender(u) {
    if (!u) return '';
    const g = normalizeGender(u.gender);
    if (g) return g;
    try { return normalizeGender(localStorage.getItem('next_gender_' + u.id)); } catch { return ''; }
  }

  function rememberGender(u, g) {
    if (!u || !g) return;
    try { localStorage.setItem('next_gender_' + u.id, g); } catch {}
  }

  // Pembuat laki-laki -> cari perempuan, dan sebaliknya
  function interestedInFor(g) {
    if (g === 'male') return 'woman';
    if (g === 'female') return 'man';
    return 'everyone';
  }

  // Nilai gender untuk server (ENUM di DB: 'man' | 'woman' | 'nonbinary')
  function genderToServer(g) {
    if (g === 'male') return 'man';
    if (g === 'female') return 'woman';
    return 'nonbinary';
  }

  function matchesGender(p) {
    const mine = userGender(currentUser);
    if (!mine) return true;
    const target = mine === 'male' ? 'female' : 'male';
    const theirs = normalizeGender(p.gender);
    return !theirs || theirs === target;
  }

  function isProfileComplete(u) {
    return Boolean(u && u.photos?.length && (u.username || '').trim() && userGender(u));
  }

  function buildProfilePayload(over = {}) {
    const u = currentUser || {};
    return {
      username: u.username || '',
      birthdate: u.birthdate || '',
      phone: u.phone || '',
      name: u.name || '',
      job: u.job || '',
      location: u.location || '',
      region: u.region || '',
      bio: u.bio || '',
      userType: u.userType || '',
      interestedIn: u.interestedIn || 'everyone',
      gender: genderToServer(userGender(u)),
      ...over,
    };
  }

  function onAuthSuccess() {
    updateUserUI();
    if (!isProfileComplete(currentUser)) {
      populateOnboarding();
      switchScreen('onboarding');
      return;
    }
    startApp();
  }

  function startApp() {
    initSocket();
    loadDiscoverDeck();
    loadMatches();
    loadPopularInterests();
    switchScreen('for-you');
  }

  // --- ONBOARDING: EDIT PROFIL WAJIB ---
  function renderOnbGender() {
    el.onbGenderBtns.forEach((b) => b.classList.toggle('gender-btn-on', b.dataset.gender === onbGender));
    if (el.onbGenderHint) {
      el.onbGenderHint.textContent = onbGender === 'male'
        ? 'Kamu akan melihat profil perempuan di For You.'
        : onbGender === 'female'
          ? 'Kamu akan melihat profil laki-laki di For You.'
          : '';
    }
  }

  function renderOnbAvatar() {
    const url = currentUser?.photos?.[0]?.url;
    if (url) {
      el.onbAvatarImg.src = url;
      el.onbAvatarImg.classList.remove('hidden');
      el.onbAvatarPlaceholder.classList.add('hidden');
    } else {
      el.onbAvatarImg.classList.add('hidden');
      el.onbAvatarPlaceholder.classList.remove('hidden');
    }
  }

  function populateOnboarding() {
    el.onbUsername.value = currentUser?.username || '';
    if (el.onbBio) el.onbBio.value = currentUser?.bio || '';
    onbGender = userGender(currentUser);
    if (el.onbRegion) el.onbRegion.value = regionToProvince(currentUser?.region) || '';
    el.onbError.classList.add('hidden');
    renderOnbAvatar();
    renderOnbGender();
  }

  function showOnbError(msg) {
    el.onbError.textContent = msg;
    el.onbError.classList.remove('hidden');
  }

  function updateUserUI() {
    if (!currentUser) return;
    const avatarUrl = currentUser.photos?.[0]?.url || fallbackPhoto();
    if (el.emptyUserAvatar) el.emptyUserAvatar.src = avatarUrl;
    if (el.sidebarUserAvatar) el.sidebarUserAvatar.src = avatarUrl;
    if (el.sidebarUserName) el.sidebarUserName.textContent = currentUser.name || currentUser.username || 'Member';
    if (el.sidebarUserHandle) el.sidebarUserHandle.textContent = `@${currentUser.username || (currentUser.name || 'user').toLowerCase()}`;
    renderWhatTypeYouAre();
    populateProfileScreen();
  }

  // --- WEBSOCKET ---
  function initSocket() {
    if (socket) {
      try { socket.close(); } catch {}
    }
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    socket = new WebSocket(`${proto}//${location.host}/ws`);

    socket.onmessage = (e) => {
      try {
        const { event: ev, data } = JSON.parse(e.data);
        if (ev === 'match') {
          showMatchModal(data.match || data);
          loadMatches();
        } else if (ev === 'message') {
          const { message } = data;
          if (activeMatch && activeMatch.id === message.matchId && currentScreen === 'chat-thread') {
            appendChatMessage(message, message.senderId === currentUser.id);
            el.chatMessagesBox.scrollTop = el.chatMessagesBox.scrollHeight;
            if (message.senderId !== currentUser.id) {
              api(`/api/matches/${activeMatch.id}`).catch(() => {});
            }
          }
          loadMatches();
        } else if (ev === 'read') {
          if (activeMatch && activeMatch.id === data.matchId) {
            el.chatMessagesBox.querySelectorAll('.msg-tick').forEach((tick) => {
              tick.textContent = '✓✓';
              tick.classList.remove('text-white/70');
              tick.classList.add('text-[#a5f3fc]');
            });
          }
          loadMatches();
        } else if (ev === 'typing') {
          if (activeMatch && activeMatch.id === data.matchId && currentScreen === 'chat-thread') {
            el.chatTypingText.textContent = `${activeMatch.user.name} is typing...`;
            el.chatTypingRow.classList.remove('hidden');
            clearTimeout(typingTimeout);
            typingTimeout = setTimeout(() => el.chatTypingRow.classList.add('hidden'), 2500);
          }
        } else if (ev === 'unmatch') {
          if (activeMatch && activeMatch.id === data.matchId && currentScreen === 'chat-thread') {
            activeMatch = null;
            switchScreen('chat-list');
            showToast('Match ended');
          }
          loadMatches();
        }
      } catch (err) {
        console.error('WS Error:', err);
      }
    };

    socket.onclose = () => {
      if (currentUser) setTimeout(initSocket, 3000);
    };
  }

  // --- FOR YOU DECK & SWIPE PHYSICS ---
  async function loadDiscoverDeck() {
    try {
      const qs = new URLSearchParams();
      if (activeFilter.type) qs.set('type', activeFilter.type);
      if (activeFilter.interest) qs.set('interest', activeFilter.interest);
      if (activeFilter.q) qs.set('q', activeFilter.q);
      if (activeRegion) qs.set('region', activeRegion);
      const url = qs.toString() ? `/api/discover?${qs.toString()}` : '/api/discover';

      const data = await api(url);
      deckProfiles = (data.profiles || []).filter(matchesRegion).filter(matchesGender);
      currentCardIndex = 0;
      currentPhotoIndex = 0;
      updateFilterChip();
      renderDeckCards();
    } catch (err) {
      showToast(err.message);
    }
  }

  function updateFilterChip() {
    if (!el.activeFilterChip) return;
    const chipLabel = [activeFilter.label, activeRegion].filter(Boolean).join(' · ');
    if (chipLabel) {
      el.activeFilterLabel.textContent = chipLabel;
      el.activeFilterChip.classList.remove('hidden');
      el.activeFilterChip.classList.add('inline-flex');
    } else {
      el.activeFilterChip.classList.add('hidden');
      el.activeFilterChip.classList.remove('inline-flex');
    }
  }

  const preloadedUrls = new Set();
  function preloadUpcomingPhotos(startIdx) {
    deckProfiles.slice(startIdx, startIdx + 5).forEach((p) => {
      (p.photos || []).forEach((ph) => {
        if (ph?.url && !preloadedUrls.has(ph.url)) {
          preloadedUrls.add(ph.url);
          const img = new Image();
          img.decoding = 'async';
          img.src = ph.url;
        }
      });
    });
  }

  function promoteCardToTop(cardEl, profile) {
    if (!cardEl || !profile) return;
    cardEl.classList.remove('z-10', 'opacity-95', 'pointer-events-none');
    cardEl.classList.add('z-20', 'cursor-grab', 'active:cursor-grabbing');
    activeCardEl = cardEl;
    if (!cardEl.dataset.gesturesBound) {
      cardEl.dataset.gesturesBound = '1';
      bindCardGestures(cardEl, profile);
    }
  }

  function renderDeckCards() {
    if (!el.cardDeck) return;
    el.cardDeck.innerHTML = '';
    activeCardEl = null;
    const remaining = deckProfiles.slice(currentCardIndex);

    if (remaining.length === 0) {
      el.cardDeck.classList.add('hidden');
      el.deckEmpty.classList.remove('hidden');
      el.deckEmpty.classList.add('flex');
      return;
    }

    el.cardDeck.classList.remove('hidden');
    el.deckEmpty.classList.add('hidden');
    el.deckEmpty.classList.remove('flex');

    preloadUpcomingPhotos(currentCardIndex);

    const visibleCards = remaining.slice(0, 2);
    visibleCards.reverse().forEach((p, idx) => {
      const isTop = idx === visibleCards.length - 1;
      const cardEl = createCardElement(p, isTop);
      el.cardDeck.appendChild(cardEl);
      if (isTop) promoteCardToTop(cardEl, p);
    });
  }

  function createCardElement(profile, isTop) {
    const card = document.createElement('div');
    card.className = `absolute inset-0 w-full h-full overflow-hidden bg-[#f8ecfa] select-none touch-none will-change-transform ${isTop ? 'z-20 cursor-grab active:cursor-grabbing' : 'z-10 opacity-95 pointer-events-none'}`;
    card.style.touchAction = 'none';
    card.style.backfaceVisibility = 'hidden';
    card.style.transform = 'translate3d(0, 0, 0)';
    card.dataset.id = profile.id;

    const realPhotos = Array.isArray(profile.photos) ? profile.photos : [];
    const hasRealPhotos = realPhotos.length > 0;
    const activeIdx = hasRealPhotos && isTop ? currentPhotoIndex % realPhotos.length : 0;
    const curPhoto = hasRealPhotos ? (realPhotos[activeIdx] || realPhotos[0]) : null;
    const handle = `@${profile.username || (profile.name || 'user').toLowerCase().replace(/\s+/g, '')}`;
    const cardMeta = [String(profile.region || profile.location || '').trim(), profile.age || '']
      .filter(Boolean).join(' · ');

    const dotsHtml = hasRealPhotos
      ? `
        <div class="photo-dots-wrap absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-30 pointer-events-none">
          ${realPhotos.map((_, i) => `
            <span class="photo-dot w-2 h-2 rounded-full transition-all duration-200 ${i === activeIdx ? 'bg-white scale-110 shadow' : 'bg-white/45'}"></span>
          `).join('')}
        </div>
      `
      : '';

    const mediaStageHtml = hasRealPhotos
      ? `<img class="card-img w-full h-full object-cover pointer-events-none select-none" decoding="async" draggable="false" src="${curPhoto.url}" alt="${escapeHtml(profile.name)}">`
      : `
        <div class="w-full h-full bg-gradient-to-b from-[#fdf2ff] via-[#fae3ff] to-[#f4bdfc] flex flex-col items-center justify-center px-8 pb-16 text-center pointer-events-none select-none">
          <img src="${AVATAR_DATA_URI}" alt="${escapeHtml(profile.name)}" class="w-36 h-36 rounded-full shadow-[0_12px_32px_rgba(207,93,255,0.3)] border-4 border-white mb-5">
          <h2 class="text-xl font-bold text-[#222]">${escapeHtml(profile.name)}${profile.age ? `, ${profile.age}` : ''}</h2>
          ${profile.userType ? `<span class="mt-1.5 px-3 py-0.5 rounded-full bg-white/80 text-[#c026d3] text-xs font-semibold">${escapeHtml(profile.userType)}</span>` : ''}
          ${profile.bio ? `<p class="text-xs text-[#555] mt-3 max-w-[260px] line-clamp-3 leading-relaxed">${escapeHtml(profile.bio)}</p>` : ''}
        </div>
      `;

    card.innerHTML = `
      ${mediaStageHtml}

      <!-- Bottom gradient for text legibility -->
      <div class="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/65 via-black/25 to-transparent pointer-events-none z-20"></div>

      <!-- Bottom-Left: username, then daerah + umur -->
      <button type="button" class="btn-card-handle absolute left-5 bottom-5 z-30 max-w-[75%] text-left text-white [text-shadow:0_2px_8px_rgba(0,0,0,0.55)]">
        <span class="block text-[22px] leading-tight font-bold truncate">${escapeHtml(handle)}</span>
        ${cardMeta ? `<span class="block text-[13px] font-medium text-white/90 truncate">${escapeHtml(cardMeta)}</span>` : ''}
      </button>

      <!-- Top-Right Report Button -->
      <button type="button" class="btn-card-report absolute top-4 right-4 z-30 w-8 h-8 rounded-full bg-black/30 hover:bg-rose-500/90 backdrop-blur-sm text-white flex items-center justify-center transition" title="Report profile" aria-label="Report profile">
        ${FLAG_SVG}
      </button>

      <!-- Drag Feedback Stamps (Visible only while dragging) -->
      <div class="stamp-like swipe-stamp absolute left-1/2 top-[40%] w-24 h-24 sm:w-28 sm:h-28 rounded-full pink-gradient-bg flex items-center justify-center opacity-0 pointer-events-none z-40 shadow-[0_10px_30px_rgba(225,93,249,0.55)]" style="transform:translate(-50%,-50%) scale(.5)">
        <svg class="w-12 h-12 sm:w-14 sm:h-14 text-white" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
      </div>
      <div class="stamp-nope swipe-stamp absolute left-1/2 top-[40%] w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white flex items-center justify-center opacity-0 pointer-events-none z-40 shadow-[0_10px_30px_rgba(0,0,0,0.35)]" style="transform:translate(-50%,-50%) scale(.5)">
        <svg class="w-12 h-12 sm:w-14 sm:h-14 text-[#ff3b6b]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
      </div>

      <!-- Double-Tap Pink Heart Pop -->
      <div class="heart-pop-anim absolute inset-0 flex items-center justify-center pointer-events-none z-40 opacity-0 scale-50 transition-all duration-200">
        <svg class="w-24 h-24 drop-shadow-xl" viewBox="0 0 24 24" fill="url(#next-pink-grad)">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
        </svg>
      </div>

      ${dotsHtml}
    `;

    const handleBtn = card.querySelector('.btn-card-handle');
    if (handleBtn) {
      handleBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
      handleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openProfileDetailModal(profile, true);
      });
    }

    const reportBtn = card.querySelector('.btn-card-report');
    if (reportBtn) {
      reportBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
      reportBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openReportModal({ mode: 'account', user: profile, source: 'deck' });
      });
    }

    return card;
  }

  function triggerHeartPopAndLike(cardEl, profile) {
    const pop = cardEl.querySelector('.heart-pop-anim');
    if (pop) {
      pop.classList.remove('opacity-0', 'scale-50');
      pop.classList.add('opacity-100', 'scale-125');
    }
    setTimeout(() => animateSwipe(cardEl, 'right', profile, 1.8, 0), 140);
  }

  function bindCardGestures(cardEl, profile) {
    const likeStamp = cardEl.querySelector('.stamp-like');
    const nopeStamp = cardEl.querySelector('.stamp-nope');
    const imgEl = cardEl.querySelector('.card-img');
    const dots = cardEl.querySelectorAll('.photo-dot');
    const photos = profile.photos && profile.photos.length ? profile.photos : [{ url: fallbackPhoto() }];

    let isDragging = false;
    let hasMoved = false;
    let startX = 0;
    let startY = 0;
    let currentX = 0;
    let currentY = 0;
    let lastTapTime = 0;
    let moveHistory = [];
    let rafId = 0;

    function cyclePhoto(delta) {
      if (!imgEl || photos.length <= 1) return;
      currentPhotoIndex = (currentPhotoIndex + delta + photos.length) % photos.length;
      imgEl.src = photos[currentPhotoIndex].url;
      dots.forEach((d, idx) => {
        d.classList.toggle('bg-white', idx === currentPhotoIndex);
        d.classList.toggle('scale-110', idx === currentPhotoIndex);
        d.classList.toggle('shadow', idx === currentPhotoIndex);
        d.classList.toggle('bg-white/45', idx !== currentPhotoIndex);
      });
    }

    cardEl._cyclePhoto = cyclePhoto;

    function renderDragFrame() {
      rafId = 0;
      if (!isDragging) return;
      const rot = currentX * 0.05;
      cardEl.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) rotate(${rot}deg)`;

      const p = Math.min(1, (Math.abs(currentX) - 12) / 60);
      setStamp(likeStamp, currentX > 12 ? p : 0);
      setStamp(nopeStamp, currentX < -12 ? p : 0);
    }

    function onPointerDown(e) {
      if (cardEl.dataset.swiped === '1') return;
      if (e.button && e.button !== 0) return;
      if (e.target.closest('button')) return;

      isDragging = true;
      hasMoved = false;
      startX = e.clientX;
      startY = e.clientY;
      currentX = 0;
      currentY = 0;
      moveHistory = [{ x: 0, y: 0, t: performance.now() }];

      try { cardEl.setPointerCapture(e.pointerId); } catch {}
      cardEl.style.transition = 'none';

      cardEl.addEventListener('pointermove', onPointerMove);
      cardEl.addEventListener('pointerup', onPointerUp);
      cardEl.addEventListener('pointercancel', onPointerCancel);
    }

    function onPointerMove(e) {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (!hasMoved) {
        if (Math.hypot(dx, dy) > 4) hasMoved = true;
        else return;
      }

      currentX = dx;
      currentY = dy;
      const now = performance.now();
      moveHistory.push({ x: dx, y: dy, t: now });
      while (moveHistory.length > 2 && now - moveHistory[0].t > 75) moveHistory.shift();
      if (!rafId) rafId = requestAnimationFrame(renderDragFrame);
    }

    function cleanupPointer(e) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      try { cardEl.releasePointerCapture(e.pointerId); } catch {}
      cardEl.removeEventListener('pointermove', onPointerMove);
      cardEl.removeEventListener('pointerup', onPointerUp);
      cardEl.removeEventListener('pointercancel', onPointerCancel);
    }

    function snapBack() {
      cardEl.style.transition = 'transform 0.2s cubic-bezier(0.2, 0.9, 0.3, 1)';
      cardEl.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
      setStamp(likeStamp, 0);
      setStamp(nopeStamp, 0);
    }

    function onPointerCancel(e) {
      if (!isDragging) return;
      isDragging = false;
      cleanupPointer(e);
      snapBack();
    }

    function onPointerUp(e) {
      if (!isDragging) return;
      isDragging = false;
      cleanupPointer(e);

      const now = performance.now();
      const anchor = moveHistory[0] || { x: 0, y: 0, t: now - 16 };
      const dt = Math.max(now - anchor.t, 8);
      const vx = (currentX - anchor.x) / dt;
      const vy = (currentY - anchor.y) / dt;

      const isSwipeRight = currentX > 42 || (currentX > 12 && vx > 0.22);
      const isSwipeLeft = currentX < -42 || (currentX < -12 && vx < -0.22);

      if (hasMoved && isSwipeRight) {
        animateSwipe(cardEl, 'right', profile, vx, vy, currentX, currentY);
      } else if (hasMoved && isSwipeLeft) {
        animateSwipe(cardEl, 'left', profile, vx, vy, currentX, currentY);
      } else if (hasMoved) {
        snapBack();
      } else {
        const tapNow = Date.now();
        if (tapNow - lastTapTime < 260) {
          lastTapTime = 0;
          triggerHeartPopAndLike(cardEl, profile);
        } else {
          lastTapTime = tapNow;
          const rect = cardEl.getBoundingClientRect();
          const relX = e.clientX - rect.left;
          cyclePhoto(relX < rect.width * 0.42 ? -1 : 1);
        }
      }
    }

    cardEl.addEventListener('pointerdown', onPointerDown);
  }

  function animateSwipe(cardEl, direction, profile, vx = 0, vy = 0, fromX = 0, fromY = 0) {
    if (!cardEl || cardEl.dataset.swiped === '1') return;
    cardEl.dataset.swiped = '1';
    cardEl.style.pointerEvents = 'none';
    cardEl.classList.remove('z-20', 'cursor-grab', 'active:cursor-grabbing');
    cardEl.classList.add('z-30');

    currentCardIndex++;
    currentPhotoIndex = 0;
    preloadUpcomingPhotos(currentCardIndex);

    const nextProfile = deckProfiles[currentCardIndex];
    const nextCardEl = el.cardDeck.querySelector('[data-id]:not([data-swiped="1"])');
    if (nextCardEl && nextProfile) {
      promoteCardToTop(nextCardEl, nextProfile);
      const standbyProfile = deckProfiles[currentCardIndex + 1];
      if (standbyProfile) {
        el.cardDeck.insertBefore(createCardElement(standbyProfile, false), nextCardEl);
      }
    } else {
      activeCardEl = null;
    }

    const speed = Math.min(4.5, Math.max(0.8, Math.hypot(vx, vy)));
    const durationMs = Math.round(Math.max(145, Math.min(230, 235 - speed * 24)));
    const throwWidth = Math.max(window.innerWidth, 460) * 1.15;
    const projectedY = Math.max(-260, Math.min(260, fromY + vy * 190));

    const stamp = cardEl.querySelector(direction === 'right' ? '.stamp-like' : '.stamp-nope');
    const programmatic = fromX === 0 && vx === 0;
    if (stamp) {
      stamp.style.transition = 'opacity 0.12s ease, transform 0.18s cubic-bezier(0.2, 1.4, 0.4, 1)';
      setStamp(stamp, 1.15);
    }
    const delay = programmatic ? 150 : 0;

    setTimeout(() => {
      cardEl.style.transition = `transform ${durationMs}ms cubic-bezier(0.16, 1, 0.3, 1), opacity ${durationMs}ms ease-out`;
      const sign = direction === 'right' ? 1 : -1;
      cardEl.style.transform = `translate3d(${sign * throwWidth}px, ${projectedY}px, 0) rotate(${sign * 22}deg)`;
      cardEl.style.opacity = '0';
    }, delay);
    sendSwipe(profile, direction === 'right');

    setTimeout(() => {
      cardEl.remove();
      if (currentCardIndex >= deckProfiles.length && !el.cardDeck.querySelector('[data-id]:not([data-swiped="1"])')) {
        el.cardDeck.classList.add('hidden');
        el.deckEmpty.classList.remove('hidden');
        el.deckEmpty.classList.add('flex');
      }
    }, durationMs + delay + 10);
  }

  async function sendSwipe(profile, liked) {
    if (!profile) return;
    try {
      const data = await api('/api/discover/swipe', {
        method: 'POST',
        body: JSON.stringify({ targetId: profile.id, liked }),
      });
      if (data.match) {
        showMatchModal(data.match);
        loadMatches();
      }
    } catch {}
  }

  // --- SEARCH / WHAT'S YOUR TYPE ---
  async function loadPopularInterests() {
    try {
      const data = await api('/api/interests/popular');
      popularInterests = data.interests || [];
      if (currentScreen === 'search') {
        renderWhatsYourType(el.typeSearchInput.value);
      }
    } catch {}
  }

  function renderWhatsYourType(query = '') {
    const q = query.trim().toLowerCase();
    // Cowok tidak perlu filter Manly & Girly
    const hiddenTypes = userGender(currentUser) === 'male' ? ['Manly', 'Girly'] : [];
    const filteredTypes = CORE_TYPES.filter(
      (t) => !hiddenTypes.includes(t) && (!q || t.toLowerCase().includes(q))
    );

    let rowsHtml = filteredTypes.map((typeName) => `
      <button type="button" class="type-row w-full flex items-center justify-between py-3 px-1 lg:px-5 lg:py-4 lg:bg-white lg:border lg:border-[#f3daf8] lg:rounded-2xl lg:shadow-xs lg:hover:border-[#e39ef7] text-left group hover:bg-[#fdf5ff] rounded-xl transition" data-type="${escapeHtml(typeName)}">
        <span class="text-[15px] font-normal lg:font-medium text-[#16161a]">${escapeHtml(typeName)}</span>
        ${paperPlaneSvg()}
      </button>
    `).join('');

    if (q) {
      rowsHtml += `
        <button type="button" class="query-search-row w-full flex items-center justify-between py-3 px-1 text-left group hover:bg-[#fdf5ff] rounded-xl transition" data-query="${escapeHtml(query.trim())}">
          <span class="text-[15px] font-medium text-[#d64cf7]">Search &ldquo;${escapeHtml(query.trim())}&rdquo;</span>
          ${paperPlaneSvg()}
        </button>
      `;
    }

    el.whatsYourTypeList.innerHTML = rowsHtml;

    el.whatsYourTypeList.querySelectorAll('.type-row').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.type;
        activeFilter = { type: t, interest: '', q: '', label: t };
        switchScreen('for-you');
        loadDiscoverDeck();
      });
    });

    el.whatsYourTypeList.querySelectorAll('.query-search-row').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.query;
        activeFilter = { type: '', interest: '', q: val, label: val };
        switchScreen('for-you');
        loadDiscoverDeck();
      });
    });

    const filteredInterests = popularInterests
      .filter((item) => !q || item.name.toLowerCase().includes(q))
      .slice(0, q ? 12 : 8);

    if (filteredInterests.length > 0 && (q || popularInterests.length > 0)) {
      el.searchInterestsSection.classList.remove('hidden');
      el.searchInterestsList.innerHTML = filteredInterests.map((item) => `
        <button type="button" class="interest-filter-row w-full flex items-center justify-between py-2.5 px-1 text-left group hover:bg-[#fdf5ff] rounded-xl transition" data-interest="${escapeHtml(item.name)}">
          <span class="text-[14px] text-[#333] capitalize">${escapeHtml(item.name)} <span class="text-[11px] text-[#bbb]">(${item.count})</span></span>
          ${paperPlaneSvg()}
        </button>
      `).join('');

      el.searchInterestsList.querySelectorAll('.interest-filter-row').forEach((btn) => {
        btn.addEventListener('click', () => {
          const name = btn.dataset.interest;
          activeFilter = { type: '', interest: name, q: '', label: name };
          switchScreen('for-you');
          loadDiscoverDeck();
        });
      });
    } else {
      el.searchInterestsSection.classList.add('hidden');
    }
  }

  // --- WHAT TYPE YOU ARE (Screenshot 6) ---
  function renderWhatTypeYouAre() {
    if (!currentUser) return;
    const photos = currentUser.photos || [];

    el.fannedImgs.forEach((img, idx) => {
      const photo = photos[idx];
      if (photo?.url) {
        img.src = photo.url;
        img.classList.remove('hidden');
      } else {
        img.src = '';
        img.classList.add('hidden');
      }
    });

    // Keep subtle icon overlay when no photos yet, or small translucent corner badge when photos exist
    if (photos.length > 0) {
      el.fannedUploadIcon.className = 'absolute bottom-3 right-3 bg-white/90 rounded-full p-2 text-[#e85df9] shadow-md group-hover:scale-110 transition';
    } else {
      el.fannedUploadIcon.className = 'flex flex-col items-center justify-center gap-1.5 text-[#f17dff] group-hover:scale-110 transition';
    }

    const userInterests = currentUser.interests || [];
    const userSet = new Set(userInterests.map((t) => t.toLowerCase()));
    const combined = [...DEFAULT_TAGS];
    userInterests.forEach((t) => {
      if (!combined.some((d) => d.toLowerCase() === t.toLowerCase())) {
        combined.push(t);
      }
    });

    el.whattypePillsWrap.innerHTML = combined.map((tag) => {
      const isSelected = userSet.has(tag.toLowerCase());
      return `
        <button type="button"
          class="btn-toggle-interest px-4 py-1.5 rounded-full text-xs font-medium transition ${isSelected ? 'pink-gradient-bg text-white shadow-[0_4px_12px_rgba(225,93,249,0.3)]' : 'bg-[#fdeeff] text-[#c764d8] hover:bg-[#f9dcff]'}"
          data-tag="${escapeHtml(tag)}">
          ${escapeHtml(tag)}
        </button>
      `;
    }).join('');

    el.whattypePillsWrap.querySelectorAll('.btn-toggle-interest').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const tag = btn.dataset.tag;
        const lower = tag.toLowerCase();
        const cur = [...(currentUser.interests || [])];
        const existsIdx = cur.findIndex((i) => i.toLowerCase() === lower);
        if (existsIdx >= 0) cur.splice(existsIdx, 1);
        else cur.push(lower);

        try {
          const res = await api('/api/profile/interests', {
            method: 'PUT',
            body: JSON.stringify({ interests: cur }),
          });
          currentUser.interests = res.interests;
          renderWhatTypeYouAre();
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  }

  // --- PROFILE (Screenshot 7) ---
  function populateProfileScreen() {
    if (!currentUser) return;
    const primary = currentUser.photos?.[0]?.url;
    if (primary) {
      el.profileAvatarImg.src = primary;
      el.profileAvatarImg.classList.remove('hidden');
      el.profileAvatarPlaceholder.classList.add('hidden');
    } else {
      el.profileAvatarImg.classList.add('hidden');
      el.profileAvatarPlaceholder.classList.remove('hidden');
    }

    el.profUsername.value = currentUser.username || '';
    el.profBirthday.type = 'text';
    el.profBirthday.value = formatBirthdayDisplay(currentUser.birthdate);
    el.profPhone.value = currentUser.phone || '';
    el.profName.value = currentUser.name || '';
    el.profJob.value = currentUser.job || '';
    el.profLocation.value = currentUser.location || '';
    el.profRegion.value = regionToProvince(currentUser.region) || '';
    el.profBio.value = currentUser.bio || '';
    el.profUserType.value = currentUser.userType || '';
    el.profGender.value = userGender(currentUser) || '';

    renderProfilePhotos();
  }

  function renderProfilePhotos() {
    const photos = currentUser?.photos || [];
    let html = '';
    for (let i = 0; i < 6; i++) {
      const p = photos[i];
      if (p) {
        html += `
          <div class="relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#fdeeff] border border-[#f2c8fa]">
            <img src="${p.url}" alt="Photo ${i + 1}" class="w-full h-full object-cover">
            <button type="button" class="btn-del-photo absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center text-xs hover:bg-[#e85df9] transition" data-id="${p.id}">&times;</button>
          </div>
        `;
      } else {
        html += `
          <div class="relative aspect-[3/4] rounded-2xl border border-dashed border-[#e5a8f4] bg-[#fdf5ff] hover:bg-[#faeaff] transition cursor-pointer flex items-center justify-center" onclick="document.getElementById('profile-multi-photo-input').click()">
            <span class="w-7 h-7 rounded-full pink-gradient-bg text-white flex items-center justify-center font-bold text-sm">+</span>
          </div>
        `;
      }
    }
    el.profilePhotoGrid.innerHTML = html;

    el.profilePhotoGrid.querySelectorAll('.btn-del-photo').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        try {
          const res = await api(`/api/profile/photos/${btn.dataset.id}`, { method: 'DELETE' });
          currentUser.photos = res.photos;
          updateUserUI();
          showToast('Photo removed');
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  }

  // --- CHAT LIST (Screenshot 8) ---
  async function loadMatches() {
    try {
      const data = await api('/api/matches');
      matchesList = data.matches || [];
      renderChatList(el.chatSearchInput?.value || '');
    } catch {}
  }

  function renderChatList(searchQuery = '') {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? matchesList.filter((m) =>
          m.user.name.toLowerCase().includes(q) ||
          (m.user.username || '').toLowerCase().includes(q) ||
          (m.lastMessage?.body || '').toLowerCase().includes(q))
      : matchesList;

    const totalUnread = matchesList.reduce((acc, m) => acc + (m.unreadCount || 0), 0);
    const hasNewMatch = matchesList.some((m) => !m.lastMessage);
    const hideUnread = totalUnread === 0 && !hasNewMatch;
    if (el.navUnreadDots && el.navUnreadDots.length) {
      el.navUnreadDots.forEach((dot) => dot.classList.toggle('hidden', hideUnread));
    } else if (el.navUnreadDot) {
      el.navUnreadDot.classList.toggle('hidden', hideUnread);
    }

    // Highlight latest match without messages in the top "Matched with you / Chat Now!!" banner
    const spotlightMatch = filtered.find((m) => !m.lastMessage);
    if (spotlightMatch) {
      el.newMatchHighlightWrap.classList.remove('hidden');
      const spotPhoto = spotlightMatch.user.photos?.[0]?.url;
      if (el.newMatchAvatar) {
        if (spotPhoto) {
          el.newMatchAvatar.src = spotPhoto;
          el.newMatchAvatar.classList.remove('hidden');
        } else {
          el.newMatchAvatar.classList.add('hidden');
        }
      }
      el.newMatchTitle.textContent = `${spotlightMatch.user.name} Matched with you`;
      el.newMatchHighlightRow.onclick = () => openChat(spotlightMatch.id);
    } else {
      el.newMatchHighlightWrap.classList.add('hidden');
    }

    const convRows = filtered.filter((m) => !spotlightMatch || m.id !== spotlightMatch.id);
    if (filtered.length === 0) {
      el.chatConversationsList.innerHTML = `
        <div class="py-14 text-center flex flex-col items-center">
          <p class="text-xs text-[#888] mb-4 max-w-[220px] leading-relaxed">No matches yet. Swipe right on profiles in For You to start chatting!</p>
          <button type="button" id="btn-empty-chat-foryou" class="btn-pink-pill px-6 py-2 text-xs font-medium">Explore For You</button>
        </div>
      `;
      document.getElementById('btn-empty-chat-foryou')?.addEventListener('click', () => switchScreen('for-you'));
      return;
    }

    if (convRows.length === 0 && spotlightMatch) {
      el.chatConversationsList.innerHTML = `
        <p class="text-xs text-[#999] text-center py-8">Tap above to start your first conversation!</p>
      `;
      return;
    }

    el.chatConversationsList.innerHTML = convRows.map((m) => {
      const photo = m.user.photos?.[0]?.url;
      const avatarHtml = photo
        ? `<img src="${photo}" alt="${escapeHtml(m.user.name)}" class="w-12 h-12 rounded-full object-cover flex-shrink-0 border-2 border-[#f2a9f9]">`
        : pinkAvatarFallbackSvg();

      let previewHtml = `<span class="text-[#777] truncate min-w-0 flex-1">Say hi to @${escapeHtml(m.user.username || m.user.name)}</span>`;
      if (m.lastMessage) {
        let tickHtml = '';
        if (m.lastMessage.senderId === currentUser?.id) {
          tickHtml = m.lastMessage.isRead
            ? `<span class="text-[#2dd4bf] font-bold mr-1 flex-shrink-0">✓✓</span>`
            : `<span class="text-[#a1a1aa] font-bold mr-1 flex-shrink-0">✓</span>`;
        }
        previewHtml = `${tickHtml}<span class="text-[#333] truncate min-w-0 flex-1">${escapeHtml(m.lastMessage.body)}</span>`;
      }

      const isNew = m.unreadCount > 0 || !m.lastMessage;
      const rightIndicator = isNew
        ? `<div class="flex items-center gap-2 flex-shrink-0">
             <span class="text-[11px] font-medium text-[#eba1f6]">${m.lastMessage ? 'new chat' : 'new matched'}</span>
             <span class="w-3.5 h-3.5 rounded-full dot-pink-glow inline-block"></span>
           </div>`
        : '';

      return `
        <div class="chat-row flex items-center justify-between py-2.5 cursor-pointer hover:bg-[#fdf5ff] rounded-2xl px-1.5 -mx-1.5 transition" data-id="${m.id}">
          <div class="flex items-center gap-3.5 min-w-0 flex-1 pr-2">
            ${avatarHtml}
            <div class="min-w-0 flex-1">
              <div class="text-[14.5px] font-semibold text-[#111] truncate">${escapeHtml(m.user.name)}</div>
              <div class="text-[11.5px] truncate mt-0.5 flex items-center">${previewHtml}</div>
            </div>
          </div>
          ${rightIndicator}
        </div>
      `;
    }).join('');

    el.chatConversationsList.querySelectorAll('.chat-row').forEach((row) => {
      row.addEventListener('click', () => openChat(row.dataset.id));
    });
  }

  // --- CHAT THREAD ---
  async function openChat(matchId) {
    try {
      const data = await api(`/api/matches/${matchId}`);
      activeMatch = data.match;
      const messages = data.messages || [];

      switchScreen('chat-thread');

      el.chatThreadAvatar.src = activeMatch.user.photos?.[0]?.url || fallbackPhoto();
      el.chatThreadName.textContent = activeMatch.user.name;
      el.chatThreadHandle.textContent = `@${activeMatch.user.username || activeMatch.user.name.toLowerCase()}`;

      const mySet = new Set(currentUser?.interests || []);
      const shared = (activeMatch.user.interests || []).filter((i) => mySet.has(i));
      if (shared.length > 0) {
        el.chatSharedChips.innerHTML = shared.map((s) => `
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-semibold pink-gradient-bg text-white">${escapeHtml(s)}</span>
        `).join('');
        el.chatSharedBanner.classList.remove('hidden');
      } else {
        el.chatSharedBanner.classList.add('hidden');
      }

      el.chatMessagesBox.innerHTML = `
        <div class="text-center text-[11px] text-[#b48fc0] my-2">You matched with ${escapeHtml(activeMatch.user.name)}</div>
      `;
      messages.forEach((msg) => appendChatMessage(msg, msg.senderId === currentUser.id));
      el.chatMessagesBox.scrollTop = el.chatMessagesBox.scrollHeight;
      loadMatches();
    } catch (err) {
      showToast(err.message);
    }
  }

  function appendChatMessage(msg, isMine) {
    const wrap = document.createElement('div');
    wrap.className = `group flex flex-col ${isMine ? 'items-end' : 'items-start'}`;
    const tick = isMine
      ? `<span class="msg-tick ml-1.5 text-[10px] ${msg.isRead ? 'text-[#a5f3fc]' : 'text-white/75'}">${msg.isRead ? '✓✓' : '✓'}</span>`
      : '';
    if (isMine) {
      wrap.innerHTML = `
        <div class="max-w-[78%] px-4 py-2 rounded-2xl text-xs leading-relaxed break-words flex items-end pink-gradient-bg text-white rounded-br-sm shadow-sm">
          <span>${escapeHtml(msg.body)}</span>
          ${tick}
        </div>
      `;
    } else {
      wrap.innerHTML = `
        <div class="max-w-[85%] flex items-center gap-1.5">
          <div class="px-4 py-2 rounded-2xl text-xs leading-relaxed break-words bg-[#fdeeff] text-[#222] rounded-bl-sm">
            <span>${escapeHtml(msg.body)}</span>
          </div>
          <button type="button" class="btn-report-msg w-6 h-6 rounded-full text-[#c59fd0] hover:text-rose-500 hover:bg-rose-50 flex items-center justify-center opacity-70 sm:opacity-40 sm:group-hover:opacity-100 transition flex-shrink-0" title="Report message" aria-label="Report message">
            ${FLAG_SVG}
          </button>
        </div>
      `;
      const repBtn = wrap.querySelector('.btn-report-msg');
      if (repBtn) {
        repBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!activeMatch) return;
          openReportModal({
            mode: 'message',
            user: activeMatch.user,
            message: msg,
            matchId: activeMatch.id,
            source: 'chat',
          });
        });
      }
    }
    el.chatMessagesBox.appendChild(wrap);
  }

  // --- REPORT MODAL (ACCOUNT & MESSAGE) ---
  function renderReportReasons(reasons) {
    if (!el.reportReasonsList) return;
    el.reportReasonsList.innerHTML = reasons.map((r) => {
      const on = selectedReportReason === r;
      return `
        <button type="button" data-reason="${escapeHtml(r)}"
          class="px-3 py-1.5 rounded-full text-[11px] font-medium border transition ${on ? 'pink-gradient-bg text-white border-transparent shadow-sm' : 'bg-[#fdf5ff] text-[#6b5a75] border-[#efc4f9] hover:bg-[#fae2ff]'}">
          ${escapeHtml(r)}
        </button>
      `;
    }).join('');
    el.reportReasonsList.querySelectorAll('[data-reason]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedReportReason = btn.dataset.reason;
        el.reportError?.classList.add('hidden');
        renderReportReasons(reasons);
      });
    });
  }

  function openReportModal(ctx) {
    if (!ctx || !ctx.user || !el.modalReport) return;
    reportContext = ctx;
    const isMsg = ctx.mode === 'message' && ctx.message;
    const reasons = isMsg ? REPORT_MESSAGE_REASONS : REPORT_ACCOUNT_REASONS;
    selectedReportReason = reasons[0];

    const handle = `@${ctx.user.username || (ctx.user.name || 'user').toLowerCase()}`;
    el.reportModalTitle.textContent = isMsg ? 'Report Message' : 'Report Account';
    el.reportModalSub.textContent = `${ctx.user.name || handle} (${handle})`;

    if (isMsg) {
      el.reportMsgQuoteText.textContent = ctx.message.body || '';
      el.reportMsgQuoteBox.classList.remove('hidden');
    } else {
      el.reportMsgQuoteBox.classList.add('hidden');
    }

    el.reportDetailsInput.value = '';
    el.reportError.classList.add('hidden');

    if (ctx.source === 'deck') {
      el.reportExtraWrap.classList.remove('hidden');
      el.reportExtraCheckbox.checked = true;
      el.reportExtraLabel.textContent = 'Hide this profile from For You';
    } else if (ctx.source === 'chat') {
      el.reportExtraWrap.classList.remove('hidden');
      el.reportExtraCheckbox.checked = !isMsg;
      el.reportExtraLabel.textContent = 'Also unmatch this user';
    } else {
      el.reportExtraWrap.classList.add('hidden');
      el.reportExtraCheckbox.checked = false;
    }

    renderReportReasons(reasons);
    el.modalReport.classList.remove('hidden');
  }

  function closeReportModal() {
    el.modalReport?.classList.add('hidden');
    reportContext = null;
  }

  // --- PROFILE DETAIL MODAL ---
  function openProfileDetailModal(profile, showSwipeButtons = false) {
    detailProfilePhotos = profile.photos && profile.photos.length ? profile.photos : [{ url: fallbackPhoto() }];
    detailPhotoIdx = 0;

    el.modalProfileDetail.scrollTop = 0;
    el.detailNameAge.textContent = `${profile.name}, ${profile.age || 22}`;
    el.detailHandle.textContent = `@${profile.username || (profile.name || 'user').toLowerCase()}`;
    el.detailJobLoc.textContent = [profile.job, profile.location].filter(Boolean).join(' · ') || 'Campus Member';
    el.detailTypeBadge.textContent = profile.userType ? `Type: ${profile.userType}` : '';
    el.detailBio.textContent = profile.bio || 'No bio written yet.';

    const sharedSet = new Set(currentUser?.interests || []);
    el.detailInterestsCloud.innerHTML = (profile.interests || []).map((t) => {
      const isShared = sharedSet.has(t);
      return `
        <span class="px-3 py-1 rounded-full text-xs font-medium ${isShared ? 'pink-gradient-bg text-white' : 'bg-[#fdeeff] text-[#b853cf]'}">
          ${escapeHtml(t)}
        </span>
      `;
    }).join('') || '<span class="text-xs text-[#999]">No interests listed</span>';

    el.detailActionBar.classList.toggle('hidden', !showSwipeButtons);
    renderDetailCarousel();
    el.modalProfileDetail.classList.remove('hidden');

    el.detailBtnPass.onclick = () => {
      el.modalProfileDetail.classList.add('hidden');
      if (activeCardEl) animateSwipe(activeCardEl, 'left', profile);
    };
    el.detailBtnLike.onclick = () => {
      el.modalProfileDetail.classList.add('hidden');
      if (activeCardEl) animateSwipe(activeCardEl, 'right', profile);
    };
    if (el.btnDetailReport) {
      el.btnDetailReport.onclick = () => {
        openReportModal({
          mode: 'account',
          user: profile,
          source: showSwipeButtons ? 'deck' : 'chat',
          matchId: !showSwipeButtons && activeMatch?.user?.id === profile.id ? activeMatch.id : null,
        });
      };
    }
  }

  function renderDetailCarousel() {
    el.detailCarouselTrack.innerHTML = detailProfilePhotos.map((p) => `
      <div class="min-w-full h-full flex-shrink-0">
        <img src="${p.url}" alt="" class="w-full h-full object-cover">
      </div>
    `).join('');

    el.detailIndicators.innerHTML = detailProfilePhotos.map((_, i) => `
      <div class="flex-1 h-1 rounded-full transition-colors duration-200 ${i === detailPhotoIdx ? 'bg-white' : 'bg-white/35'}"></div>
    `).join('');

    updateDetailCarouselPos();
  }

  function updateDetailCarouselPos() {
    el.detailCarouselTrack.style.transform = `translateX(-${detailPhotoIdx * 100}%)`;
    el.detailIndicators.querySelectorAll('div').forEach((b, i) => {
      b.classList.toggle('bg-white', i === detailPhotoIdx);
      b.classList.toggle('bg-white/35', i !== detailPhotoIdx);
    });
  }

  // --- MATCH CELEBRATION ---
  function showMatchModal(match) {
    pendingMatch = match;
    el.matchSubtitle.textContent = `You and ${match.user.name} liked each other.`;
    el.matchMyAvatar.src = currentUser.photos?.[0]?.url || fallbackPhoto();
    el.matchTheirAvatar.src = match.user.photos?.[0]?.url || fallbackPhoto();
    el.matchQuickInput.value = '';
    el.modalMatch.classList.remove('hidden');
    spawnConfetti();
  }

  function closeMatchModal() {
    el.modalMatch.classList.add('hidden');
    pendingMatch = null;
  }

  function spawnConfetti() {
    el.confettiContainer.innerHTML = '';
    const colors = ['#ff5df5', '#df61ff', '#fdeeff', '#ffb3fb'];
    for (let i = 0; i < 25; i++) {
      const p = document.createElement('div');
      p.className = 'confetti-piece';
      p.style.left = Math.random() * 100 + '%';
      p.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
      p.style.width = (Math.random() * 6 + 5) + 'px';
      p.style.height = (Math.random() * 8 + 5) + 'px';
      p.style.animationDuration = (Math.random() * 1.6 + 1.1) + 's';
      el.confettiContainer.appendChild(p);
    }
  }

  // --- SWIPE ICON HELPER ---
  function setStamp(stampEl, p) {
    if (!stampEl) return;
    stampEl.style.opacity = Math.min(1, p);
    stampEl.style.transform = `translate(-50%, -50%) scale(${0.5 + 0.6 * p})`;
  }

  function clearAllFilters() {
    activeFilter = { type: '', interest: '', q: '', label: '' };
    activeRegion = '';
    try { localStorage.removeItem('next_region'); } catch {}
    renderRegionBar();
  }

  // --- REGION (register, profile, filter) ---
  function matchesRegion(p) {
    if (!activeRegion) return true;
    const r = activeRegion.toLowerCase();
    return [p.region, p.location].filter(Boolean).some((v) => String(v).toLowerCase().includes(r));
  }

  function initRegionUI() {
    [[el.profRegion, 'daerah (kota)'], [el.onbRegion, 'pilih daerah (kota)']].forEach(([sel, ph]) => {
      if (!sel) return;
      sel.innerHTML = `<option value="" disabled selected>${ph}</option>` +
        REGIONS.map((r) => `<option value="${r}">${r}</option>`).join('');
    });
    renderRegionBar();
  }

  // Filter daerah: tombol + bubble pilihan yang bisa di-scroll
  let regionPopOpen = false;
  let regionPopBound = false;

  function pickRegion(r) {
    activeRegion = r;
    try { localStorage.setItem('next_region', activeRegion); } catch {}
    regionPopOpen = false;
    renderRegionBar();
    loadDiscoverDeck();
  }

  function renderRegionBar() {
    const box = el.filterRegionChips;
    if (!box) return;
    box.className = 'relative block w-full lg:w-72';

    const label = activeRegion || 'Semua daerah';
    const triggerCls = activeRegion
      ? 'bg-[#fdeeff] text-[#b853cf] border-[#e7c4f5]'
      : 'bg-white text-[#6b5a75] border-[#e7c4f5]';

    const options = ['', ...REGIONS].map((r) => {
      const on = r === activeRegion;
      return `<button type="button" role="option" aria-selected="${on}" data-region="${escapeHtml(r)}"
        class="region-opt block w-full text-left px-3.5 py-2 rounded-xl text-[13px] transition ${on ? 'pink-gradient-bg text-white font-semibold' : 'text-[#5a4b66] hover:bg-[#fdeeff]'}">${r ? escapeHtml(r) : 'Semua daerah'}</button>`;
    }).join('');

    box.innerHTML = `
      <button type="button" class="region-trigger w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-full border text-[13px] font-medium transition hover:bg-[#fdf2ff] ${triggerCls}" aria-haspopup="listbox" aria-expanded="${regionPopOpen}">
        <span class="truncate">${escapeHtml(label)}</span>
        <svg class="w-4 h-4 flex-shrink-0 transition-transform ${regionPopOpen ? 'rotate-180' : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
      </button>
      ${regionPopOpen ? `
        <div class="region-pop absolute left-0 right-0 top-full mt-3 z-30 bg-white rounded-2xl border border-[#f0d6f8] shadow-[0_14px_36px_rgba(178,72,212,0.22)]">
          <span class="absolute -top-[7px] left-8 w-3 h-3 bg-white rotate-45 border-l border-t border-[#f0d6f8]"></span>
          <div class="region-pop-list relative max-h-[232px] overflow-y-auto p-2" role="listbox">${options}</div>
        </div>` : ''}
    `;

    box.querySelector('.region-trigger').addEventListener('click', () => {
      regionPopOpen = !regionPopOpen;
      renderRegionBar();
    });

    if (regionPopOpen) {
      const list = box.querySelector('.region-pop-list');
      box.querySelectorAll('.region-opt').forEach((b) => {
        b.addEventListener('click', () => pickRegion(b.dataset.region));
      });
      // Gulir otomatis ke daerah yang sedang dipilih
      const cur = list.querySelector('[aria-selected="true"]');
      if (cur && activeRegion) list.scrollTop = Math.max(0, cur.offsetTop - list.clientHeight / 2 + cur.offsetHeight / 2);
    }

    if (!regionPopBound) {
      regionPopBound = true;
      document.addEventListener('pointerdown', (e) => {
        if (regionPopOpen && el.filterRegionChips && !el.filterRegionChips.contains(e.target)) {
          regionPopOpen = false;
          renderRegionBar();
        }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && regionPopOpen) {
          regionPopOpen = false;
          renderRegionBar();
        }
      });
    }
  }

  // --- CAPTCHA (login) ---
  function refreshCaptcha() {
    const c = el.captchaCanvas;
    if (!c) return;
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const rnd = crypto.getRandomValues(new Uint32Array(5));
    captchaCode = Array.from(rnd, (n) => chars[n % chars.length]).join('');

    const ctx = c.getContext('2d');
    const w = c.width, h = c.height;
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#fdeeff');
    bg.addColorStop(1, '#f3cdfd');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle = `rgba(${160 + Math.random() * 60}, 70, ${200 + Math.random() * 55}, 0.4)`;
      ctx.lineWidth = 1 + Math.random() * 1.4;
      ctx.beginPath();
      ctx.moveTo(Math.random() * w, Math.random() * h);
      ctx.bezierCurveTo(Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h);
      ctx.stroke();
    }

    ctx.textBaseline = 'middle';
    const step = w / (captchaCode.length + 0.6);
    [...captchaCode].forEach((ch, i) => {
      ctx.save();
      ctx.translate(step * (i + 0.8), h / 2 + (Math.random() * 8 - 4));
      ctx.rotate((Math.random() - 0.5) * 0.7);
      ctx.font = `700 ${24 + Math.random() * 5}px Poppins, sans-serif`;
      ctx.fillStyle = ['#8b1fb0', '#c026d3', '#6b1d8c', '#d946ef'][i % 4];
      ctx.textAlign = 'center';
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    });

    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(120, 40, 160, ${Math.random() * 0.35})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6);
    }
    if (el.loginCaptcha) el.loginCaptcha.value = '';
  }

  // --- EVENT LISTENERS ---
  function setupListeners() {
    initRegionUI();
    refreshCaptcha();
    el.btnCaptchaRefresh?.addEventListener('click', refreshCaptcha);

    el.btnGotoRegister.addEventListener('click', () => {
      el.loginError.classList.add('hidden');
      switchScreen('register');
    });

    el.btnBackLogin.addEventListener('click', () => {
      el.regError.classList.add('hidden');
      switchScreen('login');
    });

    const socialInfo = () => showToast('Social sign-in is not enabled yet — register with email above.');
    el.btnOauthGoogle.addEventListener('click', socialInfo);
    el.btnOauthFacebook.addEventListener('click', socialInfo);

    el.installBtns.forEach((btn) => {
      btn.addEventListener('click', triggerPwaInstall);
    });

    // Login Submit
    el.formLogin.addEventListener('submit', async (e) => {
      e.preventDefault();
      el.loginError.classList.add('hidden');
      if ((el.loginCaptcha.value || '').trim().toUpperCase() !== captchaCode) {
        el.loginError.textContent = 'Captcha salah, coba lagi.';
        el.loginError.classList.remove('hidden');
        refreshCaptcha();
        el.loginCaptcha.focus();
        return;
      }
      try {
        const data = await api('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            username: el.loginUsername.value,
            password: el.loginPassword.value,
            phone: el.loginPhone.value,
          }),
        });
        currentUser = data.user;
        onAuthSuccess();
      } catch (err) {
        el.loginError.textContent = err.message;
        refreshCaptcha();
        el.loginError.classList.remove('hidden');
      }
    });

    // Register Submit
    el.formRegister.addEventListener('submit', async (e) => {
      e.preventDefault();
      el.regError.classList.add('hidden');
      try {
        const data = await api('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            username: el.regUsername.value,
            password: el.regPassword.value,
            phone: el.regPhone.value,
            email: el.regEmail.value,
            birthdate: el.regBirthday.value,
          }),
        });
        // Akun jadi -> keluar dulu, user harus login lagi
        const newUsername = el.regUsername.value;
        const newPhone = el.regPhone.value;
        try { await api('/api/auth/logout', { method: 'POST' }); } catch {}
        currentUser = null;
        el.formRegister.reset();
        el.loginUsername.value = newUsername;
        el.loginPassword.value = '';
        el.loginPhone.value = newPhone;
        el.loginError.classList.add('hidden');
        switchScreen('login');
        showToast('Akun berhasil dibuat! Silakan login.', 4000);
        el.loginPassword.focus();
      } catch (err) {
        el.regError.textContent = err.message;
        el.regError.classList.remove('hidden');
      }
    });

    // Bottom & Desktop Sidebar Navigation
    el.navTabBtns.forEach((btn) => {
      btn.addEventListener('click', () => switchScreen(btn.dataset.screen));
    });

    el.btnSidebarBrand?.addEventListener('click', () => {
      clearAllFilters();
      switchScreen('for-you');
      loadDiscoverDeck();
      showToast('For You refreshed');
    });

    el.btnSidebarProfile?.addEventListener('click', () => switchScreen('profile'));
    el.btnSidebarLogout?.addEventListener('click', () => el.btnLogout?.click());

    // Desktop For You Action Buttons
    el.btnDesktopPass?.addEventListener('click', () => {
      if (currentScreen === 'for-you' && activeCardEl && deckProfiles[currentCardIndex]) {
        animateSwipe(activeCardEl, 'left', deckProfiles[currentCardIndex]);
      }
    });

    el.btnDesktopLike?.addEventListener('click', () => {
      if (currentScreen === 'for-you' && activeCardEl && deckProfiles[currentCardIndex]) {
        animateSwipe(activeCardEl, 'right', deckProfiles[currentCardIndex]);
      }
    });

    el.btnDesktopInfo?.addEventListener('click', () => {
      const profile = deckProfiles[currentCardIndex];
      if (currentScreen === 'for-you' && profile) {
        openProfileDetailModal(profile, true);
      }
    });

    el.btnDesktopReport?.addEventListener('click', () => {
      const profile = deckProfiles[currentCardIndex];
      if (currentScreen === 'for-you' && profile) {
        openReportModal({ mode: 'account', user: profile, source: 'deck' });
      }
    });

    window.addEventListener('resize', syncDesktopChatPanes);

    // For You Controls
    el.btnForyouSearch.addEventListener('click', () => {
      switchScreen('search');
      setTimeout(() => el.typeSearchInput?.focus(), 60);
    });

    el.btnForyouLogo.addEventListener('click', () => {
      clearAllFilters();
      loadDiscoverDeck();
      showToast('For You refreshed');
    });

    el.activeFilterChip.addEventListener('click', () => {
      clearAllFilters();
      loadDiscoverDeck();
    });

    el.btnDeckRewind.addEventListener('click', async () => {
      try {
        await api('/api/discover/rewind', { method: 'POST' });
        loadDiscoverDeck();
      } catch (err) {
        showToast(err.message);
      }
    });

    el.btnDeckReset.addEventListener('click', async () => {
      try {
        await api('/api/discover/reset-deck', { method: 'POST' });
        loadDiscoverDeck();
      } catch (err) {
        showToast(err.message);
      }
    });

    // Filter: tombol "Lihat Profil"
    el.btnApplyFilter?.addEventListener('click', () => {
      switchScreen('for-you');
      loadDiscoverDeck();
    });

    // Onboarding: edit profil wajib
    el.onbAvatarBox.addEventListener('click', () => el.onbAvatarInput.click());
    el.onbAvatarInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const formData = new FormData();
      formData.append('photo', file);
      try {
        const res = await fetch('/api/profile/avatar', { method: 'POST', body: formData });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Upload gagal');
        currentUser.photos = data.photos;
        renderOnbAvatar();
        el.onbError.classList.add('hidden');
      } catch (err) {
        showOnbError(err.message);
      }
      e.target.value = '';
    });

    el.onbGenderBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        onbGender = btn.dataset.gender;
        renderOnbGender();
        el.onbError.classList.add('hidden');
      });
    });

    el.formOnboarding.addEventListener('submit', async (e) => {
      e.preventDefault();
      el.onbError.classList.add('hidden');
      const username = el.onbUsername.value.trim().replace(/^@+/, '');
      if (!currentUser?.photos?.length) return showOnbError('Foto profil wajib diisi.');
      if (!username) return showOnbError('Username wajib diisi.');
      if (!onbGender) return showOnbError('Pilih gender dulu.');
      if (!el.onbRegion.value) return showOnbError('Pilih daerah dulu.');

      try {
        const res = await api('/api/profile', {
          method: 'PUT',
          body: JSON.stringify(buildProfilePayload({
            username,
            name: currentUser.name || username,
            gender: genderToServer(onbGender),
            region: el.onbRegion.value,
            bio: el.onbBio ? el.onbBio.value.trim() : '',
            interestedIn: interestedInFor(onbGender),
          })),
        });
        currentUser = res.user;
        if (!normalizeGender(currentUser.gender)) currentUser.gender = onbGender;
        rememberGender(currentUser, onbGender);
        updateUserUI();
        showToast('Profil siap! Selamat datang di Next');
        startApp();
      } catch (err) {
        showOnbError(err.message);
      }
    });

    el.btnOnbLogout.addEventListener('click', () => el.btnLogout.click());

    // Search / What's Your Type
    el.typeSearchInput.addEventListener('input', () => {
      renderWhatsYourType(el.typeSearchInput.value);
    });

    el.typeSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const val = el.typeSearchInput.value.trim();
        activeFilter = { type: '', interest: '', q: val, label: val };
        switchScreen('for-you');
        loadDiscoverDeck();
      }
    });

    el.btnRunSearch.addEventListener('click', () => {
      const val = el.typeSearchInput.value.trim();
      if (!val) return;
      activeFilter = { type: '', interest: '', q: val, label: val };
      switchScreen('for-you');
      loadDiscoverDeck();
    });

    // Top search bars on What Type You Are & Profile forward to Search screen cleanly
    [el.whattypeSearchInput, el.profileSearchInput].forEach((inp) => {
      if (!inp) return;
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const val = inp.value.trim();
          el.typeSearchInput.value = val;
          inp.value = '';
          if (val) {
            activeFilter = { type: '', interest: '', q: val, label: val };
            switchScreen('for-you');
            loadDiscoverDeck();
          } else {
            switchScreen('search');
          }
        }
      });
    });

    // What Type You Are: Fanned Cards & Add Modal
    el.fannedCardsStage.addEventListener('click', () => {
      el.showcaseInterestInput.value = '';
      el.showcaseFileInput.value = '';
      el.showcasePreviewImg.classList.add('hidden');
      el.showcaseDropLabel.textContent = 'Tap to select a photo';
      el.modalShowcaseUpload.classList.remove('hidden');
    });

    el.btnCloseShowcase.addEventListener('click', () => el.modalShowcaseUpload.classList.add('hidden'));
    el.showcaseDropzone.addEventListener('click', () => el.showcaseFileInput.click());
    el.showcaseFileInput.addEventListener('change', () => {
      const file = el.showcaseFileInput.files[0];
      if (file) {
        el.showcasePreviewImg.src = URL.createObjectURL(file);
        el.showcasePreviewImg.classList.remove('hidden');
        el.showcaseDropLabel.textContent = file.name;
      }
    });

    el.formShowcaseUpload.addEventListener('submit', async (e) => {
      e.preventDefault();
      const file = el.showcaseFileInput.files[0];
      const interest = el.showcaseInterestInput.value.trim();
      if (!file || !interest) return;
      const formData = new FormData();
      formData.append('photo', file);
      formData.append('interest', interest);
      try {
        const res = await fetch('/api/interests/showcase', { method: 'POST', body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        currentUser.interests = data.interests;
        currentUser.photos = data.photos;
        el.modalShowcaseUpload.classList.add('hidden');
        updateUserUI();
        showToast(data.message);
      } catch (err) {
        showToast(err.message);
      }
    });

    el.btnOpenAddInterest.addEventListener('click', () => {
      el.inputCustomInterest.value = '';
      el.interestFileInput.value = '';
      el.interestFileName.textContent = 'No file selected';
      el.btnUploadInterestFile.classList.add('hidden');
      el.modalAddInterest.classList.remove('hidden');
    });

    el.btnCloseAddInterest.addEventListener('click', () => el.modalAddInterest.classList.add('hidden'));

    el.formAddCustomInterest.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = el.inputCustomInterest.value.trim();
      if (!name) return;
      try {
        const res = await api('/api/interests/custom', {
          method: 'POST',
          body: JSON.stringify({ name }),
        });
        currentUser.interests = res.interests;
        el.inputCustomInterest.value = '';
        renderWhatTypeYouAre();
        showToast(`Added #${res.added}`);
      } catch (err) {
        showToast(err.message);
      }
    });

    el.interestFileDropzone.addEventListener('click', () => el.interestFileInput.click());
    el.interestFileInput.addEventListener('change', () => {
      const file = el.interestFileInput.files[0];
      if (!file) return;
      el.interestFileName.textContent = `${file.name} (${Math.round(file.size / 1024)} KB)`;
      el.btnUploadInterestFile.classList.remove('hidden');
    });

    el.btnLoadSampleInterests.addEventListener('click', () => {
      const sample = ['music', 'photography', 'coffee', 'hiking', 'sports', 'meme'];
      const file = new File([new Blob([sample.join(', ')], { type: 'text/plain' })], 'my-interests.txt', { type: 'text/plain' });
      const dt = new DataTransfer();
      dt.items.add(file);
      el.interestFileInput.files = dt.files;
      el.interestFileName.textContent = `${file.name} (sample ready)`;
      el.btnUploadInterestFile.classList.remove('hidden');
    });

    el.btnUploadInterestFile.addEventListener('click', async () => {
      const file = el.interestFileInput.files[0];
      if (!file) return;
      const formData = new FormData();
      formData.append('interestFile', file);
      try {
        const res = await fetch('/api/interests/upload-file', { method: 'POST', body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        currentUser.interests = data.interests;
        el.modalAddInterest.classList.add('hidden');
        renderWhatTypeYouAre();
        showToast(data.message);
      } catch (err) {
        showToast(err.message);
      }
    });

    el.btnWhattypeNext.addEventListener('click', () => {
      showToast('Preferences updated');
      switchScreen('for-you');
    });

    // Profile Events
    el.profileAvatarBox.addEventListener('click', () => el.profileAvatarInput.click());
    el.profileAvatarInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const formData = new FormData();
      formData.append('photo', file);
      try {
        const res = await fetch('/api/profile/avatar', { method: 'POST', body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        currentUser.photos = data.photos;
        updateUserUI();
        showToast('Avatar updated');
      } catch (err) {
        showToast(err.message);
      }
      e.target.value = '';
    });

    el.profileMultiPhotoInput.addEventListener('change', async (e) => {
      const files = e.target.files;
      if (!files.length) return;
      const formData = new FormData();
      for (const f of files) formData.append('photos', f);
      try {
        const res = await fetch('/api/profile/photos', { method: 'POST', body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        currentUser.photos = data.photos;
        updateUserUI();
        showToast('Photos uploaded');
      } catch (err) {
        showToast(err.message);
      }
      e.target.value = '';
    });

    el.btnSaveProfile.addEventListener('click', async () => {
      try {
        const g = normalizeGender(el.profGender.value);
        const res = await api('/api/profile', {
          method: 'PUT',
          body: JSON.stringify({
            username: el.profUsername.value,
            birthdate: el.profBirthday.value,
            phone: el.profPhone.value,
            name: el.profName.value,
            job: el.profJob.value,
            location: el.profLocation.value,
            region: el.profRegion.value,
            bio: el.profBio.value,
            userType: el.profUserType.value,
            gender: genderToServer(g),
            interestedIn: interestedInFor(g),
          }),
        });
        currentUser = res.user;
        if (g) {
          if (!normalizeGender(currentUser.gender)) currentUser.gender = g;
          rememberGender(currentUser, g);
        }
        updateUserUI();
        loadDiscoverDeck();
        showToast('Profile saved');
      } catch (err) {
        showToast(err.message);
      }
    });

    el.btnLogout.addEventListener('click', async () => {
      try {
        await api('/api/auth/logout', { method: 'POST' });
        currentUser = null;
        if (socket) socket.close();
        switchScreen('login');
      } catch (err) {
        showToast(err.message);
      }
    });

    // Chat Events
    el.chatSearchInput.addEventListener('input', () => renderChatList(el.chatSearchInput.value));
    el.btnChatBack.addEventListener('click', () => {
      activeMatch = null;
      switchScreen('chat-list');
    });

    el.btnChatProfile.addEventListener('click', () => {
      if (activeMatch) openProfileDetailModal(activeMatch.user, false);
    });

    el.btnChatReport?.addEventListener('click', () => {
      if (!activeMatch) return;
      openReportModal({
        mode: 'account',
        user: activeMatch.user,
        matchId: activeMatch.id,
        source: 'chat',
      });
    });

    el.btnCloseReport?.addEventListener('click', closeReportModal);
    el.btnCancelReport?.addEventListener('click', closeReportModal);
    el.modalReport?.addEventListener('click', (e) => {
      if (e.target === el.modalReport) closeReportModal();
    });

    el.formReport?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!reportContext || !reportContext.user) return;
      if (!selectedReportReason) {
        el.reportError.textContent = 'Please select a reason.';
        el.reportError.classList.remove('hidden');
        return;
      }

      const ctx = reportContext;
      const alsoPass = ctx.source === 'deck' && Boolean(el.reportExtraCheckbox?.checked);
      const alsoUnmatch = ctx.source === 'chat' && Boolean(el.reportExtraCheckbox?.checked);

      el.btnSubmitReport.disabled = true;
      try {
        const res = await api('/api/discover/report', {
          method: 'POST',
          body: JSON.stringify({
            reportedId: ctx.user.id,
            messageId: ctx.mode === 'message' ? ctx.message?.id : undefined,
            matchId: ctx.matchId || undefined,
            reason: selectedReportReason,
            details: el.reportDetailsInput.value.trim(),
            alsoPass,
            alsoUnmatch,
          }),
        });
        closeReportModal();
        showToast('Report submitted. Thank you for keeping Next safe.');

        if (alsoPass) {
          el.modalProfileDetail.classList.add('hidden');
          if (deckProfiles[currentCardIndex]?.id === ctx.user.id) {
            currentCardIndex++;
            currentPhotoIndex = 0;
            renderDeckCards();
          }
        }
        if (res.unmatched) {
          el.modalProfileDetail.classList.add('hidden');
          activeMatch = null;
          switchScreen('chat-list');
          loadMatches();
        }
      } catch (err) {
        el.reportError.textContent = err.message;
        el.reportError.classList.remove('hidden');
      } finally {
        el.btnSubmitReport.disabled = false;
      }
    });

    el.btnChatUnmatch.addEventListener('click', async () => {
      if (!activeMatch) return;
      if (!confirm(`Unmatch ${activeMatch.user.name}?`)) return;
      try {
        await api(`/api/matches/${activeMatch.id}`, { method: 'DELETE' });
        activeMatch = null;
        switchScreen('chat-list');
        loadMatches();
      } catch (err) {
        showToast(err.message);
      }
    });

    el.formChatSend.addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = el.chatMessageInput.value.trim();
      if (!body || !activeMatch) return;
      el.chatMessageInput.value = '';
      try {
        await api(`/api/matches/${activeMatch.id}/messages`, {
          method: 'POST',
          body: JSON.stringify({ body }),
        });
      } catch (err) {
        showToast(err.message);
      }
    });

    el.chatMessageInput.addEventListener('input', () => {
      if (activeMatch && socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ event: 'typing', matchId: activeMatch.id }));
      }
    });

    // Detail Sheet
    el.btnCloseDetail.addEventListener('click', () => el.modalProfileDetail.classList.add('hidden'));
    el.modalProfileDetail.addEventListener('click', (e) => {
      if (e.target === el.modalProfileDetail) el.modalProfileDetail.classList.add('hidden');
    });
    el.detailCarouselPrev.addEventListener('click', () => {
      if (detailProfilePhotos.length <= 1) return;
      detailPhotoIdx = (detailPhotoIdx - 1 + detailProfilePhotos.length) % detailProfilePhotos.length;
      updateDetailCarouselPos();
    });
    el.detailCarouselNext.addEventListener('click', () => {
      if (detailProfilePhotos.length <= 1) return;
      detailPhotoIdx = (detailPhotoIdx + 1) % detailProfilePhotos.length;
      updateDetailCarouselPos();
    });

    // Match Celebration
    el.btnMatchKeepSwiping.addEventListener('click', closeMatchModal);
    el.btnMatchSend.addEventListener('click', async () => {
      const text = el.matchQuickInput.value.trim();
      if (!text || !pendingMatch) return;
      try {
        await api(`/api/matches/${pendingMatch.id}/messages`, {
          method: 'POST',
          body: JSON.stringify({ body: text }),
        });
        const matchId = pendingMatch.id;
        closeMatchModal();
        openChat(matchId);
      } catch (err) {
        showToast(err.message);
      }
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft' && currentScreen === 'for-you' && activeCardEl) {
        animateSwipe(activeCardEl, 'left', deckProfiles[currentCardIndex]);
      } else if (e.key === 'ArrowRight' && currentScreen === 'for-you' && activeCardEl) {
        animateSwipe(activeCardEl, 'right', deckProfiles[currentCardIndex]);
      } else if (e.key === 'Escape') {
        closeReportModal();
        el.modalProfileDetail.classList.add('hidden');
        el.modalAddInterest.classList.add('hidden');
        el.modalShowcaseUpload.classList.add('hidden');
        closeMatchModal();
      }
    });
  }

  // --- PWA INSTALLABLE APP (Mobile & Desktop) ---
  function isStandaloneMode() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  function isIosSafari() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  }

  function updateInstallButtons() {
    if (!el.installBtns) return;
    const canInstall = !isStandaloneMode() && (Boolean(deferredInstallPrompt) || isIosSafari());
    el.installBtns.forEach((btn) => {
      btn.classList.toggle('hidden', !canInstall);
    });
  }

  async function triggerPwaInstall() {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice.catch(() => ({ outcome: 'dismissed' }));
      if (choice.outcome === 'accepted') {
        showToast('Installing Next...');
      }
      deferredInstallPrompt = null;
      updateInstallButtons();
    } else if (isIosSafari()) {
      showToast('Tap Share (□↑) then "Add to Home Screen"', 4000);
    }
  }

  function initPwa() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      updateInstallButtons();
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      updateInstallButtons();
      showToast('Next installed!');
    });
    updateInstallButtons();
  }

  window.addEventListener('DOMContentLoaded', () => {
    initElements();
    setupListeners();
    initPwa();
    checkAuth();
  });
})();






const { Engine, World, Bodies, Events, Runner, Body } = Matter;

const SUPABASE_URL = "https://atudorbvxkuwxyrdfrez.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Ant794X3oOoH91YXrZm6Tg_THZqDo0J";
const EXCLUDED_LEADERBOARD_NICKNAME = "hlfrogram";
const SESSION_STORAGE_KEY = "chiikawa_session_user";

const FACE_BASE_URL = `${SUPABASE_URL}/storage/v1/object/public/chiikawa-faces/`;
const WALLPAPER_BASE_URL = `${SUPABASE_URL}/storage/v1/object/public/chiikawa-wallpaper/`;
const sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const LEVELS = [
  { level: 1,  radius: 16, score: 1 },
  { level: 2,  radius: 22, score: 2 },
  { level: 3,  radius: 29, score: 3 },
  { level: 4,  radius: 35, score: 5 },
  { level: 5,  radius: 42, score: 8 },
  { level: 6,  radius: 49, score: 11 },
  { level: 7,  radius: 56, score: 15 },
  { level: 8,  radius: 65, score: 20 },
  { level: 9,  radius: 75, score: 26 },
  { level: 10, radius: 86, score: 33 },
  { level: 11, radius: 98, score: 42 }
];

const SHOP_CATALOG = {
  skin: [
    { id: "default",    name: "기본 치이카와", desc: "기본 얼굴 스킨",         price: 0,  prefix: "Chii_Lv",   preview: `${FACE_BASE_URL}Chii_Lv1.png` },
    { id: "color_chii", name: "컬러 치이카와", desc: "Chii_2 컬러 스프라이트", price: 30, prefix: "Chii_2_Lv", preview: `${FACE_BASE_URL}Chii_2_Lv1.png` }
  ],
  theme: [
    { id: "cream",   name: "크림 기본",      desc: "이전 파스텔 크림 톤",    price: 0,   wallpaper: "",                                   bodyClass: "",               snow: false },
    { id: "snow_bg", name: "스노우 눈사람",  desc: "하늘색 설원 + 눈 내림",  price: 20,  wallpaper: "",                                   bodyClass: "theme-snow",     snow: true  },
    { id: "chii",    name: "Chii 배경",      desc: "Chii.jpg 월페이퍼",      price: 50,  wallpaper: `${WALLPAPER_BASE_URL}Chii.jpg`,      bodyClass: "theme-snow",     snow: false },
    { id: "hachi",   name: "Hachi 배경",     desc: "Hachi.jpg 월페이퍼",     price: 50,  wallpaper: `${WALLPAPER_BASE_URL}Hachi.jpg`,     bodyClass: "theme-mint",     snow: false },
    { id: "usa",     name: "Usa 배경",       desc: "Usa.jpg 월페이퍼",       price: 50,  wallpaper: `${WALLPAPER_BASE_URL}Usa.jpg`,       bodyClass: "theme-snow",     snow: false },
    { id: "rakko",   name: "Rakko 배경",     desc: "Rakko.jpg 월페이퍼",     price: 70,  wallpaper: `${WALLPAPER_BASE_URL}Rakko.jpg`,     bodyClass: "theme-lavender", snow: false },
    { id: "milky",   name: "Milky Way 배경", desc: "Milky_Way.jpg 프리미엄", price: 150, wallpaper: `${WALLPAPER_BASE_URL}Milky_Way.jpg`, bodyClass: "theme-snow",     snow: false }
  ]
};

const VALID_SKIN_IDS = new Set(SHOP_CATALOG.skin.map((s) => s.id));
const skinImagesCache = { default: {}, color_chii: {} };
const skinBoundsCache = { default: {}, color_chii: {} };

const CANVAS_W = 360;
const CANVAS_H = 540;
const DROP_Y = 48;
const DEADLINE_Y = 100;
const DEADLINE_MS = 1000;
const SHAKE_COST = 7;
const DELETE_ONE_COST = 5;
const SHAKE_DURATION_MS = 3000;
const SAFE_BUFFER_MS = 2500;

const canvas = document.getElementById("game-canvas");
const canvasWrapper = document.querySelector(".canvas-wrapper");
const ctx = canvas.getContext("2d");
const wallpaperBgEl = document.getElementById("wallpaper-bg");
const snowLayerEl = document.getElementById("snow-layer");
const scoreEl = document.getElementById("score");
const tokensEl = document.getElementById("tokens");
const floatingScoresEl = document.getElementById("floating-scores");
const nextPreviewEl = document.getElementById("next-preview");
const nextLevelLabelEl = document.getElementById("next-level-label");
const deadlineAlertEl = document.getElementById("deadline-alert");
const deadlineTextEl = document.getElementById("deadline-text");
const deadlineGaugeEl = document.getElementById("deadline-gauge");
const statusToastEl = document.getElementById("status-toast");
const onlineUsersListEl = document.getElementById("online-users-list");
const idleOverlay = document.getElementById("idle-overlay");
const startBtn = document.getElementById("start-btn");
const gameOverOverlay = document.getElementById("game-over-overlay");
const finalScoreEl = document.getElementById("final-score");
const earnedTokensEl = document.getElementById("earned-tokens");
const restartBtn = document.getElementById("restart-btn");
const quitRunBtn = document.getElementById("quit-run-btn");

const evolutionListEl = document.getElementById("evolution-list");
const unlockedCountEl = document.getElementById("unlocked-count");
const leaderboardListEl = document.getElementById("leaderboard-list");
const lbTabScoreBtn = document.getElementById("lb-tab-score");
const lbTabTokenBtn = document.getElementById("lb-tab-token");
const refreshLbBtn = document.getElementById("refresh-lb-btn");
const shakeBtn = document.getElementById("shake-btn");
const deleteOneBtn = document.getElementById("delete-one-btn");
const deleteOneLabelEl = document.getElementById("delete-one-label");
const toggleUiBtn = document.getElementById("toggle-ui-btn");

const openShopBtn = document.getElementById("open-shop-btn");
const shopModal = document.getElementById("shop-modal");
const closeShopBtn = document.getElementById("close-shop-btn");
const shopTokensEl = document.getElementById("shop-tokens");
const shopTabSkin = document.getElementById("shop-tab-skin");
const shopTabTheme = document.getElementById("shop-tab-theme");
const ownedOnlyBtn = document.getElementById("owned-only-btn");
const shopItemsEl = document.getElementById("shop-items");

const openSettingsBtn = document.getElementById("open-settings-btn");
const settingsModal = document.getElementById("settings-modal");
const closeSettingsBtn = document.getElementById("close-settings-btn");
const bugReportForm = document.getElementById("bug-report-form");
const bugReportInput = document.getElementById("bug-report-input");
const bugReportStatus = document.getElementById("bug-report-status");
const resetPrefsBtn = document.getElementById("reset-prefs-btn");

const openProfileBtn = document.getElementById("open-profile-btn");
const profileModal = document.getElementById("profile-modal");
const closeProfileBtn = document.getElementById("close-profile-btn");
const profileForm = document.getElementById("profile-form");
const profileNicknameInput = document.getElementById("profile-nickname-input");
const profileAvatarInput = document.getElementById("profile-avatar-input");
const profileAvatarPreview = document.getElementById("profile-avatar-preview");
const profileTypeBadge = document.getElementById("profile-type-badge");
const profileError = document.getElementById("profile-error");
const headerAvatarEl = document.getElementById("header-avatar");

const openMailBtn = document.getElementById("open-mail-btn");
const mailBadgeEl = document.getElementById("mail-badge");
const mailDotEl = document.getElementById("mail-dot");
const mailModal = document.getElementById("mail-modal");
const closeMailBtn = document.getElementById("close-mail-btn");
const claimAllMailBtn = document.getElementById("claim-all-mail-btn");
const deleteClaimedMailBtn = document.getElementById("delete-claimed-mail-btn");
const mailListEl = document.getElementById("mail-list");

const devModal = document.getElementById("dev-modal");
const closeDevBtn = document.getElementById("close-dev-btn");
const devRefreshUsersBtn = document.getElementById("dev-refresh-users");
const devUserSearchEl = document.getElementById("dev-user-search");
const devUsersListEl = document.getElementById("dev-users-list");
const devMailForm = document.getElementById("dev-mail-form");
const devToNick = document.getElementById("dev-to-nick");
const devMailTitle = document.getElementById("dev-mail-title");
const devMailBody = document.getElementById("dev-mail-body");
const devMailTokens = document.getElementById("dev-mail-tokens");
const devStatus = document.getElementById("dev-status");

const authModal = document.getElementById("auth-modal");
const tabLogin = document.getElementById("tab-login");
const tabSignup = document.getElementById("tab-signup");
const authForm = document.getElementById("auth-form");
const authNickname = document.getElementById("auth-nickname");
const authPassword = document.getElementById("auth-password");
const confirmWrap = document.getElementById("confirm-wrap");
const authPasswordConfirm = document.getElementById("auth-password-confirm");
const authError = document.getElementById("auth-error");
const authSubmit = document.getElementById("auth-submit");
const currentUserLabel = document.getElementById("current-user-label");
const logoutBtn = document.getElementById("logout-btn");

let authMode = "login";
let currentUser = null;
let currentMails = [];
let hasLoadedMailsOnce = false;
let lastUnclaimedMailCount = 0;
let mailPollTimer = null;
let devUsersCache = [];
let onlineUserNames = new Set();
let presenceChannel = null;
let lbMode = "score";
let shopTab = "skin";
let ownedOnlyFilter = false;
let isDraggingDrop = false;
let isDeleteMode = false;
let isBusyAction = false;
let canvasDpr = 1;

let userPrefs = {
  unlockedLevelsBySkin: {
    default: [1, 2, 3],
    color_chii: [1, 2, 3]
  },
  ownedSkins: ["default"],
  ownedThemes: ["cream"],
  equippedSkin: "default",
  equippedTheme: "cream",
  wallpaperFit: "cover",
  lv11BonusClaimed: false
};

let engine, world, runner;
let score = 0;
let bonusTokensThisRun = 0;
let dropCount = 0;
let maxReachedLevel = 3;
let currentLevel = 1;
let nextLevel = 1;
let dropX = CANVAS_W / 2;
let canDrop = true;
let isGameOver = false;
let isPlaying = false;
let isShaking = false;
let shakeIntervalId = null;
let shakeTimeoutId = null;
let dropCooldownId = null;
let safeUntil = 0;
let overLineTimers = new Map();
let toastTimer = null;

// 업데이트 노트 버전별 하나만 펼쳐지도록 제어
const versionDetailsList = Array.from(document.querySelectorAll(".version-details"));
versionDetailsList.forEach((details) => {
  details.addEventListener("toggle", () => {
    if (!details.open) return;
    versionDetailsList.forEach((other) => {
      if (other !== details) other.open = false;
    });
  });
});

// DPR 기반 캔버스 고해상도 동기화
function syncCanvasDpr() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const targetW = Math.round(CANVAS_W * dpr);
  const targetH = Math.round(CANVAS_H * dpr);
  if (dpr === canvasDpr && canvas.width === targetW && canvas.height === targetH) return;
  canvasDpr = dpr;
  canvas.width = targetW;
  canvas.height = targetH;
}

function hasValidKey() {
  return Boolean(SUPABASE_PUBLISHABLE_KEY) && !SUPABASE_PUBLISHABLE_KEY.includes("여기에_본인_키");
}

function getSkinConfig(skinId = userPrefs.equippedSkin) {
  return SHOP_CATALOG.skin.find((s) => s.id === skinId) || SHOP_CATALOG.skin[0];
}

function getThemeConfig() {
  return SHOP_CATALOG.theme.find((t) => t.id === userPrefs.equippedTheme) || SHOP_CATALOG.theme[0];
}

function measureAlphaBounds(img) {
  try {
    const size = 96;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const octx = off.getContext("2d");
    octx.drawImage(img, 0, 0, size, size);
    const data = octx.getImageData(0, 0, size, size).data;

    let minX = size, minY = size, maxX = -1, maxY = -1;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (data[(y * size + x) * 4 + 3] > 35) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return null;
    return {
      cx: (minX + maxX + 1) / 2 / size,
      cy: (minY + maxY + 1) / 2 / size,
      wRatio: (maxX - minX + 1) / size,
      hRatio: (maxY - minY + 1) / size
    };
  } catch {
    return null;
  }
}

function loadSkinImages(skinId = userPrefs.equippedSkin) {
  const skin = getSkinConfig(skinId);
  if (!skinImagesCache[skin.id]) skinImagesCache[skin.id] = {};
  if (!skinBoundsCache[skin.id]) skinBoundsCache[skin.id] = {};

  LEVELS.forEach((info) => {
    if (skinImagesCache[skin.id][info.level]) return;
    const url = `${FACE_BASE_URL}${skin.prefix}${info.level}.png`;
    const img = new Image();
    img.crossOrigin = "anonymous";
    const handleLoaded = (imageObj) => {
      skinImagesCache[skin.id][info.level] = imageObj;
      skinBoundsCache[skin.id][info.level] = measureAlphaBounds(imageObj);
      if (skin.id === userPrefs.equippedSkin) {
        renderEvolutionGuide();
        updateNextPreview();
      }
    };
    img.onload = () => handleLoaded(img);
    img.onerror = () => {
      const fallback = new Image();
      fallback.onload = () => handleLoaded(fallback);
      fallback.src = url;
    };
    img.src = url;
  });
}

function initSnowParticles() {
  snowLayerEl.querySelectorAll(".snowflake").forEach((n) => n.remove());
  for (let i = 0; i < 65; i++) {
    const flake = document.createElement("div");
    flake.className = "snowflake";
    const size = 4 + Math.random() * 7;
    flake.style.width = `${size}px`;
    flake.style.height = `${size}px`;
    flake.style.left = `${Math.random() * 100}%`;
    flake.style.animationDuration = `${3.8 + Math.random() * 5.2}s`;
    flake.style.animationDelay = `${-Math.random() * 6}s`;
    snowLayerEl.appendChild(flake);
  }
}

function applyThemeAndWallpaper() {
  const theme = getThemeConfig();
  const isUiHidden = document.body.classList.contains("ui-hidden");
  document.body.className = theme.bodyClass || "";
  if (theme.wallpaper) document.body.classList.add("has-wallpaper");
  if (userPrefs.wallpaperFit === "contain") document.body.classList.add("wp-fit-contain");
  if (isUiHidden) document.body.classList.add("ui-hidden");
  wallpaperBgEl.style.backgroundImage = theme.wallpaper ? `url("${theme.wallpaper}")` : "none";
  snowLayerEl.classList.toggle("hidden", !theme.snow);
  syncWallpaperFitButtons();
}

function syncWallpaperFitButtons() {
  document.querySelectorAll(".wallpaper-fit-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.fit === userPrefs.wallpaperFit);
  });
}

function prefsStorageKey(nick = currentUser ? currentUser.nickname : "guest") {
  return `chiikawa_prefs_${nick}`;
}

function normalizeUnlockedBySkin(raw) {
  const out = {};
  SHOP_CATALOG.skin.forEach((s) => {
    out[s.id] = [1, 2, 3];
  });
  if (raw && raw.unlockedLevelsBySkin && typeof raw.unlockedLevelsBySkin === "object") {
    Object.keys(raw.unlockedLevelsBySkin).forEach((skinId) => {
      if (VALID_SKIN_IDS.has(skinId) && Array.isArray(raw.unlockedLevelsBySkin[skinId])) {
        out[skinId] = Array.from(new Set([1, 2, 3, ...raw.unlockedLevelsBySkin[skinId]]));
      }
    });
  } else if (raw && Array.isArray(raw.unlockedLevels)) {
    out.default = Array.from(new Set([1, 2, 3, ...raw.unlockedLevels]));
  }
  return out;
}

function loadUserPrefs() {
  try {
    const raw = localStorage.getItem(prefsStorageKey());
    if (raw) {
      const p = JSON.parse(raw);
      const filteredSkins = (p.ownedSkins || []).filter((id) => VALID_SKIN_IDS.has(id));
      userPrefs = {
        unlockedLevelsBySkin: normalizeUnlockedBySkin(p),
        ownedSkins: Array.from(new Set(["default", ...filteredSkins])),
        ownedThemes: Array.from(new Set(["cream", ...(p.ownedThemes || [])])),
        equippedSkin: VALID_SKIN_IDS.has(p.equippedSkin) ? p.equippedSkin : "default",
        equippedTheme: p.equippedTheme || "cream",
        wallpaperFit: ["cover", "contain"].includes(p.wallpaperFit) ? p.wallpaperFit : "cover",
        lv11BonusClaimed: Boolean(p.lv11BonusClaimed)
      };
    } else {
      userPrefs = {
        unlockedLevelsBySkin: normalizeUnlockedBySkin(null),
        ownedSkins: ["default"],
        ownedThemes: ["cream"],
        equippedSkin: "default",
        equippedTheme: "cream",
        wallpaperFit: "cover",
        lv11BonusClaimed: false
      };
    }
  } catch {}
  applyThemeAndWallpaper();
}

function saveUserPrefs() {
  localStorage.setItem(prefsStorageKey(), JSON.stringify(userPrefs));
}

function renderOnlineUsers(names = []) {
  const unique = Array.from(new Set(names.filter(Boolean)));
  if (currentUser && !unique.includes(currentUser.nickname)) unique.unshift(currentUser.nickname);
  onlineUserNames = new Set(unique);
  onlineUsersListEl.textContent = `접속 중: ${unique.length}명`;
  if (!devModal.classList.contains("hidden")) renderDevUsers();
}

async function setupPresence() {
  if (presenceChannel) {
    try { await sbClient.removeChannel(presenceChannel); } catch {}
    presenceChannel = null;
  }
  if (!currentUser || !hasValidKey()) {
    renderOnlineUsers([]);
    return;
  }
  renderOnlineUsers([currentUser.nickname]);
  try {
    presenceChannel = sbClient.channel("chiikawa-online", {
      config: { presence: { key: currentUser.nickname } }
    });
    presenceChannel.on("presence", { event: "sync" }, () => {
      const state = presenceChannel.presenceState();
      renderOnlineUsers(Object.keys(state));
    });
    presenceChannel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await presenceChannel.track({ nickname: currentUser.nickname, at: Date.now() });
      }
    });
  } catch {}
}

function showToast(msg) {
  statusToastEl.textContent = msg;
  statusToastEl.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => statusToastEl.classList.add("hidden"), 2200);
}

function spawnFloatingScore(amount) {
  const el = document.createElement("span");
  el.className = "float-plus";
  el.textContent = `+${amount}`;
  floatingScoresEl.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function fetchUserByNickname(nickname) {
  const { data, error } = await sbClient.from("chiikawa_users").select("*").eq("nickname", nickname).maybeSingle();
  if (error) throw new Error(`DB 조회 실패: ${error.code || ""} ${error.message}`);
  return data;
}

async function createUser(nickname, passwordHash) {
  const accountType = nickname === EXCLUDED_LEADERBOARD_NICKNAME ? "developer" : "user";
  const { data, error } = await sbClient
    .from("chiikawa_users")
    .insert([{ nickname, password_hash: passwordHash, tokens: 0, best_score: 0, account_type: accountType, avatar_url: "" }])
    .select().single();
  if (error) throw new Error(`회원가입 실패: ${error.code || ""} ${error.message}`);
  return data;
}

async function updateUserStats(id, tokens, bestScore) {
  const { data, error } = await sbClient
    .from("chiikawa_users")
    .update({ tokens, best_score: bestScore })
    .eq("id", id).select().single();
  if (error) throw new Error(`기록 저장 실패: ${error.code || ""} ${error.message}`);
  return data;
}

async function updateUserProfile(id, nickname, avatarUrl) {
  const { data, error } = await sbClient
    .from("chiikawa_users")
    .update({ nickname, avatar_url: avatarUrl })
    .eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

async function loadLeaderboard() {
  if (!hasValidKey()) {
    leaderboardListEl.innerHTML = `<li class="lb-item">publishable key 설정 필요</li>`;
    return;
  }
  const orderCol = lbMode === "token" ? "tokens" : "best_score";
  const { data, error } = await sbClient
    .from("chiikawa_users")
    .select("nickname,best_score,tokens")
    .neq("nickname", EXCLUDED_LEADERBOARD_NICKNAME)
    .order(orderCol, { ascending: false }).limit(10);

  if (error || !data || !data.length) {
    leaderboardListEl.innerHTML = `<li class="lb-item">등록된 기록 없음</li>`;
    return;
  }
  leaderboardListEl.innerHTML = data.map((row, idx) => {
    const rank = idx + 1;
    const rankClass = rank <= 3 ? `lb-rank-${rank}` : "";
    const val = lbMode === "token" ? `${row.tokens} T` : row.best_score;
    return `<li class="lb-item ${rankClass}"><span>#${rank} ${escapeHtml(row.nickname)}</span><span>${val}</span></li>`;
  }).join("");
}

function triggerMailDotOrbit() {
  mailDotEl.classList.remove("orbit");
  void mailDotEl.offsetWidth;
  mailDotEl.classList.add("orbit");
}

function renderMails() {
  const unclaimedCount = currentMails.filter((m) => !m.claimed).length;
  mailBadgeEl.textContent = String(unclaimedCount);
  mailDotEl.classList.toggle("hidden", unclaimedCount === 0);

  if (hasLoadedMailsOnce && unclaimedCount > lastUnclaimedMailCount) {
    triggerMailDotOrbit();
  }
  hasLoadedMailsOnce = true;
  lastUnclaimedMailCount = unclaimedCount;

  claimAllMailBtn.disabled = unclaimedCount === 0;
  deleteClaimedMailBtn.disabled = !currentMails.some((m) => m.claimed);

  if (!currentMails.length) {
    mailListEl.innerHTML = `<p class="muted-note">받은 메일이 없습니다.</p>`;
    return;
  }
  mailListEl.innerHTML = currentMails.map((m) => `
    <div class="mail-card-item">
      <div class="mail-head"><span>${escapeHtml(m.title)}</span><span>토큰 +${m.token_reward}</span></div>
      <p class="shop-row-desc">${escapeHtml(m.body)} (from ${escapeHtml(m.from_nickname)})</p>
      <div class="mail-actions">
        <button class="mini-btn" data-claim-id="${m.id}" data-reward="${m.token_reward}" ${m.claimed ? "disabled" : ""}>
          ${m.claimed ? "수령 완료" : "수령하기"}
        </button>
        <button class="mini-btn mail-del-btn" data-delete-id="${m.id}" type="button">삭제</button>
      </div>
    </div>
  `).join("");
}

async function loadMails() {
  if (!currentUser || !hasValidKey()) return;
  const { data, error } = await sbClient
    .from("chiikawa_mails")
    .select("*")
    .eq("to_nickname", currentUser.nickname)
    .order("created_at", { ascending: false });
  if (error) return;
  currentMails = data || [];
  renderMails();
}

function startMailPolling() {
  if (mailPollTimer) clearInterval(mailPollTimer);
  mailPollTimer = setInterval(() => {
    if (currentUser && hasValidKey()) loadMails();
  }, 15000);
}

mailListEl.addEventListener("click", async (e) => {
  if (!currentUser || isBusyAction) return;
  const claimBtn = e.target.closest("button[data-claim-id]");
  if (claimBtn && !claimBtn.disabled) {
    isBusyAction = true;
    const id = claimBtn.dataset.claimId;
    const reward = Math.max(0, Number(claimBtn.dataset.reward) || 0);
    const prevTokens = currentUser.tokens;
    try {
      const { error: upErr } = await sbClient.from("chiikawa_mails").update({ claimed: true }).eq("id", id);
      if (upErr) throw upErr;
      currentUser.tokens += reward;
      tokensEl.textContent = currentUser.tokens;
      try {
        await updateUserStats(currentUser.id, currentUser.tokens, currentUser.best_score);
      } catch (statErr) {
        currentUser.tokens = prevTokens;
        tokensEl.textContent = prevTokens;
        await sbClient.from("chiikawa_mails").update({ claimed: false }).eq("id", id);
        throw statErr;
      }
      showToast(`메일 수령! 토큰 +${reward}`);
      await loadMails();
      await loadLeaderboard();
    } catch {
      showToast("메일 수령 실패");
    } finally {
      isBusyAction = false;
    }
    return;
  }

  const delBtn = e.target.closest("button[data-delete-id]");
  if (delBtn) {
    isBusyAction = true;
    const id = delBtn.dataset.deleteId;
    try {
      const { error: delErr } = await sbClient.from("chiikawa_mails").delete().eq("id", id);
      if (delErr) {
        showToast(`메일 삭제 실패: ${delErr.message}`);
        return;
      }
      showToast("메일이 삭제되었습니다");
      await loadMails();
    } finally {
      isBusyAction = false;
    }
  }
});

claimAllMailBtn.addEventListener("click", async () => {
  if (!currentUser || isBusyAction) return;
  const unclaimed = currentMails.filter((m) => !m.claimed);
  if (!unclaimed.length) return;
  isBusyAction = true;
  const totalReward = unclaimed.reduce((acc, m) => acc + (Number(m.token_reward) || 0), 0);
  const prevTokens = currentUser.tokens;
  const ids = unclaimed.map((m) => m.id);
  try {
    const { error: upErr } = await sbClient.from("chiikawa_mails").update({ claimed: true }).in("id", ids);
    if (upErr) throw upErr;
    currentUser.tokens += totalReward;
    tokensEl.textContent = currentUser.tokens;
    try {
      await updateUserStats(currentUser.id, currentUser.tokens, currentUser.best_score);
    } catch (statErr) {
      currentUser.tokens = prevTokens;
      tokensEl.textContent = prevTokens;
      await sbClient.from("chiikawa_mails").update({ claimed: false }).in("id", ids);
      throw statErr;
    }
    showToast(`전체 수령 완료! 토큰 +${totalReward}`);
    await loadMails();
    await loadLeaderboard();
  } catch {
    showToast("전체 수령 실패");
  } finally {
    isBusyAction = false;
  }
});

deleteClaimedMailBtn.addEventListener("click", async () => {
  if (!currentUser || isBusyAction) return;
  const claimedIds = currentMails.filter((m) => m.claimed).map((m) => m.id);
  if (!claimedIds.length) return;
  isBusyAction = true;
  try {
    const { error: delErr } = await sbClient.from("chiikawa_mails").delete().in("id", claimedIds);
    if (delErr) {
      showToast(`삭제 실패: ${delErr.message}`);
      return;
    }
    showToast(`확인한 메일 ${claimedIds.length}개 삭제 완료`);
    await loadMails();
  } finally {
    isBusyAction = false;
  }
});

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function syncAvatarUI() {
  const url = currentUser && currentUser.avatar_url ? currentUser.avatar_url.trim() : "";
  const bg = url ? `url("${url}")` : "none";
  headerAvatarEl.style.backgroundImage = bg;
  profileAvatarPreview.style.backgroundImage = bg;
}

function setAuthMode(mode) {
  authMode = mode;
  authError.textContent = "";
  const isLogin = mode === "login";
  tabLogin.classList.toggle("active", isLogin);
  tabSignup.classList.toggle("active", !isLogin);
  confirmWrap.classList.toggle("hidden", isLogin);
  authPasswordConfirm.required = !isLogin;
  authSubmit.textContent = isLogin ? "로그인" : "회원가입";
}
tabLogin.addEventListener("click", () => setAuthMode("login"));
tabSignup.addEventListener("click", () => setAuthMode("signup"));

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.textContent = "";
  const nickname = authNickname.value.trim();
  const password = authPassword.value;
  if (!nickname) {
    authError.textContent = "닉네임을 입력하세요.";
    return;
  }
  if (authMode === "signup" && password !== authPasswordConfirm.value) {
    authError.textContent = "비밀번호 확인이 일치하지 않습니다.";
    return;
  }
  if (!hasValidKey()) {
    authError.textContent = "game.js에 SUPABASE_PUBLISHABLE_KEY를 입력하세요.";
    return;
  }
  try {
    const hash = await sha256Hex(password);
    const existing = await fetchUserByNickname(nickname);
    if (authMode === "signup") {
      if (existing) { authError.textContent = "이미 존재하는 닉네임입니다."; return; }
      currentUser = await createUser(nickname, hash);
    } else {
      if (!existing || existing.password_hash !== hash) { authError.textContent = "닉네임 또는 비밀번호가 올바르지 않습니다."; return; }
      currentUser = existing;
    }
    hasLoadedMailsOnce = false;
    lastUnclaimedMailCount = 0;
    localStorage.setItem(SESSION_STORAGE_KEY, currentUser.nickname);
    currentUserLabel.textContent = currentUser.nickname;
    tokensEl.textContent = currentUser.tokens;
    syncAvatarUI();
    loadUserPrefs();
    loadSkinImages(userPrefs.equippedSkin);
    renderEvolutionGuide();
    loadMails();
    startMailPolling();
    setupPresence();
    authModal.classList.add("hidden");
    loadLeaderboard();
    showIdleScreen();
  } catch (err) {
    authError.textContent = err.message || "오류가 발생했습니다.";
  }
});

logoutBtn.addEventListener("click", async () => {
  clearShakeTimers();
  if (mailPollTimer) { clearInterval(mailPollTimer); mailPollTimer = null; }
  if (presenceChannel) {
    try { await sbClient.removeChannel(presenceChannel); } catch {}
    presenceChannel = null;
  }
  localStorage.removeItem(SESSION_STORAGE_KEY);
  currentUser = null;
  currentMails = [];
  hasLoadedMailsOnce = false;
  lastUnclaimedMailCount = 0;
  mailBadgeEl.textContent = "0";
  mailDotEl.classList.add("hidden");
  renderOnlineUsers([]);
  profileModal.classList.add("hidden");
  authModal.classList.remove("hidden");
  showIdleScreen();
});

openProfileBtn.addEventListener("click", () => {
  if (!currentUser) return;
  profileError.textContent = "";
  profileNicknameInput.value = currentUser.nickname;
  profileAvatarInput.value = currentUser.avatar_url || "";
  profileTypeBadge.textContent = currentUser.account_type || "user";
  syncAvatarUI();
  profileModal.classList.remove("hidden");
});
closeProfileBtn.addEventListener("click", () => profileModal.classList.add("hidden"));

profileForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser || isBusyAction) return;
  const oldNick = currentUser.nickname;
  const newNick = profileNicknameInput.value.trim();
  const newAvatar = profileAvatarInput.value.trim();
  if (!newNick) {
    profileError.textContent = "닉네임을 입력하세요.";
    return;
  }
  isBusyAction = true;
  try {
    const updated = await updateUserProfile(currentUser.id, newNick, newAvatar);
    if (oldNick !== newNick) {
      const oldPrefs = localStorage.getItem(prefsStorageKey(oldNick));
      if (oldPrefs && !localStorage.getItem(prefsStorageKey(newNick))) {
        localStorage.setItem(prefsStorageKey(newNick), oldPrefs);
      }
      await sbClient.from("chiikawa_mails").update({ to_nickname: newNick }).eq("to_nickname", oldNick);
    }
    currentUser = { ...currentUser, ...updated };
    localStorage.setItem(SESSION_STORAGE_KEY, currentUser.nickname);
    currentUserLabel.textContent = currentUser.nickname;
    syncAvatarUI();
    setupPresence();
    profileModal.classList.add("hidden");
    await loadMails();
    await loadLeaderboard();
    showToast("프로필이 저장되었습니다");
  } catch (err) {
    profileError.textContent = err.message || "저장 실패";
  } finally {
    isBusyAction = false;
  }
});

openMailBtn.addEventListener("click", () => { loadMails(); mailModal.classList.remove("hidden"); });
closeMailBtn.addEventListener("click", () => mailModal.classList.add("hidden"));

openSettingsBtn.addEventListener("click", () => {
  bugReportStatus.textContent = "";
  syncWallpaperFitButtons();
  settingsModal.classList.remove("hidden");
});
closeSettingsBtn.addEventListener("click", () => settingsModal.classList.add("hidden"));

document.querySelectorAll(".wallpaper-fit-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    userPrefs.wallpaperFit = btn.dataset.fit;
    saveUserPrefs();
    applyThemeAndWallpaper();
    showToast("배경 크기가 변경되었습니다");
  });
});

bugReportForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const content = bugReportInput.value.trim();
  if (!content || !hasValidKey()) return;
  const { error } = await sbClient.from("chiikawa_mails").insert([{
    to_nickname: EXCLUDED_LEADERBOARD_NICKNAME,
    from_nickname: currentUser ? currentUser.nickname : "guest",
    title: "버그 제보",
    body: content,
    token_reward: 0,
    claimed: false
  }]);
  bugReportStatus.textContent = error ? `제보 실패: ${error.message}` : "버그 제보가 전송되었습니다.";
  if (!error) bugReportInput.value = "";
});

resetPrefsBtn.addEventListener("click", async () => {
  if (isBusyAction) return;
  isBusyAction = true;
  showIdleScreen();

  const prevTokens = currentUser ? currentUser.tokens : 0;
  localStorage.removeItem(prefsStorageKey());
  loadUserPrefs();

  if (currentUser && hasValidKey()) {
    currentUser.tokens = 0;
    tokensEl.textContent = "0";
    shopTokensEl.textContent = "0";
    try {
      await updateUserStats(currentUser.id, 0, currentUser.best_score);
      await loadLeaderboard();
    } catch {
      currentUser.tokens = prevTokens;
      tokensEl.textContent = String(prevTokens);
      shopTokensEl.textContent = String(prevTokens);
      showToast("토큰 초기화 저장 실패");
    }
  }

  loadSkinImages(userPrefs.equippedSkin);
  renderEvolutionGuide();
  renderShopItems();
  settingsModal.classList.add("hidden");
  showToast("게임 종료 및 토큰/설정 초기화 완료");
  isBusyAction = false;
});

window.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "d") {
    e.preventDefault();
    devStatus.textContent = "";
    loadDevUsers();
    devModal.classList.remove("hidden");
  }
});
closeDevBtn.addEventListener("click", () => devModal.classList.add("hidden"));
devRefreshUsersBtn.addEventListener("click", loadDevUsers);
devUserSearchEl.addEventListener("input", renderDevUsers);

function renderDevUsers() {
  const q = devUserSearchEl.value.trim().toLowerCase();
  const filtered = devUsersCache.filter((u) => {
    const nick = (u.nickname || "").toLowerCase();
    const type = (u.account_type || "user").toLowerCase();
    return !q || nick.includes(q) || type.includes(q);
  });
  devUsersListEl.innerHTML = filtered.map((u) => {
    const isOnline = onlineUserNames.has(u.nickname);
    return `
      <div class="dev-row" data-nick="${escapeHtml(u.nickname)}">
        <span class="dev-user-main">
          ${isOnline ? `<span class="online-dot" title="접속 중"></span>` : ""}
          <strong>${escapeHtml(u.nickname)}</strong> (${escapeHtml(u.account_type || "user")})
        </span>
        <span>T:${u.tokens} / S:${u.best_score}</span>
      </div>
    `;
  }).join("") || `<p class="muted-note">일치하는 계정이 없습니다.</p>`;
}

devUsersListEl.addEventListener("click", (e) => {
  const row = e.target.closest(".dev-row[data-nick]");
  if (!row) return;
  devToNick.value = row.dataset.nick;
  devStatus.textContent = `받는 닉네임: ${row.dataset.nick}`;
});

async function loadDevUsers() {
  if (!hasValidKey()) return;
  const { data } = await sbClient.from("chiikawa_users").select("nickname,account_type,tokens,best_score").order("created_at", { ascending: false });
  devUsersCache = data || [];
  renderDevUsers();
}

devMailForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const toNick = devToNick.value.trim();
  const title = devMailTitle.value.trim();
  const body = devMailBody.value.trim();
  const tokenReward = Math.max(0, Number(devMailTokens.value) || 0);
  const { error } = await sbClient.from("chiikawa_mails").insert([{
    to_nickname: toNick,
    from_nickname: currentUser ? currentUser.nickname : "developer",
    title, body, token_reward: tokenReward, claimed: false
  }]);
  devStatus.textContent = error ? `발송 실패: ${error.message}` : "메일 발송 완료";
  if (!error) {
    devMailTitle.value = "";
    devMailBody.value = "";
    devMailTokens.value = "0";
    if (currentUser && toNick === currentUser.nickname) loadMails();
  }
});

lbTabScoreBtn.addEventListener("click", () => { lbMode = "score"; lbTabScoreBtn.classList.add("active"); lbTabTokenBtn.classList.remove("active"); loadLeaderboard(); });
lbTabTokenBtn.addEventListener("click", () => { lbMode = "token"; lbTabTokenBtn.classList.add("active"); lbTabScoreBtn.classList.remove("active"); loadLeaderboard(); });
refreshLbBtn.addEventListener("click", loadLeaderboard);

function updateShopAvailability() {
  openShopBtn.disabled = Boolean(isPlaying && !isGameOver);
}

openShopBtn.addEventListener("click", () => {
  if (isPlaying && !isGameOver) {
    showToast("게임 진행 중에는 상점에 들어갈 수 없습니다");
    return;
  }
  shopTokensEl.textContent = currentUser ? currentUser.tokens : 0;
  renderShopItems();
  shopModal.classList.remove("hidden");
});
closeShopBtn.addEventListener("click", () => shopModal.classList.add("hidden"));

shopTabSkin.addEventListener("click", () => { shopTab = "skin"; shopTabSkin.classList.add("active"); shopTabTheme.classList.remove("active"); renderShopItems(); });
shopTabTheme.addEventListener("click", () => { shopTab = "theme"; shopTabTheme.classList.add("active"); shopTabSkin.classList.remove("active"); renderShopItems(); });

ownedOnlyBtn.addEventListener("click", () => {
  ownedOnlyFilter = !ownedOnlyFilter;
  ownedOnlyBtn.classList.toggle("active", ownedOnlyFilter);
  ownedOnlyBtn.textContent = `구매한 것만: ${ownedOnlyFilter ? "ON" : "OFF"}`;
  renderShopItems();
});

function renderShopItems() {
  const ownedSet = shopTab === "skin" ? userPrefs.ownedSkins : userPrefs.ownedThemes;
  const equippedId = shopTab === "skin" ? userPrefs.equippedSkin : userPrefs.equippedTheme;
  const items = SHOP_CATALOG[shopTab].filter((it) => !ownedOnlyFilter || ownedSet.includes(it.id));
  if (!items.length) { shopItemsEl.innerHTML = `<p class="muted-note">구매한 항목이 없습니다.</p>`; return; }

  shopItemsEl.innerHTML = items.map((item) => {
    const owned = ownedSet.includes(item.id);
    const equipped = equippedId === item.id;
    const previewStyle = shopTab === "skin"
      ? `background-image:url("${item.preview}");background-color:#fffdf9;background-size:contain;background-repeat:no-repeat;`
      : item.wallpaper ? `background-image:url("${item.wallpaper}");` : item.id === "snow_bg" ? `background:linear-gradient(180deg,#9fd0ff,#e4f2ff);` : `background:#f3efe9;`;
    return `
      <div class="shop-row">
        <div class="shop-row-left">
          <div class="shop-preview" style="${previewStyle}"></div>
          <div>
            <div class="shop-row-name">${escapeHtml(item.name)}</div>
            <div class="shop-row-desc">${escapeHtml(item.desc)}</div>
          </div>
        </div>
        <button class="mini-btn" data-id="${item.id}" ${equipped ? "disabled" : ""}>
          ${equipped ? "장착 중" : owned ? "장착" : `구매 (${item.price}T)`}
        </button>
      </div>
    `;
  }).join("");

  shopItemsEl.querySelectorAll("button[data-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (isBusyAction) return;
      const id = btn.dataset.id;
      const item = SHOP_CATALOG[shopTab].find((x) => x.id === id);
      if (!item) return;

      const prevTokens = currentUser ? currentUser.tokens : 0;
      const prevPrefs = JSON.parse(JSON.stringify(userPrefs));
      const isPurchase = shopTab === "skin" ? !userPrefs.ownedSkins.includes(id) : !userPrefs.ownedThemes.includes(id);

      if (isPurchase) {
        if (!currentUser || currentUser.tokens < item.price) {
          showToast("토큰이 부족합니다");
          return;
        }
        currentUser.tokens -= item.price;
        if (shopTab === "skin") userPrefs.ownedSkins.push(id);
        else userPrefs.ownedThemes.push(id);
      }

      if (shopTab === "skin") {
        userPrefs.equippedSkin = id;
        if (!userPrefs.unlockedLevelsBySkin[id]) userPrefs.unlockedLevelsBySkin[id] = [1, 2, 3];
        loadSkinImages(id);
        renderEvolutionGuide();
        updateNextPreview();
      } else {
        userPrefs.equippedTheme = id;
        applyThemeAndWallpaper();
      }

      tokensEl.textContent = currentUser ? currentUser.tokens : 0;
      shopTokensEl.textContent = currentUser ? currentUser.tokens : 0;

      if (currentUser && isPurchase) {
        isBusyAction = true;
        try {
          await updateUserStats(currentUser.id, currentUser.tokens, currentUser.best_score);
          saveUserPrefs();
          await loadLeaderboard();
        } catch {
          currentUser.tokens = prevTokens;
          userPrefs = prevPrefs;
          tokensEl.textContent = prevTokens;
          shopTokensEl.textContent = prevTokens;
          applyThemeAndWallpaper();
          loadSkinImages(userPrefs.equippedSkin);
          renderEvolutionGuide();
          showToast("구매 저장 실패로 롤백되었습니다");
          renderShopItems();
          return;
        } finally {
          isBusyAction = false;
        }
      } else {
        saveUserPrefs();
      }
      renderShopItems();
    });
  });
}

function getCurrentSkinUnlockedList() {
  const skinId = userPrefs.equippedSkin || "default";
  if (!userPrefs.unlockedLevelsBySkin[skinId]) {
    userPrefs.unlockedLevelsBySkin[skinId] = [1, 2, 3];
  }
  return userPrefs.unlockedLevelsBySkin[skinId];
}

function isLevelUnlocked(lv) {
  return lv <= 3 || getCurrentSkinUnlockedList().includes(lv);
}

function unlockLevel(lv) {
  const list = getCurrentSkinUnlockedList();
  if (!list.includes(lv)) {
    list.push(lv);
    saveUserPrefs();
    renderEvolutionGuide();
  }
}

function renderEvolutionGuide() {
  const skinId = userPrefs.equippedSkin || "default";
  const skin = getSkinConfig(skinId);
  const imgs = skinImagesCache[skinId] || {};
  unlockedCountEl.textContent = `${LEVELS.filter((l) => isLevelUnlocked(l.level)).length} / 11`;
  evolutionListEl.innerHTML = LEVELS.map((info) => {
    const unlocked = isLevelUnlocked(info.level);
    const px = Math.round(14 + ((info.level - 1) / 10) * 18);
    const imgSrc = imgs[info.level] ? imgs[info.level].src : `${FACE_BASE_URL}${skin.prefix}${info.level}.png`;
    return `
      <div class="evo-step" title="${skin.name} Lv.${info.level}">
        <div class="evo-thumb" style="width:${px}px;height:${px}px;">
          ${unlocked ? `<img src="${imgSrc}" alt="Lv${info.level}" onerror="this.style.display='none'">` : `<span class="evo-locked">?</span>`}
        </div>
        <span class="evo-num">${info.level}</span>
      </div>
    `;
  }).join("");
}

function getSpawnLevel() {
  if (dropCount < 5) return Math.random() < 0.7 ? 1 : 2;
  const maxPool = Math.min(5, 2 + Math.floor(dropCount / 6) + (maxReachedLevel >= 6 ? 1 : 0));
  return Math.floor(Math.random() * maxPool) + 1;
}

function updateNextPreview() {
  const skinId = userPrefs.equippedSkin || "default";
  const skin = getSkinConfig(skinId);
  const imgs = skinImagesCache[skinId] || {};
  const info = LEVELS[nextLevel - 1];
  const imgSrc = imgs[nextLevel] ? imgs[nextLevel].src : `${FACE_BASE_URL}${skin.prefix}${nextLevel}.png`;
  nextPreviewEl.innerHTML = `<img src="${imgSrc}" alt="Lv${nextLevel}" onerror="this.style.display='none'">`;
  nextLevelLabelEl.textContent = `Lv.${info.level}`;
}

function clearShakeTimers() {
  if (shakeIntervalId) { clearInterval(shakeIntervalId); shakeIntervalId = null; }
  if (shakeTimeoutId) { clearTimeout(shakeTimeoutId); shakeTimeoutId = null; }
  if (dropCooldownId) { clearTimeout(dropCooldownId); dropCooldownId = null; }
}

function showIdleScreen() {
  clearShakeTimers();
  if (runner) Runner.stop(runner);
  if (engine) World.clear(engine.world);
  isPlaying = false;
  isGameOver = false;
  isShaking = false;
  isDeleteMode = false;
  isDraggingDrop = false;
  canvasWrapper.classList.remove("shaking", "delete-mode");
  deadlineAlertEl.classList.add("hidden");
  gameOverOverlay.classList.add("hidden");
  idleOverlay.classList.remove("hidden");
  updateShopAvailability();
  updateActionButtons();
}

function initGame() {
  clearShakeTimers();
  if (runner) Runner.stop(runner);
  if (engine) World.clear(engine.world);

  engine = Engine.create({ positionIterations: 8, velocityIterations: 8 });
  world = engine.world;
  runner = Runner.create();

  const t = 40;
  World.add(world, [
    Bodies.rectangle(CANVAS_W / 2, CANVAS_H + t / 2, CANVAS_W + t * 2, t, { isStatic: true, friction: 0.5 }),
    Bodies.rectangle(CANVAS_W / 2, -t / 2, CANVAS_W + t * 2, t, { isStatic: true, restitution: 0.2 }),
    Bodies.rectangle(-t / 2, CANVAS_H / 2, t, CANVAS_H * 2, { isStatic: true, friction: 0.2 }),
    Bodies.rectangle(CANVAS_W + t / 2, CANVAS_H / 2, t, CANVAS_H * 2, { isStatic: true, friction: 0.2 })
  ]);

  score = 0;
  bonusTokensThisRun = 0;
  dropCount = 0;
  maxReachedLevel = 3;
  scoreEl.textContent = "0";
  tokensEl.textContent = currentUser ? currentUser.tokens : 0;

  currentLevel = getSpawnLevel();
  nextLevel = getSpawnLevel();
  updateNextPreview();
  dropX = CANVAS_W / 2;
  canDrop = true;
  isGameOver = false;
  isPlaying = true;
  isShaking = false;
  isDeleteMode = false;
  isDraggingDrop = false;
  safeUntil = 0;
  canvasWrapper.classList.remove("shaking", "delete-mode");
  overLineTimers.clear();
  deadlineAlertEl.classList.add("hidden");
  idleOverlay.classList.add("hidden");
  gameOverOverlay.classList.add("hidden");
  updateShopAvailability();
  updateActionButtons();

  Events.on(engine, "collisionStart", (event) => {
    if (isGameOver) return;
    event.pairs.forEach(({ bodyA, bodyB }) => {
      if (bodyA.level && bodyB.level && bodyA.level === bodyB.level) {
        if (bodyA.isMerging || bodyB.isMerging) return;
        const level = bodyA.level;
        bodyA.isMerging = true;
        bodyB.isMerging = true;

        const midX = (bodyA.position.x + bodyB.position.x) / 2;
        const midY = (bodyA.position.y + bodyB.position.y) / 2;
        World.remove(world, [bodyA, bodyB]);
        overLineTimers.delete(bodyA.id);
        overLineTimers.delete(bodyB.id);

        if (level >= 11) {
          score += 50;
          scoreEl.textContent = score;
          spawnFloatingScore(50);
          showToast("Lv.11 소멸!");
          return;
        }

        const nextInfo = LEVELS[level];
        maxReachedLevel = Math.max(maxReachedLevel, nextInfo.level);
        unlockLevel(nextInfo.level);
        World.add(world, createCharacterBody(midX, midY, nextInfo.level));

        score += nextInfo.score;
        scoreEl.textContent = score;
        spawnFloatingScore(nextInfo.score);

        if (nextInfo.level === 11 && !userPrefs.lv11BonusClaimed) {
          userPrefs.lv11BonusClaimed = true;
          bonusTokensThisRun += 5;
          saveUserPrefs();
          showToast("Lv.11 달성! 토큰 +5");
        }
      }
    });
  });

  Runner.run(runner, engine);
}

function createCharacterBody(x, y, level) {
  const info = LEVELS[level - 1];
  const body = Bodies.circle(x, y, info.radius, {
    restitution: 0.35,
    friction: 0.35,
    density: 0.002 + level * 0.0004
  });
  body.level = level;
  body.isMerging = false;
  body.createdAt = Date.now();
  return body;
}

function clampDropX(x, level) {
  const info = LEVELS[level - 1];
  return Math.max(info.radius + 2, Math.min(CANVAS_W - info.radius - 2, x));
}

function dropCharacter() {
  if (!canDrop || !isPlaying || isGameOver || isShaking || isDeleteMode) return;
  canDrop = false;
  World.add(world, createCharacterBody(clampDropX(dropX, currentLevel), DROP_Y, currentLevel));
  dropCount += 1;
  currentLevel = nextLevel;
  nextLevel = getSpawnLevel();
  updateNextPreview();
  dropCooldownId = setTimeout(() => { canDrop = true; }, 420);
}

function updateActionButtons() {
  const hasShake = Boolean(currentUser && currentUser.tokens >= SHAKE_COST);
  const hasDel = Boolean(currentUser && currentUser.tokens >= DELETE_ONE_COST);
  shakeBtn.disabled = !isPlaying || isGameOver || isShaking || isDeleteMode || !hasShake;
  deleteOneBtn.disabled = !isPlaying || isGameOver || isShaking || (!isDeleteMode && !hasDel);
  quitRunBtn.disabled = !isPlaying || isGameOver;
  deleteOneBtn.classList.toggle("active-mode", isDeleteMode);
  canvasWrapper.classList.toggle("delete-mode", isDeleteMode);
  deleteOneLabelEl.textContent = isDeleteMode ? "취소" : "하나 삭제";
}

shakeBtn.addEventListener("click", async () => {
  if (shakeBtn.disabled || !currentUser || isBusyAction) return;
  isBusyAction = true;
  const prevTokens = currentUser.tokens;
  currentUser.tokens -= SHAKE_COST;
  tokensEl.textContent = currentUser.tokens;
  isShaking = true;
  safeUntil = Date.now() + SHAKE_DURATION_MS + SAFE_BUFFER_MS;
  canvasWrapper.classList.add("shaking");
  overLineTimers.clear();
  deadlineAlertEl.classList.add("hidden");
  updateActionButtons();
  showToast("3초 흔들기 + 안정화 무적!");

  try {
    await updateUserStats(currentUser.id, currentUser.tokens, currentUser.best_score);
  } catch {
    currentUser.tokens = prevTokens;
    tokensEl.textContent = prevTokens;
  } finally {
    isBusyAction = false;
  }

  shakeIntervalId = setInterval(() => {
    if (!world || !isShaking) { clearShakeTimers(); return; }
    world.bodies.forEach((b) => {
      if (!b.level) return;
      Body.setVelocity(b, {
        x: b.velocity.x + (Math.random() - 0.5) * 6.5,
        y: Math.min(b.velocity.y, 0) - (1.2 + Math.random() * 2.2)
      });
    });
  }, 150);

  shakeTimeoutId = setTimeout(() => {
    clearShakeTimers();
    isShaking = false;
    canvasWrapper.classList.remove("shaking");
    overLineTimers.clear();
    updateActionButtons();
  }, SHAKE_DURATION_MS);
});

deleteOneBtn.addEventListener("click", () => {
  if (!isPlaying || isGameOver || isShaking) return;
  if (isDeleteMode) { isDeleteMode = false; updateActionButtons(); showToast("하나 삭제 취소"); return; }
  if (!currentUser || currentUser.tokens < DELETE_ONE_COST) { showToast("토큰이 부족합니다"); return; }
  isDeleteMode = true;
  updateActionButtons();
  showToast("삭제할 캐릭터를 탭하세요");
});

quitRunBtn.addEventListener("click", () => {
  if (!isPlaying || isGameOver) return;
  showIdleScreen();
  showToast("그만두기 완료 (토큰 미지급)");
});

async function triggerGameOver() {
  if (isGameOver) return;
  isGameOver = true;
  isPlaying = false;
  isShaking = false;
  isDeleteMode = false;
  isDraggingDrop = false;
  clearShakeTimers();
  if (runner) Runner.stop(runner);
  canvasWrapper.classList.remove("shaking", "delete-mode");
  deadlineAlertEl.classList.add("hidden");
  updateShopAvailability();
  updateActionButtons();

  const totalEarned = Math.floor(score / 300) + bonusTokensThisRun;
  finalScoreEl.textContent = score;
  earnedTokensEl.textContent = `토큰 +${totalEarned}`;

  if (currentUser) {
    const prevTokens = currentUser.tokens;
    const prevBest = currentUser.best_score;
    currentUser.tokens += totalEarned;
    const isExcluded = currentUser.nickname === EXCLUDED_LEADERBOARD_NICKNAME;
    currentUser.best_score = isExcluded ? currentUser.best_score : Math.max(currentUser.best_score, score);
    tokensEl.textContent = currentUser.tokens;
    try {
      await updateUserStats(currentUser.id, currentUser.tokens, currentUser.best_score);
      if (!isExcluded) await loadLeaderboard();
    } catch {
      currentUser.tokens = prevTokens;
      currentUser.best_score = prevBest;
      tokensEl.textContent = prevTokens;
    }
  }
  gameOverOverlay.classList.remove("hidden");
}

function getPointerPos(e) {
  const rect = canvas.getBoundingClientRect();
  const touch = e.touches && e.touches[0];
  const clientX = touch ? touch.clientX : e.clientX;
  const clientY = touch ? touch.clientY : e.clientY;
  return {
    x: (clientX - rect.left) * (CANVAS_W / rect.width),
    y: (clientY - rect.top) * (CANVAS_H / rect.height)
  };
}

canvas.addEventListener("pointerdown", async (e) => {
  if (!isPlaying || isGameOver || isShaking) return;
  const pos = getPointerPos(e);

  if (isDeleteMode && world && currentUser && !isBusyAction) {
    const target = world.bodies.find((b) => {
      if (!b.level) return false;
      const r = LEVELS[b.level - 1].radius * 1.15;
      return Math.hypot(b.position.x - pos.x, b.position.y - pos.y) <= r;
    });
    if (!target) {
      showToast("캐릭터를 직접 탭하세요");
      return;
    }
    isBusyAction = true;
    const prevTokens = currentUser.tokens;
    World.remove(world, target);
    overLineTimers.delete(target.id);
    currentUser.tokens -= DELETE_ONE_COST;
    tokensEl.textContent = currentUser.tokens;
    isDeleteMode = false;
    updateActionButtons();
    try {
      await updateUserStats(currentUser.id, currentUser.tokens, currentUser.best_score);
      await loadLeaderboard();
      showToast("하나 삭제 완료");
    } catch {
      currentUser.tokens = prevTokens;
      tokensEl.textContent = prevTokens;
      showToast("삭제 기록 저장 실패");
    } finally {
      isBusyAction = false;
    }
    return;
  }

  isDraggingDrop = true;
  dropX = clampDropX(pos.x, currentLevel);
});

window.addEventListener("pointermove", (e) => {
  if (!isDraggingDrop || !isPlaying || isGameOver || isShaking || isDeleteMode) return;
  dropX = clampDropX(getPointerPos(e).x, currentLevel);
});

window.addEventListener("pointerup", () => {
  if (!isDraggingDrop) return;
  isDraggingDrop = false;
  dropCharacter();
});

startBtn.addEventListener("click", initGame);
restartBtn.addEventListener("click", initGame);

toggleUiBtn.addEventListener("click", () => {
  const hidden = document.body.classList.toggle("ui-hidden");
  toggleUiBtn.textContent = hidden ? "UI 보기" : "UI 숨기기";
});

function render() {
  syncCanvasDpr();
  ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  const now = Date.now();
  const isProtected = isShaking || now < safeUntil;
  const remainings = [];

  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = isProtected ? "#42a5f5" : "#d5cec4";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, DEADLINE_Y);
  ctx.lineTo(CANVAS_W, DEADLINE_Y);
  ctx.stroke();
  ctx.restore();

  if (canDrop && isPlaying && !isGameOver && !isShaking && !isDeleteMode) {
    const info = LEVELS[currentLevel - 1];
    ctx.save();
    ctx.strokeStyle = "#eee8df";
    ctx.beginPath();
    ctx.moveTo(dropX, DROP_Y);
    ctx.lineTo(dropX, CANVAS_H);
    ctx.stroke();
    ctx.restore();
    drawCharacter(dropX, DROP_Y, 0, info);
  }

  const bodies = world ? world.bodies : [];
  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i];
    if (!body.level) continue;
    const info = LEVELS[body.level - 1];
    drawCharacter(body.position.x, body.position.y, body.angle, info);

    if (isPlaying && !isGameOver && !isProtected && now - body.createdAt > 800) {
      if (body.position.y - info.radius < DEADLINE_Y) {
        if (!overLineTimers.has(body.id)) overLineTimers.set(body.id, now);
        const elapsed = now - overLineTimers.get(body.id);
        remainings.push(Math.max(0, (DEADLINE_MS - elapsed) / 1000));
        if (elapsed >= DEADLINE_MS) triggerGameOver();
      } else {
        overLineTimers.delete(body.id);
      }
    }
  }

  if (remainings.length > 0 && isPlaying && !isGameOver && !isProtected) {
    const minRem = Math.min(...remainings);
    deadlineTextEl.textContent = `GAME OVER ${minRem.toFixed(1)}s`;
    deadlineGaugeEl.style.width = `${Math.max(0, Math.min(100, (minRem / (DEADLINE_MS / 1000)) * 100))}%`;
    deadlineAlertEl.classList.remove("hidden");
  } else {
    deadlineAlertEl.classList.add("hidden");
  }

  requestAnimationFrame(render);
}

function drawCharacter(x, y, angle, info) {
  const skinId = userPrefs.equippedSkin || "default";
  const img = (skinImagesCache[skinId] || {})[info.level];
  const bounds = (skinBoundsCache[skinId] || {})[info.level];
  const diameter = info.radius * 2;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  if (img) {
    if (bounds) {
      const aspect = bounds.wRatio / Math.max(bounds.hRatio, 0.05);
      let drawW = diameter;
      let drawH = diameter;
      if (aspect > 1.15) {
        drawH = diameter / Math.min(aspect, 1.35);
      } else if (aspect < 0.85) {
        drawW = diameter * Math.min(1 / aspect, 1.35);
      }
      const offsetX = (0.5 - bounds.cx) * drawW * 0.4;
      const offsetY = (0.5 - bounds.cy) * drawH * 0.4;
      ctx.drawImage(img, -drawW / 2 + offsetX, -drawH / 2 + offsetY, drawW, drawH);
    } else {
      ctx.drawImage(img, -diameter / 2, -diameter / 2, diameter, diameter);
    }
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, info.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#fcfaf7";
    ctx.fill();
    ctx.strokeStyle = "#333333";
    ctx.stroke();
  }
  ctx.restore();
}

initSnowParticles();
loadUserPrefs();
loadSkinImages("default");
loadSkinImages("color_chii");
renderEvolutionGuide();
loadLeaderboard();
syncAvatarUI();
updateActionButtons();

(async function restoreSession() {
  const savedNick = localStorage.getItem(SESSION_STORAGE_KEY);
  if (savedNick && hasValidKey()) {
    try {
      const user = await fetchUserByNickname(savedNick);
      if (user) {
        currentUser = user;
        currentUserLabel.textContent = user.nickname;
        tokensEl.textContent = user.tokens;
        syncAvatarUI();
        loadUserPrefs();
        loadSkinImages(userPrefs.equippedSkin);
        renderEvolutionGuide();
        loadMails();
        startMailPolling();
        setupPresence();
        authModal.classList.add("hidden");
        showIdleScreen();
      }
    } catch {}
  }
  render();
})();

const { Engine, World, Bodies, Events, Runner, Vertices } = Matter;

const SUPABASE_URL = "https://atudorbvxkuwxyrdfrez.supabase.co";
// 아래 값만 본인 Supabase publishable 키로 교체하세요.
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_여기에_본인_키_붙여넣기";
const EXCLUDED_LEADERBOARD_NICKNAME = "hlfrogram";
const SESSION_STORAGE_KEY = "chiikawa_session_user";

const BASE_URL = `${SUPABASE_URL}/storage/v1/object/public/chiikawa-faces/`;
const sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

// 원래 크기로 복구된 반지름 + 병합 점수 하향
const LEVELS = [
  { level: 1,  radius: 16, score: 1,  file: "Chii_Lv1.png" },
  { level: 2,  radius: 22, score: 2,  file: "Chii_Lv2.png" },
  { level: 3,  radius: 29, score: 3,  file: "Chii_Lv3.png" },
  { level: 4,  radius: 35, score: 5,  file: "Chii_Lv4.png" },
  { level: 5,  radius: 42, score: 8,  file: "Chii_Lv5.png" },
  { level: 6,  radius: 49, score: 11, file: "Chii_Lv6.png" },
  { level: 7,  radius: 56, score: 15, file: "Chii_Lv7.png" },
  { level: 8,  radius: 65, score: 20, file: "Chii_Lv8.png" },
  { level: 9,  radius: 75, score: 26, file: "Chii_Lv9.png" },
  { level: 10, radius: 86, score: 33, file: "Chii_Lv10.png" },
  { level: 11, radius: 98, score: 42, file: "Chii_Lv11.png" }
];

const SHOP_CATALOG = {
  skin: [
    { id: "default", name: "기본 치이카와", desc: "Storage 기본 얼굴", price: 0, prefix: "Chii_Lv" },
    { id: "pastel",  name: "파스텔 에디션",  desc: "부드러운 필터 적용", price: 3, prefix: "Chii_Lv", filter: "brightness(1.06) saturate(0.85)" },
    { id: "retro",   name: "레트로 잉크",    desc: "고대비 만화 톤",     price: 6, prefix: "Chii_Lv", filter: "contrast(1.22) sepia(0.18)" }
  ],
  theme: [
    { id: "cream",    name: "크림 기본",  desc: "따뜻한 아이보리", price: 0, bodyClass: "" },
    { id: "mint",     name: "민트 소다",  desc: "상쾌한 민트 톤",   price: 2, bodyClass: "theme-mint" },
    { id: "lavender", name: "라벤더 밤",  desc: "차분한 보라 톤",   price: 4, bodyClass: "theme-lavender" },
    { id: "sunset",   name: "선셋 피치",  desc: "노을빛 복숭아",   price: 5, bodyClass: "theme-sunset" }
  ]
};

const loadedImages = {};
const hullVerticesCache = {};

function hasValidKey() {
  return Boolean(SUPABASE_PUBLISHABLE_KEY) && !SUPABASE_PUBLISHABLE_KEY.includes("여기에_본인_키");
}

function getSkinConfig() {
  const skinId = userPrefs.equippedSkin || "default";
  return SHOP_CATALOG.skin.find((s) => s.id === skinId) || SHOP_CATALOG.skin[0];
}

function getLevelImgUrl(level) {
  const skin = getSkinConfig();
  return `${BASE_URL}${skin.prefix}${level}.png`;
}

function loadLevelImages() {
  const skin = getSkinConfig();
  LEVELS.forEach((info) => {
    const url = `${BASE_URL}${skin.prefix}${info.level}.png`;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      loadedImages[info.level] = img;
      hullVerticesCache[info.level] = extractHullVertices(img, info.radius);
      renderEvolutionGuide();
      updateNextPreview();
    };
    img.onerror = () => {
      const fallback = new Image();
      fallback.onload = () => {
        loadedImages[info.level] = fallback;
        renderEvolutionGuide();
        updateNextPreview();
      };
      fallback.onerror = () => {
        console.warn("[Chiikawa] 이미지 로드 실패:", url);
      };
      fallback.src = url;
    };
    img.src = url;
  });
}

function extractHullVertices(img, targetRadius) {
  try {
    const size = 96;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const octx = off.getContext("2d");
    octx.drawImage(img, 0, 0, size, size);
    const data = octx.getImageData(0, 0, size, size).data;

    const points = [];
    const step = 3;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const alpha = data[(y * size + x) * 4 + 3];
        if (alpha > 40) {
          const scale = (targetRadius * 2) / size;
          points.push({ x: (x - size / 2) * scale, y: (y - size / 2) * scale });
        }
      }
    }
    if (points.length < 6) return null;
    const hull = Vertices.hull(points);
    return hull && hull.length >= 3 ? hull : null;
  } catch {
    return null;
  }
}

const CANVAS_W = 360;
const CANVAS_H = 540;
const DROP_Y = 48;
const DEADLINE_Y = 100;
const DEADLINE_MS = 1000;
const SHAKE_COST = 3;
const SHAKE_DURATION_MS = 3000;

const canvas = document.getElementById("game-canvas");
const canvasWrapper = document.querySelector(".canvas-wrapper");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const tokensEl = document.getElementById("tokens");
const floatingScoresEl = document.getElementById("floating-scores");
const nextPreviewEl = document.getElementById("next-preview");
const nextLevelLabelEl = document.getElementById("next-level-label");
const deadlineAlertEl = document.getElementById("deadline-alert");
const deadlineTextEl = document.getElementById("deadline-text");
const deadlineGaugeEl = document.getElementById("deadline-gauge");
const statusToastEl = document.getElementById("status-toast");
const gameOverOverlay = document.getElementById("game-over-overlay");
const finalScoreEl = document.getElementById("final-score");
const earnedTokensEl = document.getElementById("earned-tokens");
const restartBtn = document.getElementById("restart-btn");

const evolutionListEl = document.getElementById("evolution-list");
const unlockedCountEl = document.getElementById("unlocked-count");
const leaderboardListEl = document.getElementById("leaderboard-list");
const lbTabScoreBtn = document.getElementById("lb-tab-score");
const lbTabTokenBtn = document.getElementById("lb-tab-token");
const refreshLbBtn = document.getElementById("refresh-lb-btn");
const shakeBtn = document.getElementById("shake-btn");

const openShopBtn = document.getElementById("open-shop-btn");
const shopModal = document.getElementById("shop-modal");
const closeShopBtn = document.getElementById("close-shop-btn");
const shopTokensEl = document.getElementById("shop-tokens");
const shopTabSkin = document.getElementById("shop-tab-skin");
const shopTabTheme = document.getElementById("shop-tab-theme");
const ownedOnlyBtn = document.getElementById("owned-only-btn");
const shopItemsEl = document.getElementById("shop-items");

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
let lbMode = "score";
let shopTab = "skin";
let ownedOnlyFilter = false;

let userPrefs = {
  unlockedLevels: [1, 2, 3],
  ownedSkins: ["default"],
  ownedThemes: ["cream"],
  equippedSkin: "default",
  equippedTheme: "cream",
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
let shakeEndAt = 0;
let overLineTimers = new Map();
let toastTimer = null;

function prefsStorageKey() {
  return `chiikawa_prefs_${currentUser ? currentUser.nickname : "guest"}`;
}

function loadUserPrefs() {
  try {
    const raw = localStorage.getItem(prefsStorageKey());
    if (raw) {
      const parsed = JSON.parse(raw);
      userPrefs = {
        unlockedLevels: Array.from(new Set([1, 2, 3, ...(parsed.unlockedLevels || [])])),
        ownedSkins: Array.from(new Set(["default", ...(parsed.ownedSkins || [])])),
        ownedThemes: Array.from(new Set(["cream", ...(parsed.ownedThemes || [])])),
        equippedSkin: parsed.equippedSkin || "default",
        equippedTheme: parsed.equippedTheme || "cream",
        lv11BonusClaimed: Boolean(parsed.lv11BonusClaimed)
      };
    }
  } catch {
    // 기본값 유지
  }
  applyThemeClass();
}

function saveUserPrefs() {
  localStorage.setItem(prefsStorageKey(), JSON.stringify(userPrefs));
}

function applyThemeClass() {
  const theme = SHOP_CATALOG.theme.find((t) => t.id === userPrefs.equippedTheme) || SHOP_CATALOG.theme[0];
  document.body.className = theme.bodyClass || "";
}

function showToast(msg) {
  statusToastEl.textContent = msg;
  statusToastEl.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => statusToastEl.classList.add("hidden"), 1800);
}

function spawnFloatingScore(amount) {
  const el = document.createElement("span");
  el.className = "float-plus";
  el.textContent = `+${amount}`;
  floatingScoresEl.appendChild(el);
  setTimeout(() => el.remove(), 880);
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function fetchUserByNickname(nickname) {
  const { data, error } = await sbClient
    .from("chiikawa_users")
    .select("*")
    .eq("nickname", nickname)
    .maybeSingle();
  if (error) throw new Error(`DB 조회 실패: ${error.code || ""} ${error.message}`);
  return data;
}

async function createUser(nickname, passwordHash) {
  const { data, error } = await sbClient
    .from("chiikawa_users")
    .insert([{ nickname, password_hash: passwordHash, tokens: 0, best_score: 0 }])
    .select()
    .single();
  if (error) throw new Error(`회원가입 실패: ${error.code || ""} ${error.message}`);
  return data;
}

async function updateUserStats(id, tokens, bestScore) {
  const { data, error } = await sbClient
    .from("chiikawa_users")
    .update({ tokens, best_score: bestScore })
    .eq("id", id)
    .select()
    .single();
  if (error) throw new Error(`기록 저장 실패: ${error.code || ""} ${error.message}`);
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
    .order(orderCol, { ascending: false })
    .limit(10);

  if (error) {
    leaderboardListEl.innerHTML = `<li class="lb-item">리더보드 로드 실패</li>`;
    return;
  }
  if (!data || !data.length) {
    leaderboardListEl.innerHTML = `<li class="lb-item">등록된 기록 없음</li>`;
    return;
  }

  leaderboardListEl.innerHTML = data.map((row, idx) => {
    const rank = idx + 1;
    const rankClass = rank <= 3 ? `lb-rank-${rank}` : "";
    const val = lbMode === "token" ? `${row.tokens} T` : row.best_score;
    return `
      <li class="lb-item ${rankClass}">
        <span>#${rank} ${escapeHtml(row.nickname)}</span>
        <span>${val}</span>
      </li>
    `;
  }).join("");
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

// --- Auth ---
function setAuthMode(mode) {
  authMode = mode;
  authError.textContent = "";
  if (mode === "login") {
    tabLogin.classList.add("active");
    tabSignup.classList.remove("active");
    confirmWrap.classList.add("hidden");
    authPasswordConfirm.required = false;
    authSubmit.textContent = "로그인";
  } else {
    tabSignup.classList.add("active");
    tabLogin.classList.remove("active");
    confirmWrap.classList.remove("hidden");
    authPasswordConfirm.required = true;
    authSubmit.textContent = "회원가입";
  }
}

tabLogin.addEventListener("click", () => setAuthMode("login"));
tabSignup.addEventListener("click", () => setAuthMode("signup"));

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.textContent = "";

  const nickname = authNickname.value.trim();
  const password = authPassword.value;
  if (!nickname || !password) return;

  if (authMode === "signup" && password !== authPasswordConfirm.value) {
    authError.textContent = "비밀번호 확인이 일치하지 않습니다.";
    return;
  }
  if (!hasValidKey()) {
    authError.textContent = "game.js에 SUPABASE_PUBLISHABLE_KEY를 먼저 입력하세요.";
    return;
  }

  try {
    const hash = await sha256Hex(password);
    const existing = await fetchUserByNickname(nickname);
    if (authMode === "signup") {
      if (existing) {
        authError.textContent = "이미 존재하는 닉네임입니다.";
        return;
      }
      currentUser = await createUser(nickname, hash);
    } else {
      if (!existing || existing.password_hash !== hash) {
        authError.textContent = "닉네임 또는 비밀번호가 올바르지 않습니다.";
        return;
      }
      currentUser = existing;
    }

    localStorage.setItem(SESSION_STORAGE_KEY, currentUser.nickname);
    currentUserLabel.textContent = currentUser.nickname;
    tokensEl.textContent = currentUser.tokens;
    loadUserPrefs();
    loadLevelImages();
    authModal.classList.add("hidden");
    loadLeaderboard();
    initGame();
  } catch (err) {
    authError.textContent = err.message || "오류가 발생했습니다.";
  }
});

logoutBtn.addEventListener("click", () => {
  localStorage.removeItem(SESSION_STORAGE_KEY);
  currentUser = null;
  authModal.classList.remove("hidden");
});

lbTabScoreBtn.addEventListener("click", () => {
  lbMode = "score";
  lbTabScoreBtn.classList.add("active");
  lbTabTokenBtn.classList.remove("active");
  loadLeaderboard();
});

lbTabTokenBtn.addEventListener("click", () => {
  lbMode = "token";
  lbTabTokenBtn.classList.add("active");
  lbTabScoreBtn.classList.remove("active");
  loadLeaderboard();
});

refreshLbBtn.addEventListener("click", loadLeaderboard);

// --- Shop ---
function updateShopAvailability() {
  openShopBtn.disabled = isPlaying && !isGameOver;
}

openShopBtn.addEventListener("click", () => {
  if (isPlaying && !isGameOver) {
    showToast("게임 도중에는 상점에 들어갈 수 없습니다");
    return;
  }
  shopTokensEl.textContent = currentUser ? currentUser.tokens : 0;
  renderShopItems();
  shopModal.classList.remove("hidden");
});

closeShopBtn.addEventListener("click", () => shopModal.classList.add("hidden"));

shopTabSkin.addEventListener("click", () => {
  shopTab = "skin";
  shopTabSkin.classList.add("active");
  shopTabTheme.classList.remove("active");
  renderShopItems();
});

shopTabTheme.addEventListener("click", () => {
  shopTab = "theme";
  shopTabTheme.classList.add("active");
  shopTabSkin.classList.remove("active");
  renderShopItems();
});

ownedOnlyBtn.addEventListener("click", () => {
  ownedOnlyFilter = !ownedOnlyFilter;
  ownedOnlyBtn.classList.toggle("active", ownedOnlyFilter);
  ownedOnlyBtn.textContent = `구매한 것만: ${ownedOnlyFilter ? "ON" : "OFF"}`;
  renderShopItems();
});

function renderShopItems() {
  const ownedSet = shopTab === "skin" ? userPrefs.ownedSkins : userPrefs.ownedThemes;
  const equippedId = shopTab === "skin" ? userPrefs.equippedSkin : userPrefs.equippedTheme;
  const items = SHOP_CATALOG[shopTab].filter((item) => !ownedOnlyFilter || ownedSet.includes(item.id));

  if (!items.length) {
    shopItemsEl.innerHTML = `<p class="muted-note">구매한 항목이 없습니다.</p>`;
    return;
  }

  shopItemsEl.innerHTML = items.map((item) => {
    const owned = ownedSet.includes(item.id);
    const equipped = equippedId === item.id;
    const btnText = equipped ? "장착 중" : owned ? "장착" : `구매 (${item.price}T)`;
    return `
      <div class="shop-item">
        <div>
          <div class="shop-item-name">${escapeHtml(item.name)}</div>
          <div class="shop-item-desc">${escapeHtml(item.desc)}</div>
        </div>
        <button class="mini-btn" data-id="${item.id}" ${equipped ? "disabled" : ""}>${btnText}</button>
      </div>
    `;
  }).join("");

  shopItemsEl.querySelectorAll("button[data-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      const item = SHOP_CATALOG[shopTab].find((x) => x.id === id);
      if (!item) return;

      if (shopTab === "skin") {
        if (!userPrefs.ownedSkins.includes(id)) {
          if (!currentUser || currentUser.tokens < item.price) {
            showToast("토큰이 부족합니다");
            return;
          }
          currentUser.tokens -= item.price;
          userPrefs.ownedSkins.push(id);
        }
        userPrefs.equippedSkin = id;
        loadLevelImages();
      } else {
        if (!userPrefs.ownedThemes.includes(id)) {
          if (!currentUser || currentUser.tokens < item.price) {
            showToast("토큰이 부족합니다");
            return;
          }
          currentUser.tokens -= item.price;
          userPrefs.ownedThemes.push(id);
        }
        userPrefs.equippedTheme = id;
        applyThemeClass();
      }

      saveUserPrefs();
      tokensEl.textContent = currentUser ? currentUser.tokens : 0;
      shopTokensEl.textContent = currentUser ? currentUser.tokens : 0;
      if (currentUser) {
        try {
          await updateUserStats(currentUser.id, currentUser.tokens, currentUser.best_score);
          loadLeaderboard();
        } catch {
          // 무시
        }
      }
      renderShopItems();
    });
  });
}

// --- Stage Order (위 7개 / 아래 4개) ---
function isLevelUnlocked(lv) {
  return lv <= 3 || userPrefs.unlockedLevels.includes(lv);
}

function unlockLevel(lv) {
  if (!userPrefs.unlockedLevels.includes(lv)) {
    userPrefs.unlockedLevels.push(lv);
    saveUserPrefs();
    renderEvolutionGuide();
  }
}

function renderEvolutionGuide() {
  const unlockedCount = LEVELS.filter((l) => isLevelUnlocked(l.level)).length;
  unlockedCountEl.textContent = `${unlockedCount} / 11`;

  evolutionListEl.innerHTML = LEVELS.map((info) => {
    const unlocked = isLevelUnlocked(info.level);
    const px = Math.round(14 + ((info.level - 1) / 10) * 18);
    const imgSrc = loadedImages[info.level] ? loadedImages[info.level].src : getLevelImgUrl(info.level);
    return `
      <div class="evo-step" title="Lv.${info.level}">
        <div class="evo-thumb" style="width:${px}px;height:${px}px;">
          ${unlocked
            ? `<img src="${imgSrc}" alt="Lv${info.level}" onerror="this.style.display='none'">`
            : `<span class="evo-locked">?</span>`}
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
  const info = LEVELS[nextLevel - 1];
  const imgSrc = loadedImages[nextLevel] ? loadedImages[nextLevel].src : getLevelImgUrl(nextLevel);
  nextPreviewEl.innerHTML = `<img src="${imgSrc}" alt="Lv${nextLevel}" onerror="this.style.display='none'">`;
  nextLevelLabelEl.textContent = `Lv.${info.level}`;
}

function initGame() {
  if (runner) Runner.stop(runner);
  if (engine) World.clear(engine.world);

  engine = Engine.create({ positionIterations: 8, velocityIterations: 8 });
  world = engine.world;
  runner = Runner.create();

  const wallThickness = 40;
  const ground = Bodies.rectangle(CANVAS_W / 2, CANVAS_H + wallThickness / 2, CANVAS_W + wallThickness * 2, wallThickness, { isStatic: true, friction: 0.5 });
  const leftWall = Bodies.rectangle(-wallThickness / 2, CANVAS_H / 2, wallThickness, CANVAS_H * 2, { isStatic: true, friction: 0.2 });
  const rightWall = Bodies.rectangle(CANVAS_W + wallThickness / 2, CANVAS_H / 2, wallThickness, CANVAS_H * 2, { isStatic: true, friction: 0.2 });
  World.add(world, [ground, leftWall, rightWall]);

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
  canvasWrapper.classList.remove("shaking");
  overLineTimers.clear();
  deadlineAlertEl.classList.add("hidden");
  gameOverOverlay.classList.add("hidden");
  updateShopAvailability();
  updateShakeButton();

  Events.on(engine, "collisionStart", (event) => {
    if (isGameOver) return;
    event.pairs.forEach((pair) => {
      const { bodyA, bodyB } = pair;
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

        // 11레벨 2개 합체 시 제거(소멸)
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

        const newBody = createCharacterBody(midX, midY, nextInfo.level);
        World.add(world, newBody);

        score += nextInfo.score;
        scoreEl.textContent = score;
        spawnFloatingScore(nextInfo.score);

        // 11레벨 달성 시 추가 토큰 +1
        if (nextInfo.level === 11 && !userPrefs.lv11BonusClaimed) {
          userPrefs.lv11BonusClaimed = true;
          bonusTokensThisRun += 1;
          saveUserPrefs();
          showToast("Lv.11 달성! 토큰 +1");
        }
      }
    });
  });

  Runner.run(runner, engine);
}

function createCharacterBody(x, y, level) {
  const info = LEVELS[level - 1];
  const opts = {
    restitution: 0.42, // 더 튀게
    friction: 0.35,
    density: 0.002 + level * 0.0005
  };

  let body;
  const hull = hullVerticesCache[level];
  if (hull) {
    try {
      body = Bodies.fromVertices(x, y, [hull], opts, true);
    } catch {
      body = null;
    }
  }
  if (!body) {
    body = Bodies.circle(x, y, info.radius, opts);
  }

  body.level = level;
  body.isMerging = false;
  body.createdAt = Date.now();
  return body;
}

function dropCharacter() {
  if (!canDrop || isGameOver || isShaking) return;
  canDrop = false;

  const info = LEVELS[currentLevel - 1];
  const clampedX = Math.max(info.radius + 2, Math.min(CANVAS_W - info.radius - 2, dropX));
  const body = createCharacterBody(clampedX, DROP_Y, currentLevel);
  World.add(world, body);

  dropCount += 1;
  currentLevel = nextLevel;
  nextLevel = getSpawnLevel();
  updateNextPreview();

  setTimeout(() => { canDrop = true; }, 420);
}

// 흔들기 (토큰 3개, 3초 무적 + 추가 드롭 차단)
function updateShakeButton() {
  const hasTokens = currentUser && currentUser.tokens >= SHAKE_COST;
  shakeBtn.disabled = !isPlaying || isGameOver || isShaking || !hasTokens;
}

shakeBtn.addEventListener("click", async () => {
  if (shakeBtn.disabled || !currentUser) return;

  currentUser.tokens -= SHAKE_COST;
  tokensEl.textContent = currentUser.tokens;
  isShaking = true;
  shakeEndAt = Date.now() + SHAKE_DURATION_MS;
  canvasWrapper.classList.add("shaking");
  overLineTimers.clear();
  deadlineAlertEl.classList.add("hidden");
  updateShakeButton();
  showToast("3초 흔들기 무적!");

  try {
    await updateUserStats(currentUser.id, currentUser.tokens, currentUser.best_score);
  } catch {
    // 무시
  }

  const impulseInterval = setInterval(() => {
    if (!world || !isShaking) {
      clearInterval(impulseInterval);
      return;
    }
    world.bodies.forEach((b) => {
      if (!b.level) return;
      Matter.Body.setVelocity(b, {
        x: b.velocity.x + (Math.random() - 0.5) * 9,
        y: b.velocity.y - (2.5 + Math.random() * 4.5)
      });
    });
  }, 140);

  setTimeout(() => {
    clearInterval(impulseInterval);
    isShaking = false;
    canvasWrapper.classList.remove("shaking");
    overLineTimers.clear();
    updateShakeButton();
  }, SHAKE_DURATION_MS);
});

async function triggerGameOver() {
  if (isGameOver) return;
  isGameOver = true;
  isPlaying = false;
  isShaking = false;
  canvasWrapper.classList.remove("shaking");
  deadlineAlertEl.classList.add("hidden");
  updateShopAvailability();
  updateShakeButton();

  const scoreTokens = Math.floor(score / 1000);
  const totalEarned = scoreTokens + bonusTokensThisRun;

  finalScoreEl.textContent = score;
  earnedTokensEl.textContent = `토큰 +${totalEarned}`;

  if (currentUser) {
    currentUser.tokens += totalEarned;
    const isExcluded = currentUser.nickname === EXCLUDED_LEADERBOARD_NICKNAME;
    currentUser.best_score = isExcluded ? currentUser.best_score : Math.max(currentUser.best_score, score);
    tokensEl.textContent = currentUser.tokens;

    try {
      await updateUserStats(currentUser.id, currentUser.tokens, currentUser.best_score);
      if (!isExcluded) loadLeaderboard();
    } catch (e) {
      console.warn(e);
    }
  }

  gameOverOverlay.classList.remove("hidden");
}

function getPointerX(e) {
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  return (clientX - rect.left) * (CANVAS_W / rect.width);
}

canvas.addEventListener("pointermove", (e) => {
  if (isGameOver || isShaking) return;
  const info = LEVELS[currentLevel - 1];
  dropX = Math.max(info.radius + 2, Math.min(CANVAS_W - info.radius - 2, getPointerX(e)));
});

canvas.addEventListener("pointerdown", (e) => {
  if (isGameOver || isShaking) return;
  const info = LEVELS[currentLevel - 1];
  dropX = Math.max(info.radius + 2, Math.min(CANVAS_W - info.radius - 2, getPointerX(e)));
  dropCharacter();
});

restartBtn.addEventListener("click", initGame);

function render() {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  const remainings = [];

  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = isShaking ? "#42a5f5" : "#d5cec4";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, DEADLINE_Y);
  ctx.lineTo(CANVAS_W, DEADLINE_Y);
  ctx.stroke();
  ctx.restore();

  if (canDrop && !isGameOver && !isShaking) {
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

  const now = Date.now();
  const bodies = world ? world.bodies : [];
  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i];
    if (!body.level) continue;

    const info = LEVELS[body.level - 1];
    drawCharacter(body.position.x, body.position.y, body.angle, info);

    if (!isGameOver && !isShaking && now - body.createdAt > 800) {
      if (body.position.y - info.radius < DEADLINE_Y) {
        if (!overLineTimers.has(body.id)) {
          overLineTimers.set(body.id, now);
        }
        const elapsed = now - overLineTimers.get(body.id);
        const remaining = Math.max(0, (DEADLINE_MS - elapsed) / 1000);
        remainings.push(remaining);

        if (elapsed >= DEADLINE_MS) {
          triggerGameOver();
        }
      } else {
        overLineTimers.delete(body.id);
      }
    }
  }

  if (remainings.length > 0 && !isGameOver && !isShaking) {
    const minRem = Math.min(...remainings);
    const pct = Math.max(0, Math.min(100, (minRem / (DEADLINE_MS / 1000)) * 100));
    deadlineTextEl.textContent = `GAME OVER ${minRem.toFixed(1)}s`;
    deadlineGaugeEl.style.width = `${pct}%`;
    deadlineAlertEl.classList.remove("hidden");
  } else {
    deadlineAlertEl.classList.add("hidden");
  }

  requestAnimationFrame(render);
}

function drawCharacter(x, y, angle, info) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const skin = getSkinConfig();
  if (skin.filter) ctx.filter = skin.filter;

  const img = loadedImages[info.level];
  const drawSize = info.radius * 2.15;

  if (img) {
    ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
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

loadUserPrefs();
loadLevelImages();
renderEvolutionGuide();
loadLeaderboard();
updateShakeButton();

(async function restoreSession() {
  const savedNick = localStorage.getItem(SESSION_STORAGE_KEY);
  if (savedNick && hasValidKey()) {
    try {
      const user = await fetchUserByNickname(savedNick);
      if (user) {
        currentUser = user;
        currentUserLabel.textContent = user.nickname;
        tokensEl.textContent = user.tokens;
        loadUserPrefs();
        loadLevelImages();
        renderEvolutionGuide();
        authModal.classList.add("hidden");
        initGame();
      }
    } catch {
      // 모달 유지
    }
  }
  render();
})();

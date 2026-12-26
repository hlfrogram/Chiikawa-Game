const { Engine, World, Bodies, Events, Runner, Vertices } = Matter;

const SUPABASE_URL = "https://atudorbvxkuwxyrdfrez.supabase.co";
// Supabase Dashboard -> Settings -> API -> anon public key를 넣으세요.
const SUPABASE_ANON_KEY = "sb_publishable_Ant794X3oOoH91YXrZm6Tg_THZqDo0J";
const EXCLUDED_LEADERBOARD_NICKNAME = "hlfrogram";
const SESSION_STORAGE_KEY = "chiikawa_session_user";

const BASE_URL = `${SUPABASE_URL}/storage/v1/object/public/chiikawa-faces/`;

const LEVELS = [
  { level: 1,  radius: 17,  score: 1,  color: "#ffd6e0", img: `${BASE_URL}Chii_Lv1.png` },
  { level: 2,  radius: 23,  score: 3,  color: "#ffef9f", img: `${BASE_URL}Chii_Lv2.png` },
  { level: 3,  radius: 30,  score: 6,  color: "#d0f4de", img: `${BASE_URL}Chii_Lv3.png` },
  { level: 4,  radius: 36,  score: 10, color: "#a9def9", img: `${BASE_URL}Chii_Lv4.png` },
  { level: 5,  radius: 43,  score: 15, color: "#e4c1f9", img: `${BASE_URL}Chii_Lv5.png` },
  { level: 6,  radius: 50,  score: 21, color: "#fcf6bd", img: `${BASE_URL}Chii_Lv6.png` },
  { level: 7,  radius: 57,  score: 28, color: "#ff99c8", img: `${BASE_URL}Chii_Lv7.png` },
  { level: 8,  radius: 66,  score: 36, color: "#caffbf", img: `${BASE_URL}Chii_Lv8.png` },
  { level: 9,  radius: 76,  score: 45, color: "#9bf6ff", img: `${BASE_URL}Chii_Lv9.png` },
  { level: 10, radius: 87,  score: 55, color: "#bdb2ff", img: `${BASE_URL}Chii_Lv10.png` },
  { level: 11, radius: 99,  score: 66, color: "#ffc6ff", img: `${BASE_URL}Chii_Lv11.png` }
];

const loadedImages = {};
const hullVerticesCache = {};

function loadLevelImages() {
  LEVELS.forEach((info) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      loadedImages[info.level] = img;
      hullVerticesCache[info.level] = extractHullVertices(img, info.radius);
      renderEvolutionGuide();
      updateNextPreview();
    };
    img.onerror = () => {
      // CORS/정책 문제 시 crossOrigin 없이 재시도 (시각 표시용)
      const fallback = new Image();
      fallback.onload = () => {
        loadedImages[info.level] = fallback;
        renderEvolutionGuide();
        updateNextPreview();
      };
      fallback.onerror = () => {
        console.warn("[Chiikawa] 이미지 로드 실패:", info.img);
      };
      fallback.src = info.img;
    };
    img.src = info.img;
  });
}

// 알파 채널 외곽 점으로부터 볼록 껍질(Convex Hull) 근사 생성 (실패 시 null)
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
          points.push({
            x: (x - size / 2) * scale,
            y: (y - size / 2) * scale
          });
        }
      }
    }
    if (points.length < 6) return null;
    const hull = Vertices.hull(points);
    if (!hull || hull.length < 3) return null;
    return hull;
  } catch {
    return null;
  }
}

const CANVAS_W = 360;
const CANVAS_H = 540;
const DROP_Y = 50;
const DEADLINE_Y = 100;
const DEADLINE_MS = 1500;

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const tokensEl = document.getElementById("tokens");
const nextPreviewEl = document.getElementById("next-preview");
const gameOverOverlay = document.getElementById("game-over-overlay");
const finalScoreEl = document.getElementById("final-score");
const earnedTokensEl = document.getElementById("earned-tokens");
const restartBtn = document.getElementById("restart-btn");
const evolutionListEl = document.getElementById("evolution-list");
const leaderboardListEl = document.getElementById("leaderboard-list");
const refreshLbBtn = document.getElementById("refresh-lb-btn");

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
let currentUser = null; // { id, nickname, tokens, best_score }

let engine, world, runner;
let score = 0;
let dropCount = 0;
let maxReachedLevel = 2;
let currentLevel = 1;
let nextLevel = 1;
let dropX = CANVAS_W / 2;
let canDrop = true;
let isGameOver = false;
let overLineTimers = new Map();
let activeCountdowns = [];

// --- Supabase REST Helpers ---
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function sbHeaders() {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
    Prefer: "return=representation"
  };
}

async function fetchUserByNickname(nickname) {
  const url = `${SUPABASE_URL}/rest/v1/chiikawa_users?nickname=eq.${encodeURIComponent(nickname)}&select=*`;
  const res = await fetch(url, { headers: sbHeaders() });
  if (!res.ok) throw new Error("DB 조회 실패");
  const rows = await res.json();
  return rows[0] || null;
}

async function createUser(nickname, passwordHash) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/chiikawa_users`, {
    method: "POST",
    headers: sbHeaders(),
    body: JSON.stringify({ nickname, password_hash: passwordHash, tokens: 0, best_score: 0 })
  });
  if (!res.ok) throw new Error("회원가입 실패(중복 닉네임 확인)");
  const rows = await res.json();
  return rows[0];
}

async function updateUserStats(id, tokens, bestScore) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/chiikawa_users?id=eq.${id}`, {
    method: "PATCH",
    headers: sbHeaders(),
    body: JSON.stringify({ tokens, best_score: bestScore })
  });
  if (!res.ok) throw new Error("기록 저장 실패");
  const rows = await res.json();
  return rows[0];
}

async function loadLeaderboard() {
  if (!SUPABASE_ANON_KEY || SUPABASE_ANON_KEY === "YOUR_SUPABASE_ANON_KEY") {
    leaderboardListEl.innerHTML = `<li class="lb-item">anon key 설정 필요</li>`;
    return;
  }
  const url = `${SUPABASE_URL}/rest/v1/chiikawa_users?nickname=neq.${encodeURIComponent(EXCLUDED_LEADERBOARD_NICKNAME)}&select=nickname,best_score&order=best_score.desc&limit=10`;
  const res = await fetch(url, { headers: sbHeaders() });
  if (!res.ok) return;
  const rows = await res.json();

  if (!rows.length) {
    leaderboardListEl.innerHTML = `<li class="lb-item">등록된 기록 없음</li>`;
    return;
  }

  leaderboardListEl.innerHTML = rows.map((row, idx) => {
    const rank = idx + 1;
    const rankClass = rank <= 3 ? `lb-rank-${rank}` : "";
    return `
      <li class="lb-item ${rankClass}">
        <span>#${rank} ${escapeHtml(row.nickname)}</span>
        <span>${row.best_score}</span>
      </li>
    `;
  }).join("");
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

// --- Auth UI ---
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

  if (authMode === "signup") {
    if (password !== authPasswordConfirm.value) {
      authError.textContent = "비밀번호 확인이 일치하지 않습니다.";
      return;
    }
  }

  if (!SUPABASE_ANON_KEY || SUPABASE_ANON_KEY === "YOUR_SUPABASE_ANON_KEY") {
    authError.textContent = "game.js에 SUPABASE_ANON_KEY를 먼저 입력하세요.";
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

refreshLbBtn.addEventListener("click", loadLeaderboard);

// --- Game Logic ---
function renderEvolutionGuide() {
  evolutionListEl.innerHTML = LEVELS.map((info) => {
    const imgSrc = loadedImages[info.level] ? loadedImages[info.level].src : info.img;
    return `
      <li class="evo-item">
        <div class="evo-thumb" style="background-color: ${info.color};">
          <img src="${imgSrc}" alt="Lv${info.level}" onerror="this.style.display='none'">
        </div>
        <span>Lv.${info.level}</span>
      </li>
    `;
  }).join("");
}

function getSpawnLevel() {
  // 초반에는 Lv.1~2 위주, 진행도에 따라 Lv.3~5 점진 해금
  if (dropCount < 5) {
    return Math.random() < 0.7 ? 1 : 2;
  }
  const maxPool = Math.min(5, 2 + Math.floor(dropCount / 6) + (maxReachedLevel >= 6 ? 1 : 0));
  return Math.floor(Math.random() * maxPool) + 1;
}

function updateNextPreview() {
  const info = LEVELS[nextLevel - 1];
  const imgSrc = loadedImages[nextLevel] ? loadedImages[nextLevel].src : info.img;
  nextPreviewEl.innerHTML = `<img src="${imgSrc}" alt="Lv${nextLevel}" onerror="this.style.display='none'">`;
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
  dropCount = 0;
  maxReachedLevel = 2;
  scoreEl.textContent = "0";
  tokensEl.textContent = currentUser ? currentUser.tokens : 0;

  currentLevel = getSpawnLevel();
  nextLevel = getSpawnLevel();
  updateNextPreview();
  dropX = CANVAS_W / 2;
  canDrop = true;
  isGameOver = false;
  overLineTimers.clear();
  activeCountdowns = [];
  gameOverOverlay.classList.add("hidden");

  Events.on(engine, "collisionStart", (event) => {
    if (isGameOver) return;
    event.pairs.forEach((pair) => {
      const { bodyA, bodyB } = pair;
      if (bodyA.level && bodyB.level && bodyA.level === bodyB.level) {
        if (bodyA.isMerging || bodyB.isMerging) return;
        const level = bodyA.level;
        if (level >= 11) return;

        bodyA.isMerging = true;
        bodyB.isMerging = true;

        const midX = (bodyA.position.x + bodyB.position.x) / 2;
        const midY = (bodyA.position.y + bodyB.position.y) / 2;

        World.remove(world, [bodyA, bodyB]);
        overLineTimers.delete(bodyA.id);
        overLineTimers.delete(bodyB.id);

        const nextInfo = LEVELS[level];
        maxReachedLevel = Math.max(maxReachedLevel, nextInfo.level);
        const newBody = createCharacterBody(midX, midY, nextInfo.level);
        World.add(world, newBody);

        score += nextInfo.score;
        scoreEl.textContent = score;
      }
    });
  });

  Runner.run(runner, engine);
}

function createCharacterBody(x, y, level) {
  const info = LEVELS[level - 1];
  const opts = {
    restitution: 0.2,
    friction: 0.4,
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
  body.visualRadius = info.radius;
  body.isMerging = false;
  body.createdAt = Date.now();
  return body;
}

function dropCharacter() {
  if (!canDrop || isGameOver) return;
  canDrop = false;

  const info = LEVELS[currentLevel - 1];
  const clampedX = Math.max(info.radius + 2, Math.min(CANVAS_W - info.radius - 2, dropX));
  const body = createCharacterBody(clampedX, DROP_Y, currentLevel);
  World.add(world, body);

  dropCount += 1;
  currentLevel = nextLevel;
  nextLevel = getSpawnLevel();
  updateNextPreview();

  setTimeout(() => { canDrop = true; }, 450);
}

async function triggerGameOver() {
  if (isGameOver) return;
  isGameOver = true;

  const earned = Math.floor(score / 1000);
  finalScoreEl.textContent = score;
  earnedTokensEl.textContent = earned;

  if (currentUser) {
    currentUser.tokens += earned;
    const isExcluded = currentUser.nickname === EXCLUDED_LEADERBOARD_NICKNAME;
    const nextBest = isExcluded ? currentUser.best_score : Math.max(currentUser.best_score, score);
    currentUser.best_score = nextBest;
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
  if (isGameOver) return;
  const info = LEVELS[currentLevel - 1];
  dropX = Math.max(info.radius + 2, Math.min(CANVAS_W - info.radius - 2, getPointerX(e)));
});

canvas.addEventListener("pointerdown", (e) => {
  if (isGameOver) return;
  const info = LEVELS[currentLevel - 1];
  dropX = Math.max(info.radius + 2, Math.min(CANVAS_W - info.radius - 2, getPointerX(e)));
  dropCharacter();
});

restartBtn.addEventListener("click", initGame);

function render() {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  activeCountdowns = [];

  // 데드라인 점선
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = "#cccccc";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, DEADLINE_Y);
  ctx.lineTo(CANVAS_W, DEADLINE_Y);
  ctx.stroke();
  ctx.restore();

  if (canDrop && !isGameOver) {
    const info = LEVELS[currentLevel - 1];
    ctx.save();
    ctx.strokeStyle = "#eeeeee";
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

    if (!isGameOver && now - body.createdAt > 1500) {
      if (body.position.y - info.radius < DEADLINE_Y) {
        if (!overLineTimers.has(body.id)) {
          overLineTimers.set(body.id, now);
        }
        const elapsed = now - overLineTimers.get(body.id);
        const remaining = Math.max(0, (DEADLINE_MS - elapsed) / 1000);
        activeCountdowns.push({ x: body.position.x, remaining });

        if (elapsed >= DEADLINE_MS) {
          triggerGameOver();
        }
      } else {
        overLineTimers.delete(body.id);
      }
    }
  }

  // 카운트다운 표시
  if (activeCountdowns.length > 0 && !isGameOver) {
    const minRem = Math.min(...activeCountdowns.map((c) => c.remaining));
    ctx.save();
    ctx.fillStyle = "#d32f2f";
    ctx.font = "bold 16px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(`GAME OVER ${minRem.toFixed(1)}s`, CANVAS_W - 10, DEADLINE_Y - 8);
    ctx.restore();
  }

  requestAnimationFrame(render);
}

function drawCharacter(x, y, angle, info) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const img = loadedImages[info.level];
  const drawSize = info.radius * 2.25; // 귀 잘림 방지를 위한 여유

  if (img) {
    ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, info.radius, 0, Math.PI * 2);
    ctx.fillStyle = info.color;
    ctx.fill();
    ctx.strokeStyle = "#333333";
    ctx.stroke();
    ctx.fillStyle = "#111111";
    ctx.font = `bold ${Math.max(12, info.radius * 0.6)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(info.level, 0, 0);
  }

  ctx.restore();
}

// 초기 실행
loadLevelImages();
renderEvolutionGuide();
loadLeaderboard();

(async function restoreSession() {
  const savedNick = localStorage.getItem(SESSION_STORAGE_KEY);
  if (savedNick && SUPABASE_ANON_KEY !== "YOUR_SUPABASE_ANON_KEY") {
    try {
      const user = await fetchUserByNickname(savedNick);
      if (user) {
        currentUser = user;
        currentUserLabel.textContent = user.nickname;
        tokensEl.textContent = user.tokens;
        authModal.classList.add("hidden");
        initGame();
      }
    } catch {
      // 모달 유지
    }
  }
  render();
})();

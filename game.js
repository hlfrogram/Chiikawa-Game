const { Engine, World, Bodies, Events, Runner } = Matter;

const BASE_URL = "https://atudorbvxkuwxyrdfrez.supabase.co/storage/v1/object/public/chiikawa-faces/";
const TOKEN_STORAGE_KEY = "chiikawa_game_tokens";

// 11단계 캐릭터 설정
const LEVELS = [
  { level: 1,  radius: 16,  score: 1,  color: "#ffd6e0", img: `${BASE_URL}Chii_Lv1.png` },
  { level: 2,  radius: 22,  score: 3,  color: "#ffef9f", img: `${BASE_URL}Chii_Lv2.png` },
  { level: 3,  radius: 29,  score: 6,  color: "#d0f4de", img: `${BASE_URL}Chii_Lv3.png` },
  { level: 4,  radius: 35,  score: 10, color: "#a9def9", img: `${BASE_URL}Chii_Lv4.png` },
  { level: 5,  radius: 42,  score: 15, color: "#e4c1f9", img: `${BASE_URL}Chii_Lv5.png` },
  { level: 6,  radius: 49,  score: 21, color: "#fcf6bd", img: `${BASE_URL}Chii_Lv6.png` },
  { level: 7,  radius: 56,  score: 28, color: "#ff99c8", img: `${BASE_URL}Chii_Lv7.png` },
  { level: 8,  radius: 65,  score: 36, color: "#caffbf", img: `${BASE_URL}Chii_Lv8.png` },
  { level: 9,  radius: 75,  score: 45, color: "#9bf6ff", img: `${BASE_URL}Chii_Lv9.png` },
  { level: 10, radius: 86,  score: 55, color: "#bdb2ff", img: `${BASE_URL}Chii_Lv10.png` },
  { level: 11, radius: 98,  score: 66, color: "#ffc6ff", img: `${BASE_URL}Chii_Lv11.png` }
];

// 이미지 미리 불러오기
const loadedImages = {};
LEVELS.forEach((info) => {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = info.img;
  img.onload = () => {
    loadedImages[info.level] = img;
  };
});

const CANVAS_W = 360;
const CANVAS_H = 540;
const DROP_Y = 50;
const DEADLINE_Y = 100;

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

let engine, world, runner;
let score = 0;
let totalTokens = Number(localStorage.getItem(TOKEN_STORAGE_KEY)) || 0;
let currentLevel = 1;
let nextLevel = 1;
let dropX = CANVAS_W / 2;
let canDrop = true;
let isGameOver = false;
let overLineTimers = new Map();

// 우측 진화 순서표 생성
function renderEvolutionGuide() {
  evolutionListEl.innerHTML = LEVELS.map((info) => `
    <li class="evo-item">
      <div class="evo-thumb" style="background-color: ${info.color};">
        <img src="${info.img}" alt="Lv${info.level}" onerror="this.style.display='none'">
      </div>
      <span>Lv.${info.level}</span>
    </li>
  `).join("");
}

function updateTokenDisplay() {
  tokensEl.textContent = totalTokens;
}

function randomStartLevel() {
  return Math.floor(Math.random() * 5) + 1;
}

function updateNextPreview() {
  const info = LEVELS[nextLevel - 1];
  nextPreviewEl.innerHTML = `<img src="${info.img}" alt="Lv${nextLevel}" onerror="this.style.display='none'">`;
}

function initGame() {
  if (runner) Runner.stop(runner);
  if (engine) World.clear(engine.world);

  engine = Engine.create({
    positionIterations: 8,
    velocityIterations: 8
  });
  world = engine.world;
  runner = Runner.create();

  const wallThickness = 40;
  const ground = Bodies.rectangle(CANVAS_W / 2, CANVAS_H + wallThickness / 2, CANVAS_W + wallThickness * 2, wallThickness, { isStatic: true, friction: 0.5 });
  const leftWall = Bodies.rectangle(-wallThickness / 2, CANVAS_H / 2, wallThickness, CANVAS_H * 2, { isStatic: true, friction: 0.2 });
  const rightWall = Bodies.rectangle(CANVAS_W + wallThickness / 2, CANVAS_H / 2, wallThickness, CANVAS_H * 2, { isStatic: true, friction: 0.2 });
  World.add(world, [ground, leftWall, rightWall]);

  score = 0;
  scoreEl.textContent = "0";
  updateTokenDisplay();
  currentLevel = randomStartLevel();
  nextLevel = randomStartLevel();
  updateNextPreview();
  dropX = CANVAS_W / 2;
  canDrop = true;
  isGameOver = false;
  overLineTimers.clear();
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
  const body = Bodies.circle(x, y, info.radius, {
    restitution: 0.2,
    friction: 0.4,
    density: 0.002 + level * 0.0005
  });
  body.level = level;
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

  currentLevel = nextLevel;
  nextLevel = randomStartLevel();
  updateNextPreview();

  setTimeout(() => {
    canDrop = true;
  }, 450);
}

function triggerGameOver() {
  isGameOver = true;
  const earned = Math.floor(score / 1000);
  totalTokens += earned;
  localStorage.setItem(TOKEN_STORAGE_KEY, String(totalTokens));

  finalScoreEl.textContent = score;
  earnedTokensEl.textContent = earned;
  updateTokenDisplay();
  gameOverOverlay.classList.remove("hidden");
}

function getPointerX(e) {
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const scaleX = CANVAS_W / rect.width;
  return (clientX - rect.left) * scaleX;
}

canvas.addEventListener("pointermove", (e) => {
  if (isGameOver) return;
  const info = LEVELS[currentLevel - 1];
  const x = getPointerX(e);
  dropX = Math.max(info.radius + 2, Math.min(CANVAS_W - info.radius - 2, x));
});

canvas.addEventListener("pointerdown", (e) => {
  if (isGameOver) return;
  const info = LEVELS[currentLevel - 1];
  const x = getPointerX(e);
  dropX = Math.max(info.radius + 2, Math.min(CANVAS_W - info.radius - 2, x));
  dropCharacter();
});

restartBtn.addEventListener("click", initGame);

function render() {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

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
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(dropX, DROP_Y);
    ctx.lineTo(dropX, CANVAS_H);
    ctx.stroke();
    ctx.restore();

    drawCharacter(dropX, DROP_Y, 0, info);
  }

  const now = Date.now();
  const bodies = world.bodies;
  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i];
    if (!body.level) continue;

    const info = LEVELS[body.level - 1];
    drawCharacter(body.position.x, body.position.y, body.angle, info);

    if (!isGameOver && now - body.createdAt > 1500) {
      if (body.position.y - info.radius < DEADLINE_Y) {
        if (!overLineTimers.has(body.id)) {
          overLineTimers.set(body.id, now);
        } else if (now - overLineTimers.get(body.id) > 1500) {
          triggerGameOver();
        }
      } else {
        overLineTimers.delete(body.id);
      }
    }
  }

  requestAnimationFrame(render);
}

function drawCharacter(x, y, angle, info) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  ctx.beginPath();
  ctx.arc(0, 0, info.radius, 0, Math.PI * 2);
  ctx.closePath();

  const img = loadedImages[info.level];
  if (img) {
    ctx.clip();
    ctx.drawImage(img, -info.radius, -info.radius, info.radius * 2, info.radius * 2);
  } else {
    ctx.fillStyle = info.color;
    ctx.fill();
    ctx.strokeStyle = "#333333";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#111111";
    ctx.font = `bold ${Math.max(12, info.radius * 0.6)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(info.level, 0, 0);
  }

  ctx.restore();
}

renderEvolutionGuide();
initGame();
render();

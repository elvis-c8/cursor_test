/* global THREE */
const ARENA_HALF = 22;
const WALL_HEIGHT = 6;
const PLAYER_HEIGHT = 1.65;
const PLAYER_RADIUS = 0.45;
const ENEMY_RADIUS = 0.65;
const MOVE_SPEED = 11;
const TURN_SPEED = 2.4;
const BULLET_SPEED = 52;
const BULLET_RADIUS = 0.12;
const MAX_HP = 100;
const DAMAGE = 12;
const PLAYER_FIRE_COOLDOWN = 0.22;
const ENEMY_FIRE_COOLDOWN = 0.85;
const ENEMY_SHOOT_Y = PLAYER_HEIGHT * 0.55;
const ENEMY_MUZZLE_FLASH_DURATION = 0.08;
const ENEMY_MOVE_SPEED = 7.5;
const ENEMY_MIN_RANGE = 6;
const ENEMY_IDEAL_RANGE = 14;

const canvas = document.getElementById("game");
const hpPlayerEl = document.getElementById("hp-player");
const hpEnemyEl = document.getElementById("hp-enemy");
const enemyDistanceEl = document.getElementById("enemy-distance");
const botStateEl = document.getElementById("bot-state");
const botStateTextEl = document.getElementById("bot-state-text");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayMsg = document.getElementById("overlay-msg");
const restartBtn = document.getElementById("restart");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0c0e14);
scene.fog = new THREE.Fog(0x0c0e14, 28, 62);

const camera = new THREE.PerspectiveCamera(72, 1, 0.08, 120);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const ambient = new THREE.AmbientLight(0x6a7a9a, 0.45);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xfff4e6, 1.05);
sun.position.set(18, 36, 12);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(2048);
sun.shadow.camera.near = 4;
sun.shadow.camera.far = 80;
sun.shadow.camera.left = -35;
sun.shadow.camera.right = 35;
sun.shadow.camera.top = 35;
sun.shadow.camera.bottom = -35;
scene.add(sun);
const fill = new THREE.PointLight(0x88aaff, 0.35, 60);
fill.position.set(0, WALL_HEIGHT - 1, 0);
scene.add(fill);

const arenaGroup = new THREE.Group();
scene.add(arenaGroup);

function makeArena() {
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1e2436,
    metalness: 0.15,
    roughness: 0.82,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x2a3148,
    metalness: 0.2,
    roughness: 0.75,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x3d4a6a,
    metalness: 0.35,
    roughness: 0.55,
  });

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2),
    floorMat
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  arenaGroup.add(floor);

  const wallT = 1.1;
  const h = WALL_HEIGHT;
  const w = ARENA_HALF * 2 + wallT * 2;

  const north = new THREE.Mesh(new THREE.BoxGeometry(w, h, wallT), wallMat);
  north.position.set(0, h / 2, -ARENA_HALF - wallT / 2);
  north.castShadow = true;
  north.receiveShadow = true;
  arenaGroup.add(north);

  const south = north.clone();
  south.position.z = ARENA_HALF + wallT / 2;
  arenaGroup.add(south);

  const east = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, ARENA_HALF * 2), wallMat);
  east.position.set(ARENA_HALF + wallT / 2, h / 2, 0);
  east.castShadow = true;
  east.receiveShadow = true;
  arenaGroup.add(east);

  const west = east.clone();
  west.position.x = -ARENA_HALF - wallT / 2;
  arenaGroup.add(west);

  for (const z of [-ARENA_HALF, ARENA_HALF]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.35, 0.25), trimMat);
    trim.position.set(0, 0.2, z * 0.98);
    trim.receiveShadow = true;
    arenaGroup.add(trim);
  }
  for (const x of [-ARENA_HALF, ARENA_HALF]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.35, w * 0.98), trimMat);
    trim.position.set(x * 0.98, 0.2, 0);
    trim.receiveShadow = true;
    arenaGroup.add(trim);
  }
}

makeArena();

const grid = new THREE.GridHelper(ARENA_HALF * 2, 28, 0x3a4568, 0x252b3d);
grid.position.y = 0.02;
arenaGroup.add(grid);

const player = {
  x: -10,
  z: 8,
  yaw: 0,
  hp: MAX_HP,
};

const enemyMesh = new THREE.Group();

const enemyMatBody = new THREE.MeshStandardMaterial({
  color: 0xd94a4a,
  metalness: 0.25,
  roughness: 0.55,
});
const enemyMatArmor = new THREE.MeshStandardMaterial({
  color: 0x7f1414,
  metalness: 0.35,
  roughness: 0.45,
});
const enemyMatEye = new THREE.MeshStandardMaterial({
  color: 0xff3b3b,
  emissive: 0xff2a2a,
  emissiveIntensity: 0.9,
  metalness: 0.2,
  roughness: 0.25,
});
const enemyMatVisor = new THREE.MeshStandardMaterial({
  color: 0x141a28,
  metalness: 0.6,
  roughness: 0.35,
  emissive: 0xff3030,
  emissiveIntensity: 0.35,
});
const enemyMatWeapon = new THREE.MeshStandardMaterial({
  color: 0x2a2a34,
  metalness: 0.45,
  roughness: 0.35,
});

// Torso
const body = new THREE.Mesh(
  new THREE.CapsuleGeometry(ENEMY_RADIUS, 1.1, 8, 16),
  enemyMatBody
);
body.position.y = 0.55 + ENEMY_RADIUS;
body.castShadow = true;
enemyMesh.add(body);

// Legs (cheap boxes, but gives a clearer "character" silhouette)
const legGeo = new THREE.BoxGeometry(0.22, 0.7, 0.22);
const legL = new THREE.Mesh(legGeo, enemyMatArmor);
legL.position.set(-ENEMY_RADIUS * 0.38, 0.35, ENEMY_RADIUS * 0.08);
legL.castShadow = true;
enemyMesh.add(legL);
const legR = legL.clone();
legR.position.x = ENEMY_RADIUS * 0.38;
enemyMesh.add(legR);

// Helmet + head
const headGeo = new THREE.SphereGeometry(ENEMY_RADIUS * 0.52, 18, 14);
const head = new THREE.Mesh(headGeo, enemyMatArmor);
head.position.set(0, 0.55 + ENEMY_RADIUS + 0.95, 0);
head.castShadow = true;
enemyMesh.add(head);

// Visor / eyes
const visor = new THREE.Mesh(
  new THREE.BoxGeometry(ENEMY_RADIUS * 1.25, 0.22, 0.14),
  enemyMatVisor
);
visor.position.set(0, 0.55 + ENEMY_RADIUS + 0.65, -ENEMY_RADIUS * 0.72);
enemyMesh.add(visor);

const eyeGeo = new THREE.SphereGeometry(0.085, 12, 10);
const eyeL = new THREE.Mesh(eyeGeo, enemyMatEye);
eyeL.position.set(-ENEMY_RADIUS * 0.26, 0.55 + ENEMY_RADIUS + 0.66, -ENEMY_RADIUS * 0.70);
enemyMesh.add(eyeL);
const eyeR = eyeL.clone();
eyeR.position.x = ENEMY_RADIUS * 0.26;
enemyMesh.add(eyeR);

// Weapon (visible so the opponent looks like a shooter)
const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.28), enemyMatWeapon);
receiver.position.set(0, ENEMY_SHOOT_Y + 0.05, -0.98);
receiver.castShadow = true;
enemyMesh.add(receiver);

const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.76), enemyMatWeapon);
barrel.position.set(0, ENEMY_SHOOT_Y + 0.01, -1.36);
barrel.castShadow = true;
enemyMesh.add(barrel);

const enemyMuzzleObj = new THREE.Object3D();
enemyMuzzleObj.position.set(0, ENEMY_SHOOT_Y, -1.48);
enemyMesh.add(enemyMuzzleObj);

const enemyMuzzleFlash = new THREE.Mesh(
  new THREE.SphereGeometry(0.1, 10, 10),
  new THREE.MeshStandardMaterial({
    color: 0xffcc66,
    emissive: 0xffcc66,
    emissiveIntensity: 1.25,
    roughness: 0.25,
    metalness: 0,
  })
);
enemyMuzzleFlash.visible = false;
enemyMuzzleFlash.castShadow = false;
enemyMuzzleFlash.position.set(0, 0, 0);
enemyMuzzleFlash.scale.setScalar(0.2);
enemyMuzzleObj.add(enemyMuzzleFlash);

scene.add(enemyMesh);

const enemy = {
  x: 10,
  z: -8,
  hp: MAX_HP,
};

const lookTarget = new THREE.Vector3();
const enemyMuzzleWorldPos = new THREE.Vector3();
const enemyToPlayer = new THREE.Vector3();
let enemyMuzzleFlashT = 0;

function syncEnemyMesh() {
  enemyMesh.position.set(enemy.x, 0, enemy.z);
  lookTarget.set(player.x, PLAYER_HEIGHT * 0.5, player.z);
  enemyMesh.lookAt(lookTarget);
}

syncEnemyMesh();

const bullets = [];
const bulletGeo = new THREE.SphereGeometry(BULLET_RADIUS, 10, 10);
const playerBulletMat = new THREE.MeshStandardMaterial({
  color: 0x66c4ff,
  emissive: 0x2288ff,
  emissiveIntensity: 0.6,
  metalness: 0.2,
  roughness: 0.4,
});
const enemyBulletMat = new THREE.MeshStandardMaterial({
  color: 0xff6644,
  emissive: 0xff2200,
  emissiveIntensity: 0.55,
  metalness: 0.2,
  roughness: 0.45,
});

const keys = {};
let playerFireCd = 0;
let enemyFireCd = ENEMY_FIRE_COOLDOWN;
let gameOver = false;

function clampToArena(x, z, margin = PLAYER_RADIUS) {
  const lim = ARENA_HALF - margin - 0.15;
  return {
    x: THREE.MathUtils.clamp(x, -lim, lim),
    z: THREE.MathUtils.clamp(z, -lim, lim),
  };
}

function forwardXZ(yaw) {
  return new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
}

function spawnBullet(from, dir, owner) {
  const mesh = new THREE.Mesh(
    bulletGeo,
    owner === "player" ? playerBulletMat : enemyBulletMat
  );
  const d = dir.clone();
  if (d.lengthSq() < 1e-6) return;
  d.normalize();
  const start = from.clone().addScaledVector(d, 0.6);
  mesh.position.copy(start);
  mesh.castShadow = true;
  scene.add(mesh);
  bullets.push({
    mesh,
    vel: d.multiplyScalar(BULLET_SPEED),
    owner,
    life: 2.5,
  });
}

function updateCamera() {
  camera.position.set(player.x, PLAYER_HEIGHT, player.z);
  camera.rotation.order = "YXZ";
  camera.rotation.y = player.yaw;
  camera.rotation.x = 0;
}

function updateHud() {
  hpPlayerEl.style.width = `${(player.hp / MAX_HP) * 100}%`;
  hpEnemyEl.style.width = `${(enemy.hp / MAX_HP) * 100}%`;

  if (enemyDistanceEl) {
    const d = distXZ(player.x, player.z, enemy.x, enemy.z);
    enemyDistanceEl.textContent = `${d.toFixed(1)}m`;
  }

  if (botStateEl && botStateTextEl) {
    const firingNow = enemyMuzzleFlashT > 0;
    const firingSoon = !firingNow && enemyFireCd <= 0.25 && enemy.hp > 0 && !gameOver;
    botStateEl.classList.toggle("firing", firingNow || firingSoon);
    botStateTextEl.textContent = firingNow ? "Firing" : firingSoon ? "Firing soon" : "Tracking";
  }
}

function showEnd(title, msg) {
  gameOver = true;
  overlayTitle.textContent = title;
  overlayMsg.textContent = msg;
  overlay.classList.add("visible");
}

function resetGame() {
  player.x = -10;
  player.z = 8;
  player.yaw = 0;
  player.hp = MAX_HP;
  enemy.x = 10;
  enemy.z = -8;
  enemy.hp = MAX_HP;
  playerFireCd = 0;
  enemyFireCd = ENEMY_FIRE_COOLDOWN;
  gameOver = false;
  overlay.classList.remove("visible");
  enemyMuzzleFlashT = 0;
  if (enemyMuzzleFlash) enemyMuzzleFlash.visible = false;
  for (const b of bullets) {
    scene.remove(b.mesh);
  }
  bullets.length = 0;
  syncEnemyMesh();
  updateCamera();
  updateHud();
}

function onKeyDown(e) {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
    e.preventDefault();
  }
  keys[e.key] = true;
  if (e.key === " " && !e.repeat && !gameOver) {
    if (playerFireCd <= 0 && player.hp > 0) {
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      dir.y = 0;
      dir.normalize();
      spawnBullet(camera.position, dir, "player");
      playerFireCd = PLAYER_FIRE_COOLDOWN;
    }
  }
}

function onKeyUp(e) {
  keys[e.key] = false;
}

window.addEventListener("keydown", onKeyDown);
window.addEventListener("keyup", onKeyUp);

restartBtn.addEventListener("click", resetGame);

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener("resize", resize);
resize();

function distXZ(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

function updateEnemy(dt) {
  if (gameOver || enemy.hp <= 0) return;

  const dx = player.x - enemy.x;
  const dz = player.z - enemy.z;
  const dist = Math.hypot(dx, dz) || 1;
  const nx = dx / dist;
  const nz = dz / dist;

  let mx = 0;
  let mz = 0;
  if (dist > ENEMY_IDEAL_RANGE) {
    mx = nx;
    mz = nz;
  } else if (dist < ENEMY_MIN_RANGE) {
    mx = -nx;
    mz = -nz;
  } else {
    const px = -nz;
    const pz = nx;
    const side = Math.sin(performance.now() * 0.0012) > 0 ? 1 : -1;
    mx = px * side * 0.65 + nx * 0.15;
    mz = pz * side * 0.65 + nz * 0.15;
  }

  const len = Math.hypot(mx, mz) || 1;
  mx /= len;
  mz /= len;

  enemy.x += mx * ENEMY_MOVE_SPEED * dt;
  enemy.z += mz * ENEMY_MOVE_SPEED * dt;
  const c = clampToArena(enemy.x, enemy.z, ENEMY_RADIUS);
  enemy.x = c.x;
  enemy.z = c.z;

  syncEnemyMesh();

  enemyFireCd -= dt;
  if (enemyFireCd <= 0 && player.hp > 0) {
    // Trigger muzzle flash and spawn from the weapon, not the enemy center.
    enemyMuzzleFlashT = ENEMY_MUZZLE_FLASH_DURATION;
    enemyMuzzleFlash.visible = true;
    enemyMuzzleFlash.scale.setScalar(0.2);

    enemyMuzzleObj.getWorldPosition(enemyMuzzleWorldPos);
    enemyToPlayer.set(player.x - enemyMuzzleWorldPos.x, 0, player.z - enemyMuzzleWorldPos.z);
    spawnBullet(enemyMuzzleWorldPos, enemyToPlayer, "enemy");
    enemyFireCd = ENEMY_FIRE_COOLDOWN;
  }
}

function updateBullets(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.life -= dt;
    if (b.life <= 0) {
      scene.remove(b.mesh);
      bullets.splice(i, 1);
      continue;
    }
    b.mesh.position.addScaledVector(b.vel, dt);

    const p = b.mesh.position;
    const lim = ARENA_HALF - 0.2;
    if (Math.abs(p.x) > lim || Math.abs(p.z) > lim) {
      scene.remove(b.mesh);
      bullets.splice(i, 1);
      continue;
    }

    if (b.owner === "player") {
      const d = distXZ(p.x, p.z, enemy.x, enemy.z);
      if (d < ENEMY_RADIUS + BULLET_RADIUS * 2 && enemy.hp > 0) {
        enemy.hp = Math.max(0, enemy.hp - DAMAGE);
        scene.remove(b.mesh);
        bullets.splice(i, 1);
        if (enemy.hp <= 0) {
          showEnd("You win", "The bot is down. Nice shooting.");
        }
        continue;
      }
    } else {
      const d = distXZ(p.x, p.z, player.x, player.z);
      if (d < PLAYER_RADIUS + BULLET_RADIUS * 2 && player.hp > 0) {
        player.hp = Math.max(0, player.hp - DAMAGE);
        scene.remove(b.mesh);
        bullets.splice(i, 1);
        if (player.hp <= 0) {
          showEnd("You lose", "The bot got you. Try again.");
        }
        continue;
      }
    }
  }
}

let last = performance.now();

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!gameOver && player.hp > 0) {
    let mx = 0;
    let mz = 0;
    if (keys["ArrowUp"]) {
      const f = forwardXZ(player.yaw);
      mx += f.x;
      mz += f.z;
    }
    if (keys["ArrowDown"]) {
      const f = forwardXZ(player.yaw);
      mx -= f.x;
      mz -= f.z;
    }
    if (keys["ArrowLeft"]) player.yaw += TURN_SPEED * dt;
    if (keys["ArrowRight"]) player.yaw -= TURN_SPEED * dt;

    const len = Math.hypot(mx, mz);
    if (len > 1e-6) {
      mx = (mx / len) * MOVE_SPEED * dt;
      mz = (mz / len) * MOVE_SPEED * dt;
      player.x += mx;
      player.z += mz;
      const c = clampToArena(player.x, player.z);
      player.x = c.x;
      player.z = c.z;
    }

    playerFireCd -= dt;
  }

  updateEnemy(dt);

  if (enemyMuzzleFlashT > 0) {
    enemyMuzzleFlashT -= dt;
    const t = Math.max(0, enemyMuzzleFlashT / ENEMY_MUZZLE_FLASH_DURATION);
    const grow = 1 - t;
    enemyMuzzleFlash.scale.setScalar(0.2 + grow * 1.25);
    enemyMuzzleFlash.material.emissiveIntensity = 0.15 + t * 1.15;
    if (enemyMuzzleFlashT <= 0) enemyMuzzleFlash.visible = false;
  }

  updateBullets(dt);
  updateCamera();
  updateHud();

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

resetGame();
requestAnimationFrame(tick);

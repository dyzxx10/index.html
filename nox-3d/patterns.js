// Offline port from ../index.html. Keep attack functions in the original 640×390
// coordinate system. Only the adapter knows about the camera and the 3D HUD.
window.createNoxPatterns = function (canvas, execution, capture, onHit) {
  "use strict";
  const executionCtx = execution.getContext("2d");
  const surface = document.createElement("canvas");
  surface.width = 1280;
  surface.height = 780;
  const ctx = surface.getContext("2d");
  const hint = { textContent: "" }, dialog = { textContent: "" };
  const starHalo = buildStarHalo();
  let turnCount = 0, phaseElapsed = 0, attackFx = null;
  function setPhase(next) {
    phase = next;
    phaseElapsed = 0;
    player.invulnerableUntil = 0;
  }
  function endEnemyTurn() {
    clearEnemyPatterns();
    if (turnCount === PATTERNS_PER_PHASE) player.items += PHASE_TWO_POTIONS;
    setPhase(turnCount === PATTERNS_PER_PHASE ? "reward" : "return");
  }
  function drawFloor() {
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.save();
    const sector = chainPattern?.sector;
    if (sector) drawSectorChains(sectorFocus());
    else if (chainPattern) drawChainPattern();
    if (knightPattern) drawKnightPattern(knightPattern);
    if (echoPattern) drawEchoPattern();
    if (vortexPattern) drawVortexPattern();
    if (starPattern) drawStarPattern();

    if (lightning?.mode === "warning" || lightning?.mode.endsWith("Warning")) drawLightningWarning();
    if (lightning?.mode === "strike" || lightning?.mode.endsWith("Strike")) drawLightningStrike();
    ctx.restore();
  }
  function reset(turn) {
    player.hp = player.maxHp;
    boss.hp = boss.maxHp;
    player.items = 2;
    turnCount = turn - 1;
    strikes = [];
    beginEnemyTurn();
  }
  function tick(dt, dx, dy) {
    phaseElapsed += dt;
    stick.x = dx;
    stick.y = dy;
    if (phase === "dodgeIntro") {
      movePlayer(dt);
      dodgeIntroTimer -= dt;
      if (dodgeIntroTimer <= 0) startEnemyAttack();
    } else if (phase === "dodge") updateDodge(dt);
    else if (phase === "execution" && phaseElapsed >= executionDuration) {
      execution.hidden = true;
      setPhase("lost");
    } else if (phase === "fight") updateCombo();
    else if (phase === "impact" && (attackFx.timer -= dt) <= 0) {
      if (boss.hp === 0) setPhase("won");
      else beginEnemyTurn();
    } else if (phase === "return" && phaseElapsed >= .85) setPhase("menu");
  }

  const stick = { pointer: null, x: 0, y: 0 };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const WIDTH = 640, HEIGHT = 390;
  const PLAYER_INVULNERABILITY_DURATION = .2;
  const player = { hp: 100, maxHp: 100, x: 0, y: 0, r: 8, items: 2, invulnerableUntil: 0 };
  const BOSS_MAX_HP = 380;
  const boss = { hp: BOSS_MAX_HP, maxHp: BOSS_MAX_HP };
  const arena = { x: 80, y: 198, w: 480, h: 156 };
  const LIGHTNING_LANES = 16;
  const LIGHTNING_SWEEP_LANES = 8;
  const LIGHTNING_CROSS_LANES = 9;
  const LIGHTNING_CROSS_ROUTE = Array.from({ length: LIGHTNING_CROSS_LANES }, (_, lane) => {
    const opposite = LIGHTNING_CROSS_LANES - 1 - lane;
    return lane === opposite ? [lane] : [lane, opposite];
  });
  const LIGHTNING_CROSS_INTERVAL = .36;
  const LIGHTNING_SWEEP_STEPS = 8;
  let previousSweepRoute = null;
  const patterns = [
    { id: "star", name: "별" },
    { id: "bolt", name: "낙뢰" },
    { id: "blades", name: "칼날 사이" },
    { id: "watch", name: "파수꾼의 눈" },
    { id: "chain", name: "사슬" },
    { id: "echo", name: "되울림" },
    { id: "vortex", name: "쌍극 회오리" }
  ];
  const PATTERNS_PER_PHASE = patterns.length;
  function currentPattern() { return patterns[(turnCount - 1) % PATTERNS_PER_PHASE]; }
  const PHASE_TWO_POTIONS = 3;
  const LIGHTNING_SHAKE_DURATION = .12;
  const GIANT_STAR_SHAKE_DURATION = .30;
  const STAR_CLEAR_PAUSE = .45;
  const CHAIN_TRACK_DURATION = .35;
  const CHAIN_AIM_PAUSE = .2;
  const CHAIN_SHOT_INTERVAL = .022;
  const ENHANCED_CHAIN_SHOT_INTERVAL = .030;
  const CHAIN_FIRE_START = CHAIN_TRACK_DURATION + CHAIN_AIM_PAUSE;
  const CHAIN_REPEAT_PAUSE = .08;
  const CHAIN_ROUND_SHOTS = [8, 8, 9, 10, 11, 12, 13, 15];
  const CHAIN_EXTEND_DURATION = .11;
  const CHAIN_RETRACT_DURATION = .22;
  const CHAIN_SLAM_DURATION = .105;
  const CHAIN_START_SPEED = .30;
  const CHAIN_END_SPEED = 1.30;
  const ECHO_SHARD_RADIUS = 11;
  const ECHO_FIRST_SHARD = .75;
  const ECHO_SHARD_INTERVAL = .55;
  const ECHO_SHARD_LIFETIME = 3.2;
  const ECHO_WARNING_DURATION = .65;
  const ECHO_SHARD_DAMAGE = 8;
  const VORTEX_WARNING = .72;
  const VORTEX_ORBITERS = 9;
  const vortexSpins = [2.6, 2.8, 3, 2.9, 3.25, 3.4];
  const lightningGroups = [
    [0, 2, 4, 6, 8, 10, 12, 14],
    [1, 3, 5, 7, 9, 11, 13, 15]
  ];
  let phase = "menu", menuIndex = 0, commandMode = "main";
  const PERFECT_TIME = .05, HIT_TIME = .16, BAR_SPEED = 1.04;
  const WEAK_TIME = .025, NORMAL_FINISH = 12;
  let strikes = [];
  let dodgeIntroTimer = 0, lightning = null, starPattern = null, chainPattern = null;
  let echoPattern = null, vortexPattern = null, knightPattern = null;
  function placePlayer() {
    player.x = arena.x + arena.w / 2;
    player.y = arena.y + arena.h * .72;
  }
  function startFight() {
    const randomTarget = () => (Math.random() < .5 ? .28 : .60) + Math.random() * .12;
    const second = randomTarget(), third = randomTarget();
    const firstTime = .5 / BAR_SPEED;
    const secondTime = firstTime + .175 + second / BAR_SPEED;
    strikes = [
      { time: firstTime, target: .5, power: 12 },
      { time: secondTime, target: second, power: 13 },
      { time: secondTime + .25 + third / BAR_SPEED, target: third, power: 20,
        weakOffset: (Math.random() * 2 - 1) * .09 }
    ];
    setPhase("fight");
  }
  function resolveFight() {
    if (phase !== "fight") return;
    const strike = strikes.find(s => s.damage === undefined);
    const error = Math.abs(phaseElapsed - strike.time);
    if (error > HIT_TIME + 1e-9) return;
    if (strike.weakOffset !== undefined) {
      const weakHit = Math.abs(phaseElapsed - strike.time - strike.weakOffset) <= WEAK_TIME + 1e-9;
      strike.damage = weakHit ? strike.power : NORMAL_FINISH;
    } else {
      const accuracy = (HIT_TIME - error) / (HIT_TIME - PERFECT_TIME);
      strike.damage = error <= PERFECT_TIME + 1e-9 ? strike.power
        : Math.max(1, Math.floor(strike.power * accuracy));
    }
    strike.hitAt = phaseElapsed;
    if (!reducedMotion.matches && navigator.vibrate) {
      const perfect = strike.damage === strike.power;
      navigator.vibrate(strike === strikes[2] ? (perfect ? [45, 25, 65] : 38) : (perfect ? 24 : 14));
    }
    updateCombo();
  }
  function updateCombo() {
    for (const strike of strikes) {
      if (strike.damage !== undefined) continue;
      if (phaseElapsed <= strike.time + HIT_TIME + 1e-9) return;
      strike.damage = 0;
    }
    const damage = strikes.reduce((sum, strike) => sum + strike.damage, 0);
    boss.hp = Math.max(0, boss.hp - damage);
    attackFx = { timer: 1.4, damage };
    setPhase("impact");
    const hits = strikes.filter(s => s.damage).length;
    const finishText = strikes[2].damage === strikes[2].power ? " · 약점 적중"
      : strikes[2].damage ? " · 일반 타격" : "";
    dialog.textContent = !hits ? "세 번 모두 빗나갔다." :
      `${damage === 45 ? "완벽한 3연타!" : hits + "타 명중" + finishText} 총 ${damage} 피해`;
    hint.textContent = dialog.textContent;
  }
  function clearEnemyPatterns() {
    execution.hidden = true;
    lightning = null;
    knightPattern = null;
    starPattern = null;
    chainPattern = null;
    echoPattern = null;
    vortexPattern = null;
  }
  function beginEnemyTurn() {
    commandMode = "main";
    clearEnemyPatterns();
    turnCount++;
    placePlayer();
    dodgeIntroTimer = .9;
    hint.textContent = turnCount === PATTERNS_PER_PHASE + 1
      ? "2페이즈 · 강화된 별 공격이 시작됩니다."
      : currentPattern().id === "blades" ? "마주 오는 칼날을 피해 움직이는 틈을 따라가세요."
      : currentPattern().id === "watch" ? "붉은 시선이 닿으면 멈추고, 사라지면 빗금을 피하세요."
      : "녹스가 공격을 준비합니다. 마름모를 움직여 피하세요.";
    setPhase("dodgeIntro");
  }
  function startEnemyAttack() {
    setPhase("dodge");
    const { id } = currentPattern();
    const enhanced = turnCount > PATTERNS_PER_PHASE;
    if (id === "star") {
      starPattern = {
        enhanced,
        giantPattern: enhanced
          ? { waves: 16, interval: .10, ring: 18, last: 17, shift: Math.PI * 2 / 54, echo: false }
          : { waves: 8, interval: .15, ring: 9, last: 9, shift: .24, echo: true },
        stars: [],
        normalSpawned: 0,
        normalTotal: 10,
        normalBursts: 0,
        spawnTimer: 0,
        pendingBursts: [],
        giantTimer: null,
        giantSpawned: 0,
        giantTotal: 1,
        giantSpawnTimer: 0,
        giantBursts: 0,
        finishTimer: null,
        burstEffects: [],
        avoidNextNormalBurst: null
      };
      hint.textContent = enhanced ? "별 파편이 폭발 지점을 중심으로 돌며 퍼집니다." : "떨어지는 별과 파편을 피하세요.";
      return;
    }
    if (id === "blades" || id === "watch") {
      startKnightPattern(id, enhanced);
      return;
    }
    if (id === "chain") {
      chainPattern = {
        enhanced,
        chains: [],
        warnings: [],
        roundTime: 0,
        repeatIndex: 0,
        mode: "tracking",
        launchIndex: 0,
        finishTimer: .5
      };
      hint.textContent = enhanced
        ? "주황 사슬이 나갈 때 보라 점선의 조준이 고정됩니다."
        : "위와 옆의 점선을 보고 피하세요. 사슬이 점점 빨라집니다.";
      return;
    }
    if (id === "echo") {
      echoPattern = createEchoPattern(enhanced);
      hint.textContent = enhanced ? "첫 반사에서 꺾입니다. 벽의 분홍 점선을 보세요."
        : "되울림  ·  벽에 튕겨 돌아오는 파편 사이를 빠져나가세요.";
      return;
    }
    if (id === "vortex") {
      vortexPattern = createVortexPattern(enhanced);
      hint.textContent = enhanced ? "회오리가 중앙을 지나며 파편을 날립니다. 점선을 피하세요."
        : "핵이 들어오면 중앙에서 위쪽 회오리는 아래로, 아래쪽 회오리는 위로 피하세요.";
      return;
    }
    lightning = { enhanced, mode: "warning", group: 0, strikeIndex: 0, timer: 0, shakeTimer: 0, finaleLanes: [] };
    setLightningWarning();
    hint.textContent = "느낌표가 표시된 열에서 벗어나세요.";
  }
  function setLightningWarning() {
    lightning.mode = "warning";
    lightning.timer = .4;
    lightning.strikeIndex = 0;
    lightning.activeStrikes = [];
  }
  function triggerPatternImpact(pattern) {
    pattern.shakeTimer = LIGHTNING_SHAKE_DURATION;
    if ("vibrate" in navigator) navigator.vibrate(35);
  }
  function updateActiveLightningStrikes(dt, previousX, laneCount) {
    const laneWidth = arena.w / laneCount;
    for (const strike of lightning.activeStrikes) {
      const column = lightning.reverseColumns?.[strike.lane];
      const width = column?.width ?? laneWidth;
      const laneCenter = (column?.left ?? arena.x + strike.lane * laneWidth) + width / 2;
      const distance = Math.abs(previousX - laneCenter) - (width / 2 + player.r);
      const movementTowardLane = Math.sign(laneCenter - previousX) * (player.x - previousX);
      const enteredOnTime = movementTowardLane > 0 && distance <= movementTowardLane &&
        dt * distance / movementTowardLane < strike.timer;
      if (!strike.hitApplied && strike.timer > 0 && (distance <= 0 || enteredOnTime)) {
        if (damagePlayer(10, strike)) return true;
      }
      strike.timer -= dt;
    }
    lightning.activeStrikes = lightning.activeStrikes.filter(strike => strike.timer > 0);
    return false;
  }
  function rollLightningSweep(playerX) {
    const widths = Array(LIGHTNING_SWEEP_STEPS).fill(2);
    const early = 1 + Math.floor(Math.random() * 3);
    const lateMin = Math.max(4, early + 2);
    const late = lateMin + Math.floor(Math.random() * (widths.length - 1 - lateMin));
    widths[early] = 1;
    widths[late] = 1;

    // Keep consecutive safe zones overlapping, even when the width changes.
    const candidates = [];
    const path = [];
    function extend(center, direction = 0, turns = 0, low = center, high = center) {
      const safeWidth = widths[path.length];
      const safeLane = center - safeWidth / 2;
      if (safeLane < 0 || safeLane + safeWidth > LIGHTNING_SWEEP_LANES || turns > 3) return;
      path.push({ safeLane, safeWidth });
      if (path.length === widths.length) {
        const repeated = previousSweepRoute?.every((p, i) =>
          p.safeLane === path[i].safeLane && p.safeWidth === path[i].safeWidth);
        if (!repeated && turns >= 1 && high - low >= 3) candidates.push(path.slice());
      } else {
        const distance = safeWidth === widths[path.length] ? 1 : .5;
        for (const sign of [-1, 1]) {
          const next = center + sign * distance;
          const nextTurns = direction && sign !== direction ? turns + 1 : turns;
          extend(next, sign, nextTurns, Math.min(low, next), Math.max(high, next));
        }
      }
      path.pop();
    }
    const playerLane = (playerX - arena.x) / (arena.w / LIGHTNING_SWEEP_LANES);
    for (let center = 1; center < LIGHTNING_SWEEP_LANES; center++) {
      if (Math.abs(center - playerLane) <= 2) extend(center);
    }
    previousSweepRoute = candidates[Math.floor(Math.random() * candidates.length)];
    return previousSweepRoute;
  }
  function setLightningSweepWarning(duration) {
    const step = lightning.sweepStep;
    const cross = step - LIGHTNING_SWEEP_STEPS;
    if (cross >= 0) {
      lightning.sweepLaneCount = LIGHTNING_CROSS_LANES;
      lightning.sweepLanes = LIGHTNING_CROSS_ROUTE.slice(0, Math.ceil(LIGHTNING_CROSS_LANES / 2)).flat();
      lightning.sweepSafeWidth = 0;
    } else {
      lightning.sweepLaneCount = LIGHTNING_SWEEP_LANES;
      const { safeLane, safeWidth } = lightning.sweepRoute[step];
      lightning.sweepSafeLane = safeLane;
      lightning.sweepSafeWidth = safeWidth;
      lightning.sweepLanes = Array.from({ length: LIGHTNING_SWEEP_LANES }, (_, lane) => lane)
        .filter(lane => lane < safeLane || lane >= safeLane + safeWidth);
    }
    lightning.warningDuration = duration;
    lightning.timer = duration;
    lightning.mode = "sweepWarning";
  }
  function fireLightningSweep() {
    const cross = lightning.sweepStep - LIGHTNING_SWEEP_STEPS;
    const lanes = cross >= 0 ? LIGHTNING_CROSS_ROUTE[cross] : lightning.sweepLanes;
    lightning.mode = "sweepStrike";
    // Carry frame overshoot between bolts, but let the final strike finish in full.
    lightning.timer = cross >= 0 && cross < LIGHTNING_CROSS_LANES - 1
      ? LIGHTNING_CROSS_INTERVAL + (cross === 0 ? 0 : lightning.timer) : .18;
    lightning.activeStrikes = lanes.map(lane => ({ lane, timer: .18, hitApplied: false }));
    triggerPatternImpact(lightning);
  }
  // Clockwise from the top. The two side strikes always face opposite ways.
  const sectorAxes = [[0,-1], [1,0], [0,1], [-1,0]];
  const sectorResizeTime = .36;
  const sectorCueGap = .1;
  const sectorHitTime = .18;
  const sectorChipTime = .18;
  const sectorReturnTime = .32;
  const sectorPushTime = .14;
  const sectorPushDistance = 48;
  const sectorRounds = 3;
  const markLimit = 5;
  const sectorSize = 176;
  const sectorCenter = { x: arena.x + arena.w / 2, y: arena.y + arena.h / 2 };
  function planSectorWalk(sector) {
    // Roll once per round, independently of frame rate and the attack directions.
    let { x, y } = sector.origin;
    const legs = [];
    let total = 0;
    for (let i = 0; i < (chainPattern.enhanced ? 5 : 4); i++) {
      const dx = x - sectorCenter.x, dy = y - sectorCenter.y;
      const room = [17 + dy, 22 - dx, 17 - dy, 22 + dx];
      const choices = [0,1,2,3].filter(dir => {
        if (room[dir] < 13 || dir === legs[i-1]?.dir) return false;
        // A turn can double back, but never keep pacing along just one axis.
        return i < 2 || dir % 2 !== legs[i-1].dir % 2 || dir % 2 !== legs[i-2].dir % 2;
      });
      const dir = choices[Math.floor(Math.random() * choices.length)];
      const [ax, ay] = sectorAxes[dir];
      const length = 13 + Math.random() * (Math.min(room[dir], 31) - 13);
      legs.push({ x, y, dir, start: total, length, steps: Math.round(length / 7) });
      x += ax * length;
      y += ay * length;
      total += length;
    }
    sector.walk = { legs, total, dir: legs[0].dir, stride: 0, stopped: false };
  }
  function moveSectorKnight(sector, progress) {
    const { walk, origin } = sector;
    const distance = Math.max(0, Math.min(1, progress)) * walk.total;
    const leg = walk.legs.find(part => distance <= part.start + part.length);
    const [ax, ay] = sectorAxes[leg.dir];
    const along = distance - leg.start;
    origin.x = leg.x + ax * along;
    origin.y = leg.y + ay * along;
    walk.dir = leg.dir;
    walk.stepLength = leg.length / leg.steps;
    walk.stride = along / leg.length * leg.steps;
    walk.stopped = distance === walk.total;
  }
  function sectorDepth(origin, dir, x, y) {
    // Signed distance to a 90-degree cone. Behind both rays the nearest point is Nox.
    const [ax, ay] = sectorAxes[dir];
    const px = x - origin.x, py = y - origin.y;
    const forward = px * ax + py * ay;
    const side = Math.abs(px * ay - py * ax);
    return forward < -side ? -Math.hypot(px, py) : (forward - side) * Math.SQRT1_2;
  }
  function rollSectorRoute(remainingStarts) {
    const pick = Math.floor(Math.random() * remainingStarts.length);
    const [first] = remainingStarts.splice(pick, 1);
    const side = (first + (Math.random() < .5 ? 1 : 3)) % 4;
    const opposite = (first + 2) % 4;
    if (chainPattern.enhanced) {
      const except = safe => [0, 1, 2, 3].filter(dir => dir !== safe);
      return [[first], [side], except(first), [opposite], [side], [first], except(opposite)];
    }
    return [[first], [side], [first], [(side + 2) % 4], [opposite]];
  }
  function showSectorHint() {
    const { round, marks } = chainPattern.sector;
    const label = round === 1 ? "첫" : round === sectorRounds ? "마지막" : "다음";
    const warning = marks === markLimit - 1 ? "한 번 더 맞으면 즉사합니다." : `표식이 ${markLimit}개 쌓이면 즉사합니다.`;
    hint.textContent = label + " 세트 · " + (chainPattern.enhanced
      ? "세 방향이 붉으면 빈 곳으로 피하세요. "
      : "다섯 방향을 기억하세요. ") + warning;
  }
  function beginSectorChains() {
    const remainingStarts = [0, 1, 2, 3];
    const route = rollSectorRoute(remainingStarts);
    // Scale both phases from the seven-hit round (5s warning, 3s attack).
    const attackTime = 3 * route.length / 7;
    chainPattern.sector = {
      box: { ...arena }, step: 0, round: 1, route, remainingStarts, marks: 0, lastMark: -1,
      origin: { ...sectorCenter },
      cueTime: 5 / 7,
      pause: .5,
      // Measure the attack from the first strike through the end of the last.
      interval: (attackTime - sectorHitTime) / (route.length - 1)
    };
    planSectorWalk(chainPattern.sector);
    chainPattern.mode = "closing";
    chainPattern.timer = sectorResizeTime;
    showSectorHint();
  }
  function sectorWalls({ origin, box }) {
    return [origin.y - box.y, box.x + box.w - origin.x,
            box.y + box.h - origin.y, origin.x - box.x];
  }
  function sectorThrust(dirs) {
    // Opposite fans cancel out on the two three-way strikes.
    return sectorAxes[dirs.find(dir => !dirs.includes((dir + 2) % 4))];
  }
  function updateSectorChains(dt, previousX, previousY) {
    const previousTimer = chainPattern.timer;
    chainPattern.timer -= dt;
    const { sector, mode, timer } = chainPattern;
    const { box, route, step } = sector;
    if (mode === "closing" || mode === "opening") {
      const closing = mode === "closing";
      const t = reducedMotion.matches ? 1 : 1 - Math.max(0, timer / sectorResizeTime) ** 3;
      const fractionX = (player.x - box.x - 11) / (box.w - 22);
      const fractionY = (player.y - box.y - 11) / (box.h - 22);
      const amount = closing ? t : 1 - t;
      box.w = arena.w + (sectorSize - arena.w) * amount;
      box.h = arena.h + (sectorSize - arena.h) * amount;
      box.x = sectorCenter.x - box.w / 2;
      box.y = sectorCenter.y - box.h / 2;
      player.x = box.x + 11 + fractionX * (box.w - 22);
      player.y = box.y + 11 + fractionY * (box.h - 22);
      if (timer <= 0) {
        chainPattern.mode = closing ? "sectorAim" : "done";
        chainPattern.timer = sector.cueTime;
      }
      return false;
    }
    if (mode === "sectorBreak") {
      if (timer <= 1e-9) {
        chainPattern.mode = "sectorAim";
        chainPattern.timer += sector.cueTime;
      }
      return false;
    }
    if (mode === "sectorAim" || mode === "sectorPause") {
      if (mode === "sectorAim") {
        // In phase two the last cue clears before its slot ends. Plant both feet then.
        const elapsed = (step + 1) * sector.cueTime - timer;
        const duration = route.length * sector.cueTime - (chainPattern.enhanced ? sectorCueGap : 0);
        moveSectorKnight(sector, elapsed / duration);
      }
      if (timer > 1e-9) return false;
      if (mode === "sectorAim") {
        sector.step++;
        if (sector.step < route.length) {
          chainPattern.timer += sector.cueTime;
        } else {
          sector.step = 0;
          chainPattern.mode = "sectorPause";
          chainPattern.timer += sector.pause;
        }
        return false;
      }
      chainPattern.mode = "sectorHit";
      sector.nextHit = phaseElapsed + sector.interval + timer;
      chainPattern.timer = sectorHitTime + timer;
      sector.hitApplied = false;
      return false;
    }
    if (!sector.hitApplied) {
      const { origin } = sector;
      const live = Math.min(1, Math.max(0, (timer + dt) / dt));
      const endX = previousX + (player.x - previousX) * live;
      const endY = previousY + (player.y - previousY) * live;
      // At shared edges, push toward the occupied sector and apply the hit only once.
      let impact = null, best = -Infinity;
      const atTip = pointToSegmentDistance(origin.x,origin.y,previousX,previousY,endX,endY) <= player.r;
      for (const dir of route[step]) {
        const depth = sectorDepth(origin, dir, endX, endY);
        if (depth > best && (atTip || depth >= -player.r || sectorDepth(origin, dir, previousX, previousY) >= -player.r)) {
          impact = sectorAxes[dir];
          best = depth;
        }
      }
      if (impact) {
        const [ax, ay] = impact;
        if (damagePlayer(10, sector)) return true;
        if (sector.hitApplied) {
          sector.push = { ax, ay, remaining: sectorPushTime };
          chainPattern.slam = null;
          if (navigator.vibrate) navigator.vibrate([55, 20, 45]);
        }
      }
    }
    const contact = sectorHitTime - CHAIN_EXTEND_DURATION;
    if (timer <= contact && previousTimer > contact && !reducedMotion.matches) {
      // Keep the old fan geometry while the next route is rolled or the arena opens.
      const last = step === route.length - 1;
      sector.impact = { dirs: route[step], walls: sectorWalls(sector), at: phaseElapsed,
                        returnAt: last ? phaseElapsed + timer : null };
      if (!sector.hitApplied) {
        const [x, y] = sectorThrust(route[step]);
        chainPattern.slam = { age: 0, x, y, strength: 11 };
        if (navigator.vibrate) navigator.vibrate(35);
      }
    }
    if (timer <= 1e-9) {
      sector.step++;
      if (sector.step < route.length) {
        chainPattern.mode = "sectorPause";
        chainPattern.timer = sector.nextHit - phaseElapsed;
      } else if (sector.round < sectorRounds) {
        sector.round++;
        sector.step = 0;
        sector.route = rollSectorRoute(sector.remainingStarts);
        planSectorWalk(sector);
        chainPattern.mode = "sectorBreak";
        chainPattern.timer = .7 + timer;
        showSectorHint();
      } else {
        chainPattern.mode = "opening";
        chainPattern.timer = sectorResizeTime;
      }
    }
    return false;
  }
  function warnReverseLightning(step) {
    const returning = step % 2 === 1;
    if (!returning) lightning.lockX = player.x;
    const left = lightning.lockX - 48, right = lightning.lockX + 48;
    const columns = [];
    function addSpan(start, end) {
      const count = Math.ceil((end - start) / 96);
      if (count <= 0) return;
      const width = (end - start) / count;
      for (let i = 0; i < count; i++) columns.push({ left: start + i * width, width });
    }
    if (returning) {
      addSpan(arena.x, left);
      addSpan(right, arena.x + arena.w);
    } else {
      addSpan(Math.max(arena.x, left), Math.min(arena.x + arena.w, right));
    }
    lightning.reverseColumns = columns;
    lightning.reverseStep = step;
    lightning.mode = "reverseWarning";
    lightning.warningDuration = returning ? .48 : .66;
    lightning.timer = (step ? lightning.timer : 0) + lightning.warningDuration;
    hint.textContent = returning ? "역전 낙뢰 · 방금 번개가 친 자리로 돌아오세요!"
      : "역전 낙뢰 · 번개를 피하고, 꺼지면 그 자리로 돌아오세요.";
  }
  function updateLightning(dt, previousX) {
    if (!lightning) return false;
    lightning.shakeTimer = Math.max(0, lightning.shakeTimer - dt);
    lightning.timer -= dt;

    if (lightning.mode === "reverseWarning") {
      if (lightning.timer <= 1e-9) {
        lightning.mode = "reverseStrike";
        lightning.timer += .18;
        lightning.activeStrikes = lightning.reverseColumns.map((_, lane) =>
          ({ lane, timer: lightning.timer, hitApplied: false }));
        triggerPatternImpact(lightning);
      }
      return false;
    }
    if (lightning.mode === "reverseStrike") {
      if (updateActiveLightningStrikes(dt, previousX, lightning.reverseColumns.length)) return true;
      if (lightning.timer <= 1e-9) {
        lightning.activeStrikes = [];
        if (lightning.reverseStep === 5) lightning.mode = "done";
        else warnReverseLightning(lightning.reverseStep + 1);
      }
      return false;
    }
    if (lightning.mode === "sweepWarning") {
      if (lightning.timer <= 0) fireLightningSweep();
      return false;
    }
    if (lightning.mode === "sweepStrike") {
      if (updateActiveLightningStrikes(dt, previousX, lightning.sweepLaneCount)) return true;
      if (lightning.timer <= 0) {
        lightning.sweepStep++;
        const cross = lightning.sweepStep - LIGHTNING_SWEEP_STEPS;
        if (cross < 0) setLightningSweepWarning(.58);
        else if (cross === LIGHTNING_CROSS_LANES) lightning.mode = "done";
        else if (cross === 0) {
          hint.textContent = "양쪽에서 낙뢰가 옵니다. 번개가 꺼진 칸으로 피하세요.";
          setLightningSweepWarning(.90);
        } else fireLightningSweep();
      }
      return false;
    }
    if (lightning.mode === "finaleOddWarning" && lightning.timer <= 0) {
      lightning.mode = "finaleOddStrike";
      lightning.timer = .16;
      lightning.finaleLanes = [0, 2, 4];
      lightning.activeStrikes = lightning.finaleLanes.map(lane => ({ lane, timer: .16, hitApplied: false }));
      hint.textContent = "1·3·5 구간에 낙뢰가 떨어집니다.";
      triggerPatternImpact(lightning);
      return false;
    }
    if (lightning.mode === "finaleOddStrike") {
      if (updateActiveLightningStrikes(dt, previousX, 5)) return true;
      if (lightning.timer <= 0) {
        lightning.mode = "finaleEvenWarning";
        lightning.timer = .4;
        lightning.finaleLanes = [1, 3];
        hint.textContent = "2·4 구간에서 벗어나세요.";
      }
      return false;
    }
    if (lightning.mode === "finaleEvenWarning" && lightning.timer <= 0) {
      lightning.mode = "finaleEvenStrike";
      lightning.timer = .16;
      lightning.finaleLanes = [1, 3];
      lightning.activeStrikes = lightning.finaleLanes.map(lane => ({ lane, timer: .16, hitApplied: false }));
      hint.textContent = "2·4 구간에 낙뢰가 떨어집니다.";
      triggerPatternImpact(lightning);
      return false;
    }
    if (lightning.mode === "finaleEvenStrike") {
      if (updateActiveLightningStrikes(dt, previousX, 5)) return true;
      if (lightning.timer <= 0) warnReverseLightning(0);
      return false;
    }
    if (lightning.mode === "done") return false;
    if (lightning.mode === "warning" && lightning.timer <= 0) {
      lightning.mode = "strike";
      lightning.strikeIndex = 0;
      lightning.timer = 0;
      lightning.activeStrikes = [];
      return false;
    }
    if (lightning.mode === "strike") {
      if (updateActiveLightningStrikes(dt, previousX, LIGHTNING_LANES)) return true;
      const group = lightningGroups[lightning.group];
      if (lightning.strikeIndex < group.length && lightning.timer <= 0) {
        lightning.activeStrikes.push({
          lane: group[lightning.strikeIndex],
          timer: .16,
          hitApplied: false
        });
        triggerPatternImpact(lightning);
        lightning.strikeIndex++;
        lightning.timer += .075;
      }
      if (lightning.strikeIndex >= group.length && lightning.activeStrikes.length === 0) {
        if (lightning.group === 0) {
          lightning.mode = "rest";
          lightning.timer = .2;
        } else if (lightning.enhanced) {
          lightning.sweepStep = 0;
          lightning.sweepRoute = rollLightningSweep(player.x);
          setLightningSweepWarning(1.05);
          hint.textContent = "청록색 안전 구역이 이동하다 방향을 바꿉니다.";
        } else {
          lightning.mode = "finaleOddWarning";
          lightning.timer = .4;
          lightning.finaleLanes = [0, 2, 4];
          hint.textContent = "1·3·5 구간에서 벗어나세요.";
        }
      }
    } else if (lightning.mode === "rest" && lightning.timer <= 0) {
      lightning.group = 1;
      setLightningWarning();
    }
    return false;
  }
  function damagePlayer(amount, attack) {
    if (phaseElapsed + 1e-9 < player.invulnerableUntil) return false;
    attack.hitApplied = true;
    player.invulnerableUntil = phaseElapsed + PLAYER_INVULNERABILITY_DURATION;
    if (attack === chainPattern?.sector) {
      attack.marks++;
      attack.lastMark = phaseElapsed;
      if (attack.marks === markLimit) {
        player.hp = 0;
        onHit();
        beginExecution();
        return true;
      }
      showSectorHint();
    }
    player.hp = Math.max(0, player.hp - amount);
    onHit();
    if (player.hp <= 0) {
      setPhase("lost");
      return true;
    }
    return false;
  }
  function spawnFallingStar(giant) {
    const margin = giant ? 40 : 20;
    const startY = arena.y - (giant ? 150 : 180);
    const vx = giant ? -46 : -115;
    const vy = giant ? 94 : 220;
    let targetX;
    let targetY;
    if (giant) {
      targetX = arena.x + margin + Math.random() * (arena.w - margin * 2);
      targetY = arena.y + margin + Math.random() * (arena.h - margin * 2);
    } else {
      let bestTarget = null;
      let bestDistance = -1;
      for (let attempt = 0; attempt < 12; attempt++) {
        const side = Math.floor(Math.random() * 3);
        let candidateX, candidateY;
        if (side === 0) {
          candidateX = arena.x - 36;
          candidateY = arena.y + 20 + Math.random() * (arena.h - 40);
        } else if (side === 1) {
          candidateX = arena.x + 20 + Math.random() * (arena.w - 40);
          candidateY = arena.y - 36;
        } else {
          candidateX = arena.x + arena.w + 36;
          candidateY = arena.y + 20 + Math.random() * (arena.h - 40);
        }
        const avoid = starPattern.avoidNextNormalBurst;
        const distance = avoid
          ? Math.hypot(candidateX - avoid.x, candidateY - avoid.y)
          : Infinity;
        if (distance > bestDistance) {
          bestDistance = distance;
          bestTarget = { x: candidateX, y: candidateY };
        }
        if (!avoid || distance >= 130) break;
      }
      targetX = bestTarget.x;
      targetY = bestTarget.y;
      starPattern.avoidNextNormalBurst = null;
    }
    const travelTime = (targetY - startY) / vy;
    starPattern.stars.push({
      type: "falling",
      x: targetX - vx * travelTime,
      y: startY,
      vx,
      vy,
      targetY,
      size: giant ? 114 : 42,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() < .5 ? -1 : 1) * (giant ? 2.4 : 3.8),
      giant,
      hitApplied: false,
      dead: false
    });
    if (giant) hint.textContent = "거대한 별이 떨어집니다.";
  }
  function spawnStarFragments(x, y, giant, wave, rotationOffset) {
    const pattern = starPattern.giantPattern;
    const ringSize = giant ? pattern.ring : 7;
    const count = giant && wave === pattern.waves - 1 ? pattern.last : ringSize;
    const shift = giant ? wave * pattern.shift : 0;
    const spiral = starPattern.enhanced && !giant;
    const speed = giant ? 297 : 216;
    for (let direction = 0; direction < count; direction++) {
      const angle = rotationOffset + Math.PI * 2 * direction / ringSize + shift;
      starPattern.stars.push({
        type: "fragment",
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        spiral: spiral ? { x, y, angle, speed } : null,
        size: giant ? 7.875 : 11.25,
        rotation: 0,
        spin: (Math.random() - .5) * 10,
        age: 0,
        alpha: 1,
        hitApplied: false,
        dead: false
      });
    }
  }
  function spiralStarPosition(spiral, age) {
    const radius = spiral.speed * age;
    const angle = spiral.angle + 2.05 * (1 - Math.exp(-.98 * age));
    return {
      x: spiral.x + Math.cos(angle) * radius,
      y: spiral.y + Math.sin(angle) * radius
    };
  }
  function burstStar(star) {
    star.dead = true;
    const count = star.giant ? 54 : 7;
    const rotationOffset = Math.random() * Math.PI * 2 / count;
    spawnStarFragments(star.x, star.y, star.giant, 0, rotationOffset);
    starPattern.burstEffects.push({
      x: star.x,
      y: star.y,
      age: 0,
      duration: star.giant ? .56 : .6,
      size: star.size,
      giant: star.giant,
      rotation: star.giant ? star.rotation : 0
    });
    if (star.giant) {
      if ("vibrate" in navigator) navigator.vibrate([75, 30, 90]);
      starPattern.pendingBursts.push({
        x: star.x, y: star.y, rotationOffset, wave: 1, timer: starPattern.giantPattern.interval
      });
      starPattern.giantBursts++;
      hint.textContent = "폭발하는 별의 파편을 피하세요.";
    } else {
      starPattern.avoidNextNormalBurst = { x: star.x, y: star.y };
      starPattern.normalBursts++;
      if (starPattern.normalBursts === starPattern.normalTotal)
        starPattern.giantTimer = .45;
    }
  }
  function updateStarPattern(dt) {
    for (const effect of starPattern.burstEffects) {
      effect.age += dt;
    }
    starPattern.burstEffects = starPattern.burstEffects.filter(effect => effect.age < effect.duration);
    for (let i = starPattern.pendingBursts.length - 1; i >= 0; i--) {
      const burst = starPattern.pendingBursts[i];
      burst.timer -= dt;
      if (burst.timer <= 0) {
        spawnStarFragments(
          burst.x,
          burst.y,
          true,
          burst.wave,
          burst.rotationOffset
        );
        const pattern = starPattern.giantPattern;
        if (pattern.echo) {
          starPattern.burstEffects.push({
            x: burst.x, y: burst.y, age: 0, duration: .17,
            size: 32, giant: false, rotation: burst.rotationOffset + burst.wave * pattern.shift
          });
        }
        burst.wave++;
        if (burst.wave >= pattern.waves) starPattern.pendingBursts.splice(i, 1);
        else burst.timer += pattern.interval;
      }
    }
    if (starPattern.normalSpawned < starPattern.normalTotal) {
      starPattern.spawnTimer -= dt;
      if (starPattern.spawnTimer <= 0) {
        spawnFallingStar(false);
        starPattern.normalSpawned++;
        starPattern.spawnTimer = .32;
      }
    }
    const existingStarCount = starPattern.stars.length;
    for (let i = 0; i < existingStarCount; i++) {
      const star = starPattern.stars[i];
      if (star.dead) continue;
      star.rotation += star.spin * dt;
      if (star.type === "falling") {
        star.x += star.vx * dt;
        star.y += star.vy * dt;
        if (!star.hitApplied &&
            Math.hypot(player.x - star.x, player.y - star.y) <= star.size + player.r) {
          if (damagePlayer(star.giant ? 10 : 8, star)) return true;
        }
        if (star.y >= star.targetY) burstStar(star);
      } else {
        star.age = (star.age || 0) + dt;
        star.alpha = star.age <= 2 ? 1 : Math.max(0, 1 - (star.age - 2));
        if (star.age >= 3) {
          star.dead = true;
          continue;
        }
        if (star.spiral) {
          const point = spiralStarPosition(star.spiral, star.age);
          star.x = point.x;
          star.y = point.y;
        } else {
          star.x += star.vx * dt;
          star.y += star.vy * dt;
        }
        if (!star.hitApplied &&
            Math.hypot(player.x - star.x, player.y - star.y) <= star.size + player.r) {
          if (damagePlayer(8, star)) return true;
        }
        if (star.x < -WIDTH - star.size || star.x > WIDTH * 2 + star.size ||
            star.y < -HEIGHT - star.size || star.y > HEIGHT * 2 + star.size) star.dead = true;
      }
    }
    starPattern.stars = starPattern.stars.filter(star => !star.dead);
    if (starPattern.normalBursts === starPattern.normalTotal) {
      if (starPattern.giantSpawned === 0) {
        starPattern.giantTimer -= dt;
        if (starPattern.giantTimer <= 0) {
          spawnFallingStar(true);
          starPattern.giantSpawned = 1;
          starPattern.giantSpawnTimer = .35;
        }
      } else if (starPattern.giantSpawned < starPattern.giantTotal) {
        starPattern.giantSpawnTimer -= dt;
        if (starPattern.giantSpawnTimer <= 0) {
          spawnFallingStar(true);
          starPattern.giantSpawned++;
          starPattern.giantSpawnTimer = .35;
        }
      }
    }
    if (starPattern.finishTimer !== null) {
      starPattern.finishTimer -= dt;
      return starPattern.finishTimer <= 1e-9;
    }
    if (starPattern.giantBursts === starPattern.giantTotal &&
        starPattern.pendingBursts.length === 0 &&
        !starPattern.stars.some(fragmentCanReachArena)) {
      starPattern.finishTimer = STAR_CLEAR_PAUSE;
    }
    return false;
  }
  function rayLengthToArena(x, y, angle) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const candidates = [];
    if (dx > 0) candidates.push((arena.x + arena.w - x) / dx);
    if (dx < 0) candidates.push((arena.x - x) / dx);
    if (dy > 0) candidates.push((arena.y + arena.h - y) / dy);
    candidates.push(900);
    return Math.max(20, Math.min(...candidates.filter(length => length > 0)));
  }
  function chainGeometry(targetX, targetY, tiltDegrees, side = 0) {
    if (side) {
      const x = side === 1 ? arena.x - 18 : arena.x + arena.w + 18;
      const exit = side === 1 ? arena.x + arena.w : arena.x;
      const maxLength = (exit - x) * side;
      return { x, y: targetY, angle: side === 1 ? 0 : Math.PI, maxLength };
    }
    const y = arena.y - 18;
    const angle = Math.PI / 2 + tiltDegrees * Math.PI / 180;
    const verticalDistance = targetY - y;
    const x = targetX + verticalDistance * Math.tan(tiltDegrees * Math.PI / 180);
    const maxLength = rayLengthToArena(x, y, angle);
    return { x, y, angle, maxLength };
  }
  function launchChain({ x: targetX, y: targetY, tiltDegrees, side, late }, ageBeforeFrame) {
    const { x, y, angle, maxLength } = chainGeometry(targetX, targetY, tiltDegrees, side);
    chainPattern.chains.push({
      x, y, angle, late,
      maxLength,
      round: chainPattern.repeatIndex,
      finalShot: chainPattern.launchIndex === chainPattern.warnings.length - 1,
      length: 0,
      age: ageBeforeFrame,
      hitApplied: false
    });
  }
  function pointToSegmentDistance(px, py, ax, ay, bx, by) {
    const abX = bx - ax, abY = by - ay;
    const lengthSq = abX * abX + abY * abY;
    if (lengthSq === 0) return Math.hypot(px - ax, py - ay);
    let t = ((px - ax) * abX + (py - ay) * abY) / lengthSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * abX), py - (ay + t * abY));
  }
  function fragmentCanReachArena(fragment) {
    if (fragment.type === "falling") return true;
    const left = arena.x + 11, right = arena.x + arena.w - 11;
    const top = arena.y + 11, bottom = arena.y + arena.h - 11;
    const radius = player.r + fragment.size;
    if (fragment.spiral) {
      const { x, y, speed } = fragment.spiral;
      const farX = Math.max(Math.abs(x - left), Math.abs(x - right));
      const farY = Math.max(Math.abs(y - top), Math.abs(y - bottom));
      return fragment.age * speed <= Math.hypot(farX, farY) + radius;
    }
    const { x, y, vx, vy } = fragment;
    const dx = x - Math.max(left, Math.min(x, right));
    const dy = y - Math.max(top, Math.min(y, bottom));
    if (Math.hypot(dx, dy) <= radius) return true;
    if (dx * vx + dy * vy >= 0) return false;

    const remaining = Math.max(0, 3 - fragment.age);
    const endX = x + vx * remaining;
    const endY = y + vy * remaining;
    // An incoming fragment can reach one of the four padded edges or rounded corners.
    for (const edge of [left - radius, right + radius]) {
      const time = (edge - x) / vx;
      const edgeY = y + vy * time;
      if (time >= 0 && time <= remaining && edgeY >= top && edgeY <= bottom) return true;
    }
    for (const edge of [top - radius, bottom + radius]) {
      const time = (edge - y) / vy;
      const edgeX = x + vx * time;
      if (time >= 0 && time <= remaining && edgeX >= left && edgeX <= right) return true;
    }
    return [[left, top], [left, bottom], [right, top], [right, bottom]].some(([px, py]) =>
      pointToSegmentDistance(px, py, x, y, endX, endY) <= radius);
  }
  function chainRoundSpeed(round) {
    const progress = round / (CHAIN_ROUND_SHOTS.length - 1);
    return CHAIN_START_SPEED * (CHAIN_END_SPEED / CHAIN_START_SPEED) ** progress;
  }
  function updateChainPattern(dt, previousX, previousY) {
    if (chainPattern.slam) {
      chainPattern.slam.age += dt;
      if (chainPattern.slam.age >= CHAIN_SLAM_DURATION) chainPattern.slam = null;
    }
    if (chainPattern.sector) {
      if (updateSectorChains(dt, previousX, previousY)) return true;
      return chainPattern.mode === "done";
    }
    if (chainPattern.mode !== "chains") chainPattern.roundTime += dt;
    if (chainPattern.mode === "repeatPause") {
      const lastShot = chainPattern.warnings[chainPattern.warnings.length - 1];
      const repeatDuration = (lastShot.fireAt + CHAIN_REPEAT_PAUSE) / chainRoundSpeed(chainPattern.repeatIndex - 1);
      if (chainPattern.roundTime + 1e-9 >= repeatDuration) {
        chainPattern.roundTime -= repeatDuration;
        chainPattern.mode = "tracking";
        chainPattern.launchIndex = 0;
        chainPattern.warnings = [];
        chainPattern.purpleAim = null;
      }
    }
    // Keep frame-time overshoot so tracking, firing and pauses share one schedule.
    const roundSpeed = chainRoundSpeed(Math.min(chainPattern.repeatIndex, CHAIN_ROUND_SHOTS.length - 1));
    const elapsed = chainPattern.roundTime * roundSpeed + 1e-9;
    if (chainPattern.mode === "tracking") {
      const shotCount = CHAIN_ROUND_SHOTS[chainPattern.repeatIndex];
      const sampleInterval = CHAIN_TRACK_DURATION / shotCount;
      const shotInterval = chainPattern.enhanced ? ENHANCED_CHAIN_SHOT_INTERVAL : CHAIN_SHOT_INTERVAL;
      const samples = Math.min(shotCount, Math.floor(elapsed / sampleInterval));
      const entrySide = chainPattern.repeatIndex % 2 === 0 ? 1 : -1;
      if (chainPattern.enhanced && chainPattern.warnings.length === 0 && samples > 0) {
        chainPattern.purpleAim = {
          side: Math.random() < .5 ? -1 : 1,
          horizontalSlot: Math.floor(Math.random() * 3),
          xOffset: (Math.random() < .5 ? -1 : 1) * (32 + 20 * Math.random()),
          yOffset: (Math.random() < .5 ? -1 : 1) * (24 + 14 * Math.random())
        };
      }
      while (chainPattern.warnings.length < samples) {
        const index = chainPattern.warnings.length;
        const sampleTime = (index + 1) * sampleInterval / roundSpeed;
        // Dense volleys can take more than one sample in a single frame.
        const blend = dt > 0 ? Math.max(0, Math.min(1, 1 + (sampleTime - chainPattern.roundTime) / dt)) : 1;
        const late = chainPattern.enhanced && index >= Math.ceil(shotCount * .6);
        const aimSide = late ? chainPattern.purpleAim.side : entrySide;
        const horizontalSlot = late ? chainPattern.purpleAim.horizontalSlot : 1;
        const side = index % 3 === horizontalSlot ? aimSide : 0;
        const x = previousX + (player.x - previousX) * blend;
        const y = previousY + (player.y - previousY) * blend;
        chainPattern.warnings.push({
          x,
          y,
          sampledX: x,
          sampledY: y,
          fireAt: CHAIN_FIRE_START + index * shotInterval,
          tiltDegrees: side ? 0 : 12 * aimSide + (Math.random() * 2 - 1) * 13,
          side,
          late
        });
      }
      if (elapsed >= CHAIN_TRACK_DURATION) chainPattern.mode = "aimLocked";
    }
    if (chainPattern.purpleAim && (chainPattern.mode === "tracking" || chainPattern.mode === "aimLocked")) {
      // Purple targets lock on the first shot and follow orange without a gap.
      const { xOffset, yOffset } = chainPattern.purpleAim;
      const timePastLock = Math.max(0, elapsed - CHAIN_FIRE_START) / roundSpeed;
      const blend = dt > 0 ? Math.max(0, 1 - timePastLock / dt) : 1;
      const aimX = previousX + (player.x - previousX) * blend;
      const aimY = previousY + (player.y - previousY) * blend;
      for (const warning of chainPattern.warnings) {
        if (!warning.late) continue;
        const x = .28 * warning.sampledX + .72 * aimX + (warning.side ? 0 : xOffset);
        const y = .28 * warning.sampledY + .72 * aimY + (warning.side ? yOffset : 0);
        warning.x = Math.min(arena.x + arena.w - 16, Math.max(arena.x + 16, x));
        warning.y = Math.min(arena.y + arena.h - 16, Math.max(arena.y + 16, y));
      }
    }
    if (chainPattern.mode === "aimLocked" && elapsed >= CHAIN_FIRE_START) {
      chainPattern.mode = "launching";
    }
    if (chainPattern.mode === "launching") {
      const shotTotal = chainPattern.warnings.length;
      while (chainPattern.launchIndex < shotTotal) {
        const warning = chainPattern.warnings[chainPattern.launchIndex];
        if (elapsed < warning.fireAt) break;
        launchChain(warning, elapsed - warning.fireAt - dt * roundSpeed);
        chainPattern.launchIndex++;
      }
      if (chainPattern.launchIndex === shotTotal) {
        chainPattern.repeatIndex++;
        chainPattern.mode = chainPattern.repeatIndex < CHAIN_ROUND_SHOTS.length ? "repeatPause" : "chains";
      }
    }
    let impactX = 0, impactY = 0, finalImpact = false;
    for (const chain of chainPattern.chains) {
      const previousAge = chain.age;
      const step = dt * chainRoundSpeed(chain.round);
      chain.age += step;
      chain.reachedTipThisFrame = previousAge < CHAIN_EXTEND_DURATION && chain.age >= CHAIN_EXTEND_DURATION;
      if (chain.reachedTipThisFrame && !reducedMotion.matches) {
        impactX += Math.cos(chain.angle);
        impactY += Math.sin(chain.angle);
        finalImpact ||= chain.finalShot;
        chain.impactAt = phaseElapsed;
      }
      const extension = Math.min(1, chain.age / CHAIN_EXTEND_DURATION);
      const retraction = Math.max(0, chain.age - CHAIN_EXTEND_DURATION) / CHAIN_RETRACT_DURATION;
      chain.length = chain.maxLength * Math.max(0, extension - retraction);

      if (!chain.hitApplied && previousAge < CHAIN_EXTEND_DURATION) {
        // The chain can finish extending and begin retracting within the same frame.
        const fraction = step > 0 ? Math.min(1, (CHAIN_EXTEND_DURATION - previousAge) / step) : 1;
        const px = previousX + (player.x - previousX) * fraction;
        const py = previousY + (player.y - previousY) * fraction;
        const reach = chain.maxLength * extension;
        const bx = chain.x + Math.cos(chain.angle) * reach;
        const by = chain.y + Math.sin(chain.angle) * reach;
        if (pointToSegmentDistance(px, py, chain.x, chain.y, bx, by) <= player.r + 10) {
          if (damagePlayer(10, chain)) return true;
        }
      }
    }
    // Merge contacts within one frame and put the heavy kick on the last link.
    const force = Math.hypot(impactX, impactY);
    if (force > 0) {
      chainPattern.slam = { age: 0, x: impactX / force, y: impactY / force, strength: finalImpact ? 7 : 2 };
      if (navigator.vibrate) navigator.vibrate(finalImpact ? [30, 16, 14] : 9);
    }
    chainPattern.chains = chainPattern.chains.filter(chain => chain.length > 0);
    if (chainPattern.mode === "chains" && chainPattern.chains.length === 0) {
      chainPattern.finishTimer -= dt * CHAIN_END_SPEED;
      if (chainPattern.finishTimer <= 0) {
        beginSectorChains();
      }
    }
    return false;
  }
  function groupChainWarnings() {
    const { mode, warnings, launchIndex } = chainPattern;
    if (mode !== "tracking" && mode !== "aimLocked" && mode !== "launching") return [];
    const groups = [];
    for (let index = launchIndex; index < warnings.length; index++) {
      const warning = warnings[index];
      const recency = (index + 1) / warnings.length;
      const geometry = chainGeometry(warning.x, warning.y, warning.tiltDegrees, warning.side);
      const endX = geometry.x + geometry.maxLength * Math.cos(geometry.angle);
      const endY = geometry.y + geometry.maxLength * Math.sin(geometry.angle);
      const group = groups.find(group => group.side === warning.side && group.late === warning.late &&
        Math.hypot(group.x - geometry.x, group.y - geometry.y) <= 4 &&
        Math.hypot(group.endX - endX, group.endY - endY) <= 4);
      if (group) {
        group.recency = recency;
      } else {
        const remaining = warning.fireAt / chainRoundSpeed(chainPattern.repeatIndex) - chainPattern.roundTime;
        groups.push({ ...geometry, endX, endY, side: warning.side, late: warning.late, recency, remaining });
      }
    }
    return groups;
  }
  function drawChainPattern() {
    const warningGroups = groupChainWarnings();
    for (const warning of warningGroups) {
      const tension = reducedMotion.matches ? 0 : Math.max(0, 1 - warning.remaining / .15);
      ctx.save();
      ctx.translate(warning.x, warning.y);
      ctx.rotate(warning.angle);
      ctx.globalAlpha = Math.min(1, .25 + warning.recency * .65 + .4 * tension);
      ctx.strokeStyle = warning.late ? "#d3a1ff" : warning.side ? "#ff9574" : "#ffc081";
      ctx.lineWidth = (warning.side ? 2.5 : 2) + tension;
      ctx.setLineDash(warning.late ? [3, 4] : warning.side ? [4, 5] : [8, 7]);
      ctx.lineDashOffset = tension * 10;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(warning.maxLength, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = warning.late ? "#e9c9ff" : "#ffe0ad";
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillRect(0, -7, 3, 14);
      ctx.translate(-3 * tension, 0);
      ctx.beginPath();
      ctx.moveTo(6, -5);
      ctx.lineTo(12, 0);
      ctx.lineTo(6, 5);
      ctx.stroke();
      ctx.restore();
    }
    for (const chain of chainPattern.chains) {
      const length = chain.reachedTipThisFrame ? chain.maxLength : chain.length;
      ctx.save();
      ctx.translate(chain.x, chain.y);
      ctx.rotate(chain.angle);
      if (chain.impactAt !== undefined && !reducedMotion.matches && phaseElapsed - chain.impactAt < CHAIN_SLAM_DURATION) {
        const t = (phaseElapsed - chain.impactAt) / CHAIN_SLAM_DURATION;
        ctx.save();
        ctx.translate(chain.maxLength, 0);
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = "#c8fff1";
        ctx.lineWidth = 3 - 2 * t;
        ctx.beginPath();
        for (const sign of [-1, 1]) {
          ctx.moveTo(-t * 9, sign * (5 + t * 9));
          ctx.lineTo(-10 - t * 4, sign * (12 + t * 8));
        }
        ctx.stroke();
        ctx.restore();
      }
      drawChainLinks(length, !reducedMotion.matches, chain.late);
      ctx.restore();
    }
  }
  function drawChainLinks(length, moving = false, late = false) {
    if (length <= 0) return;
    ctx.lineJoin = "round";
    const steel = ctx.createLinearGradient(0, -8, 0, 8);
    steel.addColorStop(0, "#f2fff9");
    steel.addColorStop(.26, late ? "#d3a1ff" : "#a4c2c1");
    steel.addColorStop(.45, late ? "#614a85" : "#445766");
    steel.addColorStop(.54, late ? "#eedaff" : "#edfff9");
    steel.addColorStop(.78, late ? "#9c73ce" : "#819498");
    steel.addColorStop(1, late ? "#44365f" : "#354957");

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, -11, length, 22);
    ctx.clip();
    // Anchor the links to the moving head so they travel through the launcher.
    const firstLink = moving ? length % 34 - 34 : 0;
    for (let center = firstLink, index = 0; center - 11 < length; center += 17, index++) {
      const halfWidth = index % 2 === 0 ? 6 : 2;
      ctx.beginPath();
      ctx.moveTo(center - 7, -halfWidth);
      ctx.lineTo(center + 7, -halfWidth);
      ctx.lineTo(center + 11, 0);
      ctx.lineTo(center + 7, halfWidth);
      ctx.lineTo(center - 7, halfWidth);
      ctx.lineTo(center - 11, 0);
      ctx.closePath();
      ctx.strokeStyle = "#111b23";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = steel;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      if (halfWidth === 6) {
        ctx.fillStyle = late ? "#eedaff" : "#eafffa";
        ctx.fillRect(center - 6, -7.4, 9, 1.4);
        ctx.fillRect(center + 2, 4.7, 5, 1.3);
      }
    }
    ctx.restore();

    ctx.translate(length, 0);
    // The point terminates at the same tip used for collision.
    ctx.scale(Math.min(1, length / 23), 1);
    drawPixelShape(ctx, steel, [-23,-4, -14,-5, -17,-9, -8,-7, 0,0, -8,7, -17,9, -14,5, -23,4]);
    ctx.strokeStyle = "#101824";
    ctx.lineWidth = 1.7;
    ctx.stroke();
    drawPixelShape(ctx, late ? "#f6e7ff" : "#eafffa", [-15,-8, -8,-6, 0,0, -11,-3]);
    drawPixelShape(ctx, "#192336", [-20,0, -13,-5, -5,0, -13,5]);
    drawPixelShape(ctx, late ? "#d3a1ff" : "#a0efe1", [-18,0, -13,-3, -8,0, -13,3]);
  }
  function createEchoPattern(enhanced) {
    const sides = ["left", "left", "left", "left", "right", "right", "right", "right", "top", "top", "bottom", "bottom"];
    // Keep every wall represented while changing the order of arrivals.
    for (let index = sides.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [sides[index], sides[other]] = [sides[other], sides[index]];
    }
    const shards = sides.map((side, index) => {
      const alongWall = .12 + .76 * Math.random();
      const angle = (.30 + .62 * Math.random()) * (Math.random() < .5 ? -1 : 1);
      const speed = (enhanced ? 265 : 240) + 78 * Math.random();
      const inward = speed * Math.cos(angle);
      const sideways = speed * Math.sin(angle);
      const start = ECHO_FIRST_SHARD + index * ECHO_SHARD_INTERVAL + (Math.random() - .5) * .08;
      const verticalWall = side === "left" || side === "right";
      const shard = {
        start,
        end: start + ECHO_SHARD_LIFETIME,
        x: verticalWall ? Number(side === "right") : alongWall,
        y: verticalWall ? alongWall : Number(side === "bottom"),
        vx: verticalWall ? inward * (side === "left" ? 1 : -1) : sideways,
        vy: verticalWall ? sideways : inward * (side === "top" ? 1 : -1),
        hitApplied: false
      };
      const rebound = firstEchoRebound(shard);
      shard.firstWallTime = rebound.time;
      if (enhanced) shard.rebound = rebound;
      return shard;
    });
    return { elapsed: 0, shards };
  }
  function reflectEchoAxis(value, span) {
    const period = 2 * span;
    const position = ((value % period) + period) % period;
    return span - Math.abs(span - position);
  }
  function firstEchoRebound(shard) {
    const width = arena.w - 2 * ECHO_SHARD_RADIUS;
    const height = arena.h - 2 * ECHO_SHARD_RADIUS;
    const xWall = shard.vx > 0 ? width : 0;
    const yWall = shard.vy > 0 ? height : 0;
    const xTime = (xWall - shard.x * width) / shard.vx;
    const yTime = (yWall - shard.y * height) / shard.vy;
    const time = Math.min(xTime, yTime);
    // Turn the tangential component back toward the incoming side of the wall.
    return {
      time,
      x: shard.x * width + shard.vx * time,
      y: shard.y * height + shard.vy * time,
      vx: -shard.vx * (xTime <= yTime ? 1.36 : .62),
      vy: -shard.vy * (yTime <= xTime ? 1.36 : .62)
    };
  }
  function echoShardPosition(shard, age) {
    const width = arena.w - 2 * ECHO_SHARD_RADIUS;
    const height = arena.h - 2 * ECHO_SHARD_RADIUS;
    const rebound = shard.rebound;
    const turned = rebound && age >= rebound.time;
    const x = turned ? rebound.x + rebound.vx * (age - rebound.time) : shard.x * width + shard.vx * age;
    const y = turned ? rebound.y + rebound.vy * (age - rebound.time) : shard.y * height + shard.vy * age;
    return {
      x: arena.x + ECHO_SHARD_RADIUS + reflectEchoAxis(x, width),
      y: arena.y + ECHO_SHARD_RADIUS + reflectEchoAxis(y, height)
    };
  }
  function updateEchoPattern(dt, previousX, previousY) {
    const pattern = echoPattern;
    const startTime = pattern.elapsed;
    pattern.elapsed += dt;
    const steps = Math.max(1, Math.ceil(dt * 120));
    // Use the reflected path between rendered frames as well as at the frame endpoints.
    for (let step = 1; step <= steps; step++) {
      const fraction = step / steps;
      const time = startTime + dt * fraction;
      const x = previousX + (player.x - previousX) * fraction;
      const y = previousY + (player.y - previousY) * fraction;
      for (const shard of pattern.shards) {
        if (shard.hitApplied || time < shard.start || time >= shard.end) continue;
        const point = echoShardPosition(shard, time - shard.start);
        if (Math.hypot(x - point.x, y - point.y) <= ECHO_SHARD_RADIUS + player.r) {
          if (damagePlayer(ECHO_SHARD_DAMAGE, shard)) return true;
        }
      }
    }
    return pattern.shards.every(shard => pattern.elapsed >= shard.end);
  }
  function drawEchoShard(shard, elapsed) {
    const age = elapsed - shard.start;
    const { x, y } = echoShardPosition(shard, Math.max(0, age));
    ctx.save();
    const untilRebound = shard.rebound ? shard.rebound.time - age : Infinity;
    if (untilRebound > 0 && untilRebound <= .48) {
      const wall = echoShardPosition(shard, shard.rebound.time);
      const outgoing = echoShardPosition(shard, shard.rebound.time + .24);
      ctx.strokeStyle = "#ffa5d6";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(wall.x, wall.y);
      ctx.lineTo(outgoing.x, outgoing.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (age < 0) {
      const next = echoShardPosition(shard, Math.min(.26, shard.firstWallTime));
      ctx.strokeStyle = "#cfacf6";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(next.x, next.y);
      ctx.stroke();
      drawPixelShape(ctx, "#cfacf6", [x, y - 8, x + 8, y, x, y + 8, x - 8, y]);
    } else {
      const trail = echoShardPosition(shard, Math.max(0, age - .075));
      ctx.globalAlpha = shard.hitApplied ? .5 : 1;
      ctx.strokeStyle = "rgba(173, 123, 217, .58)";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(trail.x, trail.y);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.translate(x, y);
      const size = ECHO_SHARD_RADIUS;
      drawPixelShape(ctx, "#5c397d", [0, -size, size, 0, 0, size, -size, 0]);
      drawPixelShape(ctx, untilRebound <= 0 ? "#ffa5d6" : "#d8b3f5",
        [0, -size + 2, size - 2, 0, 0, size - 2, -size + 2, 0]);
      drawPixelShape(ctx, "#fff3ff", [0, -5, 4, 0, 0, 5, -4, 0]);
    }
    ctx.restore();
  }
  function drawEchoPattern() {
    const { elapsed, shards } = echoPattern;
    ctx.save();
    ctx.beginPath();
    ctx.rect(arena.x, arena.y, arena.w, arena.h);
    ctx.clip();
    for (const shard of shards) {
      if (elapsed >= shard.start - ECHO_WARNING_DURATION && elapsed < shard.end) drawEchoShard(shard, elapsed);
    }
    ctx.restore();
  }
  function vortexCenter(storm, age) {
    const progress = age / storm.duration;
    const position = storm.direction === 1 ? progress : 1 - progress;
    return {
      x: arena.x - 74 + position * (arena.w + 148),
      y: arena.y + arena.h * (storm.lane + storm.bend * Math.sin(2 * Math.PI * progress + storm.phase))
    };
  }
  function vortexParticlePosition(storm, index, age, center) {
    if (index === VORTEX_ORBITERS) return center;
    const inner = index >= 6;
    if (storm.enhanced && inner && age >= storm.releaseAge) {
      const launch = storm.releases[index - 6];
      const elapsed = age - storm.releaseAge;
      return { x: launch.x + launch.vx * elapsed, y: launch.y + launch.vy * elapsed };
    }
    return vortexOrbitPosition(storm, index, age, center);
  }
  function vortexOrbitPosition(storm, index, age, center) {
    const inner = index >= 6;
    const angle = inner
      ? (index - 6) * 2 * Math.PI / 3 - storm.spin * age * 1.25 + storm.innerPhase
      : index * Math.PI / 3 + storm.spin * age + storm.phase;
    const spread = storm.enhanced ? 50 : 43 + 9 * Math.sin(3.4 * age + storm.phase);
    const radius = inner ? spread * .51 : spread;
    return { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius };
  }
  function createVortexPattern(enhanced) {
    const lastDirection = Math.random() < .5 ? 1 : -1;
    const travel = enhanced ? 3 : 3.04;
    const interval = enhanced ? 1.54 : 1.42;
    let upper = Math.random() < .5, repeats = 1;
    const storms = vortexSpins.map((spin, index) => {
      const direction = index < 4 ? (Math.random() < .5 ? 1 : -1) : index === 4 ? lastDirection : -lastDirection;
      if (index > 0) {
        if (index === 5 || repeats === 2 || Math.random() < .65) {
          upper = !upper;
          repeats = 1;
        } else repeats++;
      }
      const storm = {
        start: .8 + index * interval + .14 * (Math.random() - .5),
        duration: travel,
        bend: .11,
        direction,
        lane: (upper ? .27 : .73) + .08 * (Math.random() - .5),
        phase: Math.random() * Math.PI * 2,
        spin: spin * direction,
        enhanced,
        particles: Array.from({ length: VORTEX_ORBITERS + 1 }, (_, index) => ({
          index, radius: index === VORTEX_ORBITERS ? 12 : index < 6 ? 8 : 7, hitApplied: false
        }))
      };
      storm.innerPhase = storm.phase + .4;
      if (enhanced) {
        storm.releaseAge = travel / 2;
        // Aim one tangent toward the near wall so the other two split left and right.
        const angle = (upper ? -1 : 1) * Math.PI / 2 + .5 * (Math.random() - .5);
        storm.innerPhase = angle + direction * Math.PI / 2 + storm.spin * storm.releaseAge * 1.25;
        const center = vortexCenter(storm, storm.releaseAge);
        const speed = 170 + 25 * Math.random();
        storm.releases = [6, 7, 8].map(index => {
          const { x, y } = vortexOrbitPosition(storm, index, storm.releaseAge, center);
          const tangent = Math.atan2(y - center.y, x - center.x) - Math.sign(storm.spin) * Math.PI / 2;
          return { x, y, vx: Math.cos(tangent) * speed, vy: Math.sin(tangent) * speed };
        });
      }
      return storm;
    });
    const end = Math.max(...storms.map(storm => storm.start + storm.duration));
    return { elapsed: 0, storms, end };
  }
  function updateVortexPattern(dt, previousX, previousY) {
    const pattern = vortexPattern;
    const previousTime = pattern.elapsed;
    pattern.elapsed += dt;
    const steps = Math.max(1, Math.ceil(dt * 120));
    // Sample fast arcs and player movement together to avoid skipping contacts on slow frames.
    for (let step = 1; step <= steps; step++) {
      const fraction = step / steps;
      const time = previousTime + dt * fraction;
      const x = previousX + (player.x - previousX) * fraction;
      const y = previousY + (player.y - previousY) * fraction;
      for (const storm of pattern.storms) {
        const age = time - storm.start;
        if (age < 0 || age >= storm.duration) continue;
        const center = vortexCenter(storm, age);
        for (const particle of storm.particles) {
          if (particle.hitApplied) continue;
          const point = vortexParticlePosition(storm, particle.index, age, center);
          if (Math.hypot(x - point.x, y - point.y) <= player.r + particle.radius) {
            if (damagePlayer(10, particle)) return true;
          }
        }
      }
    }
    return pattern.elapsed >= pattern.end;
  }
  function drawVortexWarning(storm, color) {
    const x = storm.direction === 1 ? arena.x + 13 : arena.x + arena.w - 13;
    const y = Math.max(arena.y + 20, Math.min(arena.y + arena.h - 20, vortexCenter(storm, .36).y));
    const dx = storm.direction * 15;
    drawPixelShape(ctx, color, [x, y - 11, x + dx, y, x, y + 11, x, y + 4,
      x - dx / 2, y + 4, x - dx / 2, y - 4, x, y - 4]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 21, -.9, .9);
    ctx.moveTo(x - 21 * Math.cos(.9), y + 21 * Math.sin(.9));
    ctx.arc(x, y, 21, Math.PI - .9, Math.PI + .9);
    ctx.stroke();
  }
  function drawVortexPattern() {
    const { elapsed, storms } = vortexPattern;
    ctx.save();
    ctx.beginPath();
    ctx.rect(arena.x, arena.y, arena.w, arena.h);
    ctx.clip();
    for (const storm of storms) {
      const color = storm.direction === 1 ? "#a4c6ff" : "#ffb781";
      const age = elapsed - storm.start;
      if (age < 0) {
        if (age >= -VORTEX_WARNING) drawVortexWarning(storm, color);
        continue;
      }
      if (age >= storm.duration) continue;
      const center = vortexCenter(storm, age);
      const earlier = Math.max(0, age - .072);
      const trailCenter = vortexCenter(storm, earlier);
      const untilRelease = storm.enhanced ? storm.releaseAge - age : Infinity;
      if (untilRelease > 0 && untilRelease <= .80) {
        ctx.strokeStyle = color;
        ctx.globalAlpha = .72;
        ctx.lineWidth = 1.7;
        ctx.setLineDash([4, 6]);
        for (const ray of storm.releases) {
          ctx.beginPath();
          ctx.moveTo(ray.x, ray.y);
          ctx.lineTo(ray.x + ray.vx * .65, ray.y + ray.vy * .65);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      for (const particle of storm.particles) {
        const { index, radius, hitApplied } = particle;
        const { x, y } = vortexParticlePosition(storm, index, age, center);
        const tail = vortexParticlePosition(storm, index, earlier, trailCenter);
        ctx.globalAlpha = hitApplied ? .4 : .42;
        ctx.strokeStyle = color;
        ctx.lineWidth = radius * .65;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.globalAlpha = hitApplied ? .55 : 1;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = "#fff5e3";
        ctx.fillRect(x - radius * .28, y - radius * .28, radius * .56, radius * .56);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  // A round has one clock for movement, telegraphs, collisions and impact cues.
  const shortThrust = { start: .89, stop: 1.07 };
  const longThrust = { start: 1.64, stop: 1.82 };
  const slide = { start: 1.92, stop: 2.68 };
  const opening = { start: 2.68, stop: 2.88 };
  const returnThrust = { start: 3.29, stop: 3.43 };
  const rewind = { start: 3.46, stop: 4.20 };
  const bladeHeight = 86, cutDuration = .18;
  function intervalProgress(time, start, end) {
    return Math.min(1, Math.max(0, (time - start) / (end - start)));
  }
  // Choose either direction if it fits. Near a wall, turn inward without shortening the dodge.
  function offsetTarget(origin, size, margin, distance) {
    const left = origin - distance >= margin;
    const right = origin + distance <= size - margin;
    const sign = left && (!right || Math.random() < .5) ? -1 : 1;
    return Math.round(origin + sign * distance);
  }
  function startKnightPattern(id, enhanced) {
    const blades = id === "blades";
    knightPattern = {
      blades, enhanced, round: 0, start: 0, count: blades || enhanced ? 3 : 4,
      horizontal: !blades && Math.random() < .5
    };
    prepareKnightRound(knightPattern, player.x, player.y);
    updateKnightHint(knightPattern);
  }
  function prepareKnightRound(p, x, y) {
    p.time = 0;
    p.slam = null;
    if (p.blades) {
      p.top = y < arena.y + arena.h / 2;
      p.halfGap = p.enhanced ? 34 : 38;
      // Starting at the top or bottom costs more time to reach the other lane.
      const edge = Math.min(y - arena.y, arena.y + arena.h - y);
      const travel = 138 + Math.random() * 34 - Math.max(0, 52 - edge);
      p.entry = offsetTarget(x - arena.x, arena.w, 60, travel);
      p.exit = offsetTarget(p.entry, arena.w, 60, 86 + Math.random() * 14);
      p.short = { left: 0, right: 0 };
      p.long = { left: 0, right: 0 };
      p.duration = p.enhanced ? 4.55 : 3.04;
    } else {
      if (p.round) p.horizontal = !p.horizontal;
      p.halfGap = p.enhanced ? 24 : 27;
      p.looks = [];
      let at = Math.random() < .5 ? .50 : .66;
      for (let i = 0; i < (p.enhanced ? 2 : 1); i++) {
        const horizontal = i === 0 ? p.horizontal : !p.horizontal;
        const release = at + (Math.random() < .5 ? .30 : .46);
        const cut = release + (horizontal ? .56 : .64) - (p.enhanced ? .06 : 0);
        p.looks.push({ at, horizontal, release, cut, slash: {} });
        at = cut + .24;
      }
      p.duration = at + .12;
    }
  }
  function knightImpact(p, x, y, strength, pulse) {
    if (reducedMotion.matches) return;
    p.slam = { age: 0, x, y, strength };
    navigator.vibrate?.(pulse);
  }
  function updateBlades(p, last, x, y) {
    const t = p.time, dir = Math.sign(p.exit - p.entry);
    const progress = move => intervalProgress(t, move.start, move.stop);
    const pull = 1 - intervalProgress(t, p.duration - .32, p.duration - .08);
    // Each pair is one attack even when the opening moves or the tips meet again.
    function extend(pair, center, gap, factor) {
      pair.left = (center - gap) * factor * pull;
      pair.right = (arena.w - center - gap) * factor * pull;
    }
    const entryCenter = p.entry + (p.exit - p.entry) * progress(slide);
    const backCenter = p.exit + (p.entry - p.exit) * progress(rewind);
    extend(p.short, entryCenter, p.halfGap * (1 - progress(returnThrust)), progress(shortThrust));
    extend(p.long, backCenter, p.enhanced ? p.halfGap * progress(opening) : 0, progress(longThrust));
    if (last < shortThrust.stop && t >= shortThrust.stop) knightImpact(p, dir, 0, 4, 23);
    if (last < longThrust.stop && t >= longThrust.stop) knightImpact(p, -dir, .35, 7, 42);
    if (p.enhanced && last < opening.stop && t >= opening.stop) knightImpact(p, dir, 0, 2, 13);
    if (p.enhanced && last < returnThrust.stop && t >= returnThrust.stop) {
      knightImpact(p, dir, -.35, 8, [35, 18, 22]);
    }
    const u = x - arena.x, v = p.top ? y - arena.y : arena.y + arena.h - y;
    function contact(pair, height) {
      if (!pair.left || pair.hitApplied) return false;
      const dx = Math.max(0, Math.min(u - pair.left, arena.w - pair.right - u));
      const dy = Math.max(0, height - bladeHeight);
      return dx * dx + dy * dy <= player.r * player.r && damagePlayer(10, pair);
    }
    return contact(p.short, v) || contact(p.long, arena.h - v);
  }
  function updateWatch(p, last, x, y) {
    const t = p.time;
    for (const look of p.looks) {
      if (t < look.at) break;
      if (look.target === undefined) {
        const extent = look.horizontal ? arena.h : arena.w;
        const pos = look.horizontal ? y - arena.y : x - arena.x;
        const distance = look.horizontal ? 50 + Math.random() * 14 : 66 + Math.random() * 16;
        // At mid-height, use the roomier side and always leave steel against the wall.
        const step = Math.min(distance, Math.max(pos, extent - pos) - p.halfGap - 6);
        look.target = offsetTarget(pos, extent, p.halfGap + 6, step);
        if (!reducedMotion.matches) navigator.vibrate?.(12);
      }
      if (t < look.release) {
        if (t < look.at + .06) {
          look.x = x;
          look.y = y;
        } else if (!look.hitApplied && Math.hypot(x - look.x, y - look.y) > 7) {
          if (damagePlayer(8, look)) return true;
          if (look.hitApplied) knightImpact(p, .45, 1, 4, 28);
        }
      }
      if (t < look.cut || t >= look.cut + cutDuration) continue;
      const cross = look !== p.looks[0];
      if (last < look.cut) {
        const axis = look.horizontal ? 1 : 0;
        knightImpact(p, cross ? .7 : axis, cross ? .7 : 1 - axis,
          cross ? 9 : 6, cross ? [45, 20, 25] : 36);
      }
      // First cut before the second gaze, then both axes share a single final hit.
      if (!look.slash.hitApplied && p.looks.some(mark => mark.cut <= look.cut &&
        Math.abs((mark.horizontal ? y - arena.y : x - arena.x) - mark.target) + player.r >= p.halfGap)) {
        return damagePlayer(8, look.slash);
      }
    }
    return false;
  }
  function updateKnightHint(p) {
    let text;
    if (p.blades) {
      const lane = p.top ? "위" : "아래";
      text = p.time < shortThrust.start ? "먼저 빗금을 피하고 틈 앞에 서세요."
        : p.time < longThrust.start ? lane + "쪽 틈으로 들어가세요!"
        : p.time < opening.start || !p.enhanced ? "금빛 선을 따라 틈 안에서 이동하세요."
        : p.time < returnThrust.start ? "맞은편이 열리면 건너가세요!"
        : "틈을 따라 되돌아가세요!";
    } else {
      const look = currentLook(p);
      const next = p.looks.find(a => p.time < a.cut);
      text = look && p.time >= look.at ? "정지!"
        : !next ? "베기!" : next.target === undefined ? "붉은 시선이 닿으면 멈추세요."
        : next === p.looks[0] ? "빗금이 없는 틈으로 피하세요!" : "두 틈이 겹치는 곳으로!";
    }
    if (hint.textContent !== text) hint.textContent = text;
  }
  function updateKnightPattern(dt, previousX, previousY) {
    const p = knightPattern;
    if (p.slam) {
      p.slam.age += dt;
      if (p.slam.age >= CHAIN_SLAM_DURATION) p.slam = null;
    }
    const steps = Math.max(1, Math.ceil(dt * 120));
    for (let i = 1; i <= steps; i++) {
      const fraction = i / steps;
      const x = previousX + (player.x - previousX) * fraction;
      const y = previousY + (player.y - previousY) * fraction;
      const now = phaseElapsed - dt * (1 - fraction) + 1e-9;
      if (now >= p.start + p.duration) {
        if (++p.round === p.count) {
          knightPattern = null;
          endEnemyTurn();
          return;
        }
        p.start += p.duration;
        prepareKnightRound(p, x, y);
      }
      const last = p.time;
      p.time = now - p.start;
      if (p.blades ? updateBlades(p, last, x, y) : updateWatch(p, last, x, y)) return;
    }
    updateKnightHint(p);
  }
  function movePlayer(dt) {
    const speed = 190;
    const bounds = chainPattern?.sector?.box ?? arena;
    const push = chainPattern?.sector?.push;
    let mx = stick.x * speed * dt;
    let my = stick.y * speed * dt;
    if (push?.remaining > 0) {
      const before = push.remaining / sectorPushTime;
      push.remaining = Math.max(0, push.remaining - dt);
      const distance = sectorPushDistance * (before ** 2 - (push.remaining / sectorPushTime) ** 2);
      mx += push.ax * distance;
      my += push.ay * distance;
    }
    player.x = Math.max(bounds.x + 11, Math.min(bounds.x + bounds.w - 11, player.x + mx));
    player.y = Math.max(bounds.y + 11, Math.min(bounds.y + bounds.h - 11, player.y + my));
  }
  function updateDodge(dt) {
    const previousX = player.x;
    const previousY = player.y;
    movePlayer(dt);
    if (knightPattern) {
      updateKnightPattern(dt, previousX, previousY);
      return;
    }
    if (vortexPattern) {
      const completed = updateVortexPattern(dt, previousX, previousY);
      if (phase === "dodge" && completed) endEnemyTurn();
      return;
    }
    if (echoPattern) {
      const completed = updateEchoPattern(dt, previousX, previousY);
      if (phase === "dodge" && completed) endEnemyTurn();
      return;
    }
    if (chainPattern) {
      const completed = updateChainPattern(dt, previousX, previousY);
      if (phase !== "dodge") return;
      if (completed) endEnemyTurn();
      return;
    }
    if (starPattern) {
      const completed = updateStarPattern(dt);
      if (phase !== "dodge") return;
      if (completed) endEnemyTurn();
      return;
    }
    if (updateLightning(dt, previousX)) return;
    if (lightning) {
      if (lightning.mode === "done") endEnemyTurn();
      return;
    }
  }
  function traceStar(size) {
    ctx.beginPath();
    for (let point = 0; point < 10; point++) {
      const angle = -Math.PI / 2 + point * Math.PI / 5;
      const radius = point % 2 === 0 ? size : size * .46;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (point === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  function buildStarHalo() {
    const texture = document.createElement("canvas");
    const radius = 48;
    texture.width = texture.height = radius * 2;
    const paint = texture.getContext("2d");
    const light = paint.createRadialGradient(radius, radius, 0, radius, radius, radius);
    light.addColorStop(0, "rgba(243, 247, 255, .80)");
    light.addColorStop(.37, "rgba(229, 237, 255, .51)");
    light.addColorStop(.64, "rgba(218, 229, 251, .19)");
    light.addColorStop(1, "rgba(218, 229, 251, 0)");
    paint.fillStyle = light;
    paint.fillRect(0, 0, texture.width, texture.height);
    return texture;
  }
  function drawStarHalo(radius, opacity) {
    ctx.globalAlpha = opacity;
    const smoothing = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(starHalo, -radius, -radius, radius * 2, radius * 2);
    ctx.imageSmoothingEnabled = smoothing;
  }
  function drawStarShape(star) {
    const fragment = star.type === "fragment";
    const alpha = star.alpha ?? 1;
    const haloSize = fragment ? 2.15 : 1.65;
    const haloOpacity = star.giant ? .55 : fragment ? .29 : .44;
    ctx.save();
    ctx.translate(star.x, star.y);
    drawStarHalo(star.size * haloSize, alpha * haloOpacity);
    ctx.rotate(star.rotation);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = star.giant ? "#e6e9ef" : "#fafbff";
    traceStar(star.size);
    ctx.fill();
    ctx.restore();
  }
  function drawStarBurst(effect) {
    const progress = effect.age / effect.duration;
    const fade = 1 - progress;
    let expansion = 1;
    let flash = 0;
    if (!reducedMotion.matches) {
      expansion += effect.giant ? .88 * (1 - fade ** 3) : progress * .65;
      if (effect.giant) {
        const impact = Math.max(0, 1 - Math.abs(effect.age - .028) / .10) ** 2;
        const echo = Math.max(0, 1 - Math.abs(effect.age - .30) / .095) ** 2;
        flash = .51 * impact + .37 * echo;
      }
    }
    const size = effect.size * expansion;
    const afterimage = fade * (effect.giant ? .26 : .24);
    ctx.save();
    ctx.translate(effect.x, effect.y);
    drawStarHalo(size * 1.03, afterimage * .7 + flash * .8);
    ctx.rotate(effect.rotation);
    ctx.globalAlpha = afterimage + flash;
    ctx.fillStyle = effect.giant ? "#eef0f9" : "#d1d5e0";
    traceStar(size);
    ctx.fill();
    ctx.restore();
  }
  function drawStarPattern() {
    for (const effect of starPattern.burstEffects) drawStarBurst(effect);
    for (const star of starPattern.stars) drawStarShape(star);
  }
  function drawPixelShape(context, color, points) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) context.lineTo(points[i], points[i + 1]);
    context.closePath();
    context.fill();
  }
  function sectorFocus() {
    const { mode, timer } = chainPattern;
    const remaining = reducedMotion.matches ? 0 : Math.max(0, timer / sectorResizeTime);
    const t = mode === "closing" ? 1 - remaining : mode === "opening" ? remaining : 1;
    return t * t * (3 - 2 * t);
  }
  function drawSectorChains(focus) {
    const { sector, mode, timer } = chainPattern;
    const { origin, route, step, impact } = sector;
    const hit = mode === "sectorHit";
    ctx.save();
    ctx.translate(origin.x, origin.y);
    if (mode === "sectorAim" || hit) {
      const opacity = !hit && chainPattern.enhanced ? sectorWarningOpacity(sector.cueTime, timer) : 1;
      if (opacity > 0) {
        ctx.save();
        drawSectorArea(route[step], sectorWalls(sector), hit, timer, opacity);
        ctx.restore();
      }
    }
    if (impact && !reducedMotion.matches) {
      const age = phaseElapsed - impact.at;
      const elapsed = impact.returnAt === null ? -1 : phaseElapsed - impact.returnAt;
      const returning = !hit && elapsed >= 0 && elapsed < sectorReturnTime;
      if (age < sectorChipTime || returning) {
        // Follow the knight as it rises out of the arena after the third set.
        ctx.translate(0, -20 * (1 - focus));
        for (const dir of impact.dirs) {
          ctx.save();
          ctx.rotate(dir * Math.PI / 2);
          forEachSectorChain(dir, impact.walls, (slope, depth, side, index) => {
            if (returning) drawReturningChain(slope, depth, index, elapsed, focus);
            if (age < sectorChipTime) drawSectorContact(slope, depth, side, index, age / sectorChipTime);
          });
          ctx.restore();
        }
      }
    }
    ctx.restore();
    // The rigged 3D knight stands at sector.origin.
  }
  function forEachSectorChain(dir, walls, drawLink) {
    const front = walls[dir];
    for (let i = -3; i <= 3; i++) {
      const slope = i * .29;
      const side = walls[(dir + (i < 0 ? 3 : 1)) % 4];
      const depth = i === 0 ? front : Math.min(front, side / Math.abs(slope));
      drawLink(slope, depth, depth < front, i);
    }
  }
  function drawSectorContact(slope, depth, side, index, t) {
    ctx.save();
    ctx.translate(slope * depth, -depth);
    if (side) ctx.rotate(Math.sign(index) * Math.PI / 2);
    // A bright notch on the struck wall, then slivers scattering inward.
    const flash = Math.max(0, 1 - t * 1.9);
    ctx.globalAlpha = flash;
    ctx.fillStyle = "#a0efe1";
    ctx.fillRect(-11, -3, 22, 6);
    drawPixelShape(ctx, "#f2fff9", [-14,0, -3,-2, 0,-8, 3,-2, 14,0, 3,3, 0,15, -3,3]);
    ctx.globalAlpha = 1 - t * t;
    for (let j = 0; j < 5; j++) {
      const seed = index * 7 + j * 3;
      const angle = (j - 2) * .48 + .15 * Math.sin(seed);
      const d = (13 + 21 * (.5 + .5 * Math.cos(seed))) * Math.sqrt(t);
      ctx.save();
      ctx.translate(Math.sin(angle) * d, Math.cos(angle) * d + t * t * 6);
      ctx.rotate(-angle + t * Math.sin(seed) * 4);
      drawPixelShape(ctx, j % 2 ? "#a4c2c1" : "#f2fff9", [0,-4, 1.7,0, 0,4 + 7*flash, -1.7,1]);
      ctx.restore();
    }
    ctx.restore();
  }
  function drawReturningChain(slope, depth, index, elapsed, focus) {
    // The crest travels back from the wall before the outer strands let go.
    const u = elapsed - .009 * Math.abs(index);
    const t = Math.max(0, Math.min(1, (u - .085) / .187));
    const release = t * t * (3 - 2 * t);
    const length = depth * Math.hypot(1, slope);
    // Take up slack as the final arena gets shorter and the knight rises.
    const head = length * (1 - release ** 1.7) * (.55 + .45 * focus);
    if (head < 3) return;
    ctx.save();
    ctx.rotate(Math.atan2(-1, slope));
    ctx.globalAlpha = .82 * focus * Math.min(1, (sectorReturnTime - elapsed) / .085);
    const wave = d => Math.sin(Math.PI * d / head) * Math.sin(Math.PI * (2 * d / head + u * 15)) * (3 + release * 6);
    for (let d = head - 5, j = 0; d > 0; d -= 10, j++) {
      const crest = Math.max(0, 1 - Math.abs(d / length - (1 - u / .132)) / .22);
      const half = (j % 2 ? 1.25 : 3) + crest * 1.9;
      ctx.save();
      ctx.translate(d, wave(d));
      ctx.rotate(Math.atan2(wave(d + 2) - wave(d - 2), 4));
      ctx.beginPath();
      ctx.roundRect(-6, -half, 12, 2 * half, Math.min(2, half));
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#04090f";
      ctx.stroke();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = crest > .36 ? "#ddfff9" : "#8098a4";
      ctx.stroke();
      ctx.restore();
    }
    ctx.translate(head, 0);
    drawPixelShape(ctx, "#b5e4df", [0,0, -5,-4, -9,0, -5,4]);
    ctx.restore();
  }
  function sectorWarningOpacity(duration, remaining) {
    // Reserve the final 100 ms for a clear gap, even between overlapping directions.
    const fade = Math.max(0, Math.min(1, (remaining - sectorCueGap) / .1));
    if (reducedMotion.matches) return fade;
    const appear = Math.max(0, Math.min(1, (duration - remaining) / .06));
    return appear * fade;
  }
  function drawSectorArea(dirs, walls, hit, timer, opacity) {
    const color = hit ? "#a0efe1" : "#ff3838";
    ctx.globalAlpha = opacity;
    // Trace the outside of the active area once, without seams between adjacent fans.
    const first = dirs.find(dir => !dirs.includes((dir + 3) % 4));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let i = 0; i < dirs.length; i++) {
      const dir = (first + i) % 4;
      const front = walls[dir], left = walls[(dir + 3) % 4], right = walls[(dir + 1) % 4];
      ctx.save();
      ctx.rotate(dir * Math.PI / 2);
      if (left < front) ctx.lineTo(-left, -left);
      ctx.lineTo(-Math.min(left, front), -front);
      ctx.lineTo(Math.min(right, front), -front);
      if (right < front) ctx.lineTo(right, -right);
      ctx.restore();
    }
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.lineJoin = "bevel";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.clip();
    const edge = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(...walls));
    edge.addColorStop(0, color + "77");
    edge.addColorStop(.65, color + "b8");
    edge.addColorStop(1, color);
    ctx.fillStyle = edge;
    const cue = Math.max(0, Math.min(1, 1 - timer / chainPattern.sector.cueTime));
    ctx.globalAlpha = opacity * (hit ? .3 : reducedMotion.matches ? .4 : chainPattern.enhanced ? .5 : .18 + .32 * Math.sin(cue * Math.PI));
    ctx.fill();
    ctx.globalAlpha = opacity;
    for (const dir of dirs) drawSectorFan(dir, walls, hit, timer, color);
  }
  function drawSectorFan(dir, walls, hit, timer, color) {
    const front = walls[dir];
    ctx.save();
    ctx.rotate(dir * Math.PI / 2);
    if (hit) {
      const progress = (sectorHitTime - timer) / CHAIN_EXTEND_DURATION;
      const reach = reducedMotion.matches ? 1 : 1 - (1 - Math.min(1, progress)) ** 2;
      forEachSectorChain(dir, walls, (slope, depth) => {
        ctx.save();
        ctx.rotate(Math.atan2(-1, slope));
        ctx.scale(.66, .66);
        drawChainLinks(depth * Math.hypot(slope, 1) * reach / .66);
        ctx.restore();
      });
    } else {
      // Keep the cue by the wall, clear of the moving knight and scarf.
      ctx.translate(0, -front);
      ctx.strokeStyle = "#ffaaaa";
      ctx.lineWidth = 4;
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(-14, 20);
      ctx.lineTo(0, 6);
      ctx.lineTo(14, 20);
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawLightningWarning() {
    const finale = lightning.mode.startsWith("finale");
    const sweep = lightning.mode === "sweepWarning";
    const reverse = lightning.reverseColumns;
    const lanes = reverse ? reverse.keys() : sweep ? lightning.sweepLanes : finale ? lightning.finaleLanes : lightningGroups[lightning.group];
    const laneWidth = arena.w / (sweep ? lightning.sweepLaneCount : finale ? 5 : LIGHTNING_LANES);
    const bottom = arena.y + arena.h;
    const charge = reducedMotion.matches ? 1 : 1 - Math.max(0, lightning.timer) / (sweep || reverse ? lightning.warningDuration : .4);
    ctx.save();
    const crossing = sweep && lightning.sweepStep >= LIGHTNING_SWEEP_STEPS;
    const previewStep = crossing
      ? Math.min(LIGHTNING_CROSS_LANES - 1, Math.floor((1 - lightning.timer / lightning.warningDuration) * LIGHTNING_CROSS_LANES + 1e-9))
      : -1;
    if ((sweep && !crossing) || (reverse && lightning.reverseStep % 2)) {
      const left = reverse ? Math.max(arena.x, lightning.lockX - 48) : arena.x + lightning.sweepSafeLane * laneWidth;
      const safeWidth = reverse ? Math.min(arena.x + arena.w, lightning.lockX + 48) - left : laneWidth * lightning.sweepSafeWidth;
      ctx.fillStyle = "#74e3cb24";
      ctx.fillRect(left, arena.y, safeWidth, arena.h);
      ctx.strokeStyle = "#89f4db";
      ctx.lineWidth = 2;
      ctx.strokeRect(left + 2, arena.y + 2, safeWidth - 4, arena.h - 4);
    }
    for (const lane of lanes) {
      if (crossing && Math.min(lane, LIGHTNING_CROSS_LANES - 1 - lane) > previewStep) continue;
      const width = reverse?.[lane].width ?? laneWidth;
      const left = reverse?.[lane].left ?? arena.x + lane * width;
      const marker = Math.min(width - 7, finale || reverse ? 37 : 23);
      const x = left + (width - marker) / 2;
      const y = bottom - marker - 5;
      const amber = crossing ? LIGHTNING_CROSS_ROUTE[previewStep].includes(lane)
        : (lane + (charge > .65 ? 1 : 0)) % 3 === 0;
      const color = amber ? "#ffc365" : "#ff7067";
      ctx.fillStyle = amber ? "#ffc36515" : "#ff706715";
      ctx.fillRect(left, arena.y, width, arena.h);
      if (marker < 10) continue;
      ctx.fillStyle = "#151219";
      ctx.fillRect(x, y, marker, marker);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(x, y, marker, marker);
      ctx.fillStyle = color;
      const stem = Math.max(2.75, marker * .13);
      const center = x + marker / 2 - stem / 2;
      ctx.fillRect(center, y + marker * .23, stem, marker * .32);
      ctx.fillRect(center, y + marker * .68, stem, stem);
      if (crossing) ctx.fillRect(left + 3, bottom - 3, (width - 6) * charge, 3);
    }
    ctx.restore();
  }
  const lightningColors = ["#68f3b1", "#ffc458", "#a58aff", "#5bd8ff", "#ff7798"];
  const boltEdges = [-.02, .075, -.085, .11, -.06, .09, -.10, .025, -.045, .055, 0];
  function drawLightningColumn(strike, width, finale) {
    const column = lightning.reverseColumns?.[strike.lane];
    const left = column?.left ?? arena.x + strike.lane * width;
    width = column?.width ?? width;
    const center = left + width / 2;
    const top = 12;
    const bottom = arena.y + arena.h;
    const length = bottom - top;
    const remaining = Math.min(1, strike.timer / .16);
    const color = lightningColors[(strike.lane + lightning.group + (finale ? 2 : 0)) % lightningColors.length];
    const ridge = strike.lane % 2 === 0 ? 1 : -1;
    const halfWidth = width * (finale ? .29 : .32);
    const spine = (index) => center + width * ridge * boltEdges[index];

    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = .11 + remaining * .15;
    ctx.fillRect(left, arena.y, width, arena.h);
    ctx.beginPath();
    for (let i = 0; i < boltEdges.length; i++) {
      ctx.lineTo(spine(i) - halfWidth * (i % 2 ? .62 : 1), top + length * i / (boltEdges.length - 1));
    }
    for (let i = boltEdges.length - 1; i >= 0; i--) {
      ctx.lineTo(spine(i) + halfWidth * (i % 2 ? 1 : .68), top + length * i / (boltEdges.length - 1));
    }
    ctx.closePath();
    ctx.globalAlpha = .28 + remaining * .62;
    ctx.fill();
    const coreWidth = width * (finale ? .25 : .32);
    const core = reducedMotion.matches ? .76 : Math.min(1, Math.max(0, (remaining - .29) / .48));
    if (core > 0) {
      ctx.globalAlpha = core;
      ctx.fillStyle = "#f7feff";
      ctx.fillRect(center - coreWidth / 2, top, coreWidth, length);
    }
    ctx.globalAlpha = .26 + remaining * .55;
    drawPixelShape(ctx, color, [
      center - width * .46, bottom - width * .22, center - width * .16, bottom - width * .09,
      center, bottom - width * .31, center + width * .13, bottom - width * .10,
      center + width * .45, bottom - width * .23, center + width * .30, bottom,
      center - width * .30, bottom
    ]);
    ctx.restore();
  }
  function drawLightningStrike() {
    const finale = lightning.mode.startsWith("finale");
    const sweep = lightning.mode === "sweepStrike";
    const width = arena.w / (sweep ? lightning.sweepLaneCount : finale ? 5 : LIGHTNING_LANES);
    for (const strike of lightning.activeStrikes) drawLightningColumn(strike, width, finale || sweep || !!lightning.reverseColumns);
  }
  function currentLook(p) {
    return p.looks.find(look => p.time < look.release);
  }
  function gazeCharge(p, look) {
    const start = look === p.looks[0] ? 0 : p.looks[0].release;
    return intervalProgress(p.time, start, look.at);
  }
  function drawCutWarning(x, y, w, h, charge, vertical = false) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = "#fa808021";
    ctx.fillRect(x, y, w, h);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#fa808047";
    ctx.beginPath();
    for (let i = -h; i < w; i += 18) {
      ctx.moveTo(x+i,y+h);
      ctx.lineTo(x+i+h,y);
    }
    ctx.stroke();
    ctx.strokeStyle = "#fd858580";
    ctx.strokeRect(x,y,w,h);
    ctx.strokeStyle = "#ffa09b";
    ctx.setLineDash([7,5]);
    ctx.lineDashOffset = reducedMotion.matches ? 0 : -charge * 24;
    ctx.lineWidth = 1.5 + charge;
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(x+w/2,y);
      ctx.lineTo(x+w/2,y+h);
    } else {
      ctx.moveTo(x,y+h/2);
      ctx.lineTo(x+w,y+h/2);
    }
    ctx.stroke();
    ctx.restore();
  }
  // Draw the metal and its cutting face together. The bright edge is the collision boundary.
  function drawSteel(length, age) {
    if (length <= 0) return;
    const h = bladeHeight / 2;
    ctx.save();
    ctx.translate(length, h);
    ctx.beginPath();
    ctx.rect(-length,-h,length,2*h);
    ctx.clip();
    const steel = ctx.createLinearGradient(0,-h,0,h);
    steel.addColorStop(0,"#405666");
    steel.addColorStop(.5,"#101827");
    steel.addColorStop(1,"#3a4b5d");
    ctx.fillStyle = steel;
    ctx.fillRect(-length,-h,length,2*h);
    ctx.strokeStyle = "#87a0ac";
    ctx.strokeRect(-length,-h,length,2*h);
    drawPixelShape(ctx,"#869eac",[-length,-27,-42,-27,0,0,-42,27,-length,27]);
    drawPixelShape(ctx,"#d1dee3",[-length,-27,-42,-27,0,0,-length,-2]);
    drawPixelShape(ctx,"#506173",[-length,1,-28,1,-45,27,-length,27]);
    drawPixelShape(ctx,"#b7cfd7",[-length,24,-42,24,0,0,-42,27,-length,27]);
    ctx.fillStyle = "#f1fffa";
    ctx.fillRect(-length,-27,Math.max(0,length-42),2);
    ctx.fillStyle = "#26374a";
    ctx.fillRect(-length,-1,length,2);
    if (!reducedMotion.matches && age < .55) {
      const k = age / .55;
      ctx.globalAlpha = .4 * (1-k);
      const x = -length * (1-k);
      drawPixelShape(ctx,"#f2fffe",[x-30,-27,x,-27,x-21,27,x-50,27]);
      ctx.globalAlpha = 1;
    }
    drawPixelShape(ctx,"#1a2839",[-66,0,-43,-7,-21,0,-43,7]);
    drawPixelShape(ctx,"#a0efe1",[-54,0,-43,-3,-33,0,-43,3]);
    ctx.fillStyle = "#dcfff6";
    ctx.fillRect(-2,-h,2,h*2);
    for (const y of [h-7,7-h]) drawPixelShape(ctx,"#dcfff6",[0,y,-9,y-5,-6,y,-9,y+5]);
    ctx.restore();
  }
  function drawBladePair(pair, y, age) {
    ctx.save();
    ctx.translate(0,y);
    drawSteel(pair.left,age);
    ctx.translate(arena.w,0);
    ctx.scale(-1,1);
    drawSteel(pair.right,age);
    ctx.restore();
  }
  function drawGapTrack(from, to, y) {
    const dir = Math.sign(to - from);
    ctx.save();
    ctx.translate(from,y);
    ctx.scale(dir,1);
    const length = Math.abs(to - from);
    ctx.fillStyle = "#241a15";
    ctx.fillRect(-1,-2,length+2,5);
    ctx.fillStyle = "#ffdc9c";
    ctx.fillRect(0,-1,length,2);
    drawPixelShape(ctx,"#ffdc9c",[length+2,0,length-8,-6,length-5,0,length-8,6]);
    ctx.restore();
  }
  function drawBladeRound(p) {
    const t = p.time, h = bladeHeight, w = arena.w, bottom = arena.h-h;
    const gap = p.halfGap;
    if (!p.top) { ctx.translate(0,arena.h); ctx.scale(1,-1); }
    if (t < shortThrust.start) {
      const edge = p.entry + gap;
      drawCutWarning(0,0,p.entry-gap,h,t/shortThrust.start);
      drawCutWarning(edge,0,w-edge,h,t/shortThrust.start);
    }
    if (t >= shortThrust.stop && t < longThrust.start) {
      drawCutWarning(0,bottom,w,h,intervalProgress(t,shortThrust.stop,longThrust.start));
    }
    const returning = p.enhanced && t >= returnThrust.start;
    drawBladePair(p.short,0,t-(returning ? returnThrust.start : shortThrust.start));
    drawBladePair(p.long,bottom,t-longThrust.start);
    if (t >= shortThrust.stop && t < slide.stop) {
      drawGapTrack(p.entry,p.exit,9);
    }
    if (p.enhanced && t >= slide.stop - .38 && t < returnThrust.start) {
      // Notches show exactly where the second pair will part.
      ctx.fillStyle = "#ffdc9c";
      for (const x of [p.exit - gap,p.exit + gap]) {
        ctx.fillRect(x-1,bottom+17,2,h-22);
        ctx.fillRect(x-4,bottom+17,8,3);
      }
      if (t >= opening.start) {
        drawCutWarning(p.exit-gap,0,2*gap,h,intervalProgress(t,opening.start,returnThrust.start));
      }
    }
    if (p.enhanced && t >= opening.start && t < rewind.stop) {
      drawGapTrack(p.exit,p.entry,arena.h-9);
    }
    if (reducedMotion.matches) return;
    const strike = returning ? returnThrust : t >= longThrust.start ? longThrust : shortThrust;
    const age = (t-strike.stop)/.19;
    if (age >= 0 && age < 1) {
      const first = strike === shortThrust;
      for (const x of first ? [p.entry-gap,p.entry+gap] : [p.exit]) {
        ctx.save();
        ctx.translate(x,strike === longThrust ? bottom+h/2 : h/2);
        ctx.rotate(x > p.entry && first ? -Math.PI/2 : Math.PI/2);
        drawSectorContact(0,0,false,p.round,age);
        ctx.restore();
      }
    }
  }
  function drawWatchBand(length, start, height, charge, age, round) {
    ctx.save();
    ctx.translate(0,start);
    if (age < 0) {
      drawCutWarning(0,0,length,height,charge);
    } else {
      const k = reducedMotion.matches ? .5 : age/cutDuration;
      ctx.fillStyle = "#90aeb685";
      ctx.fillRect(0,0,length,height);
      ctx.fillStyle = "#cce2e7";
      ctx.fillRect(0,0,length,2);
      ctx.fillRect(0,height-2,length,2);
      ctx.translate(0,height/2);
      const width = Math.min(height/2,4 + 17 * (1-k) ** 2);
      drawPixelShape(ctx,"#f2fffa",[0,-2,length*.45,-width,length,-2,length,2,length*.45,width,0,2]);
      if (height > 22) {
        ctx.fillStyle = "#e1fffa";
        for (let i=0;i<4;i++) {
          const x = length * (i*.24+k*.24);
          ctx.fillRect(x,(i%2 ? 1 : -1)*(height/2-7-i),length*.14,1.5);
        }
        if (!reducedMotion.matches) {
          ctx.translate(length,0);
          ctx.rotate(Math.PI/2);
          drawSectorContact(0,0,false,round,age/cutDuration);
        }
      }
    }
    ctx.restore();
  }
  function drawWatchRound(p) {
    const t = p.time;
    const look = currentLook(p);
    if (look && t >= look.at) {
      ctx.fillStyle = "#ff494939";
      ctx.fillRect(0,0,arena.w,arena.h);
      ctx.strokeStyle = "#ff8383";
      ctx.lineWidth = 4;
      ctx.strokeRect(0,0,arena.w,arena.h);
    }
    const attack = p.looks.find(a => t < a.cut + cutDuration);
    if (attack) for (const mark of p.looks) {
      if (mark.target === undefined) continue;
      const age = t - attack.cut;
      const length = mark.horizontal ? arena.w : arena.h;
      const span = mark.horizontal ? arena.h : arena.w;
      const start = mark.target - p.halfGap, end = mark.target + p.halfGap;
      ctx.save();
      if (!mark.horizontal) { ctx.translate(0,arena.h); ctx.rotate(-Math.PI/2); }
      if (age < 0 && attack !== mark) ctx.globalAlpha = .58;
      const charge = intervalProgress(t,attack.at,attack.cut);
      drawWatchBand(length,0,start,charge,age,p.round);
      drawWatchBand(length,end,span-end,charge,age,p.round);
      ctx.fillStyle = "#ffdc9c";
      for (const x of [0,length-8]) {
        ctx.fillRect(x,start-1,8,2);
        ctx.fillRect(x,end-1,8,2);
      }
      ctx.restore();
    }
    if (!look) return;
    const live = t >= look.at;
    const fill = live ? 1 - intervalProgress(t,look.at,look.release) : gazeCharge(p,look);
    ctx.fillStyle = live ? "#ff9993" : "#f7d39c";
    for (const y of [0,arena.h-3]) ctx.fillRect(arena.w*(1-fill)/2,y,arena.w*fill,3);
    if (live) {
      const x = player.x - arena.x;
      const y = player.y - arena.y + (player.y < arena.y+32 ? 21 : -21);
      ctx.fillStyle = "#261a23";
      ctx.fillRect(x-9,y-7,18,14);
      ctx.fillStyle = "#ffaba4";
      ctx.fillRect(x-4,y-4,2.5,8);
      ctx.fillRect(x+1.5,y-4,2.5,8);
      ctx.fillRect(x-9,y+7,18*fill,2);
    }
  }
  function drawKnightPattern(p) {
    ctx.save();
    ctx.translate(arena.x,arena.y);
    ctx.beginPath();
    ctx.rect(0,0,arena.w,arena.h);
    ctx.clip();
    if (p.blades) drawBladeRound(p);
    else drawWatchRound(p);
    ctx.restore();
  }
  function drawMeter(ctx) {
    const width = 440, x = (WIDTH - width) / 2, y = 275;
    const result = phase === "impact";
    const active = result ? strikes[2] : strikes.find(s => s.damage === undefined);
    const weak = active.weakOffset !== undefined;
    const target = x + width * active.target;
    const center = target + width * BAR_SPEED * (active.weakOffset ?? 0);
    const radius = width * BAR_SPEED * (weak ? WEAK_TIME : PERFECT_TIME);
    ctx.save();
    ctx.fillStyle = "#070616";
    ctx.fillRect(x-5,y-5,width+10,34);
    ctx.strokeStyle = "#b29868";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x-4,y-4,width+8,32);
    ctx.fillStyle = "#342d48";
    ctx.fillRect(x, y, width, 24);
    const range = width * BAR_SPEED * HIT_TIME;
    ctx.fillStyle = "#32726b";
    ctx.fillRect(target - range, y, range * 2, 24);
    ctx.fillStyle = "#f7f2dc52";
    for (let i=1; i<40; i++) {
      const tick = i%5===0 ? 6 : 3;
      ctx.fillRect(x+width*i/40, y+24-tick, 1, tick);
    }
    for (const edge of [x-5, x+width+5]) {
      drawPixelShape(ctx,"#ebc787",[edge-5,y+12,edge,y+4,edge+5,y+12,edge,y+20]);
    }
    ctx.fillStyle = weak ? "#f4d45c" : "#a0efe1";
    ctx.fillRect(center - radius, y, radius * 2, 24);
    ctx.fillRect(center - 1, y - 5, 2, 34);
    ctx.font = "bold 21px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(weak ? "◆ 약점" : active === strikes[0] ? "1타" : "2타", center, y - 15);
    strikes.forEach((strike, i) => {
      const { time, damage, power } = strike;
      const color = damage === power ? "#ffda79" : damage === 0 ? "#ff888e" : "#a0efe1";
      ctx.fillStyle = damage === undefined ? "#b6abc5" : color;
      ctx.fillText(`${i + 1}타  ${damage === undefined ? "—" : damage || "MISS"}`, x + (i + .5) * width / 3, y + 59);
      if (result || strike !== active) return;
      const pos = strike.target + (phaseElapsed - time) * BAR_SPEED;
      if (pos < 0 || pos > 1) return;
      const mx = Math.round(x + pos * width);
      if (!reducedMotion.matches) {
        const tail = Math.min(46, mx - x);
        const trail = ctx.createLinearGradient(mx - tail, 0, mx, 0);
        trail.addColorStop(0, "rgba(255,245,217,0)");
        trail.addColorStop(1, "rgba(255,245,217,.48)");
        ctx.fillStyle = trail;
        ctx.fillRect(mx - tail, y + 2, tail, 20);
      }
      ctx.fillStyle = "#101820";
      ctx.fillRect(mx - 6, y - 9, 12, 42);
      ctx.fillStyle = "#fff5d9";
      ctx.fillRect(mx - 3, y - 8, 6, 40);
    });
    ctx.restore();
  }
  const diamondOutline = [0,-11,11,0,0,11,-11,0];
  const markHold = .15;
  const executionDuration = markHold + 1.0;
  const crossingFlight = .15, bindingFlight = .12;
  // Launch, entry and exit on the viewport, link weight, tail release.
  const crossingChains = [
    [0,    .28, 1, .13, 0, 1.15, .38],
    [.02,  .84, 0, .68, 1,  .76, .44],
    [.04,    0,.92, .56, 0, 1.36, .52],
    [.10,    1,.81, .61, 0, 1.12, .58],
    [.12,    0,.21,   1,.76, 1.5, .67],
    [.16,  .39, 0, .32, 1,  .94, .48],
    [.24,  .55, 1, .95, 0, 1.26, .75],
    [.26,    1,.09,   0,.54, 1.53],
    [.33,    0,.68,   1,.88, 1.09],
    [.36,  .81, 1, .76, 0, 1.32],
    [.45,  .06, 0, .45, 1, 1.69],
    [.49,  .67, 0, .42, 1, 1.05],
    [.56,    1,.35,   0,.96, 1.63],
    [.62,    0,.13,   1,.42, 1.23],
    [.65,  .91, 1, .49, 0, 1.82],
    [.69,  .12, 0, .21, 1, 1.46]
  ];
  const bindings = [
    [.35, 64, .84, -1], [.43, -153, .89, -1],
    [.47, 116, .91, 1], [.51, -27, 1.05, 1]
  ];
  const ironLink = new Path2D("M-17 0L-9 -6H2L10 -11L8 -6L17 0L8 6L10 11L2 6H-9Z M-9 0L-5 -2H6L10 0L6 2H-5Z");
  const ironTip = new Path2D("M0 0L-29 -11L-23 -4L-38 -6L-31 0L-38 6L-23 4L-29 11Z");
  function beginExecution() {
    // Hold the final mark on the last gameplay frame before covering the viewport.
    hint.textContent = `표식 ${markLimit}개가 모두 새겨졌다.`;
    chainPattern.sector.captive = capture(player);
    chainPattern.sector.captive.impacts = [];
    setPhase("execution");
    execution.hidden = false;
  }
  function drawBinding(g, edge, tip, size) {
    g.save();
    g.translate(tip, 0);
    g.scale(-size, size);
    g.fill(ironTip);
    g.translate(-30, 0);
    for (let d = 30; d * size < edge - tip; d += 26) {
      g.fill(ironLink, "evenodd");
      g.fillRect(-19,-1.5,12,3);
      g.translate(-26,0);
    }
    g.restore();
  }
  function crossingPaths(w, h, size) {
    return crossingChains.map(([start, x0, y0, x1, y1, weight, release]) => {
      if (h > w) [x0, y0, x1, y1] = [y0, x0, y1, x1];
      const dx = (x1 - x0) * w, dy = (y1 - y0) * h;
      const linkScale = size * weight;
      const padding = linkScale * 55;
      const length = Math.hypot(dx, dy) + 2 * padding;
      // The tip crosses the far edge before it finishes travelling offscreen.
      const contact = start + crossingFlight * (length - padding) / length;
      return { start, release, x: x0*w, y: y0*h, angle: Math.atan2(dy, dx),
        length, padding, linkScale, contact };
    });
  }
  function executionJolt(t, paths, impacts) {
    let x = 0, y = 0;
    const pulses = [];
    function strike(id, contact, angle, clasp) {
      if (impacts[id] === undefined) {
        if (t + 1e-9 < contact) return;
        impacts[id] = t;
        // Batch simultaneous contacts so a second vibration doesn't cancel the first.
        if (pulses.length) pulses.push(5);
        pulses.push(clasp ? 18 : 10);
      }
      const age = t - impacts[id];
      if (age < 0 || age >= .075) return;
      const kick = (clasp ? 7 : 4) * Math.cos(age * 110) * (1 - age / .075) ** 2;
      x += Math.cos(angle) * kick;
      y += Math.sin(angle) * kick;
    }
    paths.forEach(({ contact, angle }, i) => strike(i, contact, angle, false));
    bindings.forEach(([start, degrees], i) =>
      strike(paths.length + i, start + bindingFlight, degrees * Math.PI / 180 + Math.PI, true));
    if (pulses.length && navigator.vibrate) navigator.vibrate(pulses);
    const limit = Math.max(1, Math.hypot(x, y) / 8);
    return { x: x / limit, y: y / limit };
  }
  function drawCrossingChains(g, paths, progress) {
    for (const { start, release, x, y, angle, padding, length, linkScale } of paths) {
      const reach = progress(start, crossingFlight);
      const tail = release ? progress(release, .18) : 0;
      if (!reach || tail === 1) continue;
      // Advance the links with the retreating tail, keeping the tip offscreen.
      const slide = (length * tail) % (26 * linkScale);
      g.save();
      g.translate(x, y);
      g.rotate(angle + Math.PI);
      drawBinding(g, padding - length * tail, padding - length * reach - slide, linkScale);
      g.restore();
    }
  }
  function wrapBinding(g, radius, progress) {
    // Reveal the near half of the loop from the incoming chain, link by link.
    g.save();
    g.scale(radius, radius);
    g.beginPath();
    g.rect(1.2 - 2.4 * progress, -.5, 2.4, 1.2);
    g.clip();
    for (let i = 0; i < 5; i++) {
      const x = .8 - i * .4;
      g.save();
      g.translate(x, .22 * (1 - x*x));
      g.rotate(Math.atan(-.44*x));
      g.scale(.017, .023);
      g.fill(ironLink, "evenodd");
      g.fillRect(-17, -1.5, 8, 3);
      g.restore();
    }
    g.restore();
  }
  function drawExecution(elapsed) {
    const g = executionCtx, t = elapsed - markHold;
    const w = execution.clientWidth, h = execution.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(w * scale), height = Math.round(h * scale);
    if (execution.width !== width || execution.height !== height) {
      execution.width = width;
      execution.height = height;
    }
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, w, h);
    if (t < 0) return;
    const still = reducedMotion.matches;
    g.fillStyle = still ? "#9b141d" : "#f11c22";
    g.fillRect(0, 0, w, h);
    const rect = canvas.getBoundingClientRect();
    const captive = chainPattern.sector.captive;
    const x = rect.left + rect.width * captive.x, y = rect.top + rect.height * captive.y;
    const progress = (start, duration) => still ? 1 : Math.min(1, Math.max(0, (t - start) / duration));
    const tighten = progress(.73, .09);
    const unit = captive.unit * rect.width;
    const radius = 11 * unit;
    const loop = radius * (1.45 - .56 * tighten);
    const linkSize = Math.max(8, Math.min(w,h) * .021) / 16;
    if (captive.width !== w || captive.height !== h) {
      captive.width = w;
      captive.height = h;
      captive.paths = crossingPaths(w, h, linkSize * 1.15);
    }
    const jolt = still ? { x: 0, y: 0 } : executionJolt(t, captive.paths, captive.impacts);
    g.fillStyle = "#060508";
    g.save();
    g.translate(jolt.x, jolt.y);
    drawCrossingChains(g, captive.paths, progress);
    g.restore();
    g.save();
    g.translate(x, y);
    for (const [start, degrees, weight, winding] of bindings) {
      const reach = progress(start, bindingFlight);
      if (!reach) continue;
      const angle = degrees * Math.PI / 180;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const edge = Math.min((dx > 0 ? w - x : -x) / dx, (dy > 0 ? h - y : -y) / dy) + 40;
      g.save();
      // The outer end recoils with the screen while the knot stays on the diamond.
      g.rotate(angle + (dx * jolt.y - dy * jolt.x) / edge);
      drawBinding(g, edge, edge + (loop - edge) * reach, linkSize * weight);
      if (reach === 1) {
        g.scale(1, winding);
        g.beginPath();
        g.ellipse(0, 0, loop, loop * .22, 0, Math.PI, 2*Math.PI);
        g.strokeStyle = g.fillStyle;
        g.lineWidth = loop * .16;
        g.stroke();
      }
      g.restore();
    }
    g.save();
    g.scale(unit, unit);
    drawPixelShape(g, "#000000", diamondOutline);
    g.restore();
    for (const [start, degrees, , winding] of bindings) {
      const wind = progress(start + bindingFlight, .1);
      if (!wind) continue;
      g.save();
      g.rotate(degrees * Math.PI / 180);
      g.scale(1, winding);
      wrapBinding(g, loop, wind);
      g.restore();
    }
    g.restore();
    if (t > .86) {
      g.fillStyle = `rgba(8,10,15,${Math.min(1,(t-.86)/.14)})`;
      g.fillRect(0,0,w,h);
    }
  }
  return {
    player, boss, arena, patterns, surface, hint, reset, tick, drawFloor,
    drawMeter, resolveFight, startFight,
    acceptReward() { if (phase === "reward") setPhase("menu"); },
    drawExecution, echoShardPosition, vortexCenter, vortexParticlePosition,
    forEachSectorChain, sectorWalls, currentLook, gazeCharge,
    get phase() { return phase; },
    get elapsed() { return phaseElapsed; },
    get turn() { return turnCount; },
    get pattern() { return currentPattern(); },
    get combo() { return strikes; },
    get active() {
      return { lightning, starPattern, knightPattern, chainPattern, echoPattern, vortexPattern };
    }
  };
};

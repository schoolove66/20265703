/**
 * 식도에서 쾌변까지! - 소화기관 모험 게임
 * Core Game Engine
 */

// --- Audio Controller (Web Audio API Synthesizer) ---
class AudioController {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  }

  toggle(forceState = null) {
    this.enabled = forceState !== null ? forceState : !this.enabled;
    return this.enabled;
  }

  playOscillator(freqStart, freqEnd, type, duration, volume = 0.1) {
    if (!this.enabled || !this.ctx) return;
    
    // Resume context if suspended (browser security)
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    try {
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, this.ctx.currentTime);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(freqEnd, this.ctx.currentTime + duration);
      }

      gainNode.gain.setValueAtTime(volume, this.ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {
      console.warn("Audio playback failed:", e);
    }
  }

  playVegSound() {
    // Pleasant high-pitched coin/chime sound
    this.playOscillator(523.25, 1046.5, 'sine', 0.25, 0.12); // C5 to C6
  }

  playWaterSound() {
    // Upward bubble sound
    this.playOscillator(300, 800, 'triangle', 0.2, 0.15);
  }

  playMeatSound() {
    // Low, buzzing warning sound
    this.playOscillator(180, 90, 'sawtooth', 0.35, 0.1);
  }

  playStageTransition() {
    // Ascending arpeggio
    const now = this.ctx ? this.ctx.currentTime : 0;
    const notes = [261.63, 329.63, 392.00, 523.25]; // C major
    notes.forEach((freq, index) => {
      setTimeout(() => {
        this.playOscillator(freq, freq, 'sine', 0.15, 0.08);
      }, index * 100);
    });
  }

  playGameOver() {
    // Sad, descending buzz
    this.playOscillator(200, 50, 'sawtooth', 0.8, 0.15);
  }

  playVictory() {
    // Triumphant arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51];
    notes.forEach((freq, index) => {
      setTimeout(() => {
        this.playOscillator(freq, freq, 'sine', 0.2, 0.1);
      }, index * 120);
    });
  }
}

const audio = new AudioController();

// --- Game Configurations ---
const VIRTUAL_WIDTH = 450;
const VIRTUAL_HEIGHT = 800;

// Tip messages displayed on sidebar/modals
const HEALTH_TIPS = [
  "음식을 골고루 꼭꼭 씹어 먹으면 소화기관들이 아주 기뻐해요! 🦷",
  "물은 대장이 수분을 흡수할 때 꼭 필요해요. 하루 8잔의 물을 마셔봐요! 💧",
  "채소와 과일의 식이섬유는 똥을 부드럽고 풍성하게 만들어 줍니다! 🥦",
  "고기만 계속 먹으면 똥의 수분이 빠져나가 딱딱한 토끼똥이 돼요! 🥩",
  "적절한 운동은 장 운동을 활발하게 만들어 쾌변을 도와요! 🏃‍♂️",
  "규칙적으로 화장실에 가는 습관이 건강한 황금똥의 비결입니다! 🚽",
  "유산균이 풍부한 요거트는 소화기관 속 유익한 균을 키워줍니다! 🥛"
];

// --- Game Object Definitions ---
class Particle {
  constructor(x, y, color, size, vx, vy, life) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.size = size;
    this.vx = vx;
    this.vy = vy;
    this.maxLife = life;
    this.life = life;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.life--;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.life / this.maxLife;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class FloatingText {
  constructor(x, y, text, color, fontSize = 24) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.fontSize = fontSize;
    this.vy = -1.5;
    this.life = 40; // frames
  }

  update() {
    this.y += this.vy;
    this.life--;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.life / 40;
    ctx.font = `bold ${this.fontSize}px 'Jua', sans-serif`;
    ctx.fillStyle = this.color;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 4;
    ctx.textAlign = 'center';
    ctx.strokeText(this.text, this.x, this.y);
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}

class Item {
  constructor(x, y, type, speed) {
    this.x = x;
    this.y = y;
    this.type = type; // 'veg', 'water', 'meat'
    this.speed = speed;
    this.radius = 24;
    this.angle = Math.random() * Math.PI * 2;
    this.rotSpeed = (Math.random() - 0.5) * 0.05;
    
    // Choose specific emoji / visual representation
    if (this.type === 'veg') {
      const vegs = ['🥦', '🥕', '🥬', '🍎'];
      this.emoji = vegs[Math.floor(Math.random() * vegs.length)];
    } else if (this.type === 'water') {
      this.emoji = '💧';
    } else {
      const meats = ['🥩', '🍗', '🍖', '🥓'];
      this.emoji = meats[Math.floor(Math.random() * meats.length)];
    }
  }

  update() {
    this.y += this.speed;
    this.angle += this.rotSpeed;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    
    // Add glow filter or style depending on item type
    ctx.font = `${this.radius * 1.5}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Subtle shadow behind item
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 4;
    
    ctx.fillText(this.emoji, 0, 0);
    ctx.restore();
  }
}

// --- Main Game Engine ---
class DigestiveGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    
    // Game state variables
    this.score = 0;
    this.health = 50; // Poop health from 0 to 100
    this.remainingTime = 90; // seconds
    this.isRunning = false;
    this.currentStage = 'mouth'; // 'mouth', 'stomach', 'intestine'
    
    // Player settings
    this.playerX = VIRTUAL_WIDTH / 2;
    this.playerY = VIRTUAL_HEIGHT - 120;
    this.playerTargetX = VIRTUAL_WIDTH / 2;
    this.playerRadius = 32;
    this.playerSquishX = 1;
    this.playerSquishY = 1;
    this.speedMultiplier = 1;
    this.boostTimer = 0;
    
    // Game lists
    this.items = [];
    this.particles = [];
    this.floatingTexts = [];
    
    // Spawn counters
    this.spawnTimer = 0;
    
    // Viewport scaling
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    
    // Scrolling background variables
    this.bgOffset = 0;
    
    // Screen feedback flash timers
    this.damageFlashTime = 0;
    this.speedFlashTime = 0;
    
    // Bind DOM events
    this.setupEvents();
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
    
    // Start periodic tip rotation
    this.startTipRotation();
  }

  setupEvents() {
    // Start/Restart button handlers
    document.getElementById('btn-start').addEventListener('click', () => {
      audio.init();
      this.startGame();
    });
    
    document.getElementById('btn-restart-over').addEventListener('click', () => {
      audio.init();
      this.startGame();
    });
    
    document.getElementById('btn-restart-clear').addEventListener('click', () => {
      audio.init();
      this.startGame();
    });

    // Sound toggle button
    const soundBtn = document.getElementById('btn-sound-toggle');
    soundBtn.addEventListener('click', () => {
      const isEnabled = audio.toggle();
      const soundIcon = document.getElementById('sound-icon');
      if (isEnabled) {
        soundIcon.className = 'fa-solid fa-volume-high';
        soundBtn.innerHTML = `<i class="fa-solid fa-volume-high" id="sound-icon"></i> 사운드 켬`;
        soundBtn.classList.remove('muted');
      } else {
        soundIcon.className = 'fa-solid fa-volume-xmark';
        soundBtn.innerHTML = `<i class="fa-solid fa-volume-xmark" id="sound-icon"></i> 사운드 끔`;
        soundBtn.classList.add('muted');
      }
    });

    // Handle touch & mouse drags smoothly
    const handleMove = (clientX) => {
      if (!this.isRunning) return;
      const rect = this.canvas.getBoundingClientRect();
      const relativeX = (clientX - rect.left) / this.scale;
      // Clamp target position inside screen boundary
      this.playerTargetX = Math.max(this.playerRadius, Math.min(VIRTUAL_WIDTH - this.playerRadius, relativeX));
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      handleMove(e.clientX);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      e.preventDefault();
      handleMove(e.clientX);
    });

    this.canvas.addEventListener('pointerup', (e) => {
      e.preventDefault();
      this.canvas.releasePointerCapture(e.pointerId);
    });
  }

  resizeCanvas() {
    const parentWidth = this.canvas.parentElement.clientWidth;
    const parentHeight = this.canvas.parentElement.clientHeight;
    
    // Fit to parent keeping aspect ratio (VIRTUAL_WIDTH:VIRTUAL_HEIGHT)
    const scaleX = parentWidth / VIRTUAL_WIDTH;
    const scaleY = parentHeight / VIRTUAL_HEIGHT;
    this.scale = Math.min(scaleX, scaleY);
    
    // Dynamic physical canvas sizing
    this.canvas.width = VIRTUAL_WIDTH * this.scale;
    this.canvas.height = VIRTUAL_HEIGHT * this.scale;
  }

  startTipRotation() {
    setInterval(() => {
      const tipText = HEALTH_TIPS[Math.floor(Math.random() * HEALTH_TIPS.length)];
      const tipEl = document.getElementById('dynamic-tip');
      if (tipEl) {
        tipEl.style.opacity = '0';
        setTimeout(() => {
          tipEl.innerText = tipText;
          tipEl.style.opacity = '1';
        }, 300);
      }
    }, 8000);
  }

  startGame() {
    // Reset game parameters
    this.score = 0;
    this.health = 50;
    this.remainingTime = 90;
    this.currentStage = 'mouth';
    this.playerX = VIRTUAL_WIDTH / 2;
    this.playerTargetX = VIRTUAL_WIDTH / 2;
    this.items = [];
    this.particles = [];
    this.floatingTexts = [];
    this.spawnTimer = 0;
    this.boostTimer = 0;
    this.speedMultiplier = 1;
    this.damageFlashTime = 0;
    this.speedFlashTime = 0;

    // UI overlays hide/show
    document.getElementById('start-screen').classList.remove('active');
    
    const overScreen = document.getElementById('gameover-screen');
    overScreen.classList.remove('active');
    overScreen.classList.add('hidden');
    
    const clearScreen = document.getElementById('clear-screen');
    clearScreen.classList.remove('active');
    clearScreen.classList.add('hidden');

    document.getElementById('ingame-ui').classList.remove('hidden');

    this.isRunning = true;
    
    // Sound chime
    audio.playStageTransition();

    // Trigger HUD updates
    this.updateHUD();

    // Reset last time variable and run loops
    let lastTime = performance.now();
    const gameLoop = (timestamp) => {
      if (!this.isRunning) return;
      
      const elapsed = (timestamp - lastTime) / 1000;
      lastTime = timestamp;

      this.update(elapsed);
      this.draw();

      requestAnimationFrame(gameLoop);
    };

    requestAnimationFrame(gameLoop);
  }

  update(elapsed) {
    // 1. Time countdown
    if (this.remainingTime > 0) {
      this.remainingTime -= elapsed;
      if (this.remainingTime <= 0) {
        this.remainingTime = 0;
        this.endGame();
        return;
      }
    }

    // 2. Stage progression based on time
    // Mouth (입): 90s ~ 70s left (20s duration)
    // Stomach (위장): 70s ~ 40s left (30s duration)
    // Intestines (창자): 40s ~ 0s left (40s duration)
    let nextStage = 'mouth';
    if (this.remainingTime <= 40) {
      nextStage = 'intestine';
    } else if (this.remainingTime <= 70) {
      nextStage = 'stomach';
    }

    if (nextStage !== this.currentStage) {
      this.currentStage = nextStage;
      this.showStageBanner();
      audio.playStageTransition();
    }

    // 3. Smooth Lerp character movement
    // Calculate player speed based on water booster
    if (this.boostTimer > 0) {
      this.boostTimer -= elapsed;
      this.speedMultiplier = 1.6;
      if (this.boostTimer <= 0) {
        this.speedMultiplier = 1;
      }
    }
    
    const lerpSpeed = 0.15 * this.speedMultiplier;
    this.playerX += (this.playerTargetX - this.playerX) * lerpSpeed;

    // Squish restitution physics
    this.playerSquishX += (1 - this.playerSquishX) * 0.1;
    this.playerSquishY += (1 - this.playerSquishY) * 0.1;

    // 4. Background scrolling
    this.bgOffset += (1.5 + (90 - this.remainingTime) * 0.05) * this.speedMultiplier;

    // 5. Screen flashes decay
    if (this.damageFlashTime > 0) this.damageFlashTime -= elapsed;
    if (this.speedFlashTime > 0) this.speedFlashTime -= elapsed;

    // 6. Spawn items
    this.spawnTimer += elapsed;
    // Spawn item rate changes based on remaining time (harder stages spawn more items)
    let spawnRate = 1.0; // Every 1 second base
    if (this.currentStage === 'stomach') spawnRate = 0.8;
    if (this.currentStage === 'intestine') spawnRate = 0.65;

    if (this.spawnTimer >= spawnRate) {
      this.spawnTimer = 0;
      this.spawnItem();
    }

    // 7. Update falling items
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.update();

      // Check boundary
      if (item.y > VIRTUAL_HEIGHT + 50) {
        this.items.splice(i, 1);
        continue;
      }

      // Check collision with player
      const dx = item.x - this.playerX;
      const dy = item.y - this.playerY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const minDist = item.radius + this.playerRadius;

      if (dist < minDist) {
        this.handleItemCollision(item);
        this.items.splice(i, 1);
      }
    }

    // 8. Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update();
      if (this.particles[i].life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // 9. Update floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].update();
      if (this.floatingTexts[i].life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }

    // Emit natural ambient aura particles for Golden Poop
    if (this.health >= 80 && Math.random() < 0.12) {
      const px = this.playerX + (Math.random() - 0.5) * this.playerRadius * 1.5;
      const py = this.playerY + (Math.random() - 0.5) * this.playerRadius;
      this.particles.push(new Particle(
        px, py, 
        '#fbbf24', 
        Math.random() * 3 + 2, 
        (Math.random() - 0.5) * 0.5, 
        -Math.random() * 1.2 - 0.5, 
        Math.random() * 30 + 30
      ));
    }

    this.updateHUD();
  }

  spawnItem() {
    const x = Math.random() * (VIRTUAL_WIDTH - 80) + 40;
    const y = -40;
    
    // Speed increases slightly as time passes
    const baseSpeed = 3.5 + (90 - this.remainingTime) * 0.04;
    const speed = baseSpeed + Math.random() * 1.5;

    // Item generation weight distribution:
    // Veg: 45%, Water: 20%, Meat: 35%
    const rand = Math.random();
    let type = 'veg';
    if (rand > 0.8) {
      type = 'water';
    } else if (rand > 0.45) {
      type = 'meat';
    }

    this.items.push(new Item(x, y, type, speed));
  }

  handleItemCollision(item) {
    // Play squish visual
    this.playerSquishX = 1.35;
    this.playerSquishY = 0.7;

    if (item.type === 'veg') {
      // Vegetable boosts health and score
      this.health = Math.min(100, this.health + 10);
      this.score += 10;
      audio.playVegSound();

      // Green leafy burst particles
      for (let i = 0; i < 12; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 3 + 2;
        this.particles.push(new Particle(
          item.x, item.y,
          Math.random() < 0.5 ? '#4ade80' : '#16a34a',
          Math.random() * 4 + 3,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed - 1,
          Math.random() * 20 + 20
        ));
      }
      this.floatingTexts.push(new FloatingText(item.x, item.y - 10, "+10 🌱", "#4ade80"));

    } else if (item.type === 'water') {
      // Water triggers speed booster
      this.health = Math.min(100, this.health + 5);
      this.boostTimer = 4.0; // 4 seconds boost
      this.speedFlashTime = 0.4;
      audio.playWaterSound();

      // Screen splash flash effect in CSS
      const view = document.getElementById('game-viewport');
      view.classList.remove('speed-flash');
      void view.offsetWidth; // trigger reflow
      view.classList.add('speed-flash');

      // Splash blue particles
      for (let i = 0; i < 18; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 4 + 3;
        this.particles.push(new Particle(
          item.x, item.y,
          '#38bdf8',
          Math.random() * 5 + 2,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          Math.random() * 15 + 25
        ));
      }
      this.floatingTexts.push(new FloatingText(item.x, item.y - 10, "SPEED UP! 💧", "#38bdf8", 22));

    } else if (item.type === 'meat') {
      // Meat damages health and drops score
      this.health = Math.max(0, this.health - 15);
      this.score = Math.max(0, this.score - 20);
      this.damageFlashTime = 0.3;
      audio.playMeatSound();

      // Screen red flash effect in CSS
      const view = document.getElementById('game-viewport');
      view.classList.remove('damage-flash');
      void view.offsetWidth; // trigger reflow
      view.classList.add('damage-flash');

      // Dark brown splat particles
      for (let i = 0; i < 10; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 2 + 1;
        this.particles.push(new Particle(
          item.x, item.y,
          '#b91c1c',
          Math.random() * 6 + 4,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          Math.random() * 20 + 15
        ));
      }
      this.floatingTexts.push(new FloatingText(item.x, item.y - 10, "-20 🥩", "#f87171"));

      // Instant game over if health drops into rabbit poop zone (<= 10)
      if (this.health <= 10) {
        this.endGame();
      }
    }
  }

  showStageBanner() {
    const banner = document.getElementById('stage-banner');
    const title = document.getElementById('stage-banner-title');
    const sub = document.getElementById('stage-banner-sub');

    if (this.currentStage === 'mouth') {
      title.innerText = "식도 & 입 (Esophagus)";
      sub.innerText = "잘게 부서진 음식물이 식도로 넘어옵니다. 모험을 시작해요!";
    } else if (this.currentStage === 'stomach') {
      title.innerText = "위장 (Stomach)";
      sub.innerText = "위산이 분비되어 단백질 소화가 본격적으로 촉진됩니다.";
    } else if (this.currentStage === 'intestine') {
      title.innerText = "소장 & 대장 (Intestines)";
      sub.innerText = "수분과 핵심 식이섬유 영양분이 긴 통로에서 모두 흡수됩니다!";
    }

    banner.classList.remove('hidden');
    banner.classList.add('show');

    setTimeout(() => {
      banner.classList.remove('show');
      setTimeout(() => banner.classList.add('hidden'), 500);
    }, 3000);
  }

  updateHUD() {
    // HUD labels
    document.getElementById('hud-timer').innerText = this.remainingTime.toFixed(1);
    document.getElementById('hud-score').innerText = this.score;

    // Stage text translation
    let stageKorean = "식도";
    if (this.currentStage === 'stomach') stageKorean = "위장";
    if (this.currentStage === 'intestine') stageKorean = "창자";
    document.getElementById('hud-stage').innerText = `${stageKorean} 단계`;

    // Health state translation
    let poopLabel = "보통똥 (정상)";
    if (this.health >= 80) poopLabel = "황금똥 (최고!) ✨";
    else if (this.health <= 10) poopLabel = "토끼똥 (위험)";
    else if (this.health <= 39) poopLabel = "딱딱한 똥 (경고)";
    
    // Sidebar update
    document.getElementById('sidebar-time').innerText = `${Math.ceil(this.remainingTime)}s`;
    document.getElementById('sidebar-score').innerText = this.score;
    document.getElementById('sidebar-state').innerText = `${poopLabel} (${this.health}%)`;

    // Progress bar fill & marker offset
    const fillEl = document.getElementById('health-bar-fill');
    const markerEl = document.getElementById('health-bar-marker');
    
    if (fillEl && markerEl) {
      fillEl.style.width = `${this.health}%`;
      markerEl.style.left = `${this.health}%`;

      // Change marker poop emoji dynamically
      if (this.health >= 80) markerEl.innerText = '👑💩';
      else if (this.health <= 10) markerEl.innerText = '🐰💩';
      else if (this.health <= 39) markerEl.innerText = '🥵💩';
      else markerEl.innerText = '💩';
    }
  }

  endGame() {
    this.isRunning = false;
    document.getElementById('ingame-ui').classList.add('hidden');

    const clearScreen = document.getElementById('clear-screen');
    const overScreen = document.getElementById('gameover-screen');

    // Victory criteria: Completes with health >= 80 (Golden Poop)
    if (this.health >= 80 && this.remainingTime <= 0.1) {
      document.getElementById('clear-score').innerText = `${this.score}점`;
      clearScreen.classList.remove('hidden');
      clearScreen.classList.add('active');
      audio.playVictory();
    } else {
      // Game Over / Fail (became rabbit poop OR ran out of time without reaching golden poop)
      document.getElementById('over-score').innerText = `${this.score}점`;
      
      const overStateEl = document.getElementById('over-state');
      if (overStateEl) {
        if (this.health <= 10) {
          overStateEl.innerText = "토끼똥 (변비 오버)";
        } else {
          overStateEl.innerText = "보통 똥 (황금똥 미달)";
        }
      }

      // Pick a random health tip to display in the game over popup
      const overTipEl = document.getElementById('over-tip');
      if (overTipEl) {
        const randomTip = HEALTH_TIPS[Math.floor(Math.random() * HEALTH_TIPS.length)];
        overTipEl.innerText = randomTip;
      }

      overScreen.classList.remove('hidden');
      overScreen.classList.add('active');
      audio.playGameOver();
    }
  }

  draw() {
    // Scale drawings using standard resolution scaling
    this.ctx.save();
    this.ctx.scale(this.scale, this.scale);

    // 1. Draw digestive theme backgrounds
    this.drawBackground();

    // 2. Draw falling food items
    for (const item of this.items) {
      item.draw(this.ctx);
    }

    // 3. Draw particles
    for (const particle of this.particles) {
      particle.draw(this.ctx);
    }

    // 4. Draw character poop
    this.drawPlayer();

    // 5. Draw floating status indicators
    for (const txt of this.floatingTexts) {
      txt.draw(this.ctx);
    }

    // 6. Draw water speed booster aura/indicators
    if (this.boostTimer > 0) {
      this.drawSpeedEffects();
    }

    this.ctx.restore();
  }

  drawBackground() {
    const width = VIRTUAL_WIDTH;
    const height = VIRTUAL_HEIGHT;

    // Clear background with theme-based organic colors
    let bgGrad = this.ctx.createLinearGradient(0, 0, 0, height);

    if (this.currentStage === 'mouth') {
      // Pink oral tissue tones
      bgGrad.addColorStop(0, '#2d1822');
      bgGrad.addColorStop(1, '#472233');
    } else if (this.currentStage === 'stomach') {
      // Deep pinkish magenta stomach acid tones
      bgGrad.addColorStop(0, '#3a1622');
      bgGrad.addColorStop(1, '#531b2e');
    } else {
      // Intestines peach orange colors
      bgGrad.addColorStop(0, '#3f1f1d');
      bgGrad.addColorStop(1, '#572d24');
    }

    this.ctx.fillStyle = bgGrad;
    this.ctx.fillRect(0, 0, width, height);

    // Draw organ wall boundaries & background details
    this.ctx.save();
    
    if (this.currentStage === 'mouth') {
      // Draw mouth cavity details (like teeth borders at sides)
      this.ctx.fillStyle = '#ffb3c1';
      this.ctx.globalAlpha = 0.08;
      // Drawing big circular teeth shapes scrolling slightly
      for (let i = -100; i < height + 100; i += 80) {
        const y = i + (this.bgOffset % 80);
        // Left wall bumps
        this.ctx.beginPath();
        this.ctx.arc(-10, y, 40, 0, Math.PI * 2);
        this.ctx.fill();

        // Right wall bumps
        this.ctx.beginPath();
        this.ctx.arc(width + 10, y, 40, 0, Math.PI * 2);
        this.ctx.fill();
      }
      
      // Mouth bubbles
      this.ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let j = 0; j < 5; j++) {
        const bubbleY = ((j * 160) + this.bgOffset * 0.7) % height;
        const bubbleX = (Math.sin(bubbleY * 0.01 + j) * 80) + (width / 2);
        this.ctx.beginPath();
        this.ctx.arc(bubbleX, bubbleY, 8 + j * 2, 0, Math.PI * 2);
        this.ctx.fill();
      }

    } else if (this.currentStage === 'stomach') {
      // Draw waving stomach mucosal folds
      this.ctx.fillStyle = '#db2777';
      this.ctx.globalAlpha = 0.06;

      this.ctx.beginPath();
      // Draw scrolling left side wave
      this.ctx.moveTo(0, 0);
      for (let y = 0; y <= height; y += 15) {
        const waveX = Math.sin((y + this.bgOffset) * 0.015) * 20 + 30;
        this.ctx.lineTo(waveX, y);
      }
      this.ctx.lineTo(0, height);
      this.ctx.closePath();
      this.ctx.fill();

      // Right side mucosal fold wave
      this.ctx.beginPath();
      this.ctx.moveTo(width, 0);
      for (let y = 0; y <= height; y += 15) {
        const waveX = width - (Math.cos((y + this.bgOffset) * 0.015) * 20 + 30);
        this.ctx.lineTo(waveX, y);
      }
      this.ctx.lineTo(width, height);
      this.ctx.closePath();
      this.ctx.fill();

      // Acid drops falling in back
      this.ctx.fillStyle = '#fbbf24';
      this.ctx.globalAlpha = 0.05;
      for (let i = 0; i < 4; i++) {
        const dropY = ((i * 200) + this.bgOffset * 1.5) % height;
        const dropX = (i * 120 + 50) % width;
        this.ctx.beginPath();
        this.ctx.ellipse(dropX, dropY, 5, 12, 0, 0, Math.PI * 2);
        this.ctx.fill();
      }

    } else if (this.currentStage === 'intestine') {
      // Draw dense digestive villi (tiny hairs) along walls
      this.ctx.fillStyle = '#f97316';
      this.ctx.globalAlpha = 0.08;

      const villiSpacing = 24;
      const waveShift = this.bgOffset % villiSpacing;

      for (let y = -villiSpacing; y < height + villiSpacing; y += villiSpacing) {
        const currentY = y + waveShift;
        const sway = Math.sin((currentY + this.bgOffset) * 0.03) * 8;
        
        // Left villus finger
        this.ctx.beginPath();
        this.ctx.ellipse(15 + sway, currentY, 25, 8, Math.PI * 0.08, 0, Math.PI * 2);
        this.ctx.fill();

        // Right villus finger
        this.ctx.beginPath();
        this.ctx.ellipse(width - 15 - sway, currentY, 25, 8, -Math.PI * 0.08, 0, Math.PI * 2);
        this.ctx.fill();
      }
      
      // Floating nutrition blobs
      this.ctx.fillStyle = 'rgba(251,191,36,0.1)';
      for (let i = 0; i < 6; i++) {
        const blobY = ((i * 140) + this.bgOffset * 0.5) % height;
        const blobX = (Math.cos(blobY * 0.02 + i) * 100) + (width / 2);
        this.ctx.beginPath();
        this.ctx.arc(blobX, blobY, 6, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }

    this.ctx.restore();
  }

  drawPlayer() {
    this.ctx.save();
    this.ctx.translate(this.playerX, this.playerY);
    
    // Apply squash and stretch scaling
    this.ctx.scale(this.playerSquishX, this.playerSquishY);

    // Determine color and glow of poop based on health
    let poopColor = varPoopColor(this.health);
    
    // Draw rich glowing shadow for golden poop
    if (this.health >= 80) {
      this.ctx.shadowColor = 'rgba(251, 191, 36, 0.8)';
      this.ctx.shadowBlur = 18;
    } else {
      this.ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
      this.ctx.shadowBlur = 8;
    }

    // --- Vector Draw Classic Poop Shape ---
    // Stacked layers: base, middle, top crest
    this.ctx.fillStyle = poopColor;
    
    // Rabbit poop is drawn as 3 distinct small separate pellets
    if (this.health <= 10) {
      this.ctx.beginPath();
      this.ctx.arc(-14, 10, 10, 0, Math.PI * 2);
      this.ctx.arc(14, 10, 10, 0, Math.PI * 2);
      this.ctx.arc(0, -6, 9, 0, Math.PI * 2);
      this.ctx.fill();
      
      // Draw tiny tear and cry faces on rabbit pellets
      this.ctx.fillStyle = '#fff';
      this.ctx.beginPath();
      // Left eye
      this.ctx.arc(-3, -7, 1.5, 0, Math.PI * 2);
      this.ctx.arc(3, -7, 1.5, 0, Math.PI * 2);
      this.ctx.fill();
      
      this.ctx.strokeStyle = '#000';
      this.ctx.lineWidth = 1;
      this.ctx.beginPath();
      this.ctx.arc(0, -5, 2, 0, Math.PI, true); // frown
      this.ctx.stroke();

    } else {
      // Normal/Hard/Golden Poop Vector path
      // Layer 1: Base curve
      this.ctx.beginPath();
      this.ctx.ellipse(0, 12, 34, 16, 0, 0, Math.PI * 2);
      this.ctx.fill();

      // Layer 2: Mid layer
      this.ctx.beginPath();
      this.ctx.ellipse(0, -2, 28, 14, 0, 0, Math.PI * 2);
      this.ctx.fill();

      // Layer 3: Top curve
      this.ctx.beginPath();
      this.ctx.ellipse(0, -14, 20, 11, 0, 0, Math.PI * 2);
      this.ctx.fill();

      // Swirly Pointy Top
      this.ctx.beginPath();
      this.ctx.moveTo(0, -24);
      this.ctx.bezierCurveTo(8, -25, 4, -34, 0, -38);
      this.ctx.bezierCurveTo(-4, -34, -8, -25, 0, -24);
      this.ctx.fill();

      // Draw eyes & mouth
      this.ctx.shadowBlur = 0; // Disable shadow for face detailing
      this.drawPoopFace();
    }

    this.ctx.restore();
  }

  drawPoopFace() {
    this.ctx.fillStyle = '#fff';
    this.ctx.strokeStyle = '#000';
    this.ctx.lineWidth = 2.5;

    if (this.health >= 80) {
      // Golden Poop Face: Cheerful ^_^ eyes & open mouth
      this.ctx.lineWidth = 3.5;
      this.ctx.strokeStyle = '#78350f'; // Dark brown lines instead of black for golden poop
      
      // Happy eyes ^ ^
      this.ctx.beginPath();
      this.ctx.moveTo(-16, -6);
      this.ctx.lineTo(-12, -10);
      this.ctx.lineTo(-8, -6);
      
      this.ctx.moveTo(8, -6);
      this.ctx.lineTo(12, -10);
      this.ctx.lineTo(16, -6);
      this.ctx.stroke();

      // Happy open tongue mouth
      this.ctx.fillStyle = '#ef4444';
      this.ctx.beginPath();
      this.ctx.arc(0, 0, 6, 0, Math.PI);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.stroke();

      // Cute pink cheeks
      this.ctx.fillStyle = 'rgba(244, 63, 94, 0.5)';
      this.ctx.beginPath();
      this.ctx.arc(-18, -1, 4, 0, Math.PI * 2);
      this.ctx.arc(18, -1, 4, 0, Math.PI * 2);
      this.ctx.fill();

    } else if (this.health >= 40) {
      // Normal Poop Face: Cute dots and smiling curve
      this.ctx.beginPath();
      this.ctx.arc(-11, -5, 3.5, 0, Math.PI * 2);
      this.ctx.arc(11, -5, 3.5, 0, Math.PI * 2);
      this.ctx.fillStyle = '#000';
      this.ctx.fill();

      // Smile
      this.ctx.beginPath();
      this.ctx.arc(0, -1, 5, 0, Math.PI);
      this.ctx.stroke();

    } else {
      // Hard Poop Face: Sweat drop, squiggly frowny mouth, dizzy eyes
      // Dizzy cross eyes
      this.ctx.beginPath();
      // Left eye X
      this.ctx.moveTo(-14, -7); this.ctx.lineTo(-8, -3);
      this.ctx.moveTo(-8, -7); this.ctx.lineTo(-14, -3);
      // Right eye X
      this.ctx.moveTo(8, -7); this.ctx.lineTo(14, -3);
      this.ctx.moveTo(14, -7); this.ctx.lineTo(8, -3);
      this.ctx.stroke();

      // Squiggly mouth
      this.ctx.beginPath();
      this.ctx.moveTo(-6, 2);
      this.ctx.lineTo(-2, 0);
      this.ctx.lineTo(2, 4);
      this.ctx.lineTo(6, 2);
      this.ctx.stroke();

      // Sweat droplet
      this.ctx.fillStyle = '#38bdf8';
      this.ctx.beginPath();
      this.ctx.arc(-22, -10, 3, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  drawSpeedEffects() {
    this.ctx.save();
    this.ctx.globalAlpha = 0.3 * (Math.sin(performance.now() * 0.02) * 0.5 + 0.5) + 0.1;
    
    // Draw wind streaks going up
    this.ctx.strokeStyle = '#38bdf8';
    this.ctx.lineWidth = 3;
    
    for (let i = 0; i < 5; i++) {
      const sx = this.playerX + (i - 2) * 25;
      const sy = this.playerY + 40;
      const len = 40 + Math.random() * 30;
      this.ctx.beginPath();
      this.ctx.moveTo(sx, sy);
      this.ctx.lineTo(sx, sy + len);
      this.ctx.stroke();
    }
    
    this.ctx.restore();
  }
}

// Helper color selector based on health state
function varPoopColor(health) {
  if (health >= 80) return '#eab308'; // Golden yellow
  if (health >= 40) return '#b45309'; // Standard brown
  if (health >= 11) return '#78350f'; // Dark dry brown
  return '#451a03'; // Rabbit poop black-brown
}

// Create game instance when page loads
window.addEventListener('DOMContentLoaded', () => {
  window.game = new DigestiveGame();
});

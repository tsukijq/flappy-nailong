# Rendering Optimization Guide — Flappy Nailong

This steering file defines Canvas drawing optimization techniques, sprite atlas usage patterns, and visual feedback systems for maintaining smooth 60fps gameplay.

---

## Canvas Drawing Optimization

### Batch State Changes

Canvas state changes (fillStyle, strokeStyle, lineWidth, globalAlpha) are expensive. Group draws by shared state:

```javascript
// BAD — switches fill style every iteration
for (const pipe of pipes) {
  ctx.fillStyle = '#3cbf3c';
  ctx.fillRect(pipe.x, 0, 52, pipe.gapTop);
  ctx.fillStyle = '#1a6b1a';
  ctx.strokeRect(pipe.x, 0, 52, pipe.gapTop);
}

// GOOD — batch all fills, then all strokes
ctx.fillStyle = '#3cbf3c';
for (const pipe of pipes) {
  ctx.fillRect(pipe.x, 0, 52, pipe.gapTop);
  ctx.fillRect(pipe.x, pipe.gapBottom, 52, 540 - pipe.gapBottom);
}
ctx.strokeStyle = '#1a6b1a';
ctx.lineWidth = 3;
for (const pipe of pipes) {
  ctx.strokeRect(pipe.x, 0, 52, pipe.gapTop);
  ctx.strokeRect(pipe.x, pipe.gapBottom, 52, 540 - pipe.gapBottom);
}
```

### Minimize save/restore Calls

Each `ctx.save()`/`ctx.restore()` pushes/pops the entire canvas state. Reserve for rotated sprites only:

```javascript
// Only Nailong needs rotation — all other draws use axis-aligned rects
// Budget: ≤5 save/restore pairs per frame

// Pattern: manual transform reset instead of save/restore for simple cases
ctx.globalAlpha = 0.4;
ctx.fillRect(x, y, w, h);
ctx.globalAlpha = 1.0; // Reset manually — faster than save/restore
```

### Off-Screen Canvas Caching

Generate complex graphics once, blit every frame:

```javascript
// Generate once at startup
const pipeTexture = document.createElement('canvas');
pipeTexture.width = 60;
pipeTexture.height = 600;
const pipeCtx = pipeTexture.getContext('2d');
// Draw pipe body, cap, highlight onto pipeCtx...

// Render every frame — single drawImage call instead of multiple fillRect/strokeRect
ctx.drawImage(pipeTexture, pipeX, 0, 60, gapTop, pipeX, 0, 60, gapTop);
```

### Phaser-Specific Optimizations

When using Phaser's WebGL renderer:

```javascript
// 1. Prefer textures over live Graphics for repeated elements
// Graphics objects are re-drawn every frame; textures are GPU-cached
gfx.generateTexture('my-texture', width, height);
gfx.destroy(); // Free the Graphics object after caching

// 2. Use setVisible(false) instead of alpha = 0 for hidden objects
// setVisible skips the draw call entirely; alpha 0 still processes the object
sprite.setVisible(false); // Good
sprite.setAlpha(0);       // Still costs a draw call

// 3. Group static elements into a single texture
// Multiple small sprites → one large blitted texture = fewer draw calls

// 4. Disable physics body when not needed
sprite.body.enable = false; // Skips collision checks for inactive objects
```

### Draw Call Budget

| Category | Max Calls | Actual Usage |
|----------|-----------|-------------|
| Background (sky + city + ground) | 3 | 3 static graphics |
| Clouds | 6 | 6 graphics objects |
| Pipes (max 3 pairs visible) | 6 | 6 graphics objects |
| Nailong + trail | 6 | 1 sprite + 5 trail sprites |
| UI (score + shadow) | 2 | 2 text objects |
| **Total** | **23** | **Target: ≤20 active** |

### Reducing Pipe Draw Calls

Convert pipe Graphics to cached textures for fewer per-frame draws:

```javascript
// In BootScene — generate pipe textures at various heights
function generatePipeTextures(scene) {
  // Generate a tall pipe body texture (max height)
  const gfx = scene.make.graphics({ add: false });
  renderPipe(gfx, 0, 0, 540, true);
  gfx.generateTexture('pipe-full', 60, 540);
  gfx.destroy();
}

// In PlayScene — use Image from texture instead of live Graphics
const topPipe = this.add.image(pipeX, 0, 'pipe-full');
topPipe.setOrigin(0, 0);
topPipe.setCrop(0, 0, 60, gapTop); // Crop to needed height
```

---

## Sprite Atlas Usage

### Atlas Organization

Pack all game sprites into a single texture atlas to minimize texture swaps:

```
atlas/
├── nailong-idle.png      (48×48)
├── nailong-flap.png      (48×48)
├── pipe-body.png         (52×540)
├── pipe-cap.png          (60×20)
├── cloud-small.png       (60×18)
├── cloud-large.png       (100×28)
├── particle-square.png   (4×4)
└── score-pop.png         (16×16)
```

### Atlas JSON Format (Phaser)

```json
{
  "frames": {
    "nailong-idle": { "frame": { "x": 0, "y": 0, "w": 48, "h": 48 } },
    "nailong-flap": { "frame": { "x": 48, "y": 0, "w": 48, "h": 48 } },
    "pipe-body": { "frame": { "x": 0, "y": 48, "w": 52, "h": 540 } },
    "pipe-cap": { "frame": { "x": 52, "y": 48, "w": 60, "h": 20 } },
    "cloud-small": { "frame": { "x": 112, "y": 48, "w": 60, "h": 18 } },
    "cloud-large": { "frame": { "x": 112, "y": 66, "w": 100, "h": 28 } },
    "particle": { "frame": { "x": 96, "y": 0, "w": 4, "h": 4 } }
  }
}
```

### Loading an Atlas

```javascript
// In BootScene preload()
this.load.atlas('game-atlas', 'assets/atlas.png', 'assets/atlas.json');

// Usage — same as individual sprites but from atlas
this.add.sprite(200, 300, 'game-atlas', 'nailong-idle');
```

### When Atlas Isn't Available (Current Setup)

Since Flappy Nailong uses procedural graphics + single sprite:

```javascript
// Current approach: generate textures in BootScene and cache
// Each generateTexture() call creates a GPU-resident texture
// This is functionally equivalent to an atlas for draw call optimization

// Pattern: pre-render multiple states into separate cached textures
generateNailongTextures() {
  // Normal state
  // (Using the loaded image directly — no atlas needed for single sprite)
  
  // Trail ghost (pre-rendered at lower alpha for pool usage)
  const trailGfx = this.make.graphics({ add: false });
  trailGfx.fillStyle(0xffffff, 0.4);
  trailGfx.fillCircle(24, 24, 20);
  trailGfx.generateTexture('nailong-trail', 48, 48);
  trailGfx.destroy();
}
```

### Atlas Best Practices

- **Power-of-2 dimensions**: Atlas should be 512×512, 1024×1024, etc.
- **Padding**: 1px transparent border around each frame to prevent bleed.
- **No rotation**: Keep all frames upright (Phaser doesn't support rotated atlas packing by default).
- **Single atlas per scene**: Avoid texture swaps mid-render by packing everything into one sheet.
- **Trim transparency**: Remove empty space from sprite edges and store offset in JSON.

---

## Visual Feedback Patterns

### Score Increment Feedback

Immediate visual response when passing a pipe:

```javascript
// 1. Score text scale pulse
pulseScore() {
  this.tweens.add({
    targets: [this.scoreText, this.scoreTextShadow],
    scaleX: 1.2,
    scaleY: 1.2,
    duration: 80,
    yoyo: true,
    ease: 'Power1'
  });
}

// 2. Floating "+1" particle
spawnScorePop(x, y) {
  const pop = this.add.text(x, y, '+1', {
    fontFamily: 'monospace',
    fontSize: '16px',
    fontStyle: 'bold',
    color: '#4de64d'
  }).setOrigin(0.5).setDepth(15);

  this.tweens.add({
    targets: pop,
    y: y - 30,
    alpha: 0,
    duration: 400,
    ease: 'Power1',
    onComplete: () => pop.destroy()
  });
}
```

### Milestone Feedback

Visual cues at score thresholds (10, 25, 50, 75, 100):

```javascript
const MILESTONE_EFFECTS = {
  10:  { flash: 0xffffff, duration: 100, alpha: 0.2 },
  25:  { flash: 0x4de64d, duration: 120, alpha: 0.25 },
  50:  { flash: 0x6fff6f, duration: 150, alpha: 0.3, shake: true },
  75:  { flash: 0xffff00, duration: 150, alpha: 0.3, shake: true },
  100: { flash: 0xffd700, duration: 200, alpha: 0.4, shake: true, text: '100!' }
};

function triggerMilestone(scene, milestone) {
  const config = MILESTONE_EFFECTS[milestone];
  if (!config) return;

  // Screen flash
  const flash = scene.add.graphics();
  flash.fillStyle(config.flash, 1);
  flash.fillRect(0, 0, 400, 600);
  flash.setAlpha(config.alpha);
  flash.setDepth(20);
  scene.tweens.add({
    targets: flash,
    alpha: 0,
    duration: config.duration,
    onComplete: () => flash.destroy()
  });

  // Camera shake (optional)
  if (config.shake) {
    scene.cameras.main.shake(100, 0.005);
  }

  // Milestone text (optional)
  if (config.text) {
    const txt = scene.add.text(200, 250, config.text, {
      fontFamily: 'monospace',
      fontSize: '48px',
      fontStyle: 'bold',
      color: '#ffd700'
    }).setOrigin(0.5).setDepth(21).setAlpha(0);

    scene.tweens.add({
      targets: txt,
      alpha: 1,
      scaleX: 1.5,
      scaleY: 1.5,
      duration: 200,
      yoyo: true,
      hold: 300,
      onComplete: () => txt.destroy()
    });
  }
}
```

### Collision Feedback

Immediate response when Nailong hits a pipe or boundary:

```javascript
// 1. Freeze frame (brief pause before death animation)
function collisionFeedback(scene) {
  // Brief time-scale dip for impact feel
  scene.time.delayedCall(0, () => {
    scene.physics.world.timeScale = 3; // Slow-mo
    scene.time.delayedCall(80, () => {
      scene.physics.world.timeScale = 1; // Resume
    });
  });

  // Camera flash (red tint)
  scene.cameras.main.flash(100, 255, 50, 50, false);
}

// 2. Death burst particles (radial)
function deathBurst(scene, x, y) {
  const PARTICLE_COUNT = 8;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const angle = (i / PARTICLE_COUNT) * Math.PI * 2;
    const speed = 80 + Math.random() * 40;
    const particle = scene.add.graphics();
    particle.fillStyle(0xffffff);
    particle.fillRect(-2, -2, 4, 4);
    particle.setPosition(x, y);
    particle.setDepth(15);

    scene.tweens.add({
      targets: particle,
      x: x + Math.cos(angle) * speed * 0.5,
      y: y + Math.sin(angle) * speed * 0.5,
      alpha: 0,
      duration: 400,
      ease: 'Power2',
      onComplete: () => particle.destroy()
    });
  }
}
```

### Near-Miss Feedback

Subtle positive feedback when barely passing through a gap:

```javascript
// Trigger when gap clearance < 20px from either pipe edge
function checkNearMiss(nailongY, nailongRadius, gapTop, gapBottom) {
  const topClearance = nailongY - nailongRadius - gapTop;  // Distance from top pipe
  const bottomClearance = gapBottom - (nailongY + nailongRadius); // Distance from bottom pipe
  const minClearance = Math.min(topClearance, bottomClearance);

  return minClearance > 0 && minClearance < 20; // Close but safe
}

function nearMissFeedback(scene) {
  // Brief white outline flash on Nailong
  const outline = scene.add.graphics();
  outline.lineStyle(2, 0xffffff, 0.8);
  outline.strokeCircle(
    scene.nailong.x,
    scene.nailong.y,
    scene.nailong.body.radius + 4
  );
  outline.setDepth(6);

  scene.tweens.add({
    targets: outline,
    alpha: 0,
    duration: 200,
    onComplete: () => outline.destroy()
  });
}
```

### Game-Over Screen Transitions

Layered reveal animation for the results screen:

```javascript
// Staggered element appearance
function animateGameOverScreen(scene, score, highScore, isNew) {
  const elements = [];
  let delay = 200; // Start after death animation completes

  // Background fade-in
  const bg = scene.add.graphics().setAlpha(0);
  bg.fillStyle(0x000000, 0.6);
  bg.fillRect(0, 0, 400, 600);
  elements.push({ target: bg, delay: 0 });

  // "Game Over" title — drop in from above
  const title = scene.add.text(200, -50, 'Game Over', {
    fontFamily: 'monospace', fontSize: '36px', fontStyle: 'bold', color: '#ffffff'
  }).setOrigin(0.5).setDepth(21);
  elements.push({ target: title, y: 150, delay });

  // Score — fade in
  delay += 150;
  const scoreText = scene.add.text(200, 260, 'Score: ' + score, {
    fontFamily: 'monospace', fontSize: '24px', color: '#ffffff'
  }).setOrigin(0.5).setDepth(21).setAlpha(0);
  elements.push({ target: scoreText, delay });

  // High score — fade in
  delay += 150;
  const bestText = scene.add.text(200, 310, 'Best: ' + highScore, {
    fontFamily: 'monospace', fontSize: '24px', color: '#4de64d'
  }).setOrigin(0.5).setDepth(21).setAlpha(0);
  elements.push({ target: bestText, delay });

  // NEW badge (if applicable)
  if (isNew) {
    delay += 100;
    const badge = scene.add.text(200, 360, '★ NEW HIGH SCORE ★', {
      fontFamily: 'monospace', fontSize: '14px', color: '#ffd700'
    }).setOrigin(0.5).setDepth(21).setAlpha(0);
    elements.push({ target: badge, delay, pulse: true });
  }

  // Animate each element
  for (const el of elements) {
    scene.tweens.add({
      targets: el.target,
      alpha: 1,
      y: el.y || el.target.y,
      delay: el.delay,
      duration: 200,
      ease: 'Power2'
    });
    if (el.pulse) {
      scene.tweens.add({
        targets: el.target,
        scaleX: 1.1,
        scaleY: 1.1,
        delay: el.delay + 200,
        duration: 400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }
  }
}
```

---

## Performance Monitoring

### FPS Counter (Debug Only)

```javascript
// Add to game config for development
const config = {
  // ...
  callbacks: {
    postBoot: (game) => {
      if (window.location.search.includes('debug')) {
        game.config.fps = { target: 60, forceSetTimeOut: false };
        // Phaser shows FPS in debug mode automatically
      }
    }
  }
};

// Manual FPS tracking
let frameCount = 0;
let fpsTime = 0;
let currentFPS = 60;

function trackFPS(delta) {
  frameCount++;
  fpsTime += delta;
  if (fpsTime >= 1000) {
    currentFPS = frameCount;
    frameCount = 0;
    fpsTime -= 1000;
  }
}
```

### Performance Checklist

- [ ] All procedural textures cached via `generateTexture()` in BootScene
- [ ] No `new` allocations in the update/render loop
- [ ] Object pools for all particles and trail sprites
- [ ] `setVisible(false)` used instead of `setAlpha(0)` for hidden objects
- [ ] Maximum 20 active draw calls per frame
- [ ] `ctx.save()`/`ctx.restore()` used ≤5 times per frame
- [ ] Physics bodies disabled on inactive objects
- [ ] Tweens killed before starting replacements (no stacking)
- [ ] Destroyed objects removed from tracking arrays immediately

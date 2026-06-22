# Visual Design Guide — Flappy Nailong

This steering file defines sprite rendering patterns, animation systems, particle effect guidelines, and visual design standards for Flappy Nailong.

---

## Sprite Rendering Patterns

### Sprite Creation Principles

- All sprites use Phaser's `physics.add.sprite()` when physics interaction is needed, `add.sprite()` for visual-only elements.
- Use `pixelArt: true` in the game config to disable anti-aliasing on all textures.
- Sprites that need rotation/scaling should use `setOrigin(0.5, 0.5)` for center-pivot transforms.
- Keep sprite sheets at power-of-2 dimensions when possible for GPU efficiency.

### Rendering with Transforms

```javascript
/**
 * Render a sprite with rotation, alpha, and scale transforms.
 * Phaser handles this internally, but use this pattern for custom Canvas overlays.
 */
function renderSprite(ctx, image, x, y, angle, alpha, scaleX, scaleY) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle * Math.PI / 180);
  ctx.scale(scaleX, scaleY);
  ctx.drawImage(image, -image.width / 2, -image.height / 2);
  ctx.restore();
}
```

### Depth Layering

All game objects must have explicit depth assignments to avoid z-fighting:

| Depth | Layer | Contents |
|-------|-------|----------|
| 0 | Sky | Static gradient background |
| 0.5 | Clouds | Semi-transparent drifting clouds |
| 1 | City | Building silhouettes |
| 2 | Ground | Grass + dirt strip |
| 3 | Pipes | Wall obstacles |
| 4 | Trail | Nailong afterimages |
| 5 | Character | Nailong sprite |
| 10 | UI Text | Title, instructions |
| 11 | Score Shadow | Black text offset |
| 12 | Score | White score text |

### Procedural Graphics Rendering

When sprites aren't available, use `this.add.graphics()` for procedural rendering:

```javascript
// Pattern: draw once, cache as texture
const gfx = this.make.graphics({ x: 0, y: 0, add: false });
gfx.fillStyle(0x3cbf3c);
gfx.fillRect(0, 0, 52, 200);
gfx.generateTexture('pipe-segment', 52, 200);
gfx.destroy();
```

### Sprite Pool Pattern

Avoid GC pressure by reusing sprite instances:

```javascript
class SpritePool {
  constructor(scene, texture, poolSize, depth) {
    this.pool = [];
    this.active = [];
    for (let i = 0; i < poolSize; i++) {
      const sprite = scene.add.sprite(0, 0, texture);
      sprite.setAlpha(0);
      sprite.setDepth(depth);
      sprite.setActive(false);
      this.pool.push(sprite);
    }
  }

  acquire(x, y) {
    const sprite = this.pool.pop() || this.active[0]; // Fallback: recycle oldest
    if (!sprite) return null;
    sprite.setPosition(x, y);
    sprite.setAlpha(1);
    sprite.setActive(true);
    this.active.push(sprite);
    return sprite;
  }

  release(sprite) {
    const idx = this.active.indexOf(sprite);
    if (idx !== -1) this.active.splice(idx, 1);
    sprite.setAlpha(0);
    sprite.setActive(false);
    this.pool.push(sprite);
  }

  releaseAll() {
    while (this.active.length > 0) {
      this.release(this.active[0]);
    }
  }
}
```

---

## Animation Systems

### Animation State Machine

Nailong's visual state follows strict priority ordering (highest first):

| Priority | State | Trigger | Duration | Interruptible? |
|----------|-------|---------|----------|----------------|
| 1 | Death | game-over event | 600ms | No |
| 2 | Flap Rotation | flap() called | 280ms (80ms up + 200ms back) | Yes (by next flap) |
| 3 | Falling Tilt | update() loop | Continuous | Yes (by flap) |
| 4 | Idle Bob | start screen | Infinite loop | Yes (by gameplay start) |

### Tween-Based Animations

All animations use Phaser tweens for frame-rate-independent timing:

```javascript
// Pattern: Chained tween with state tracking
this.flapTweenActive = true;

if (this.currentRotationTween) {
  this.currentRotationTween.stop(); // Kill existing before starting new
}

this.currentRotationTween = this.tweens.add({
  targets: this.nailong,
  angle: -15,
  duration: 80,
  ease: 'Power1',
  onComplete: () => {
    this.currentRotationTween = this.tweens.add({
      targets: this.nailong,
      angle: 0,
      duration: 200,
      ease: 'Power1',
      onComplete: () => {
        this.flapTweenActive = false;
      }
    });
  }
});
```

### Smooth Interpolation (Anti-Jitter)

Use double-lerp for continuous animations that blend with discrete tweens:

```javascript
// In update() — only when no tween is active
if (!this.flapTweenActive) {
  const velocityY = this.nailong.body.velocity.y;
  const fallRatio = Phaser.Math.Clamp(velocityY / 500, 0, 1);
  const targetAngle = Phaser.Math.Linear(0, 45, fallRatio);
  // Double-lerp: target + smooth follow prevents jitter
  this.nailong.angle = Phaser.Math.Linear(this.nailong.angle, targetAngle, 0.1);
}
```

### Easing Reference

| Easing | Usage | Feel |
|--------|-------|------|
| `Sine.easeInOut` | Idle bob | Organic, breathing |
| `Power1` | Flap rotation | Snappy, responsive |
| `Power2` | Death recoil | Dramatic |
| `Back.easeOut` | Pipe scale-in | Slight overshoot, playful |
| `Linear` | Falling tilt | Direct velocity mapping |

### Scale Pulse Pattern

For score milestones or power-up feedback:

```javascript
function pulseScale(scene, target, scale, duration) {
  scene.tweens.add({
    targets: target,
    scaleX: scale,
    scaleY: scale,
    duration: duration / 2,
    yoyo: true,
    ease: 'Power1'
  });
}
// Usage: pulseScale(this, this.scoreText, 1.3, 200);
```

### Screen Flash Pattern

For milestone events (score 10, 25, 50, etc.):

```javascript
function screenFlash(scene, color, duration, alpha) {
  const flash = scene.add.graphics();
  flash.fillStyle(color, 1);
  flash.fillRect(0, 0, 400, 600);
  flash.setAlpha(alpha || 0.3);
  flash.setDepth(20);
  scene.tweens.add({
    targets: flash,
    alpha: 0,
    duration: duration || 150,
    onComplete: () => flash.destroy()
  });
}
// Usage: screenFlash(this, 0xffffff, 100);
```

---

## Particle Effect Guidelines

### Design Philosophy

- Particles are **cosmetic only** — never affect physics or collision.
- Use object pools (never `new` in the hot loop).
- Maximum 20 active particles at any time for mobile performance.
- All particles must auto-expire (tween to alpha 0, then return to pool).

### Nailong Trail Effect

Semi-transparent afterimages during active gameplay:

```javascript
// Configuration
const TRAIL_CONFIG = {
  poolSize: 5,          // Max concurrent trail sprites
  spawnInterval: 80,    // ms between spawns
  fadeAlpha: 0.4,       // Starting alpha
  fadeDuration: 300,    // ms to fade to 0
  depth: 4              // Behind Nailong (depth 5)
};

// Spawn pattern (in update loop)
if (time - this.lastTrailTime > TRAIL_CONFIG.spawnInterval) {
  this.lastTrailTime = time;
  const trail = this.trailSprites[this.trailIndex];
  trail.setPosition(this.nailong.x, this.nailong.y);
  trail.setAlpha(TRAIL_CONFIG.fadeAlpha);
  trail.setAngle(this.nailong.angle);
  this.tweens.add({
    targets: trail,
    alpha: 0,
    duration: TRAIL_CONFIG.fadeDuration
  });
  this.trailIndex = (this.trailIndex + 1) % TRAIL_CONFIG.poolSize;
}
```

### Score Pop Particle

Floating "+1" text on pipe pass:

```javascript
const SCORE_POP_CONFIG = {
  fontSize: '16px',
  color: '#4de64d',
  riseDuration: 400,    // ms to float upward
  riseDistance: 30,     // px upward travel
  fadeDuration: 300     // ms to fade out (overlaps with rise)
};

function spawnScorePop(scene, x, y, text) {
  const pop = scene.add.text(x, y, text || '+1', {
    fontFamily: 'monospace',
    fontSize: SCORE_POP_CONFIG.fontSize,
    fontStyle: 'bold',
    color: SCORE_POP_CONFIG.color
  });
  pop.setOrigin(0.5);
  pop.setDepth(15);

  scene.tweens.add({
    targets: pop,
    y: y - SCORE_POP_CONFIG.riseDistance,
    alpha: 0,
    duration: SCORE_POP_CONFIG.riseDuration,
    ease: 'Power1',
    onComplete: () => pop.destroy()
  });
}
```

### Death Burst Particles

Radial burst on game-over collision:

```javascript
const DEATH_BURST_CONFIG = {
  count: 8,             // Number of particles
  speed: 100,          // px/s radial velocity
  size: 4,             // px square
  color: 0xffffff,
  lifetime: 500,       // ms before fade-out
  depth: 15
};

function spawnDeathBurst(scene, x, y) {
  for (let i = 0; i < DEATH_BURST_CONFIG.count; i++) {
    const angle = (i / DEATH_BURST_CONFIG.count) * Math.PI * 2;
    const particle = scene.add.graphics();
    particle.fillStyle(DEATH_BURST_CONFIG.color);
    particle.fillRect(-2, -2, DEATH_BURST_CONFIG.size, DEATH_BURST_CONFIG.size);
    particle.setPosition(x, y);
    particle.setDepth(DEATH_BURST_CONFIG.depth);

    const vx = Math.cos(angle) * DEATH_BURST_CONFIG.speed;
    const vy = Math.sin(angle) * DEATH_BURST_CONFIG.speed;

    scene.tweens.add({
      targets: particle,
      x: x + vx * (DEATH_BURST_CONFIG.lifetime / 1000),
      y: y + vy * (DEATH_BURST_CONFIG.lifetime / 1000),
      alpha: 0,
      duration: DEATH_BURST_CONFIG.lifetime,
      ease: 'Power1',
      onComplete: () => particle.destroy()
    });
  }
}
```

### Cloud Drift Particles

Background ambience (already implemented in PlayScene):

```javascript
const CLOUD_CONFIG = {
  count: 6,
  minAlpha: 0.1,
  maxAlpha: 0.25,
  minSpeed: 8,         // px/s (far, faint)
  maxSpeed: 25,        // px/s (close, visible)
  depth: 0.5,
  shape: 'ellipse'     // Overlapping ellipses for soft blob
};
```

### Particle Budget

| Effect | Max Active | Spawn Rate | Lifetime | Draw Calls |
|--------|-----------|------------|----------|------------|
| Nailong trail | 5 | every 80ms | 300ms | 5 |
| Score pop | 1 | on score | 400ms | 1 |
| Death burst | 8 | once | 500ms | 8 |
| Clouds | 6 | static | infinite | 6 |
| **Total worst-case** | **20** | — | — | **20** |

---

## Nailong Character Animations

### Sprite Setup

- Base sprite: `assets/Nailong.png`
- Target frame size: 48×48 or 64×64 pixels
- Character: cute orange/yellow dinosaur, round body, stubby arms, cream belly patch, brown claws

### Animation States

| State | Description | Implementation |
|-------|-------------|----------------|
| **Idle / Hover** | Gentle bob on start screen | Sine-wave Y tween, amplitude 4px, period 1200ms |
| **Flap** | Quick rotation kick on input | Rotate to -15° over 80ms, ease back to 0° over 200ms |
| **Falling** | Gradual downward tilt | Interpolate 0° to +45° based on velocity.y / 500 |
| **Death** | Spin and fade on game-over | Rotate 360° over 600ms + alpha to 0.3 |

---

## Pipe / Wall Textures

### Color Palette

| Element | Fill | Border | Border Width |
|---------|------|--------|-------------|
| Pipe body | `#3cbf3c` | `#1a6b1a` | 3px |
| Pipe cap | `#4de64d` | `#1a6b1a` | 3px |
| Highlight | `#6fff6f` | — | — |

### Pipe Structure

1. **Body** — 52px wide rectangle from canvas edge to gap
2. **Cap** — 60px wide × 20px tall at gap-facing end
3. **Highlight** — 4px vertical strip at 25% from left edge

### Pipe Spawn Animation

- Scale-in tween: scaleX 0.8 → 1.0 over 150ms with `Back.easeOut`
- No vertical animation — horizontal scroll only

---

## Color Palette Summary

| Role | Hex | Usage |
|------|-----|-------|
| Sky top | `#1a1a2e` | Background gradient top |
| Sky bottom | `#16213e` | Background gradient bottom |
| City silhouette | `#0f3460` | Mid-ground buildings |
| Pipe green | `#3cbf3c` | Pipe body fill |
| Pipe dark | `#1a6b1a` | Pipe border |
| Pipe light | `#4de64d` | Pipe cap |
| Pipe highlight | `#6fff6f` | 3D bevel strip |
| Grass | `#2d6b2d` | Ground top strip |
| Dirt | `#8b5e3c` | Ground body |
| Score text | `#ffffff` | White with 2px black shadow |
| Score pop | `#4de64d` | Floating +1 text |
| Cloud | `#ffffff` | Semi-transparent blobs |

---

## Performance Guidelines

- Object pools for all particle effects — never allocate in the game loop.
- Maximum 20 draw calls per frame for smooth 60fps on mobile.
- All procedural textures generated once in BootScene and cached via `generateTexture()`.
- Limit parallax layers to 3 maximum.
- Tweens are preferred over manual per-frame calculations for finite animations.
- Use `setActive(false)` + `setAlpha(0)` for pooled sprites rather than destroy/recreate.
- Keep `ctx.save()`/`ctx.restore()` calls under 5 per frame (rotated sprites only).

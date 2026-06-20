# Physics & Animation Engine Guide — Flappy Kiro

This steering file defines precise collision boundaries, momentum/velocity calculations, and smooth animation interpolation rules for implementation.

---

## Collision Boundaries

### Nailong Hitbox

- Use a **reduced hitbox** smaller than the visual sprite to make gameplay feel fair.
- Hitbox shape: circle (arcade physics `setCircle`), not the full bounding rectangle.
- Hitbox radius: 60% of the sprite's half-width (e.g., if sprite is 48×48, radius = 14px).
- Offset the circle to center it on the visible Nailong body, not the transparent edges.

```javascript
// After creating Nailong sprite with physics
this.nailong = this.physics.add.sprite(100, 300, 'nailong');
const spriteWidth = this.nailong.width;
const radius = Math.floor(spriteWidth * 0.3); // 60% of half-width
const offset = (spriteWidth - radius * 2) / 2;
this.nailong.body.setCircle(radius, offset, offset);
```

### Circle-vs-Rectangle Collision Algorithm

The core detection between Nailong (circle) and pipes (rectangles) uses the closest-point method:

```javascript
/**
 * Tests if a circle intersects an axis-aligned rectangle.
 * @param {number} cx - Circle center X
 * @param {number} cy - Circle center Y
 * @param {number} cr - Circle radius
 * @param {number} rx - Rectangle left X
 * @param {number} ry - Rectangle top Y
 * @param {number} rw - Rectangle width
 * @param {number} rh - Rectangle height
 * @returns {boolean} True if collision detected
 */
function circleRectCollision(cx, cy, cr, rx, ry, rw, rh) {
  // Find the closest point on the rectangle to the circle center
  const closestX = Phaser.Math.Clamp(cx, rx, rx + rw);
  const closestY = Phaser.Math.Clamp(cy, ry, ry + rh);

  // Calculate distance from circle center to closest point
  const distX = cx - closestX;
  const distY = cy - closestY;
  const distSquared = (distX * distX) + (distY * distY);

  // Collision if distance is less than radius squared (avoid sqrt for performance)
  return distSquared <= (cr * cr);
}
```

Phaser's arcade `overlap()` uses AABB internally, but with `setCircle()` on the Nailong body, it applies proper circle-vs-rect testing automatically. The algorithm above is the underlying logic for reference and property testing.

### Pipe Hitboxes

- Pipes use rectangular hitboxes matching their visual bounds exactly (no forgiveness — pipes are the obstacle).
- The pipe cap extends wider than the body. The collision body covers ONLY the pipe body (52px wide), NOT the cap overhang.
- This prevents frustrating "I clearly missed it" deaths from cap corners.

```javascript
// Pipe body physics dimensions
const PIPE_BODY_WIDTH = 52;

// When creating pipe physics body:
pipeBody.setSize(PIPE_BODY_WIDTH, pipeHeight);
// Cap is visual only — no collision on the 4px overhang per side
```

### Ground Collision

- Ground collision boundary sits at the TOP of the ground TileSprite (y = 540).
- Implement as a static physics body (invisible rectangle) spanning full canvas width.
- Nailong's bottom-of-circle touching y=540 triggers game-over.
- Detection formula: `nailong.body.center.y + nailong.body.radius >= GROUND_Y`

```javascript
// Static ground collider
this.groundCollider = this.physics.add.staticBody(0, 540, 400, 60);
// Or use world bounds bottom:
this.physics.world.setBounds(0, 0, 400, 540); // Ceiling at 0, floor at 540
this.nailong.setCollideWorldBounds(true);
this.nailong.body.onWorldBounds = true;
this.physics.world.on('worldbounds', (body, up, down, left, right) => {
  if (body.gameObject === this.nailong) {
    this.gameOver();
  }
});
```

### Ceiling Collision

- Top boundary at y = 0.
- Detection formula: `nailong.body.center.y - nailong.body.radius <= 0`
- Ceiling contact triggers game-over for consistency with original Flappy Bird.
- The `worldbounds` event fires for both top and bottom, so a single handler covers both.

### Ground/Ceiling Detection Algorithm

```javascript
/**
 * Check if Nailong has contacted the ground or ceiling.
 * Called each frame as a safety net alongside Phaser's built-in worldbounds event.
 * @returns {'ground'|'ceiling'|null} Which boundary was hit, or null
 */
function checkBoundaryCollision(nailongCenterY, nailongRadius, groundY, ceilingY) {
  if (nailongCenterY + nailongRadius >= groundY) return 'ground';
  if (nailongCenterY - nailongRadius <= ceilingY) return 'ceiling';
  return null;
}

// In update():
const boundary = checkBoundaryCollision(
  this.nailong.body.center.y,
  this.nailong.body.radius,
  540, // GROUND_Y
  0    // CEILING_Y
);
if (boundary) this.gameOver();
```

### Overlap vs Collide

- Use `physics.add.overlap()` (not `collider`) for Nailong-to-pipe detection.
- Overlap fires the callback without applying physical separation forces, which avoids unwanted bounce/push artifacts.
- The overlap callback immediately triggers game-over — no physics response needed.
- Phaser's arcade overlap with a circular body (`setCircle`) automatically applies circle-vs-AABB intersection testing.

```javascript
this.physics.add.overlap(
  this.nailong,
  this.pipeGroup,
  this.gameOver,
  null,
  this
);
```

### Collision Detection Summary

| Object A | Object B | Shape A | Shape B | Algorithm |
|----------|----------|---------|---------|-----------|
| Nailong | Pipe body | Circle (r = 60% half-width) | AABB (52px × pipeHeight) | Closest-point circle-vs-rect |
| Nailong | Ground | Circle | Horizontal line (y = 540) | Center.y + radius ≥ 540 |
| Nailong | Ceiling | Circle | Horizontal line (y = 0) | Center.y - radius ≤ 0 |
| Nailong | Pipe cap | — | — | NO collision (visual only) |

---

## Momentum & Velocity Calculations

### Core Physics Model

Flappy Kiro uses Phaser's arcade physics with these parameters:

| Parameter | Value | Unit | Description |
|-----------|-------|------|-------------|
| GRAVITY | 800 | px/s² | Downward acceleration |
| FLAP_VELOCITY | -300 | px/s | Instantaneous upward velocity on flap |
| MAX_FALL_SPEED | 500 | px/s | Terminal velocity cap (prevents uncontrollable drops) |
| PIPE_SPEED | -200 | px/s | Constant leftward pipe velocity |

### Velocity Application

**Flap** is NOT additive — it REPLACES the current Y velocity entirely:

```javascript
flap() {
  // Set velocity, don't add to it
  this.nailong.body.velocity.y = PHYSICS.FLAP_VELOCITY; // -300
}
```

This ensures consistent jump height regardless of whether the player is rising or falling when they tap.

### Terminal Velocity

Cap the maximum downward speed to prevent Nailong from accelerating beyond player reaction time:

```javascript
// In update()
if (this.nailong.body.velocity.y > PHYSICS.MAX_FALL_SPEED) {
  this.nailong.body.velocity.y = PHYSICS.MAX_FALL_SPEED;
}
```

### Gravity Curve

Phaser arcade applies gravity linearly per frame:
```
velocity_new = velocity_old + (GRAVITY * delta_seconds)
```

At 60fps (delta ≈ 16.67ms):
- Frame 0 (flap): velocity = -300 px/s
- Frame 6 (~100ms): velocity ≈ -220 px/s (still rising)
- Frame 18 (~300ms): velocity ≈ -60 px/s (apex)
- Frame 22 (~367ms): velocity ≈ 0 px/s (peak height)
- Frame 36 (~600ms): velocity ≈ +187 px/s (falling)
- Frame 60 (~1000ms): velocity ≈ +500 px/s (terminal)

This gives approximately 367ms of rise time and ~22 pixels of peak height per flap (with no ceiling interaction).

### Frame-Rate Independence

All velocity and position calculations MUST use `delta` (milliseconds since last frame) to ensure consistent behavior across refresh rates:

```javascript
update(time, delta) {
  if (!this.isPlaying) return;

  const dt = delta / 1000; // Convert to seconds

  // Background scroll uses dt
  this.cityLayer.tilePositionX += Math.abs(PHYSICS.PIPE_SPEED) * 0.5 * dt;
  this.groundLayer.tilePositionX += Math.abs(PHYSICS.PIPE_SPEED) * dt;

  // Phaser arcade physics already uses delta internally for velocity/gravity
  // Manual position updates (if any) must also use dt
}
```

### Pipe Spawn Timing

Pipe spawn uses elapsed time, not frame count:

```javascript
// In update()
if (time - this.lastSpawnTime > PHYSICS.SPAWN_INTERVAL) {
  this.spawnPipePair();
  this.lastSpawnTime = time;
}
```

At PIPE_SPEED = -200 px/s and SPAWN_INTERVAL = 1500ms, pipes are 300px apart horizontally. With a 52px pipe width and 150px gap height, this gives the player ~1.24 seconds of clear space between obstacles at any given moment.

---

## Smooth Animation Interpolation

### Rotation Interpolation (Falling Tilt)

The falling tilt uses linear interpolation clamped to [0°, 45°]:

```javascript
// In update(), only apply when flap tween is NOT active
if (!this.flapTweenActive) {
  const velocityY = this.nailong.body.velocity.y;
  const fallRatio = Phaser.Math.Clamp(velocityY / PHYSICS.MAX_FALL_SPEED, 0, 1);
  
  // Smooth the rotation change to avoid jitter
  const targetAngle = Phaser.Math.Linear(0, 45, fallRatio);
  this.nailong.angle = Phaser.Math.Linear(
    this.nailong.angle,
    targetAngle,
    0.1 // Lerp factor — lower = smoother but laggier
  );
}
```

The double-lerp (target + smooth follow) prevents jarring snaps when transitioning between flap rotation and fall tilt.

### Flap Rotation Override

When a flap occurs, the rotation tween takes priority over the falling interpolation:

```javascript
flap() {
  this.nailong.body.velocity.y = PHYSICS.FLAP_VELOCITY;
  this.flapTweenActive = true;

  // Kill any existing rotation tween
  if (this.currentRotationTween) {
    this.currentRotationTween.stop();
  }

  // Upward kick
  this.currentRotationTween = this.tweens.add({
    targets: this.nailong,
    angle: -15,
    duration: 80,
    ease: 'Power1',
    onComplete: () => {
      // Return to neutral, then release to falling interpolation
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
}
```

### Animation State Machine

Nailong's visual state follows this priority order (highest first):

1. **Death** — overrides everything, non-interruptible
2. **Flap rotation** — tween-driven, blocks falling tilt
3. **Falling tilt** — update-loop driven, interpolated
4. **Idle bob** — only on start screen, disabled once gameplay begins

```javascript
// State tracking
this.animState = 'idle'; // 'idle' | 'playing' | 'dead'
this.flapTweenActive = false;

// In update():
if (this.animState === 'dead') return; // No animation updates
if (this.animState === 'playing' && !this.flapTweenActive) {
  this.updateFallingTilt();
}
```

### Idle Bob Interpolation

The start screen idle bob uses a sine easing for organic movement:

```javascript
// Phaser tween handles interpolation automatically
this.idleTween = this.tweens.add({
  targets: this.nailong,
  y: this.nailong.y - 4,
  duration: 600,
  yoyo: true,
  repeat: -1,
  ease: 'Sine.easeInOut'
});

// Stop cleanly when gameplay starts
startGameplay() {
  this.idleTween.stop();
  this.nailong.y = 300; // Reset to center
  this.animState = 'playing';
}
```

### Death Animation Sequence

A non-interruptible sequence using chained tweens:

```javascript
triggerDeath() {
  this.animState = 'dead';
  this.nailong.body.velocity.y = 0;
  this.nailong.body.allowGravity = false;

  // Phase 1: brief upward bump (like recoil)
  this.tweens.add({
    targets: this.nailong,
    y: this.nailong.y - 20,
    duration: 150,
    ease: 'Power2',
    onComplete: () => {
      // Phase 2: spin + fall + fade
      this.tweens.add({
        targets: this.nailong,
        y: 600, // Fall below canvas
        angle: 360,
        alpha: 0.3,
        duration: 600,
        ease: 'Power1',
        onComplete: () => {
          this.scene.start('GameOverScene', {
            score: this.score,
            highScore: this.highScore
          });
        }
      });
    }
  });
}
```

### Pipe Scale-In Interpolation

New pipes ease in with a brief scale animation to avoid popping:

```javascript
spawnPipePair() {
  // ... create pipe graphics ...

  // Start slightly compressed, ease to full width
  pipeContainer.scaleX = 0.8;
  this.tweens.add({
    targets: pipeContainer,
    scaleX: 1.0,
    duration: 150,
    ease: 'Back.easeOut' // Slight overshoot for snappy feel
  });
}
```

---

## Tuning Reference Table

Quick-reference for adjusting game feel:

| Adjustment | Parameter | Effect |
|-----------|-----------|--------|
| Floatier jumps | Reduce GRAVITY to 600 | Slower fall, more airtime |
| Snappier jumps | Increase GRAVITY to 1000 | Faster fall, tighter control |
| Higher jumps | FLAP_VELOCITY = -350 | More rise per tap |
| Lower jumps | FLAP_VELOCITY = -250 | Less rise per tap |
| Faster game | PIPE_SPEED = -250 | Less reaction time |
| Easier gaps | GAP_SIZE = 180 | More room to pass |
| Harder gaps | GAP_SIZE = 120 | Tighter squeeze |
| More pipes | SPAWN_INTERVAL = 1200 | Denser obstacles |
| Fewer pipes | SPAWN_INTERVAL = 1800 | More breathing room |

---

## Edge Cases & Guards

### Rapid Flap Spam
- Allow immediate re-flap (no cooldown) — velocity simply resets to FLAP_VELOCITY each time.
- Kill any in-progress rotation tween before starting a new one to prevent animation stacking.

### Sub-Frame Collision
- Phaser arcade physics checks overlap per frame, not per sub-step.
- At high velocities, Nailong could tunnel through thin pipes. Mitigation: pipes are 52px wide, and max Nailong speed is capped at 500 px/s vertical + 0 px/s horizontal. At 60fps, max movement per frame is ~8.3px — well within the 52px pipe width. No tunneling risk.

### Paused/Backgrounded Tab
- When the browser tab loses focus, Phaser pauses the game loop by default.
- On resume, `delta` may spike. Phaser's built-in `maxDelta` config (default 100ms) prevents physics jumps.
- Ensure `maxDelta` is set in game config:

```javascript
const config = {
  // ...
  fps: {
    target: 60,
    forceSetTimeOut: false
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: PHYSICS.GRAVITY },
      maxStep: 0.05 // Cap physics step to 50ms (prevents tunneling on lag spikes)
    }
  }
};
```

### Score Zone Precision
- A pipe is "passed" when `pipe.x + PIPE_BODY_WIDTH < nailong.x - nailong.body.radius`.
- This ensures the ENTIRE Nailong hitbox has cleared the pipe, not just the center point.
- Only score once per pipe (use `scored` boolean flag on each PipePair).

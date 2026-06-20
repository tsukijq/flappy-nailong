# Canvas API & Game Loop Patterns — Flappy Kiro

This steering file defines Canvas API rendering patterns, animation frame handling, and efficient collision detection algorithms for implementation guidance. These patterns complement the Phaser 3 framework (which abstracts Canvas internally) and provide fallback knowledge for custom rendering or pure-logic testing.

---

## Canvas API Rendering Patterns

### Canvas Setup

```javascript
// Standard canvas initialization (Phaser handles this, but useful for custom overlays)
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
canvas.width = 400;
canvas.height = 600;

// Enable crisp pixel-art rendering (no anti-aliasing)
ctx.imageSmoothingEnabled = false;
canvas.style.imageRendering = 'pixelated';
```

### Drawing Primitives

#### Rectangles (Pipes)

```javascript
function drawPipe(ctx, x, y, width, height, fillColor, borderColor, borderWidth) {
  // Fill
  ctx.fillStyle = fillColor;
  ctx.fillRect(x, y, width, height);

  // Border (inset to avoid sub-pixel bleed)
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = borderWidth;
  ctx.strokeRect(
    x + borderWidth / 2,
    y + borderWidth / 2,
    width - borderWidth,
    height - borderWidth
  );
}
```

#### Sprites (Nailong)

```javascript
function drawSprite(ctx, image, x, y, angle, alpha, scaleX, scaleY) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle * Math.PI / 180);
  ctx.scale(scaleX, scaleY);
  ctx.drawImage(
    image,
    -image.width / 2,  // Center origin
    -image.height / 2
  );
  ctx.restore();
}
```

#### Text (Score Display)

```javascript
function drawScore(ctx, score, x, y) {
  // Shadow for readability
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 32px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(score.toString(), x + 2, y + 2);

  // Main text
  ctx.fillStyle = '#ffffff';
  ctx.fillText(score.toString(), x, y);
}
```

### Gradient Backgrounds

```javascript
function drawSkyGradient(ctx, width, height) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#1a1a2e');
  gradient.addColorStop(1, '#16213e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}
```

### Off-Screen Canvas for Procedural Textures

Generate textures once, then blit from cached canvas:

```javascript
function generateTexture(width, height, drawFn) {
  const offscreen = document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const offCtx = offscreen.getContext('2d');
  drawFn(offCtx, width, height);
  return offscreen; // Use as image source for drawImage()
}

// City silhouette texture
const cityTexture = generateTexture(800, 600, (ctx, w, h) => {
  ctx.fillStyle = '#0f3460';
  for (let x = 0; x < w; x += 30 + Math.random() * 30) {
    const bw = 25 + Math.random() * 25;
    const bh = 80 + Math.random() * 170;
    ctx.fillRect(x, h - bh, bw, bh);
  }
});

// Ground texture
const groundTexture = generateTexture(400, 60, (ctx, w, h) => {
  ctx.fillStyle = '#2d6b2d';
  ctx.fillRect(0, 0, w, 8);
  ctx.fillStyle = '#8b5e3c';
  ctx.fillRect(0, 8, w, h - 8);
});
```

### TileSprite Scrolling Pattern

For seamless looping backgrounds without Phaser's TileSprite:

```javascript
class ScrollingLayer {
  constructor(texture, speed, y, height) {
    this.texture = texture;
    this.speed = speed;       // px/s (positive = scroll left)
    this.y = y;
    this.height = height;
    this.offset = 0;
    this.textureWidth = texture.width;
  }

  update(dt) {
    this.offset = (this.offset + this.speed * dt) % this.textureWidth;
  }

  draw(ctx, canvasWidth) {
    const startX = -this.offset;
    // Draw enough copies to fill the screen
    for (let x = startX; x < canvasWidth; x += this.textureWidth) {
      ctx.drawImage(this.texture, x, this.y, this.textureWidth, this.height);
    }
  }
}
```

---

## Animation Frame Handling

### Core Game Loop

Use `requestAnimationFrame` with delta-time tracking for frame-rate-independent updates:

```javascript
class GameLoop {
  constructor(updateFn, renderFn) {
    this.updateFn = updateFn;
    this.renderFn = renderFn;
    this.lastTime = 0;
    this.running = false;
    this.rafId = null;
    this.maxDelta = 50; // Cap at 50ms to prevent physics explosions
  }

  start() {
    this.running = true;
    this.lastTime = performance.now();
    this.tick(this.lastTime);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  tick(currentTime) {
    if (!this.running) return;

    let delta = currentTime - this.lastTime;
    this.lastTime = currentTime;

    // Clamp delta to prevent spiral of death after tab unfocus
    delta = Math.min(delta, this.maxDelta);

    this.updateFn(delta / 1000); // Pass seconds
    this.renderFn();

    this.rafId = requestAnimationFrame((t) => this.tick(t));
  }
}
```

### Fixed Timestep with Interpolation

For deterministic physics (useful for property testing):

```javascript
class FixedTimestepLoop {
  constructor(fixedDt, updateFn, renderFn) {
    this.fixedDt = fixedDt;     // e.g., 1/60 for 60Hz physics
    this.updateFn = updateFn;
    this.renderFn = renderFn;
    this.accumulator = 0;
    this.lastTime = 0;
    this.running = false;
    this.alpha = 0; // Interpolation factor for rendering
  }

  start() {
    this.running = true;
    this.lastTime = performance.now();
    this.tick(this.lastTime);
  }

  tick(currentTime) {
    if (!this.running) return;

    let frameTime = (currentTime - this.lastTime) / 1000;
    this.lastTime = currentTime;

    // Prevent spiral of death
    frameTime = Math.min(frameTime, 0.25);

    this.accumulator += frameTime;

    // Run physics at fixed rate
    while (this.accumulator >= this.fixedDt) {
      this.updateFn(this.fixedDt);
      this.accumulator -= this.fixedDt;
    }

    // Interpolation factor for smooth rendering between physics steps
    this.alpha = this.accumulator / this.fixedDt;

    this.renderFn(this.alpha);

    requestAnimationFrame((t) => this.tick(t));
  }
}
```

### Render Interpolation

Smooth visual positions between discrete physics steps:

```javascript
function interpolatePosition(prevPos, currPos, alpha) {
  return prevPos + (currPos - prevPos) * alpha;
}

// In render():
function render(alpha) {
  const renderX = interpolatePosition(nailong.prevX, nailong.x, alpha);
  const renderY = interpolatePosition(nailong.prevY, nailong.y, alpha);
  drawSprite(ctx, nailongImg, renderX, renderY, nailong.angle, 1.0, 1, 1);
}

// In update() — store previous position before updating:
function update(dt) {
  nailong.prevX = nailong.x;
  nailong.prevY = nailong.y;
  // ... apply physics ...
}
```

### Animation Timing Utilities

```javascript
// Tween-like interpolation without a library
function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Easing functions
const Easing = {
  linear: t => t,
  sineInOut: t => -(Math.cos(Math.PI * t) - 1) / 2,
  power1In: t => t * t,
  power1Out: t => 1 - (1 - t) * (1 - t),
  backOut: t => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
};

// Timer for spawn intervals
class Timer {
  constructor(interval) {
    this.interval = interval;
    this.elapsed = 0;
  }

  update(dt) {
    this.elapsed += dt;
    if (this.elapsed >= this.interval) {
      this.elapsed -= this.interval;
      return true; // Fired
    }
    return false;
  }

  reset() {
    this.elapsed = 0;
  }
}
```

### Tab Visibility Handling

```javascript
// Pause game when tab is hidden
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    gameLoop.stop();
  } else {
    // Reset lastTime to prevent delta spike
    gameLoop.lastTime = performance.now();
    gameLoop.start();
  }
});
```

---

## Efficient Collision Detection Algorithms

### Circle-vs-AABB (Nailong vs Pipes)

The primary collision check — find the closest point on the rectangle to the circle center:

```javascript
/**
 * Circle-vs-Axis-Aligned-Bounding-Box intersection test.
 * Returns true if the circle overlaps the rectangle.
 * 
 * Time complexity: O(1)
 * No allocations, no sqrt (uses squared distance).
 */
function circleVsAABB(cx, cy, cr, rx, ry, rw, rh) {
  // Clamp circle center to rectangle bounds to find closest point
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));

  // Squared distance from circle center to closest point
  const dx = cx - closestX;
  const dy = cy - closestY;

  return (dx * dx + dy * dy) <= (cr * cr);
}
```

### Circle-vs-Line (Nailong vs Ground/Ceiling)

Simplified for horizontal boundaries:

```javascript
/**
 * Check if a circle crosses a horizontal line boundary.
 * @param {number} cy - Circle center Y
 * @param {number} cr - Circle radius
 * @param {number} lineY - Y position of the horizontal line
 * @param {'above'|'below'} side - Which side the circle should stay on
 * @returns {boolean} True if circle has crossed the boundary
 */
function circleVsHorizontalLine(cy, cr, lineY, side) {
  if (side === 'above') {
    return (cy + cr) >= lineY;  // Ground check
  }
  return (cy - cr) <= lineY;    // Ceiling check
}
```

### Broad Phase: Spatial Skip

Before doing expensive circle-vs-rect checks, use a cheap X-range test to skip pipes that are clearly not near Nailong:

```javascript
/**
 * Quick rejection test — skip pipes not horizontally overlapping with Nailong.
 * Eliminates most pipes from the check (typically only 1-2 are close enough).
 */
function isInHorizontalRange(nailongX, nailongRadius, pipeX, pipeWidth) {
  return (nailongX + nailongRadius > pipeX) &&
         (nailongX - nailongRadius < pipeX + pipeWidth);
}

// In collision check loop:
function checkAllPipeCollisions(nailong, pipes) {
  const { x: cx, y: cy, radius: cr } = nailong;

  for (const pipe of pipes) {
    // Broad phase: X-range rejection
    if (!isInHorizontalRange(cx, cr, pipe.x, pipe.width)) continue;

    // Narrow phase: full circle-vs-AABB for top pipe
    if (circleVsAABB(cx, cy, cr, pipe.x, 0, pipe.width, pipe.gapY - pipe.gapSize / 2)) {
      return true;
    }

    // Narrow phase: full circle-vs-AABB for bottom pipe
    const bottomY = pipe.gapY + pipe.gapSize / 2;
    if (circleVsAABB(cx, cy, cr, pipe.x, bottomY, pipe.width, 600 - bottomY)) {
      return true;
    }
  }

  return false;
}
```

### Score Zone Detection

Precise detection for when Nailong has fully cleared a pipe:

```javascript
/**
 * Check if Nailong has fully passed a pipe pair (for scoring).
 * Uses the rightmost point of Nailong's hitbox vs the rightmost edge of the pipe.
 * Scores only once per pipe (tracked via pipe.scored flag).
 */
function checkScore(nailong, pipes) {
  let scored = 0;
  for (const pipe of pipes) {
    if (pipe.scored) continue;

    // Nailong's leftmost edge has passed pipe's rightmost edge
    const nailongLeftEdge = nailong.x - nailong.radius;
    const pipeRightEdge = pipe.x + pipe.width;

    if (nailongLeftEdge > pipeRightEdge) {
      pipe.scored = true;
      scored++;
    }
  }
  return scored;
}
```

### Collision Response

No physics response needed — collision immediately triggers game-over:

```javascript
function handleCollision(gameState, nailong) {
  // Freeze all motion
  nailong.velocityY = 0;
  gameState.pipes.forEach(p => { p.velocityX = 0; });

  // Trigger death sequence
  gameState.state = 'dead';
}
```

---

## Object Pooling Pattern

Avoid GC pressure from frequent pipe/trail creation and destruction:

```javascript
class ObjectPool {
  constructor(createFn, resetFn, initialSize = 10) {
    this.createFn = createFn;
    this.resetFn = resetFn;
    this.pool = [];
    this.active = [];

    // Pre-allocate
    for (let i = 0; i < initialSize; i++) {
      this.pool.push(this.createFn());
    }
  }

  acquire() {
    const obj = this.pool.length > 0 ? this.pool.pop() : this.createFn();
    this.active.push(obj);
    return obj;
  }

  release(obj) {
    const idx = this.active.indexOf(obj);
    if (idx !== -1) {
      this.active.splice(idx, 1);
      this.resetFn(obj);
      this.pool.push(obj);
    }
  }

  releaseAll() {
    while (this.active.length > 0) {
      this.release(this.active[0]);
    }
  }
}

// Usage for pipes:
const pipePool = new ObjectPool(
  () => ({ x: 0, gapY: 0, width: 52, scored: false, velocityX: 0 }),
  (pipe) => { pipe.x = 0; pipe.scored = false; pipe.velocityX = 0; },
  6 // Pre-allocate 6 pipe pairs
);
```

---

## Performance Budget

| Metric | Target | Rationale |
|--------|--------|-----------|
| Frame time | < 16.67ms | Maintain 60fps |
| Draw calls per frame | < 20 | Minimize context switches |
| Active objects | < 30 | Pipes + trails + UI elements |
| Collision checks per frame | < 6 | At most 3 pipe pairs × 2 segments |
| GC pauses | 0 per 60s | Object pooling prevents allocations |
| Canvas state saves | < 5/frame | Only for rotated sprites |

### Profiling Tips

- Use `performance.now()` to measure update/render split
- Keep `ctx.save()`/`ctx.restore()` calls minimal (only for Nailong rotation)
- Batch rectangle draws (pipes) without state changes between them
- Pre-compute constant values (pipe cap offsets, hitbox offsets) at spawn time, not per frame

# Game Domain Rules — Flappy Nailong

This steering file defines obstacle generation rules, gap sizing algorithms, and progressive difficulty scaling for Flappy Nailong (Flappy Kiro).

---

## Obstacle Generation Rules

### Pipe Pair Spawning

Pipes spawn from the right edge at timed intervals. The spawn system ensures consistent pacing with controlled randomness:

```javascript
const PIPE_CONFIG = {
  WIDTH: 52,              // Pipe body width in pixels
  CAP_WIDTH: 60,          // Pipe cap (visual only, no collision)
  CAP_HEIGHT: 20,         // Pipe cap height
  SPAWN_X: 420,           // Spawn 20px off-screen right (canvas width + buffer)
  DESTROY_X: -70,         // Destroy 70px off-screen left (pipe width + buffer)
  MIN_SPACING: 250,       // Minimum horizontal gap between pipe pairs (px)
};
```

### Spawn Timing

Pipes spawn based on elapsed time, not frame count, ensuring frame-rate independence:

```javascript
function shouldSpawnPipe(currentTime, lastSpawnTime, spawnInterval) {
  return (currentTime - lastSpawnTime) >= spawnInterval;
}

// Effective horizontal distance between pipes:
// distance = |PIPE_SPEED| * SPAWN_INTERVAL / 1000
// At base: 200 * 1500/1000 = 300px apart
```

### Spawn Constraints

1. **Never spawn overlapping pipes** — minimum 250px horizontal gap between consecutive pairs
2. **Never spawn gaps outside playable bounds** — gap center clamped to safe range
3. **Always spawn both top and bottom segments** — no orphan pipes
4. **Remove pipes promptly** — destroy when rightmost edge passes DESTROY_X

### Gap Vertical Position Rules

The gap's vertical center is randomized within bounds that guarantee the player can always navigate:

```javascript
/**
 * Calculate the vertical center of a pipe gap.
 * Ensures minimum pipe segment height above and below the gap.
 * 
 * @param {number} canvasHeight - Total canvas height (600)
 * @param {number} gapSize - Current gap size in pixels
 * @param {number} minPipeLength - Minimum visible pipe segment (prevents invisible pipes)
 * @param {number} groundY - Y position of ground boundary (540)
 * @returns {number} Random Y center for the gap
 */
function calculateGapCenter(canvasHeight, gapSize, minPipeLength, groundY) {
  const halfGap = gapSize / 2;
  
  // Top pipe must be at least minPipeLength tall
  const minY = minPipeLength + halfGap;
  
  // Bottom pipe must be at least minPipeLength tall (above ground)
  const maxY = groundY - minPipeLength - halfGap;
  
  // Clamp and randomize
  return Math.floor(Math.random() * (maxY - minY + 1)) + minY;
}
```

### Vertical Position Parameters

| Parameter | Value | Rationale |
|-----------|-------|-----------|
| MIN_PIPE_LENGTH | 60px | Ensures pipes are always visible and threatening |
| MIN_GAP_Y | 60 + gapSize/2 | Top pipe minimum 60px tall |
| MAX_GAP_Y | 540 - 60 - gapSize/2 | Bottom pipe minimum 60px tall (above ground) |
| GROUND_Y | 540 | Ground TileSprite top edge |

### Consecutive Gap Variation

To prevent boring vertical patterns, enforce minimum vertical difference between consecutive gaps:

```javascript
const MIN_GAP_VERTICAL_SHIFT = 40; // px minimum vertical difference between consecutive gaps

function calculateGapWithVariation(prevGapY, canvasHeight, gapSize, minPipeLength, groundY) {
  let attempts = 0;
  let gapY;
  
  do {
    gapY = calculateGapCenter(canvasHeight, gapSize, minPipeLength, groundY);
    attempts++;
  } while (
    prevGapY !== null &&
    Math.abs(gapY - prevGapY) < MIN_GAP_VERTICAL_SHIFT &&
    attempts < 10
  );
  
  return gapY;
}
```

---

## Gap Sizing Algorithms

### Base Gap Size

The gap between top and bottom pipes determines difficulty. Start generous, shrink over time:

```javascript
const GAP_CONFIG = {
  INITIAL: 160,      // Starting gap (easy — generous clearance)
  MINIMUM: 100,      // Hardest gap (tight squeeze, still passable)
  SHRINK_RATE: 2,    // Pixels to shrink per pipe passed
  SHRINK_INTERVAL: 5, // Shrink every N pipes passed
};
```

### Gap Size Calculation

```javascript
/**
 * Calculate current gap size based on score progression.
 * Uses step-wise reduction: every SHRINK_INTERVAL pipes, gap shrinks by SHRINK_RATE.
 * 
 * @param {number} score - Current player score
 * @returns {number} Gap size in pixels (clamped to minimum)
 */
function calculateGapSize(score) {
  const reductions = Math.floor(score / GAP_CONFIG.SHRINK_INTERVAL);
  const gap = GAP_CONFIG.INITIAL - (reductions * GAP_CONFIG.SHRINK_RATE);
  return Math.max(gap, GAP_CONFIG.MINIMUM);
}
```

### Gap Progression Table

| Score | Gap Size | Difficulty Feel |
|-------|----------|-----------------|
| 0–4 | 160px | Easy — learn controls |
| 5–9 | 158px | Barely noticeable change |
| 10–14 | 156px | Slightly tighter |
| 15–19 | 154px | Noticeable but fair |
| 25–29 | 150px | Moderate challenge |
| 50–54 | 140px | Getting tough |
| 75–79 | 130px | Hard |
| 100+ | 120px | Very hard |
| 150+ | 100px | Maximum difficulty (floor) |

### Gap Size vs Nailong Hitbox Validation

The gap must always be navigable. Validate at design time:

```
Nailong hitbox diameter = 2 * radius = 2 * (spriteWidth * 0.3)
For 48px sprite: diameter = 28.8px
For 64px sprite: diameter = 38.4px

Minimum gap (100px) vs max hitbox (38.4px):
Clearance = (100 - 38.4) / 2 = 30.8px per side — still very passable.
```

---

## Progressive Speed Increases

### Speed Scaling Model

Game speed increases with score to maintain challenge as players improve. Three elements scale:

1. **Pipe horizontal speed** — pipes move faster
2. **Spawn interval** — pipes appear more frequently
3. **Background scroll speed** — visual feedback of increased pace

### Speed Configuration

```javascript
const SPEED_CONFIG = {
  // Pipe speed (negative = leftward)
  BASE_PIPE_SPEED: -200,      // px/s at score 0
  MAX_PIPE_SPEED: -350,       // px/s speed cap
  PIPE_SPEED_INCREMENT: -5,   // Additional px/s per SPEED_STEP pipes
  
  // Spawn interval
  BASE_SPAWN_INTERVAL: 1500,  // ms at score 0
  MIN_SPAWN_INTERVAL: 900,    // ms minimum (prevents impossible density)
  SPAWN_INTERVAL_REDUCTION: 20, // ms faster per SPEED_STEP pipes
  
  // Progression
  SPEED_STEP: 5,              // Score interval for speed increases
  
  // Background parallax multipliers (scale with pipe speed)
  CITY_PARALLAX: 0.5,
  GROUND_PARALLAX: 1.0,
};
```

### Speed Calculation Functions

```javascript
/**
 * Calculate current pipe speed based on score.
 * @param {number} score - Current player score
 * @returns {number} Pipe speed in px/s (negative = leftward)
 */
function calculatePipeSpeed(score) {
  const steps = Math.floor(score / SPEED_CONFIG.SPEED_STEP);
  const speed = SPEED_CONFIG.BASE_PIPE_SPEED + (steps * SPEED_CONFIG.PIPE_SPEED_INCREMENT);
  return Math.max(speed, SPEED_CONFIG.MAX_PIPE_SPEED); // More negative = faster
}

/**
 * Calculate current spawn interval based on score.
 * @param {number} score - Current player score
 * @returns {number} Spawn interval in milliseconds
 */
function calculateSpawnInterval(score) {
  const steps = Math.floor(score / SPEED_CONFIG.SPEED_STEP);
  const interval = SPEED_CONFIG.BASE_SPAWN_INTERVAL - (steps * SPEED_CONFIG.SPAWN_INTERVAL_REDUCTION);
  return Math.max(interval, SPEED_CONFIG.MIN_SPAWN_INTERVAL);
}

/**
 * Calculate current background scroll speed for a parallax layer.
 * @param {number} pipeSpeed - Current pipe speed (negative)
 * @param {number} parallaxFactor - Layer multiplier (0.5 for city, 1.0 for ground)
 * @returns {number} Scroll speed in px/s (positive = scroll left in tilePosition)
 */
function calculateParallaxSpeed(pipeSpeed, parallaxFactor) {
  return Math.abs(pipeSpeed) * parallaxFactor;
}
```

### Speed Progression Table

| Score | Pipe Speed | Spawn Interval | Horizontal Gap | Feel |
|-------|-----------|----------------|----------------|------|
| 0 | -200 px/s | 1500ms | 300px | Relaxed |
| 5 | -205 px/s | 1480ms | 303px | Slight increase |
| 10 | -210 px/s | 1460ms | 307px | Noticeable |
| 20 | -220 px/s | 1420ms | 312px | Moderate |
| 30 | -230 px/s | 1380ms | 317px | Challenging |
| 50 | -250 px/s | 1300ms | 325px | Fast |
| 75 | -275 px/s | 1200ms | 330px | Very fast |
| 100 | -300 px/s | 1100ms | 330px | Expert |
| 120+ | -350 px/s | 900ms | 315px | Maximum (capped) |

Note: Horizontal gap = |pipeSpeed| × spawnInterval/1000. As speed increases faster than interval decreases, pipes actually get slightly more spaced horizontally — this counterbalances the reduced reaction time.

### Applying Speed Updates

Speed recalculates on every score increment (pipe passed), not every frame:

```javascript
function onScoreIncrement(gameState) {
  gameState.score++;
  
  // Recalculate difficulty parameters
  gameState.currentPipeSpeed = calculatePipeSpeed(gameState.score);
  gameState.currentSpawnInterval = calculateSpawnInterval(gameState.score);
  gameState.currentGapSize = calculateGapSize(gameState.score);
  
  // Update existing pipe velocities (smooth transition)
  gameState.pipes.forEach(pipe => {
    pipe.velocityX = gameState.currentPipeSpeed;
  });
}
```

### Speed Transition Smoothing

Avoid jarring speed jumps by lerping to new speed over a short duration:

```javascript
/**
 * Smoothly transition pipe speed to avoid sudden jumps.
 * Call each frame during the transition period.
 */
function smoothSpeedTransition(currentSpeed, targetSpeed, lerpFactor) {
  if (Math.abs(currentSpeed - targetSpeed) < 1) return targetSpeed;
  return currentSpeed + (targetSpeed - currentSpeed) * lerpFactor;
}

// In update():
const targetSpeed = calculatePipeSpeed(this.score);
this.currentPipeSpeed = smoothSpeedTransition(this.currentPipeSpeed, targetSpeed, 0.05);
```

---

## Difficulty Curve Summary

The three difficulty axes combine for a smooth curve:

```
Score 0–10:   Learning zone (generous gaps, slow speed, wide spacing)
Score 10–30:  Warming up (gaps tightening, speed increasing noticeably)
Score 30–60:  Challenging (requires consistent timing and planning)
Score 60–100: Expert zone (tight gaps, fast pipes, short reaction windows)
Score 100+:   Endurance (all parameters at maximum — pure skill test)
```

### Design Principles

1. **Never impossible** — minimum gap (100px) always exceeds Nailong hitbox diameter × 2.5
2. **Gradual progression** — player should notice difficulty after ~20 pipes, not immediately
3. **Speed caps prevent absurdity** — beyond score 120, no further increases
4. **Horizontal spacing self-balances** — faster pipes but more spaced = similar reaction time
5. **Difficulty resets on restart** — no persistent difficulty; each run starts fresh

---

## Edge Cases

### Very Early Game (Score 0–2)

- First pipe spawns after a 2-second grace period (not immediately)
- First 2 gaps are guaranteed to be within the center 40% of the screen (easier positioning)

```javascript
function getFirstPipeDelay() {
  return 2000; // 2 seconds before first pipe appears
}

function isEarlyGame(score) {
  return score < 3;
}

function getEarlyGameGapBounds(canvasHeight, gapSize, groundY) {
  // Restrict to center 40% for first 2 pipes
  const center = groundY / 2;
  const range = groundY * 0.2; // ±20% from center
  return {
    minY: center - range,
    maxY: center + range
  };
}
```

### Score Milestone Effects (Optional Visual Feedback)

At certain milestones, provide brief visual feedback without changing gameplay:

| Score | Effect |
|-------|--------|
| 10 | Brief screen flash (white, 100ms) |
| 25 | Pipe color shifts slightly (brighter green) |
| 50 | Background tint shift (darker) |
| 100 | Gold pipe color for one pipe pair |

These are purely cosmetic and should not affect collision boundaries or gameplay parameters.

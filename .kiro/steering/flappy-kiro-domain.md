# Flappy Kiro Domain Guide

This steering file defines game state management, score persistence patterns, and difficulty progression systems for Flappy Nailong.

---

## Game State Management

### State Machine

The game uses a scene-based state machine managed by Phaser's Scene system:

```
┌───────────┐     assets loaded     ┌───────────┐
│ BootScene │ ───────────────────── │ PlayScene │
└───────────┘                       └─────┬─────┘
                                          │
                              ┌───────────┴───────────┐
                              │                       │
                         start screen            active gameplay
                        (isPlaying=false)        (isPlaying=true)
                              │                       │
                              │    first input        │  collision/boundary
                              └───────────────────────┘
                                                      │
                                                      ▼
                                              ┌──────────────┐
                                              │GameOverScene │
                                              └──────┬───────┘
                                                     │ any input
                                                     ▼
                                              ┌───────────┐
                                              │ PlayScene │ (restart)
                                              └───────────┘
```

### State Transitions

| From | To | Trigger | Data Passed |
|------|----|---------|-------------|
| BootScene | PlayScene | All assets loaded + textures generated | None |
| PlayScene (start) | PlayScene (active) | First flap input | None (internal flag) |
| PlayScene (active) | GameOverScene | Collision or boundary hit | `{ score, highScore }` |
| GameOverScene | PlayScene | Any flap input | None |

### PlayScene Internal States

```javascript
// State flags in PlayScene
this.isPlaying = false;    // true when gameplay is active
this.flapTweenActive = false; // true when rotation animation owns the angle

// State transitions
startGameplay() → isPlaying = true
gameOver()      → isPlaying = false
```

### State Initialization Checklist

On every PlayScene create():
1. Reset `isPlaying = false`
2. Reset `score = 0`
3. Load `highScore` from ScoreManager
4. Setup background, Nailong, pipes, input, UI
5. Show start screen overlay
6. Nailong: gravity OFF, idle bob tween ON

On startGameplay():
1. Set `isPlaying = true`
2. Stop idle tween, reset Nailong position
3. Hide title + instructions
4. Enable gravity
5. Reset `lastSpawnTime` to current time
6. Show score display
7. Apply first flap + play jump sound

On gameOver():
1. Set `isPlaying = false`
2. Freeze Nailong velocity + gravity
3. Freeze all pipe velocities
4. Update high score via ScoreManager
5. Play death animation
6. Transition to GameOverScene with score data

---

## Score Persistence

### Storage Architecture

```javascript
const ScoreManager = {
  HIGH_SCORE_KEY: 'flappyKiro_highScore',
  HISTORY_KEY: 'flappyKiro_history'
};
```

### localStorage Contract

| Operation | Key | Value Format | Fallback |
|-----------|-----|--------------|----------|
| Read high score | `flappyKiro_highScore` | String integer | `0` |
| Write high score | `flappyKiro_highScore` | `score.toString()` | Silent fail |
| Read history | `flappyKiro_history` | JSON array | `[]` |
| Write history | `flappyKiro_history` | `JSON.stringify(array)` | Silent fail |

### Error Handling Rules

All localStorage access must be wrapped in try/catch:

```javascript
// Read pattern — always return a safe default
getHighScore() {
  try {
    const stored = localStorage.getItem(this.HIGH_SCORE_KEY);
    if (stored === null) return 0;
    const parsed = parseInt(stored, 10);
    return isNaN(parsed) ? 0 : parsed;  // NaN guard for corrupted data
  } catch (e) {
    return 0;  // localStorage unavailable (private browsing, quota exceeded)
  }
}

// Write pattern — silent failure
saveHighScore(score) {
  try {
    localStorage.setItem(this.HIGH_SCORE_KEY, score.toString());
  } catch (e) {
    // Fail silently — game continues without persistence
  }
}
```

### Update Logic

High score is only written when the new score exceeds the stored value:

```javascript
updateHighScore(currentScore) {
  const highScore = this.getHighScore();
  if (currentScore > highScore) {
    this.saveHighScore(currentScore);
    return currentScore;  // New high score
  }
  return highScore;  // Existing high score unchanged
}
```

### Score Lifecycle

```
Game Start → score = 0
  │
  ├─ Pipe passed → score++, update display
  │
  ├─ Pipe passed → score++, check milestone
  │
  └─ Game Over → ScoreManager.updateHighScore(score)
                  │
                  ├─ score > highScore → save to localStorage, flag isNew
                  │
                  └─ score ≤ highScore → no write, return existing
```

### History Tracking

Keep the last 20 game sessions for statistics:

```javascript
saveToHistory() {
  const history = this.getHistory();
  history.push({ score: this._score, timestamp: Date.now() });
  if (history.length > 20) history.splice(0, history.length - 20);
  localStorage.setItem(this.HISTORY_KEY, JSON.stringify(history));
}
```

---

## Difficulty Progression

### Design Philosophy

- Start easy so new players learn controls.
- Gradual increase so experienced players stay engaged.
- Hard cap to prevent impossible states.
- Difficulty resets on each new game — no persistent scaling.

### Three Axes of Difficulty

| Axis | What Changes | Base Value | Max Value | Step |
|------|-------------|-----------|-----------|------|
| Gap size | Space between pipes | 150px | 100px (min) | -2px per 5 pipes |
| Pipe speed | Horizontal scroll rate | -200 px/s | -350 px/s (max) | -5 px/s per 5 pipes |
| Spawn interval | Time between pipe pairs | 1500ms | 900ms (min) | -20ms per 5 pipes |

### Progression Formulas

```javascript
// All recalculate on every score increment
function calculateGapSize(score) {
  const reductions = Math.floor(score / 5);
  return Math.max(100, 150 - reductions * 2);
}

function calculatePipeSpeed(score) {
  const steps = Math.floor(score / 5);
  return Math.max(-350, -200 + steps * -5);
}

function calculateSpawnInterval(score) {
  const steps = Math.floor(score / 5);
  return Math.max(900, 1500 - steps * 20);
}
```

### Progression Curve

| Score | Gap | Speed | Interval | Feel |
|-------|-----|-------|----------|------|
| 0–4 | 150px | -200 | 1500ms | Learning |
| 5–9 | 148px | -205 | 1480ms | Barely noticeable |
| 10–14 | 146px | -210 | 1460ms | Warming up |
| 20–24 | 142px | -220 | 1420ms | Moderate |
| 30–34 | 138px | -230 | 1380ms | Challenging |
| 50–54 | 130px | -250 | 1300ms | Fast |
| 75–79 | 120px | -275 | 1200ms | Hard |
| 100+ | 110px | -300 | 1100ms | Expert |
| 150+ | 100px | -350 | 900ms | Maximum (capped) |

### Applying Difficulty Changes

Recalculate on each score increment, not each frame:

```javascript
onScoreIncrement() {
  this.score++;
  
  // Recalculate difficulty parameters
  this.currentGapSize = calculateGapSize(this.score);
  this.currentPipeSpeed = calculatePipeSpeed(this.score);
  this.currentSpawnInterval = calculateSpawnInterval(this.score);
  
  // Update existing pipe velocities for smooth transition
  this.pipes.forEach(pipe => {
    pipe.topBody.body.velocity.x = this.currentPipeSpeed;
    pipe.bottomBody.body.velocity.x = this.currentPipeSpeed;
  });
}
```

### Safety Invariants

Difficulty must never create impossible situations:

```
Minimum gap (100px) > Nailong hitbox diameter (≈29px) × 3.4
→ Always passable with ≈35px clearance per side

Maximum speed (-350 px/s) at minimum interval (900ms):
→ Horizontal spacing = 350 × 0.9 = 315px between pipes
→ At pipe width 52px, player has (315-52)/350 = 0.75s reaction time
→ Still playable for skilled players
```

### Early Game Grace Period

First 2 seconds after gameplay starts: no pipes spawn.
First 2 pipe gaps: restricted to center 40% of playable area.

```javascript
function getGapBounds(score, groundY) {
  if (score < 3) {
    // Early game: restrict to center 40%
    const center = groundY / 2;
    const range = groundY * 0.2;
    return { min: center - range, max: center + range };
  }
  // Normal: full range
  return { min: 100, max: groundY - 100 };
}
```

---

## Milestone System

### Thresholds

| Score | Effect | Purpose |
|-------|--------|---------|
| 10 | White screen flash (100ms) | First achievement |
| 25 | Green flash + score color change | Quarter-century |
| 50 | Flash + camera shake + score pulse | Halfway to expert |
| 75 | Yellow flash + shake | Approaching mastery |
| 100 | Gold flash + shake + "100!" text | Century mark |

### Implementation Pattern

```javascript
// In checkScore() after incrementing:
const milestone = ScoreManager.consumeMilestone();
if (milestone) {
  triggerMilestone(this, milestone);
}
```

### Score Streak (Optional)

Track consecutive pipes passed without near-misses for bonus feedback:

```javascript
// Reset streak on near-miss or game-over
this.scoreStreak = 0;

// Increment on clean pass (not a near-miss)
if (!isNearMiss) {
  this.scoreStreak++;
  if (this.scoreStreak >= 5) {
    // Streak feedback: pitch-shifted score sound
  }
}
```

---

## Input Handling Rules

### Supported Inputs

All map to a single `flap()` method:

| Input | Event | Context |
|-------|-------|---------|
| Spacebar | `keydown-SPACE` | Desktop |
| Up Arrow | `keydown-UP` | Desktop |
| Mouse Click | `pointerdown` | Desktop |
| Touch Tap | `pointerdown` | Mobile |

### Input Behavior by State

| State | Input Effect |
|-------|-------------|
| Start screen | Call `startGameplay()` (first flap) |
| Active gameplay | Apply `FLAP_VELOCITY` + play sound + rotation animation |
| Death animation | Ignored (isPlaying = false) |
| Game-over screen | Call `restart()` → new PlayScene |

### Input Timing

- No cooldown between flaps — allow rapid tapping.
- Kill existing rotation tween on re-flap to prevent animation stacking.
- Flap velocity REPLACES current velocity (not additive).

```javascript
flap() {
  // Velocity set, not added — consistent jump height regardless of current state
  this.nailong.body.velocity.y = PHYSICS.FLAP_VELOCITY; // -300
}
```

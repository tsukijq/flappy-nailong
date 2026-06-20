# Design Document

## Overview

This document describes the architecture and technical design for Flappy Kiro, a retro pixel-art Flappy Bird-style browser game built with Phaser 3. The game uses a simple HTML + JS setup with no build tools required.

## Architecture

The game follows a **scene-based architecture** using Phaser 3's built-in Scene system. Three scenes manage distinct game states, and a shared game model holds the core logic decoupled from rendering.

```
┌─────────────────────────────────────────────────┐
│                  index.html                       │
│  (Phaser 3 CDN + game.js entry point)           │
├─────────────────────────────────────────────────┤
│              Phaser.Game Config                   │
│  (canvas, physics, scene list)                   │
├──────────┬──────────────┬───────────────────────┤
│ BootScene│  PlayScene   │   GameOverScene        │
│ (preload)│  (gameplay)  │   (results + restart)  │
├──────────┴──────────────┴───────────────────────┤
│              GameModel (pure logic)               │
│  (score, highScore, physics params, pipe config) │
├─────────────────────────────────────────────────┤
│            ScoreManager (localStorage)           │
└─────────────────────────────────────────────────┘
```

## Components and Interfaces

### 1. Entry Point (`index.html` + `game.js`)

Sets up the Phaser game config and starts the application.

```javascript
// game.js
const config = {
  type: Phaser.AUTO,
  width: 400,
  height: 600,
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: GRAVITY },
      debug: false
    }
  },
  scene: [BootScene, PlayScene, GameOverScene],
  pixelArt: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  }
};

const game = new Phaser.Game(config);
```

### 2. BootScene

Responsible for asset preloading and transitioning to the start state.

```javascript
class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    this.load.image('nailong', 'assets/nailong.png');
    this.load.audio('jump', 'assets/jump.wav');
    this.load.audio('game_over', 'assets/game_over.wav');
  }

  create() {
    this.scene.start('PlayScene');
  }
}
```

### 3. PlayScene

Manages both the start screen overlay and active gameplay. Uses an internal state flag (`isPlaying`) to distinguish between waiting-for-input and active play.

```javascript
class PlayScene extends Phaser.Scene {
  constructor() {
    super('PlayScene');
  }

  create() {
    this.isPlaying = false;
    this.score = 0;
    this.setupBackground();
    this.setupDino();
    this.setupPipes();
    this.setupInput();
    this.setupUI();
    this.showStartScreen();
  }

  update(time, delta) {
    if (!this.isPlaying) return;
    this.scrollBackground(delta);
    this.spawnPipes(time);
    this.cleanOffscreenPipes();
    this.checkScore();
  }
}
```

### 4. GameOverScene

Displays final score, high score, and listens for restart input.

```javascript
class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOverScene');
  }

  init(data) {
    this.finalScore = data.score;
    this.highScore = data.highScore;
  }

  create() {
    this.sound.play('game_over');
    this.displayScores();
    this.setupRestartInput();
  }
}
```

### 5. ScoreManager (pure module)

Handles localStorage read/write for the high score. Fully decoupled from Phaser.

```javascript
const ScoreManager = {
  HIGH_SCORE_KEY: 'flappyKiro_highScore',

  getHighScore() {
    try {
      const stored = localStorage.getItem(this.HIGH_SCORE_KEY);
      return stored !== null ? parseInt(stored, 10) : 0;
    } catch (e) {
      return 0;
    }
  },

  saveHighScore(score) {
    try {
      localStorage.setItem(this.HIGH_SCORE_KEY, score.toString());
    } catch (e) {
      // Silently fail if localStorage unavailable
    }
  },

  updateHighScore(currentScore) {
    const highScore = this.getHighScore();
    if (currentScore > highScore) {
      this.saveHighScore(currentScore);
      return currentScore;
    }
    return highScore;
  }
};
```

### 6. PipeManager (logic helper)

Encapsulates pipe generation and gap positioning logic.

```javascript
const PipeManager = {
  GAP_SIZE: 150,
  MIN_GAP_Y: 100,
  MAX_GAP_Y: 500,
  PIPE_SPEED: -200,
  SPAWN_INTERVAL: 1500,

  calculateGapPosition(canvasHeight) {
    const min = this.MIN_GAP_Y;
    const max = canvasHeight - this.MIN_GAP_Y;
    return Phaser.Math.Between(min, max);
  },

  isPipeOffscreen(pipe) {
    return pipe.x + pipe.width < 0;
  }
};
```

## Interfaces

### Scene Transitions

| From | To | Trigger |
|------|----|---------|
| BootScene | PlayScene | All assets loaded |
| PlayScene (start overlay) | PlayScene (active) | Any flap input |
| PlayScene (active) | GameOverScene | Collision detected |
| GameOverScene | PlayScene | Any flap input |

### GameOverScene Init Data

```javascript
{
  score: number,    // Final score from the session
  highScore: number // Updated high score (post-save)
}
```

### Input Events

All input types map to a single `flap()` method:

```javascript
// Keyboard
this.input.keyboard.on('keydown-SPACE', () => this.flap());
this.input.keyboard.on('keydown-UP', () => this.flap());

// Mouse + Touch
this.input.on('pointerdown', () => this.flap());
```

## Data Models

### Game State

```javascript
{
  isPlaying: boolean,       // Whether active gameplay is running
  score: number,            // Current session score
  highScore: number,        // Best score from localStorage
  ghostyVelocity: number,  // Current y-velocity of Nailong
  pipes: PipePair[],        // Active pipe pairs on screen
  lastSpawnTime: number     // Timestamp of last pipe spawn
}
```

### PipePair

```javascript
{
  topPipe: Phaser.GameObjects.Rectangle,    // Top pipe sprite
  bottomPipe: Phaser.GameObjects.Rectangle, // Bottom pipe sprite
  gapY: number,                             // Center Y of the gap
  scored: boolean                           // Whether player passed this pair
}
```

### Physics Constants

```javascript
const PHYSICS = {
  GRAVITY: 800,          // Pixels/sec² downward
  FLAP_VELOCITY: -300,   // Pixels/sec upward on flap
  PIPE_SPEED: -200,      // Pixels/sec leftward
  SPAWN_INTERVAL: 1500,  // Milliseconds between pipe spawns
  GAP_SIZE: 150          // Pixels between top and bottom pipe
};
```

## Error Handling

| Scenario | Handling |
|----------|----------|
| localStorage unavailable | ScoreManager catches exceptions, defaults high score to 0 |
| Asset load failure | Phaser's built-in loader error handling; game will not proceed past BootScene |
| Audio play blocked by browser | Use Phaser's `unlock` audio context on first interaction |
| Invalid high score in storage | parseInt returns NaN → fallback to 0 |

## Rendering Approach

- **Nailong**: Sprite rendered from `assets/nailong.png` with arcade physics body
- **Pipes**: Phaser Rectangle GameObjects with a retro green fill color (#3cbf3c) and dark border
- **Background**: Solid color gradient or TileSprite for seamless scrolling
- **Score text**: Bitmap or web font with pixel-art styling (e.g., monospace, sharp rendering via `pixelArt: true`)
- **UI overlays**: Phaser Text objects centered on canvas for start/game-over screens

## Testing Strategy

- **Unit tests**: Example-based tests for asset loading (Requirement 1), start screen content (Requirement 2), specific input bindings (Requirement 3), game-over screen display (Requirement 9), and visual styling checks.
- **Property tests**: Cover physics invariants (gravity, flap, bounds), pipe generation logic (gap range, constant speed, cleanup), scoring logic (score = pipes passed), high score persistence (round-trip), collision detection, and state transitions.
- **Edge case tests**: Boundary collisions (top/bottom), localStorage unavailable, NaN high score values.
- **Manual verification**: Retro pixel-art styling, seamless background scrolling, audio playback timing.

Property tests use randomized inputs with 100+ iterations to cover the input space for pure logic functions (ScoreManager, PipeManager, physics calculations).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Screen transition on input

For any valid input type (spacebar, up-arrow, mouse click, touch tap) and any non-playing screen state (start screen or game-over screen), providing that input SHALL transition the game to active gameplay.

**Validates: Requirements 2.3, 9.6**

### Property 2: Flap triggers jump sound

For any flap event triggered during active gameplay, regardless of the input source that caused it, the game SHALL play the jump sound effect exactly once.

**Validates: Requirements 3.5**

### Property 3: Gravity monotonically increases downward velocity

For any frame of active gameplay where no flap input is applied, Nailong's downward velocity after the frame SHALL be greater than its downward velocity before the frame.

**Validates: Requirements 4.1**

### Property 4: Flap applies deterministic upward impulse

For any Nailong velocity state during active gameplay, applying a flap SHALL set Nailong's y-velocity to the fixed FLAP_VELOCITY value (negative / upward), regardless of the current velocity.

**Validates: Requirements 4.2**

### Property 5: Nailong position bounded within canvas

For any point in time during active gameplay, Nailong's y-position SHALL remain within the vertical bounds [0, canvas_height]. If the bounds are reached, a game-over event fires before the position exceeds them.

**Validates: Requirements 4.3, 6.2, 6.3**

### Property 6: Pipe gap position within playable range

For any generated Pipe_Pair, the vertical center of the gap SHALL fall within the range [MIN_GAP_Y, MAX_GAP_Y] where both bounds ensure the player has space to navigate above and below.

**Validates: Requirements 5.2**

### Property 7: Pipes scroll at constant speed

For any active Pipe_Pair during gameplay, its horizontal velocity SHALL equal the constant PIPE_SPEED value at all times.

**Validates: Requirements 5.3**

### Property 8: Off-screen pipes are removed

For any Pipe_Pair whose rightmost edge has passed beyond the left edge of the canvas (x + width < 0), that pipe SHALL be removed from the active pipes collection within the same frame.

**Validates: Requirements 5.4**

### Property 9: Pipe collision triggers game-over

For any Nailong position that overlaps the bounding box of any Pipe_Pair (top or bottom segment), the game SHALL transition to the game-over state.

**Validates: Requirements 6.1**

### Property 10: Score equals pipes passed

For any point during active gameplay, the current score SHALL equal the exact number of Pipe_Pairs whose gap Nailong has fully passed (pipe.x + pipe.width < nailong.x and not yet scored). The displayed score text SHALL always equal this internal score value.

**Validates: Requirements 7.1, 7.2**

### Property 11: High score persistence round-trip

For any current score that exceeds the stored high score, saving to localStorage and then reading back SHALL return that same score. For any current score that does not exceed the stored high score, the stored value SHALL remain unchanged.

**Validates: Requirements 8.1, 8.2, 8.3**

### Property 12: Game-over freezes all motion

For any game-over event, immediately after the event fires, Nailong's velocity SHALL be zero and all active Pipe_Pairs SHALL have zero horizontal velocity.

**Validates: Requirements 9.2**

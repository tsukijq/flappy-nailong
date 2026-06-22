# Audio-Visual Guide — Flappy Nailong

This steering file defines sound effect integration patterns, screen shake mechanics, and UI animation systems for cohesive game feel.

---

## Sound Effect Integration

### Audio Assets

| Key | File | Trigger | Volume |
|-----|------|---------|--------|
| `jump` | `assets/jump.wav` | Every flap during active gameplay | 0.6 |
| `game_over` | `assets/game_over.wav` | On game-over event (once) | 0.8 |
| `score` | (procedural or asset) | On pipe pass | 0.4 |
| `milestone` | (procedural or asset) | On milestone threshold | 0.7 |
| `near_miss` | (procedural or asset) | On close gap pass | 0.3 |

### Browser Audio Context Unlock

Browsers require user interaction before audio can play. Phaser handles this automatically, but be aware:

```javascript
// Phaser unlocks audio context on first user interaction (click/tap/key)
// No manual unlock needed — just ensure sounds are loaded before playing

// If audio fails silently, wrap in try/catch:
function safePlay(scene, key, config) {
  try {
    scene.sound.play(key, config || {});
  } catch (e) {
    // Audio blocked — fail silently, game continues
  }
}
```

### Sound Playback Patterns

```javascript
// Pattern 1: One-shot (flap, score)
// Play immediately, no overlap management needed for short SFX
this.sound.play('jump', { volume: 0.6 });

// Pattern 2: Exclusive (game_over)
// Stop all other sounds, play this one
this.sound.stopAll();
this.sound.play('game_over', { volume: 0.8 });

// Pattern 3: Debounced (near_miss)
// Prevent rapid re-triggering within a cooldown window
if (time - this.lastNearMissSound > 500) {
  this.sound.play('near_miss', { volume: 0.3 });
  this.lastNearMissSound = time;
}

// Pattern 4: Pitch-shifted (score streak)
// Increase pitch with consecutive scores for musical escalation
const pitchStep = Math.min(this.scoreStreak * 0.05, 0.3);
this.sound.play('score', { volume: 0.4, rate: 1.0 + pitchStep });
```

### Procedural Sound Generation (Web Audio API)

For simple SFX without asset files:

```javascript
/**
 * Generate a quick blip sound for scoring.
 * Uses Web Audio API oscillator — no asset file needed.
 */
function playScoreBlip(audioContext) {
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();

  osc.connect(gain);
  gain.connect(audioContext.destination);

  osc.type = 'square';
  osc.frequency.setValueAtTime(880, audioContext.currentTime);
  osc.frequency.exponentialRampToValueAtTime(1760, audioContext.currentTime + 0.05);

  gain.gain.setValueAtTime(0.3, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);

  osc.start(audioContext.currentTime);
  osc.stop(audioContext.currentTime + 0.1);
}

/**
 * Generate a descending tone for game-over.
 */
function playDeathTone(audioContext) {
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();

  osc.connect(gain);
  gain.connect(audioContext.destination);

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(440, audioContext.currentTime);
  osc.frequency.exponentialRampToValueAtTime(110, audioContext.currentTime + 0.4);

  gain.gain.setValueAtTime(0.4, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

  osc.start(audioContext.currentTime);
  osc.stop(audioContext.currentTime + 0.5);
}
```

### Audio Timing Rules

- **Flap sound**: Play immediately on input — zero delay for responsive feel.
- **Score sound**: Play on the frame the pipe is passed — synced to visual "+1" pop.
- **Game-over sound**: Play after a 50ms delay to let the visual freeze register first.
- **Milestone sound**: Play concurrently with the screen flash — audio and visual simultaneous.
- **Never queue sounds**: If a sound can't play immediately, skip it. Delayed audio feels broken.

### Volume Ducking

When game-over fires, duck all other audio:

```javascript
function duckAudio(scene) {
  // Reduce master volume briefly before death sound
  scene.sound.volume = 0.3;
  scene.time.delayedCall(100, () => {
    scene.sound.play('game_over', { volume: 0.8 });
  });
  // Restore after death sound completes
  scene.time.delayedCall(1500, () => {
    scene.sound.volume = 1.0;
  });
}
```

---

## Screen Shake Mechanics

### Shake Intensity Tiers

| Event | Intensity | Duration | Frequency |
|-------|-----------|----------|-----------|
| Pipe collision | 0.008 | 120ms | Once |
| Boundary hit (ceiling/ground) | 0.006 | 100ms | Once |
| Milestone (50+) | 0.004 | 80ms | Once per milestone |
| Near miss | 0.002 | 40ms | Debounced (500ms cooldown) |

### Implementation via Phaser Camera

```javascript
// Standard shake — intensity controls pixel displacement
scene.cameras.main.shake(duration, intensity);

// Example: collision shake
function shakeOnCollision(scene) {
  scene.cameras.main.shake(120, 0.008);
}

// Example: milestone shake (lighter)
function shakeOnMilestone(scene) {
  scene.cameras.main.shake(80, 0.004);
}
```

### Custom Shake with Decay

For more control than Phaser's built-in shake:

```javascript
class ScreenShake {
  constructor(camera) {
    this.camera = camera;
    this.intensity = 0;
    this.decay = 0;
    this.offsetX = 0;
    this.offsetY = 0;
  }

  /**
   * Trigger a shake with specific intensity and decay rate.
   * @param {number} intensity - Max pixel displacement
   * @param {number} decay - Multiplier per frame (0.9 = slow decay, 0.7 = fast)
   */
  trigger(intensity, decay) {
    this.intensity = intensity;
    this.decay = decay || 0.85;
  }

  /**
   * Call each frame in update(). Applies random offset to camera scroll.
   */
  update() {
    if (this.intensity < 0.5) {
      this.intensity = 0;
      this.camera.scrollX = 0;
      this.camera.scrollY = 0;
      return;
    }

    this.offsetX = (Math.random() * 2 - 1) * this.intensity;
    this.offsetY = (Math.random() * 2 - 1) * this.intensity;
    this.camera.scrollX = this.offsetX;
    this.camera.scrollY = this.offsetY;

    this.intensity *= this.decay;
  }

  /**
   * Immediately stop all shake and reset camera.
   */
  stop() {
    this.intensity = 0;
    this.camera.scrollX = 0;
    this.camera.scrollY = 0;
  }
}

// Usage in PlayScene:
// this.screenShake = new ScreenShake(this.cameras.main);
// In update(): this.screenShake.update();
// On collision: this.screenShake.trigger(6, 0.8);
```

### Shake Design Rules

- **Never shake during normal gameplay** — only on events (collision, milestone).
- **Keep duration under 150ms** — longer shakes cause motion sickness.
- **Intensity should match severity** — collision > milestone > near-miss.
- **Decay must be fast** — shake should feel like an impact, not an earthquake.
- **Combine with other feedback** — shake alone is insufficient; pair with flash/sound.
- **Optional: let users disable shake** — some players are sensitive to screen movement.

---

## UI Animation Patterns

### Score Display Animations

```javascript
// Score text entrance (on gameplay start)
function showScore(scene) {
  scene.scoreText.setScale(0);
  scene.scoreTextShadow.setScale(0);
  scene.scoreText.setVisible(true);
  scene.scoreTextShadow.setVisible(true);

  scene.tweens.add({
    targets: [scene.scoreText, scene.scoreTextShadow],
    scaleX: 1,
    scaleY: 1,
    duration: 200,
    ease: 'Back.easeOut'
  });
}

// Score increment pulse
function pulseScore(scene) {
  scene.tweens.add({
    targets: [scene.scoreText, scene.scoreTextShadow],
    scaleX: 1.3,
    scaleY: 1.3,
    duration: 60,
    yoyo: true,
    ease: 'Power1'
  });
}

// Score color flash on milestone
function flashScoreColor(scene, color, duration) {
  const originalColor = scene.scoreText.style.color;
  scene.scoreText.setColor(color);
  scene.time.delayedCall(duration || 300, () => {
    scene.scoreText.setColor(originalColor);
  });
}
```

### Start Screen UI

```javascript
// Title bounce-in from top
function animateTitle(scene) {
  scene.titleText.setY(-50);
  scene.titleText.setAlpha(0);
  scene.tweens.add({
    targets: scene.titleText,
    y: 180,
    alpha: 1,
    duration: 400,
    ease: 'Bounce.easeOut'
  });
}

// Instruction text pulse (attention-grabbing)
function pulseInstructions(scene) {
  scene.tweens.add({
    targets: scene.instructionText,
    alpha: 0.4,
    duration: 800,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut'
  });
}

// Start screen → gameplay transition
function transitionToGameplay(scene) {
  // Fade out title + instructions simultaneously
  scene.tweens.add({
    targets: [scene.titleText, scene.instructionText],
    alpha: 0,
    y: '-=20', // Slide up slightly
    duration: 150,
    ease: 'Power1',
    onComplete: () => {
      scene.titleText.setVisible(false);
      scene.instructionText.setVisible(false);
    }
  });
}
```

### Game-Over UI Sequence

Staggered reveal with distinct timings per element:

```javascript
const GAME_OVER_TIMING = {
  bgFade: { delay: 0, duration: 200 },
  title: { delay: 100, duration: 300, ease: 'Back.easeOut' },
  score: { delay: 300, duration: 200, ease: 'Power2' },
  highScore: { delay: 450, duration: 200, ease: 'Power2' },
  newBadge: { delay: 550, duration: 150, ease: 'Elastic.easeOut' },
  restartHint: { delay: 700, duration: 300, ease: 'Sine.easeIn' }
};

// Each element animates independently with its own delay
// This creates a cascading "card reveal" effect
```

### Button / Interactive Element Patterns

```javascript
// Hover scale (for clickable text)
function makeInteractive(scene, textObj, callback) {
  textObj.setInteractive({ useHandCursor: true });

  textObj.on('pointerover', () => {
    scene.tweens.add({
      targets: textObj,
      scaleX: 1.1,
      scaleY: 1.1,
      duration: 100,
      ease: 'Power1'
    });
  });

  textObj.on('pointerout', () => {
    scene.tweens.add({
      targets: textObj,
      scaleX: 1.0,
      scaleY: 1.0,
      duration: 100,
      ease: 'Power1'
    });
  });

  textObj.on('pointerdown', () => {
    // Press feedback: brief scale-down
    scene.tweens.add({
      targets: textObj,
      scaleX: 0.9,
      scaleY: 0.9,
      duration: 50,
      yoyo: true,
      ease: 'Power1',
      onComplete: callback
    });
  });
}
```

### Floating / Pulsing Patterns

For elements that need continuous attention:

```javascript
// Gentle float (for idle Nailong, instruction text)
function addFloat(scene, target, amplitude, period) {
  scene.tweens.add({
    targets: target,
    y: target.y - (amplitude || 4),
    duration: (period || 1200) / 2,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut'
  });
}

// Attention pulse (for "tap to start" text)
function addPulse(scene, target, minAlpha, period) {
  scene.tweens.add({
    targets: target,
    alpha: minAlpha || 0.4,
    duration: (period || 1600) / 2,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut'
  });
}

// Rotation wobble (for badges, icons)
function addWobble(scene, target, angle, period) {
  scene.tweens.add({
    targets: target,
    angle: angle || 3,
    duration: (period || 800) / 2,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut'
  });
}
```

---

## Audio-Visual Sync Patterns

### Event-Driven Coupling

Every game event should trigger both audio and visual feedback simultaneously:

```javascript
const EVENT_FEEDBACK = {
  flap: {
    audio: () => scene.sound.play('jump', { volume: 0.6 }),
    visual: () => { /* rotation kick tween */ }
  },
  score: {
    audio: () => scene.sound.play('score', { volume: 0.4 }),
    visual: () => { pulseScore(scene); spawnScorePop(scene, x, y); }
  },
  collision: {
    audio: () => duckAudio(scene),
    visual: () => { shakeOnCollision(scene); deathBurst(scene, x, y); }
  },
  milestone: {
    audio: () => scene.sound.play('milestone', { volume: 0.7 }),
    visual: () => { triggerMilestone(scene, milestone); shakeOnMilestone(scene); }
  },
  nearMiss: {
    audio: () => scene.sound.play('near_miss', { volume: 0.3 }),
    visual: () => nearMissFeedback(scene)
  }
};

// Dispatch function
function triggerEvent(eventName) {
  const fb = EVENT_FEEDBACK[eventName];
  if (fb) {
    fb.audio();
    fb.visual();
  }
}
```

### Timing Alignment

| Event | Audio Timing | Visual Timing | Sync Rule |
|-------|-------------|---------------|-----------|
| Flap | Immediate (0ms) | Immediate (0ms) | Simultaneous |
| Score | Immediate (0ms) | Immediate (0ms) | Simultaneous |
| Collision | +50ms delay | Immediate (0ms) | Visual first, audio confirms |
| Milestone | Immediate (0ms) | Immediate (0ms) | Simultaneous |
| Game Over | +100ms delay | Immediate (freeze) | Visual sets up, audio punctuates |

### Responsive Feel Checklist

- [ ] Input → audio response under 16ms (same frame)
- [ ] Input → visual response under 16ms (same frame)
- [ ] No audio plays without visual accompaniment
- [ ] No visual feedback fires without audio (unless audio is disabled)
- [ ] Shake never triggers without accompanying sound
- [ ] Score pulse synced with score pop particle spawn
- [ ] Death animation starts before game-over sound (visual leads)

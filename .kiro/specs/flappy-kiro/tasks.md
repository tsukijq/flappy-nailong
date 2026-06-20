# Implementation Plan: Flappy Kiro

## Overview

Build a retro Flappy Bird-style browser game using Phaser 3 (CDN), with a simple HTML + JS structure, three Phaser scenes, pure-logic modules for scoring and pipe management, and property-based tests for correctness validation. Incorporates rich visual design: Nailong character animations (idle bob, flap rotation, falling tilt, death spin), textured pipes with caps and 3D bevel highlights, and a 3-layer parallax background system.

## Tasks

- [ ] 1. Set up project structure and entry point
  - [ ] 1.1 Create `index.html` with Phaser 3 CDN and game script
    - Create HTML file that loads Phaser 3 from CDN
    - Include a `<script>` tag referencing `game.js`
    - Set viewport meta for mobile responsiveness
    - _Requirements: 1.1_

  - [ ] 1.2 Create `game.js` with Phaser game config and physics constants
    - Define PHYSICS constants object (GRAVITY, FLAP_VELOCITY, PIPE_SPEED, SPAWN_INTERVAL, GAP_SIZE)
    - Configure Phaser.Game with arcade physics, pixelArt mode, FIT scale mode
    - Register scene list: BootScene, PlayScene, GameOverScene
    - _Requirements: 1.1, 4.1_

- [ ] 2. Implement ScoreManager module
  - [ ] 2.1 Create `scoreManager.js` with localStorage read/write logic
    - Implement `getHighScore()` with try/catch and NaN fallback to 0
    - Implement `saveHighScore(score)` with try/catch for unavailable localStorage
    - Implement `updateHighScore(currentScore)` that conditionally saves
    - _Requirements: 8.1, 8.2, 8.3_

  - [ ]* 2.2 Write property test for high score persistence round-trip
    - **Property 11: High score persistence round-trip**
    - **Validates: Requirements 8.1, 8.2, 8.3**

- [ ] 3. Implement PipeManager module
  - [ ] 3.1 Create `pipeManager.js` with pipe generation logic
    - Implement `calculateGapPosition(canvasHeight)` returning random Y within [MIN_GAP_Y, MAX_GAP_Y]
    - Implement `isPipeOffscreen(pipe)` returning true when pipe.x + pipe.width < 0
    - Define GAP_SIZE, MIN_GAP_Y, MAX_GAP_Y, PIPE_SPEED, SPAWN_INTERVAL constants
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

  - [ ]* 3.2 Write property test for pipe gap position within playable range
    - **Property 6: Pipe gap position within playable range**
    - **Validates: Requirements 5.2**

  - [ ]* 3.3 Write property test for off-screen pipe detection
    - **Property 8: Off-screen pipes are removed**
    - **Validates: Requirements 5.4**

- [ ] 4. Implement BootScene with procedural texture generation
  - [ ] 4.1 Create `bootScene.js` with asset preloading
    - Load `assets/nailong.png` as 'nailong' image
    - Load `assets/jump.wav` as 'jump' audio
    - Load `assets/game_over.wav` as 'game_over' audio
    - _Requirements: 1.2, 1.3, 1.4_

  - [ ] 4.2 Generate procedural background textures in BootScene
    - Implement `generateCityTexture()`: draw blocky retro building silhouettes in `#0f3460` on an 800×600 canvas, call `generateTexture('city-silhouette', 800, 600)`
    - Implement `generateGroundTexture()`: draw grass strip (`#2d6b2d`, 8px) + dirt body (`#8b5e3c`, 52px) on 400×60 canvas, call `generateTexture('ground-texture', 400, 60)`
    - Transition to PlayScene in `create()` after textures are cached
    - _Requirements: 1.5, 10.1, 10.2_

- [ ] 5. Implement PlayScene - Start Screen, Parallax Background, and Core Setup
  - [ ] 5.1 Create `playScene.js` with 3-layer parallax background
    - Render sky gradient via Graphics: `fillGradientStyle(0x1a1a2e, 0x1a1a2e, 0x16213e, 0x16213e)` filling 400×600, depth 0
    - Create city silhouette TileSprite from 'city-silhouette' texture, width 800, alpha 0.7, depth 1, scrolling at 0.5× pipe speed
    - Create ground TileSprite from 'ground-texture' at y=540, height 60, depth 2, scrolling at 1.0× pipe speed
    - Implement `scrollBackground(delta)` to update tilePositionX for city and ground layers each frame
    - _Requirements: 10.1, 10.2_

  - [ ] 5.2 Implement start screen overlay with Nailong idle animation
    - Display "Flappy Kiro" title text centered on canvas
    - Display instruction text for spacebar/up-arrow/click/tap
    - Set `isPlaying = false` as initial state
    - Add Nailong sprite centered on screen with idle bob tween: sine-wave Y oscillation, amplitude 4px, period 1200ms (600ms duration, yoyo, repeat -1)
    - _Requirements: 2.1, 2.2_

  - [ ] 5.3 Implement input handling and flap mechanics
    - Bind spacebar, up-arrow, pointerdown to `flap()` method
    - On start screen: first input transitions to active gameplay (hides overlay, stops idle tween, enables physics)
    - On active gameplay: flap sets Nailong y-velocity to FLAP_VELOCITY
    - Play 'jump' sound on each flap during active gameplay
    - _Requirements: 2.3, 3.1, 3.2, 3.3, 3.4, 3.5_

  - [ ]* 5.4 Write property test for flap applying deterministic upward impulse
    - **Property 4: Flap applies deterministic upward impulse**
    - **Validates: Requirements 4.2**

- [ ] 6. Implement PlayScene - Nailong Physics, Animations, and Boundaries
  - [ ] 6.1 Implement Nailong sprite with arcade physics body and circular hitbox
    - Create Nailong sprite from 'nailong' image with arcade physics
    - Set circular hitbox: radius = 60% of half-width, centered via offset
    - Apply gravity via Phaser arcade physics config
    - Set world bounds (0, 0, 400, 540) and enable collideWorldBounds with onWorldBounds event
    - On worldbounds event, trigger game-over (covers both ceiling and ground)
    - Implement `checkBoundaryCollision()` as update-loop safety net
    - _Requirements: 4.1, 4.2, 4.3, 6.2, 6.3, 6.4, 6.5_

  - [ ] 6.2 Implement Nailong flap rotation kick and falling tilt animations
    - On flap: add tween rotating Nailong to -15° over 80ms (Power1 ease), then ease back to 0° over 200ms
    - In `update()`: calculate `fallRatio = Clamp(body.velocity.y / 500, 0, 1)` and set `nailong.angle = Linear(0, 45, fallRatio)` (only when no flap tween is active)
    - Use double-lerp (target angle + smooth follow at 0.1 factor) to prevent jitter
    - _Requirements: 4.1, 4.2_

  - [ ]* 6.3 Implement optional nailong trail effect
    - Create a pool of 5 trail sprites using the 'nailong' texture
    - Every 80ms during active gameplay, spawn a trail sprite at Nailong's position
    - Each trail sprite fades from alpha 0.4 to 0 over 300ms, then returns to pool
    - _Requirements: 10.1_

  - [ ]* 6.4 Write property test for gravity monotonically increasing downward velocity
    - **Property 3: Gravity monotonically increases downward velocity**
    - **Validates: Requirements 4.1**

  - [ ]* 6.5 Write property test for Nailong position bounded within canvas
    - **Property 5: Nailong position bounded within canvas**
    - **Validates: Requirements 4.3, 6.2, 6.3**

- [ ] 7. Checkpoint - Core mechanics verification
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. Implement PlayScene - Pipe Spawning, Textures, and Scrolling
  - [ ] 8.1 Implement pipe rendering with textured Graphics (body + cap + highlight)
    - Create a `renderPipe(graphics, x, yStart, yEnd, capAtBottom)` helper function
    - Render pipe body: 52px wide, fill `#3cbf3c`, stroke `#1a6b1a` (3px border)
    - Render pipe cap: 60px wide × 20px tall at the gap-facing end, fill `#4de64d`, stroke `#1a6b1a`
    - Render highlight strip: 4px wide at 25% from left edge, fill `#6fff6f` for faux 3D bevel
    - _Requirements: 5.5_

  - [ ] 8.2 Implement pipe spawning and scrolling in PlayScene
    - Spawn Pipe_Pairs at SPAWN_INTERVAL from right edge using PipeManager
    - Use Graphics objects for each pipe, rendered via `renderPipe()` helper
    - Set pipe horizontal velocity to PIPE_SPEED
    - On spawn, apply subtle scale-in tween (scaleX 0.8 → 1.0 over 150ms)
    - Remove off-screen pipes using PipeManager.isPipeOffscreen() and destroy Graphics
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

  - [ ]* 8.3 Write property test for pipes scrolling at constant speed
    - **Property 7: Pipes scroll at constant speed**
    - **Validates: Requirements 5.3**

- [ ] 9. Implement Collision Detection and Scoring
  - [ ] 9.1 Implement collision detection between Nailong and pipes
    - Add Phaser arcade `overlap()` between Nailong (circular body) and pipe group (rectangular bodies)
    - Pipe physics bodies use setSize(52, pipeHeight) — cap overhang excluded from collision
    - Circle-vs-AABB detection handled automatically by Phaser with `setCircle()` configured
    - On overlap callback, trigger game-over event immediately
    - _Requirements: 6.1, 6.4, 6.5_

  - [ ]* 9.2 Write property test for pipe collision triggering game-over
    - **Property 9: Pipe collision triggers game-over**
    - **Validates: Requirements 6.1**

  - [ ] 9.3 Implement scoring logic
    - Track which Pipe_Pairs have been passed (pipe.x + pipe.width < nailong.x - nailong.body.radius)
    - Increment score when passing a pipe for the first time
    - Display score on screen with retro pixel-art font style (white `#ffffff` with 2px black shadow)
    - _Requirements: 7.1, 7.2, 7.3_

  - [ ]* 9.4 Write property test for score equals pipes passed
    - **Property 10: Score equals pipes passed**
    - **Validates: Requirements 7.1, 7.2**

- [ ] 10. Implement GameOverScene with Death Animation
  - [ ] 10.1 Create `gameOverScene.js` with Nailong death animation and results display
    - Receive score and highScore via scene init data
    - On game-over trigger: play death animation on Nailong (rotate 360° over 600ms + fade alpha to 0.3)
    - After death animation completes, transition to GameOverScene
    - Play 'game_over' sound on scene create
    - Display final score and high score text
    - Freeze Nailong velocity and pipe movement before transition
    - Bind flap inputs to restart (scene.start PlayScene)
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_

  - [ ]* 10.2 Write property test for game-over freezing all motion
    - **Property 12: Game-over freezes all motion**
    - **Validates: Requirements 9.2**

- [ ] 11. Implement Game-Over Transition and High Score Integration
  - [ ] 11.1 Wire game-over flow with ScoreManager
    - On collision/boundary game-over: stop physics, call ScoreManager.updateHighScore()
    - Pass score and highScore to GameOverScene via scene.start data
    - Load high score from ScoreManager on PlayScene create
    - _Requirements: 8.1, 8.2, 9.2, 9.3_

  - [ ]* 11.2 Write property test for screen transition on input
    - **Property 1: Screen transition on input**
    - **Validates: Requirements 2.3, 9.6**

  - [ ]* 11.3 Write property test for flap triggering jump sound
    - **Property 2: Flap triggers jump sound**
    - **Validates: Requirements 3.5**

- [ ] 12. Final checkpoint - Full integration verification
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- All code is plain JavaScript (no build tools) loaded via script tags in index.html
- Property-based tests should use a lightweight PBT library (e.g., fast-check via CDN or local copy)
- Visual design follows `.kiro/steering/visual-design.md`: retro green pipe palette with 3D bevel, 3-layer parallax background, and Nailong animation states (idle bob, flap rotation, falling tilt, death spin+fade)
- All procedural textures (city silhouette, ground) are generated once in BootScene and cached via `generateTexture()` for performance
- Nailong trail effect (task 6.3) is optional visual polish — uses object pooling to avoid GC pressure

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1", "3.1"] },
    { "id": 1, "tasks": ["1.2", "2.2", "3.2", "3.3"] },
    { "id": 2, "tasks": ["4.1", "4.2"] },
    { "id": 3, "tasks": ["5.1", "5.2"] },
    { "id": 4, "tasks": ["5.3", "5.4", "6.1"] },
    { "id": 5, "tasks": ["6.2", "6.3", "6.4", "6.5"] },
    { "id": 6, "tasks": ["8.1"] },
    { "id": 7, "tasks": ["8.2", "8.3"] },
    { "id": 8, "tasks": ["9.1", "9.3"] },
    { "id": 9, "tasks": ["9.2", "9.4", "10.1"] },
    { "id": 10, "tasks": ["10.2", "11.1"] },
    { "id": 11, "tasks": ["11.2", "11.3"] }
  ]
}
```

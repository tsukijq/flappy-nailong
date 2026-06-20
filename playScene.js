class PlayScene extends Phaser.Scene {
  constructor() {
    super('PlayScene');
  }

  create() {
    this.isPlaying = false;
    this.score = 0;
    this.highScore = ScoreManager.getHighScore();
    this.setupBackground();
    this.setupNailong();
    this.setupPipes();
    this.setupInput();
    this.setupUI();
    this.showStartScreen();
  }

  update(time, delta) {
    if (!this.isPlaying) return;
    this.scrollBackground(delta);

    // Pipe spawning and cleanup
    this.spawnPipes(time);
    this.cleanOffscreenPipes();

    // Cap terminal velocity
    if (this.nailong.body.velocity.y > 500) {
      this.nailong.body.velocity.y = 500;
    }

    // --- Task 6.2: Falling tilt (only when flap tween is NOT active) ---
    if (!this.flapTweenActive) {
      const velocityY = this.nailong.body.velocity.y;
      const fallRatio = Phaser.Math.Clamp(velocityY / 500, 0, 1);
      const targetAngle = Phaser.Math.Linear(0, 45, fallRatio);
      this.nailong.angle = Phaser.Math.Linear(this.nailong.angle, targetAngle, 0.1);
    }

    // --- Task 6.3: Trail effect ---
    if (time - this.lastTrailTime > 80) {
      this.lastTrailTime = time;
      const trail = this.trailSprites[this.trailIndex];
      this.tweens.killTweensOf(trail);
      trail.setPosition(this.nailong.x, this.nailong.y);
      trail.setAlpha(0.4);
      trail.setAngle(this.nailong.angle);
      this.tweens.add({
        targets: trail,
        alpha: 0,
        duration: 300
      });
      this.trailIndex = (this.trailIndex + 1) % 5;
    }

    // Task 9.3: Check scoring each frame
    this.checkScore();

    // Safety net boundary check
    this.checkBoundaryCollision();
  }

  // --- Task 5.1: 3-layer parallax background ---

  setupBackground() {
    // Sky gradient (far layer, depth 0) — drawn once as a static Graphics
    const sky = this.add.graphics();
    sky.fillGradientStyle(0x1a1a2e, 0x1a1a2e, 0x16213e, 0x16213e, 1);
    sky.fillRect(0, 0, 400, 600);
    sky.setDepth(0);

    // Clouds — semi-transparent, at varying depths and speeds
    this.clouds = [];
    const cloudConfigs = [
      { y: 60, w: 80, h: 24, alpha: 0.15, speed: 12 },
      { y: 130, w: 60, h: 18, alpha: 0.2, speed: 18 },
      { y: 90, w: 100, h: 28, alpha: 0.12, speed: 10 },
      { y: 200, w: 70, h: 20, alpha: 0.25, speed: 25 },
      { y: 160, w: 50, h: 16, alpha: 0.18, speed: 22 },
      { y: 250, w: 90, h: 22, alpha: 0.1, speed: 8 },
    ];
    for (const cfg of cloudConfigs) {
      const cloud = this.add.graphics();
      cloud.fillStyle(0xffffff);
      cloud.fillEllipse(cfg.w * 0.5, cfg.h * 0.5, cfg.w, cfg.h);
      cloud.fillEllipse(cfg.w * 0.3, cfg.h * 0.4, cfg.w * 0.6, cfg.h * 0.8);
      cloud.fillEllipse(cfg.w * 0.7, cfg.h * 0.45, cfg.w * 0.5, cfg.h * 0.7);
      cloud.setAlpha(cfg.alpha);
      cloud.setDepth(0.5);
      cloud.x = Math.random() * 500;
      cloud.y = cfg.y;
      this.clouds.push({ gfx: cloud, speed: cfg.speed, width: cfg.w });
    }

    // City silhouette (mid layer, depth 1) — use cached texture from BootScene
    this.cityLayer = this.add.tileSprite(0, 0, 800, 600, 'city-silhouette');
    this.cityLayer.setOrigin(0, 0);
    this.cityLayer.setAlpha(0.7);
    this.cityLayer.setDepth(1);

    // Ground strip (near layer, depth 2) — use cached texture from BootScene
    this.groundLayer = this.add.tileSprite(0, 540, 400, 60, 'ground-texture');
    this.groundLayer.setOrigin(0, 0);
    this.groundLayer.setDepth(2);
  }

  scrollBackground(delta) {
    const dt = delta / 1000;
    // Scroll clouds at their individual speeds
    for (const cloud of this.clouds) {
      cloud.gfx.x -= cloud.speed * dt;
      // Wrap around when fully off-screen left
      if (cloud.gfx.x < -cloud.width) {
        cloud.gfx.x = 400 + Math.random() * 100;
      }
    }
    // Scroll TileSprites for seamless parallax
    this.cityLayer.tilePositionX += Math.abs(PHYSICS.PIPE_SPEED) * 0.5 * dt;
    this.groundLayer.tilePositionX += Math.abs(PHYSICS.PIPE_SPEED) * dt;
  }

  // --- Task 6.1: Nailong sprite with arcade physics body and circular hitbox ---

  setupNailong() {
    // Create Nailong as a physics sprite
    this.nailong = this.physics.add.sprite(200, 300, 'nailong');
    this.nailong.setDepth(5);

    // Set circular hitbox: radius = 60% of half-width, centered via offset
    const spriteWidth = this.nailong.width;
    const radius = Math.floor(spriteWidth * 0.3); // 60% of half-width
    const offset = (spriteWidth - radius * 2) / 2;
    this.nailong.body.setCircle(radius, offset, offset);

    // Initially disable gravity (enable when gameplay starts)
    this.nailong.body.allowGravity = false;

    // Set world bounds (0, 0, 400, 540) — ceiling at 0, floor at 540 (ground top)
    this.physics.world.setBounds(0, 0, 400, 540);
    this.nailong.setCollideWorldBounds(true);
    this.nailong.body.onWorldBounds = true;

    // On worldbounds event, trigger game-over (covers both ceiling and ground)
    this.physics.world.on('worldbounds', (body, up, down, left, right) => {
      if (body.gameObject === this.nailong) {
        this.gameOver();
      }
    });

    // --- Task 6.2: Rotation animation state ---
    this.flapTweenActive = false;
    this.currentRotationTween = null;

    // --- Task 6.3: Trail sprite pool ---
    this.trailSprites = [];
    for (let i = 0; i < 5; i++) {
      const trail = this.add.sprite(0, 0, 'nailong');
      trail.setAlpha(0);
      trail.setDepth(4);
      this.trailSprites.push(trail);
    }
    this.trailIndex = 0;
    this.lastTrailTime = 0;
  }

  /**
   * Safety net boundary check called each frame during active gameplay.
   * Catches any edge case where the worldbounds event might not fire.
   */
  checkBoundaryCollision() {
    const centerY = this.nailong.body.center.y;
    const radius = this.nailong.body.radius;

    if (centerY + radius >= 540 || centerY - radius <= 0) {
      this.gameOver();
    }
  }

  /**
   * Game-over: freeze motion, play death animation, then transition to GameOverScene.
   */
  gameOver() {
    if (!this.isPlaying) return;
    this.isPlaying = false;

    // Freeze Nailong
    this.nailong.body.velocity.y = 0;
    this.nailong.body.allowGravity = false;

    // Freeze all pipe movement
    this.pipes.forEach(pipe => {
      pipe.topBody.body.velocity.x = 0;
      pipe.bottomBody.body.velocity.x = 0;
    });

    // Update high score
    const highScore = ScoreManager.updateHighScore(this.score);

    // Death animation: rotate 360° + fade to 0.3 over 600ms
    this.tweens.add({
      targets: this.nailong,
      angle: 360,
      alpha: 0.3,
      duration: 600,
      ease: 'Power1',
      onComplete: () => {
        this.scene.start('GameOverScene', {
          score: this.score,
          highScore: highScore
        });
      }
    });
  }

  // --- Task 5.2: Start screen overlay with Nailong idle animation ---

  showStartScreen() {
    // Title text
    this.titleText = this.add.text(200, 180, 'Flappy Kiro', {
      fontFamily: 'monospace',
      fontSize: '32px',
      fontStyle: 'bold',
      color: '#ffffff'
    });
    this.titleText.setOrigin(0.5);
    this.titleText.setDepth(10);

    // Instruction text
    this.instructionText = this.add.text(200, 420, 'Press SPACE, UP, Click, or Tap to start', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#ffffff'
    });
    this.instructionText.setOrigin(0.5);
    this.instructionText.setDepth(10);

    // Nailong idle bob tween
    this.idleTween = this.tweens.add({
      targets: this.nailong,
      y: this.nailong.y - 4,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  }

  // --- Task 5.3: Input handling and flap mechanics ---

  setupInput() {
    this.input.keyboard.on('keydown-SPACE', () => this.flap());
    this.input.keyboard.on('keydown-UP', () => this.flap());
    this.input.on('pointerdown', () => this.flap());
  }

  /**
   * Flap handler — transitions from start screen or applies upward impulse during gameplay.
   */
  flap() {
    if (!this.isPlaying) {
      this.startGameplay();
      return;
    }
    // Active gameplay: apply flap velocity and play jump sound
    this.nailong.body.velocity.y = PHYSICS.FLAP_VELOCITY;
    this.sound.play('jump');

    // --- Task 6.2: Rotation kick animation ---
    this.flapTweenActive = true;

    // Kill any existing rotation tween
    if (this.currentRotationTween) {
      this.currentRotationTween.stop();
    }

    // Upward kick to -15°
    this.currentRotationTween = this.tweens.add({
      targets: this.nailong,
      angle: -15,
      duration: 80,
      ease: 'Power1',
      onComplete: () => {
        // Ease back to 0°, then release to falling interpolation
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

  /**
   * Transition from start screen to active gameplay.
   * Hides overlay, stops idle tween, enables physics, and applies first flap.
   */
  startGameplay() {
    this.isPlaying = true;

    // Stop idle bob and reset position
    this.idleTween.stop();
    this.nailong.y = 300;

    // Hide start screen overlay
    this.titleText.setVisible(false);
    this.instructionText.setVisible(false);

    // Enable gravity on the physics body
    this.nailong.body.allowGravity = true;

    // Set lastSpawnTime to now so first pipe spawns after SPAWN_INTERVAL
    this.lastSpawnTime = this.time.now;

    // Show score display
    this.scoreText.setVisible(true);
    this.scoreTextShadow.setVisible(true);

    // Apply first flap
    this.nailong.body.velocity.y = PHYSICS.FLAP_VELOCITY;
    this.sound.play('jump');
  }

  // --- Task 8.1: Pipe rendering uses standalone renderPipe() from pipeRenderer.js ---

  // --- Task 8.2: Pipe spawning and scrolling ---

  setupPipes() {
    this.pipeGroup = this.physics.add.group();
    this.pipes = [];
    this.lastSpawnTime = Number.MAX_SAFE_INTEGER;

    // Collision detection between Nailong and pipe group (overlap, not collider,
    // to avoid physical separation forces — game-over triggers immediately)
    this.physics.add.overlap(
      this.nailong,
      this.pipeGroup,
      this.gameOver,
      null,
      this
    );
  }

  /**
   * Check if it's time to spawn a new pipe pair based on elapsed time.
   */
  spawnPipes(time) {
    if (time - this.lastSpawnTime > PipeManager.SPAWN_INTERVAL) {
      this.spawnPipePair(time);
    }
  }

  /**
   * Spawn a pipe pair at the right edge with physics bodies and graphics rendering.
   * Uses PipeManager.calculateGapPosition() for randomized gap placement and
   * renderPipe() from pipeRenderer.js for retro pixel-art visuals.
   */
  spawnPipePair(time) {
    const PIPE_WIDTH = 52;
    const pipeX = 420; // Spawn off-screen right (canvas width + buffer)
    const gapY = PipeManager.calculateGapPosition(540); // Use ground Y as effective height
    const gapSize = PHYSICS.GAP_SIZE;
    const gapTop = gapY - gapSize / 2;
    const gapBottom = gapY + gapSize / 2;

    // Create Graphics objects for visual rendering
    const topPipeGfx = this.add.graphics();
    const bottomPipeGfx = this.add.graphics();

    // Render top pipe: from y=0 down to gapTop (cap at bottom, facing gap)
    renderPipe(topPipeGfx, 0, 0, gapTop, true);
    // Render bottom pipe: from y=0 down to (540 - gapBottom) height (cap at top, facing gap)
    renderPipe(bottomPipeGfx, 0, 0, 540 - gapBottom, false);

    // Position graphics objects
    topPipeGfx.setPosition(pipeX, 0);
    bottomPipeGfx.setPosition(pipeX, gapBottom);
    topPipeGfx.setDepth(3);
    bottomPipeGfx.setDepth(3);

    // Create invisible physics bodies for collision detection
    const topBody = this.physics.add.sprite(pipeX + PIPE_WIDTH / 2, gapTop / 2, 'pipe-body');
    topBody.setVisible(false);
    topBody.body.setSize(PIPE_WIDTH, gapTop);
    topBody.body.allowGravity = false;
    topBody.body.velocity.x = PHYSICS.PIPE_SPEED;
    topBody.body.immovable = true;

    const bottomBody = this.physics.add.sprite(pipeX + PIPE_WIDTH / 2, gapBottom + (540 - gapBottom) / 2, 'pipe-body');
    bottomBody.setVisible(false);
    bottomBody.body.setSize(PIPE_WIDTH, 540 - gapBottom);
    bottomBody.body.allowGravity = false;
    bottomBody.body.velocity.x = PHYSICS.PIPE_SPEED;
    bottomBody.body.immovable = true;

    this.pipeGroup.add(topBody);
    this.pipeGroup.add(bottomBody);

    // Scale-in tween for visual polish (scaleX 0.8 → 1.0 over 150ms)
    topPipeGfx.scaleX = 0.8;
    bottomPipeGfx.scaleX = 0.8;
    this.tweens.add({
      targets: [topPipeGfx, bottomPipeGfx],
      scaleX: 1.0,
      duration: 150,
      ease: 'Back.easeOut'
    });

    // Track the pipe pair for scoring and cleanup
    this.pipes.push({
      topGfx: topPipeGfx,
      bottomGfx: bottomPipeGfx,
      topBody: topBody,
      bottomBody: bottomBody,
      x: pipeX,
      width: PIPE_WIDTH,
      scored: false
    });

    this.lastSpawnTime = time;
  }

  /**
   * Update pipe graphics positions to follow their physics bodies,
   * and remove pipes that have scrolled off-screen.
   */
  cleanOffscreenPipes() {
    for (let i = this.pipes.length - 1; i >= 0; i--) {
      const pipe = this.pipes[i];

      // Sync graphics position to match physics body x
      pipe.topGfx.x = pipe.topBody.x - pipe.width / 2;
      pipe.bottomGfx.x = pipe.bottomBody.x - pipe.width / 2;
      pipe.x = pipe.topBody.x - pipe.width / 2;

      // Check if off-screen and destroy (kill tweens first to avoid errors)
      if (PipeManager.isPipeOffscreen(pipe)) {
        this.tweens.killTweensOf(pipe.topGfx);
        this.tweens.killTweensOf(pipe.bottomGfx);
        pipe.topGfx.destroy();
        pipe.bottomGfx.destroy();
        pipe.topBody.destroy();
        pipe.bottomBody.destroy();
        this.pipes.splice(i, 1);
      }
    }
  }

  setupUI() {
    // Task 9.3: Score display with retro pixel-art style (shadow + white text)
    this.scoreTextShadow = this.add.text(202, 32, '0', {
      fontFamily: 'monospace',
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#000000'
    });
    this.scoreTextShadow.setOrigin(0.5);
    this.scoreTextShadow.setDepth(11);

    this.scoreText = this.add.text(200, 30, '0', {
      fontFamily: 'monospace',
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#ffffff'
    });
    this.scoreText.setOrigin(0.5);
    this.scoreText.setDepth(12);

    // Initially hidden (show when playing)
    this.scoreText.setVisible(false);
    this.scoreTextShadow.setVisible(false);
  }

  /**
   * Task 9.3: Check if Nailong has passed any pipe pairs and increment score.
   * Uses leftmost edge of Nailong's hitbox vs rightmost edge of pipe body.
   */
  checkScore() {
    const nailongLeftEdge = this.nailong.x - this.nailong.body.radius;

    for (const pipe of this.pipes) {
      if (pipe.scored) continue;

      const pipeRightEdge = pipe.x + pipe.width;

      if (nailongLeftEdge > pipeRightEdge) {
        pipe.scored = true;
        this.score++;
        this.scoreText.setText(this.score.toString());
        this.scoreTextShadow.setText(this.score.toString());
      }
    }
  }
}

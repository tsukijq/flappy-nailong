class PlayScene extends Phaser.Scene {
  constructor() {
    super('PlayScene');
  }

  create() {
    this.isPlaying = false;
    this.gracePeriod = false;
    this.score = 0;
    this.highScore = ScoreManager.getHighScore();
    this.setupBackground();
    this.setupNailong();
    this.setupPipes();
    this.setupInput();
    this.setupUI();
    this.showStartScreen();

    // DEBUG TEST - draw a simple rectangle at top of screen
    const testRect = this.add.rectangle(200, 50, 52, 100, 0xff0000);
    testRect.setDepth(20);
    testRect.setAlpha(1);
    console.log('TEST RECT created at:', testRect.x, testRect.y);

    // DEBUG TEST - draw a container at top of screen
    const testContainer = this.add.container(300, 0);
    const innerRect = this.add.rectangle(26, 50, 52, 100, 0x00ff00);
    testContainer.add(innerRect);
    testContainer.setDepth(20);
    console.log('TEST CONTAINER created at:', testContainer.x, testContainer.y);
  }

  update(time, delta) {
    // Always animate clouds for atmosphere (even on start screen)
    this.scrollClouds(delta);

    if (!this.isPlaying) {
      // Slow ambient parallax on start screen
      const dt = delta / 1000;
      this.cityLayer.tilePositionX += 15 * dt;
      return;
    }

    this.scrollBackground(delta);

    // Pipe spawning and cleanup
    this.spawnPipes(time);
    this.cleanOffscreenPipes();

    // Cap terminal velocity
    if (this.nailong.body.velocity.y > 500) {
      this.nailong.body.velocity.y = 500;
    }

    // Falling tilt (only when flap tween is NOT active)
    if (!this.flapTweenActive) {
      const velocityY = this.nailong.body.velocity.y;
      const fallRatio = Phaser.Math.Clamp(velocityY / 500, 0, 1);
      const targetAngle = Phaser.Math.Linear(0, 45, fallRatio);
      this.nailong.angle = Phaser.Math.Linear(this.nailong.angle, targetAngle, 0.1);
    }

    // Trail effect (only during active gameplay)
    if (this.isPlaying && time - this.lastTrailTime > 80) {
      this.lastTrailTime = time;
      const trail = this.trailSprites[this.trailIndex];
      this.tweens.killTweensOf(trail);
      trail.setPosition(this.nailong.x, this.nailong.y);
      trail.setAlpha(0.4);
      trail.setAngle(this.nailong.angle);
      trail.setVisible(true);
      this.tweens.add({
        targets: trail,
        alpha: 0,
        duration: 300,
        onComplete: () => trail.setVisible(false)
      });
      this.trailIndex = (this.trailIndex + 1) % 5;
    }

    // Check scoring each frame
    this.checkScore();

    // Safety net boundary check
    this.checkBoundaryCollision();
  }

  // =========================================================================
  // BACKGROUND
  // =========================================================================

  setupBackground() {
    // Sky gradient (far layer, depth 0)
    const sky = this.add.graphics();
    sky.fillGradientStyle(0x1a1a2e, 0x1a1a2e, 0x16213e, 0x16213e, 1);
    sky.fillRect(0, 0, 400, 600);
    sky.setDepth(0);

    // Stars — tiny dots in the upper sky for nighttime atmosphere
    const stars = this.add.graphics();
    stars.setDepth(0.1);
    for (let i = 0; i < 30; i++) {
      const sx = Math.random() * 400;
      const sy = Math.random() * 300;
      const size = Math.random() < 0.3 ? 2 : 1;
      const alpha = 0.3 + Math.random() * 0.5;
      stars.fillStyle(0xffffff, alpha);
      stars.fillRect(sx, sy, size, size);
    }

    // Clouds — soft white circles at varying depths and speeds
    this.clouds = [];
    const cloudConfigs = [
      { y: 60, r: 20, alpha: 0.12, speed: 12 },
      { y: 130, r: 14, alpha: 0.18, speed: 18 },
      { y: 90, r: 24, alpha: 0.1, speed: 10 },
      { y: 200, r: 16, alpha: 0.2, speed: 25 },
      { y: 160, r: 12, alpha: 0.15, speed: 22 },
      { y: 250, r: 18, alpha: 0.08, speed: 8 },
    ];
    for (const cfg of cloudConfigs) {
      const cloud = this.add.graphics();
      cloud.fillStyle(0xffffff, 1);
      // Draw soft cloud blob with overlapping circles
      cloud.fillCircle(0, 0, cfg.r);
      cloud.fillCircle(cfg.r * 0.8, -cfg.r * 0.2, cfg.r * 0.7);
      cloud.fillCircle(-cfg.r * 0.6, cfg.r * 0.1, cfg.r * 0.6);
      cloud.setAlpha(cfg.alpha);
      cloud.setDepth(0.5);
      cloud.x = Math.random() * 500;
      cloud.y = cfg.y;
      this.clouds.push({ gfx: cloud, speed: cfg.speed, width: cfg.r * 3 });
    }

    // City silhouette (mid layer, depth 1) — cached TileSprite from BootScene
    this.cityLayer = this.add.tileSprite(0, 0, 800, 600, 'city-silhouette');
    this.cityLayer.setOrigin(0, 0);
    this.cityLayer.setAlpha(0.7);
    this.cityLayer.setDepth(1);

    // Ground strip (near layer, depth 2) — cached TileSprite from BootScene
    this.groundLayer = this.add.tileSprite(0, 540, 400, 60, 'ground-texture');
    this.groundLayer.setOrigin(0, 0);
    this.groundLayer.setDepth(2);
  }

  scrollClouds(delta) {
    const dt = delta / 1000;
    for (const cloud of this.clouds) {
      cloud.gfx.x -= cloud.speed * dt;
      if (cloud.gfx.x < -cloud.width) {
        cloud.gfx.x = 400 + Math.random() * 100;
      }
    }
  }

  scrollBackground(delta) {
    const dt = delta / 1000;
    this.cityLayer.tilePositionX += Math.abs(PHYSICS.PIPE_SPEED) * 0.5 * dt;
    this.groundLayer.tilePositionX += Math.abs(PHYSICS.PIPE_SPEED) * dt;
  }

  // =========================================================================
  // NAILONG CHARACTER
  // =========================================================================

  setupNailong() {
    // Create Nailong as a physics sprite, scaled to 48x48 display size
    this.nailong = this.physics.add.sprite(200, 280, 'nailong');
    this.nailong.setDisplaySize(48, 48);
    this.nailong.setDepth(5);

    // Set circular hitbox: radius = 60% of half-width in texture space
    const textureWidth = this.nailong.width;
    const textureRadius = Math.floor(textureWidth * 0.3);
    const textureOffset = (textureWidth - textureRadius * 2) / 2;
    this.nailong.body.setCircle(textureRadius, textureOffset, textureOffset);

    // Initially disable gravity (enable when gameplay starts)
    this.nailong.body.allowGravity = false;

    // Set world bounds — ceiling at 0, floor at 540 (ground top)
    this.physics.world.setBounds(0, 0, 400, 540);

    // Rotation animation state
    this.flapTweenActive = false;
    this.currentRotationTween = null;

    // Trail sprite pool
    this.trailSprites = [];
    for (let i = 0; i < 5; i++) {
      const trail = this.add.sprite(-200, -200, 'nailong');
      trail.setDisplaySize(48, 48);
      trail.setAlpha(0);
      trail.setVisible(false);
      trail.setDepth(4);
      this.trailSprites.push(trail);
    }
    this.trailIndex = 0;
    this.lastTrailTime = 0;
  }

  checkBoundaryCollision() {
    if (this.gracePeriod) return;
    if (!this.isPlaying) return;
    const y = this.nailong.y;
    const radius = this.nailong.body.radius;
    // Only kill if clearly outside bounds
    if (y - radius <= 2 || y + radius >= 538) {
      this.gameOver();
    }
  }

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

    // Kill all trail tweens
    for (const trail of this.trailSprites) {
      this.tweens.killTweensOf(trail);
      trail.setVisible(false);
    }

    // Kill rotation tween if active
    if (this.currentRotationTween) {
      this.currentRotationTween.stop();
      this.currentRotationTween = null;
    }

    // Update high score
    const highScore = ScoreManager.updateHighScore(this.score);

    // Play game-over sound immediately at moment of death
    this.sound.play('game_over');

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

  // =========================================================================
  // START SCREEN
  // =========================================================================

  showStartScreen() {
    // Title text — themed green with dark stroke
    this.titleText = this.add.text(200, 140, 'Flappy Nailong', {
      fontFamily: 'monospace',
      fontSize: '40px',
      fontStyle: 'bold',
      color: '#4de64d',
      stroke: '#1a6b1a',
      strokeThickness: 4
    });
    this.titleText.setOrigin(0.5);
    this.titleText.setDepth(10);

    // Title float animation
    this.titleTween = this.tweens.add({
      targets: this.titleText,
      y: this.titleText.y - 6,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    // Instruction text — pulsing alpha
    this.instructionText = this.add.text(200, 460, 'Tap or Press SPACE to start', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#ffffff'
    });
    this.instructionText.setOrigin(0.5);
    this.instructionText.setDepth(10);

    this.instructionTween = this.tweens.add({
      targets: this.instructionText,
      alpha: 0.3,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    // Nailong idle bob tween — 8px amplitude for visibility at 48px size
    this.idleTween = this.tweens.add({
      targets: this.nailong,
      y: this.nailong.y - 8,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  }

  // =========================================================================
  // INPUT
  // =========================================================================

  setupInput() {
    this.input.keyboard.on('keydown-SPACE', () => this.flap());
    this.input.keyboard.on('keydown-UP', () => this.flap());
    this.input.on('pointerdown', () => this.flap());
  }

  flap() {
    if (!this.isPlaying) {
      this.startGameplay();
      return;
    }
    // Active gameplay: apply flap velocity and play jump sound
    this.nailong.body.velocity.y = PHYSICS.FLAP_VELOCITY;
    this.sound.play('jump');

    // Rotation kick animation
    this.flapTweenActive = true;
    if (this.currentRotationTween) {
      this.currentRotationTween.stop();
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
  }

  startGameplay() {
    this.gracePeriod = true;
    this.isPlaying = true;

    // Stop start screen tweens
    this.idleTween.stop();
    this.titleTween.stop();
    this.instructionTween.stop();

    // Hide start screen overlay
    this.titleText.setVisible(false);
    this.instructionText.setVisible(false);

    // Reset Nailong position and physics body
    this.nailong.body.reset(100, 300);
    this.nailong.body.velocity.y = 0;

    // Enable gravity
    this.nailong.body.allowGravity = true;

    // Set lastSpawnTime so first pipe spawns after SPAWN_INTERVAL
    this.lastSpawnTime = this.time.now;

    // Show score display
    this.scoreBackdrop.setVisible(true);
    this.scoreText.setVisible(true);
    this.scoreTextShadow.setVisible(true);

    // Apply first flap
    this.nailong.body.velocity.y = PHYSICS.FLAP_VELOCITY;
    this.sound.play('jump');

    // Grace period — ignore boundary checks for 500ms
    this.time.delayedCall(500, () => { this.gracePeriod = false; });
  }

  // =========================================================================
  // PIPES
  // =========================================================================

  setupPipes() {
    this.pipeGroup = this.physics.add.group();
    this.pipes = [];
    this.lastSpawnTime = Number.MAX_SAFE_INTEGER;

    // Overlap detection — game-over on contact (no physics push)
    this.physics.add.overlap(
      this.nailong,
      this.pipeGroup,
      () => { this.gameOver(); },
      null,
      this
    );
  }

  spawnPipes(time) {
    if (time - this.lastSpawnTime > PipeManager.SPAWN_INTERVAL) {
      this.spawnPipePair(time);
    }
  }

  spawnPipePair(time) {
    const PIPE_WIDTH = 52;
    const pipeX = 420;
    const gapY = PipeManager.calculateGapPosition(540);
    const gapSize = PHYSICS.GAP_SIZE;
    const gapTop = gapY - gapSize / 2;
    const gapBottom = gapY + gapSize / 2;

    console.log('=== SPAWNING PIPE PAIR ===');
    console.log('gapY:', gapY);
    console.log('gapTop:', gapTop);
    console.log('gapBottom:', gapBottom);
    console.log('topPipe height:', gapTop);
    console.log('bottomPipe height:', 540 - gapBottom);

    // Create pipe visuals using Containers (avoids Graphics culling bug)
    const topVisual = this.createPipeVisual(pipeX, 0, PIPE_WIDTH, gapTop, true);
    const bottomVisual = this.createPipeVisual(pipeX, gapBottom, PIPE_WIDTH, 540 - gapBottom, false);

    console.log('topVisual x:', topVisual.x);
    console.log('topVisual y:', topVisual.y);
    console.log('topVisual depth:', topVisual.depth);
    console.log('topVisual visible:', topVisual.visible);
    console.log('topVisual alpha:', topVisual.alpha);
    console.log('topVisual list count:', topVisual.list ? topVisual.list.length : 'NOT A CONTAINER');

    console.log('bottomVisual x:', bottomVisual.x);
    console.log('bottomVisual y:', bottomVisual.y);
    console.log('bottomVisual depth:', bottomVisual.depth);
    console.log('bottomVisual visible:', bottomVisual.visible);

    // Create invisible physics bodies for collision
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

    // Track pipe pair
    this.pipes.push({
      topVisual: topVisual,
      bottomVisual: bottomVisual,
      topBody: topBody,
      bottomBody: bottomBody,
      x: pipeX,
      width: PIPE_WIDTH,
      scored: false
    });

    this.lastSpawnTime = time;
  }

  createPipeVisual(x, y, width, height, isTop) {
    const container = this.add.container(x, y);

    // Main dark body
    const body = this.add.rectangle(width / 2, height / 2, width, height, 0x1a1a2e);
    body.setStrokeStyle(2, 0x2a2a4e);
    container.add(body);

    // Ledge facing the gap
    const ledgeY = isTop ? height - 3 : 3;
    const ledge = this.add.rectangle(width / 2, ledgeY, width + 8, 6, 0x444466);
    container.add(ledge);

    // Neon billboards
    const COLORS = [0xff00ff, 0x00ffff, 0xffff00, 0xff6600];
    const BILL_H = 18;
    const BILL_GAP = 8;
    const startY = isTop ? height - 6 - BILL_GAP - BILL_H : 6 + BILL_GAP;

    for (let i = 0; i < COLORS.length; i++) {
      const by = isTop
        ? startY - i * (BILL_H + BILL_GAP)
        : startY + i * (BILL_H + BILL_GAP);

      if (by < 0 || by + BILL_H > height) break;

      // Glow
      const glow = this.add.rectangle(width / 2, by + BILL_H / 2, width + 8, BILL_H + 4, COLORS[i]);
      glow.setAlpha(0.3);
      container.add(glow);

      // Billboard with neon border
      const bill = this.add.rectangle(width / 2, by + BILL_H / 2, width, BILL_H, 0x0a0a1e);
      bill.setStrokeStyle(2, COLORS[i]);
      container.add(bill);

      // Fake text lines
      const line1 = this.add.rectangle(width / 2 - 4, by + 6, width - 20, 2, COLORS[i]);
      line1.setAlpha(0.7);
      container.add(line1);
      const line2 = this.add.rectangle(width / 2 - 8, by + 12, width - 28, 2, COLORS[i]);
      line2.setAlpha(0.7);
      container.add(line2);
    }

    container.setDepth(3);
    return container;
  }

  cleanOffscreenPipes() {
    for (let i = this.pipes.length - 1; i >= 0; i--) {
      const pipe = this.pipes[i];

      // Sync visual containers to physics body position
      pipe.topVisual.x = pipe.topBody.x - pipe.width / 2;
      pipe.bottomVisual.x = pipe.bottomBody.x - pipe.width / 2;
      pipe.x = pipe.topBody.x - pipe.width / 2;
      if (i === 0) {
        console.log('topVisual x after sync:', pipe.topVisual.x);
        console.log('bottomVisual x after sync:', pipe.bottomVisual.x);
      }

      // Remove off-screen pipes
      if (PipeManager.isPipeOffscreen(pipe)) {
        pipe.topVisual.destroy();
        pipe.bottomVisual.destroy();
        pipe.topBody.destroy();
        pipe.bottomBody.destroy();
        this.pipes.splice(i, 1);
      }
    }
  }

  // =========================================================================
  // UI
  // =========================================================================

  setupUI() {
    // Score backdrop — semi-transparent dark panel
    this.scoreBackdrop = this.add.graphics();
    this.scoreBackdrop.fillStyle(0x000000, 0.3);
    this.scoreBackdrop.fillRoundedRect(168, 10, 64, 44, 8);
    this.scoreBackdrop.setDepth(10.5);
    this.scoreBackdrop.setVisible(false);

    // Score shadow
    this.scoreTextShadow = this.add.text(202, 32, '0', {
      fontFamily: 'monospace',
      fontSize: '32px',
      fontStyle: 'bold',
      color: '#000000'
    });
    this.scoreTextShadow.setOrigin(0.5);
    this.scoreTextShadow.setDepth(11);

    // Score text
    this.scoreText = this.add.text(200, 30, '0', {
      fontFamily: 'monospace',
      fontSize: '32px',
      fontStyle: 'bold',
      color: '#ffffff'
    });
    this.scoreText.setOrigin(0.5);
    this.scoreText.setDepth(12);

    // Initially hidden
    this.scoreText.setVisible(false);
    this.scoreTextShadow.setVisible(false);
  }

  checkScore() {
    // Nailong's left edge: x position minus half the display width (24px)
    const nailongLeftEdge = this.nailong.x - 24;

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

  shutdown() {
    // Scene cleanup — no persistent listeners to remove
  }
}

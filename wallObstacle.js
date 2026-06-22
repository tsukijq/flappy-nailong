/**
 * WallObstacle — Encapsulates a pipe pair (top + bottom wall segments) as a
 * single obstacle entity with positioning, movement, and collision boundaries.
 *
 * Follows physics-engine.md guidelines:
 * - Rectangular hitboxes matching pipe body width (52px), excluding cap overhang
 * - Constant horizontal velocity (PIPE_SPEED) for frame-rate-independent scrolling
 * - Circle-vs-AABB collision handled by Phaser when paired with Nailong's setCircle()
 */
class WallObstacle {
  /**
   * @param {Phaser.Scene} scene - The scene this obstacle belongs to
   * @param {number} x - Spawn X position (right edge of canvas + buffer)
   * @param {number} gapCenterY - Vertical center of the gap between walls
   * @param {object} [options] - Optional configuration overrides
   * @param {number} [options.gapSize] - Gap height in pixels (default: PHYSICS.GAP_SIZE)
   * @param {number} [options.speed] - Horizontal speed in px/s (default: PHYSICS.PIPE_SPEED)
   * @param {number} [options.groundY] - Ground boundary Y (default: 540)
   */
  constructor(scene, x, gapCenterY, options = {}) {
    this.scene = scene;
    this.gapSize = options.gapSize || PHYSICS.GAP_SIZE;
    this.speed = options.speed || PHYSICS.PIPE_SPEED;
    this.groundY = options.groundY || 540;

    /** Pipe body width — collision boundary width (cap overhang excluded) */
    this.BODY_WIDTH = 52;

    /** Visual cap width (wider than body, no collision) */
    this.CAP_WIDTH = 60;

    // Calculate gap boundaries
    this.gapTop = gapCenterY - this.gapSize / 2;
    this.gapBottom = gapCenterY + this.gapSize / 2;

    // Track position for scoring and off-screen detection
    this.x = x;
    this.width = this.BODY_WIDTH;
    this.scored = false;
    this.destroyed = false;

    // Create visual and physics components
    this._createGraphics(x);
    this._createPhysicsBodies(x);
  }

  /**
   * Create the visual Graphics objects for top and bottom pipe segments.
   * Uses renderPipe() from pipeRenderer.js for retro pixel-art styling.
   */
  _createGraphics(x) {
    this.topGfx = this.scene.add.graphics();
    this.bottomGfx = this.scene.add.graphics();

    // Top pipe: from y=0 to gapTop (cap faces gap at bottom)
    renderPipe(this.topGfx, 0, 0, this.gapTop, true);
    // Bottom pipe: from y=0 to remaining height (cap faces gap at top)
    renderPipe(this.bottomGfx, 0, 0, this.groundY - this.gapBottom, false);

    // Position graphics
    this.topGfx.setPosition(x, 0);
    this.bottomGfx.setPosition(x, this.gapBottom);
    this.topGfx.setDepth(3);
    this.bottomGfx.setDepth(3);

    // Scale-in tween for visual polish (tracked for cleanup on early destroy)
    this.topGfx.scaleX = 0.8;
    this.bottomGfx.scaleX = 0.8;
    this._scaleInTween = this.scene.tweens.add({
      targets: [this.topGfx, this.bottomGfx],
      scaleX: 1.0,
      duration: 150,
      ease: 'Back.easeOut'
    });
  }

  /**
   * Create invisible physics bodies for collision detection.
   *
   * Per physics-engine.md:
   * - Bodies use rectangular hitboxes matching pipe body width (52px)
   * - Cap overhang is visual only — excluded from collision
   * - allowGravity = false, immovable = true
   * - Constant horizontal velocity for leftward scrolling
   *
   * Uses 'pipe-body' texture (1x1 transparent, generated in BootScene).
   */
  _createPhysicsBodies(x) {
    const halfWidth = this.BODY_WIDTH / 2;

    // Top wall body: centered vertically in the top segment
    this.topBody = this.scene.physics.add.sprite(
      x + halfWidth,
      this.gapTop / 2,
      'pipe-body'
    );
    this.topBody.setVisible(false);
    this.topBody.body.setSize(this.BODY_WIDTH, this.gapTop);
    this.topBody.body.allowGravity = false;
    this.topBody.body.velocity.x = this.speed;
    this.topBody.body.immovable = true;

    // Bottom wall body: centered vertically in the bottom segment
    const bottomHeight = this.groundY - this.gapBottom;
    this.bottomBody = this.scene.physics.add.sprite(
      x + halfWidth,
      this.gapBottom + bottomHeight / 2,
      'pipe-body'
    );
    this.bottomBody.setVisible(false);
    this.bottomBody.body.setSize(this.BODY_WIDTH, bottomHeight);
    this.bottomBody.body.allowGravity = false;
    this.bottomBody.body.velocity.x = this.speed;
    this.bottomBody.body.immovable = true;
  }

  /**
   * Add both physics bodies to a Phaser physics group for collision detection.
   * @param {Phaser.Physics.Arcade.Group} group - The group to add bodies to
   */
  addToGroup(group) {
    group.add(this.topBody);
    group.add(this.bottomBody);
  }

  /**
   * Sync visual graphics positions to follow physics body positions.
   * Call this every frame during active gameplay.
   */
  update() {
    if (this.destroyed) return;
    this.topGfx.x = this.topBody.x - this.width / 2;
    this.bottomGfx.x = this.bottomBody.x - this.width / 2;
    this.x = this.topBody.x - this.width / 2;
  }

  /**
   * Freeze horizontal movement (used on game-over).
   */
  freeze() {
    if (this.destroyed) return;
    this.topBody.body.velocity.x = 0;
    this.bottomBody.body.velocity.x = 0;
  }

  /**
   * Check if this obstacle has scrolled completely off-screen.
   * Uses the same formula as PipeManager.isPipeOffscreen().
   * @returns {boolean} True if the right edge is past the left canvas edge
   */
  isOffscreen() {
    return this.x + this.width < 0;
  }

  /**
   * Check if Nailong has fully passed this obstacle (for scoring).
   * Per physics-engine.md: score when nailong's left edge > pipe's right edge.
   *
   * @param {number} nailongX - Nailong sprite X position
   * @param {number} nailongRadius - Nailong hitbox radius
   * @returns {boolean} True if passed and not yet scored
   */
  checkPassed(nailongX, nailongRadius) {
    if (this.scored) return false;
    const nailongLeftEdge = nailongX - nailongRadius;
    const pipeRightEdge = this.x + this.width;
    if (nailongLeftEdge > pipeRightEdge) {
      this.scored = true;
      return true;
    }
    return false;
  }

  /**
   * Destroy all game objects associated with this obstacle.
   * Removes graphics and physics bodies from the scene.
   */
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this._scaleInTween) {
      this._scaleInTween.stop();
      this._scaleInTween = null;
    }
    this.topGfx.destroy();
    this.bottomGfx.destroy();
    this.topBody.destroy();
    this.bottomBody.destroy();
  }
}

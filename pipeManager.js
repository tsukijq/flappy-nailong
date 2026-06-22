/**
 * PipeManager — Logic helper for pipe generation and lifecycle.
 * Encapsulates pipe gap positioning, off-screen detection, and configuration constants.
 */
const PipeManager = {
  /** Pixels between top and bottom pipe (gap height) */
  GAP_SIZE: 150,

  /** Minimum Y position for gap center (ensures min 60px pipe segment above gap) */
  get MIN_GAP_Y() {
    return Math.floor(PHYSICS.GAP_SIZE / 2) + 60;
  },

  /** Maximum Y position for gap center (ensures min 60px pipe segment below gap) */
  get MAX_GAP_Y() {
    return 540 - Math.floor(PHYSICS.GAP_SIZE / 2) - 60;
  },

  /** Horizontal pipe speed in px/s (negative = leftward) */
  PIPE_SPEED: -200,

  /** Milliseconds between pipe pair spawns */
  SPAWN_INTERVAL: 1500,

  /**
   * Calculate a random vertical gap position within playable bounds.
   * Ensures the gap center stays within [MIN_GAP_Y, canvasHeight - MIN_GAP_Y]
   * so both top and bottom pipes have visible height.
   *
   * @param {number} canvasHeight - Height of the game canvas
   * @returns {number} Random Y coordinate for the gap center
   */
  calculateGapPosition(canvasHeight) {
    const min = this.MIN_GAP_Y;
    const max = this.MAX_GAP_Y;
    return Phaser.Math.Between(min, max);
  },

  /**
   * Determine whether a pipe has scrolled completely off the left edge of the canvas.
   *
   * @param {object} pipe - Pipe object with x and width properties
   * @returns {boolean} True if the pipe's right edge is past the left canvas edge
   */
  isPipeOffscreen(pipe) {
    return pipe.x + pipe.width < 0;
  }
};

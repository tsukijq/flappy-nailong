/**
 * Render a pipe segment as a cyberpunk neon billboard stack.
 *
 * @param {Phaser.GameObjects.Graphics} graphics - The Graphics object to draw on
 * @param {number} x - Left X position of the pipe body
 * @param {number} y - Top Y position (always 0 in local coords)
 * @param {number} height - Total height of the pipe segment
 * @param {boolean} isTop - true: top pipe (ledge at bottom), false: bottom pipe (ledge at top)
 */
function renderPipe(graphics, x, y, height, isTop) {
  const PIPE_WIDTH = 52;
  const LEDGE_OVERHANG = 4;
  const LEDGE_HEIGHT = 6;
  const BILLBOARD_HEIGHT = 18;
  const BILLBOARD_GAP = 8;
  const NEON_COLORS = [0xff00ff, 0x00ffff, 0xffff00, 0xff6600];

  if (isTop) {
    // Draw pipe body from y=0 down to y=height
    graphics.fillStyle(0x1a1a2e);
    graphics.fillRect(x, 0, PIPE_WIDTH, height);

    // Draw border
    graphics.lineStyle(2, 0x2a2a4e);
    graphics.strokeRect(x, 0, PIPE_WIDTH, height);

    // Draw ledge at BOTTOM of top pipe (facing the gap)
    graphics.fillStyle(0x444466);
    graphics.fillRect(x - LEDGE_OVERHANG, height - LEDGE_HEIGHT, PIPE_WIDTH + LEDGE_OVERHANG * 2, LEDGE_HEIGHT);

    // Draw billboards from bottom up inside the pipe body
    var billboardY = height - LEDGE_HEIGHT - BILLBOARD_GAP;
    for (var i = 0; i < NEON_COLORS.length; i++) {
      billboardY -= BILLBOARD_HEIGHT;
      if (billboardY < 0) break;

      var color = NEON_COLORS[i];

      // Glow
      graphics.fillStyle(color, 0.3);
      graphics.fillRect(x - 4, billboardY - 2, PIPE_WIDTH + 8, BILLBOARD_HEIGHT + 4);

      // Billboard body
      graphics.fillStyle(0x0a0a1e);
      graphics.fillRect(x, billboardY, PIPE_WIDTH, BILLBOARD_HEIGHT);

      // Neon border
      graphics.lineStyle(2, color);
      graphics.strokeRect(x, billboardY, PIPE_WIDTH, BILLBOARD_HEIGHT);

      // Fake text lines
      graphics.fillStyle(color, 0.7);
      graphics.fillRect(x + 6, billboardY + 5, PIPE_WIDTH - 20, 2);
      graphics.fillRect(x + 6, billboardY + 10, PIPE_WIDTH - 28, 2);

      billboardY -= BILLBOARD_GAP;
    }
  } else {
    // BOTTOM PIPE — draw from y=0 downward
    graphics.fillStyle(0x1a1a2e);
    graphics.fillRect(x, 0, PIPE_WIDTH, height);

    graphics.lineStyle(2, 0x2a2a4e);
    graphics.strokeRect(x, 0, PIPE_WIDTH, height);

    // Ledge at TOP of bottom pipe (facing the gap)
    graphics.fillStyle(0x444466);
    graphics.fillRect(x - LEDGE_OVERHANG, 0, PIPE_WIDTH + LEDGE_OVERHANG * 2, LEDGE_HEIGHT);

    // Billboards from top down
    var billboardY = LEDGE_HEIGHT + BILLBOARD_GAP;
    for (var i = 0; i < NEON_COLORS.length; i++) {
      if (billboardY + BILLBOARD_HEIGHT > height) break;

      var color = NEON_COLORS[i];

      graphics.fillStyle(color, 0.3);
      graphics.fillRect(x - 4, billboardY - 2, PIPE_WIDTH + 8, BILLBOARD_HEIGHT + 4);

      graphics.fillStyle(0x0a0a1e);
      graphics.fillRect(x, billboardY, PIPE_WIDTH, BILLBOARD_HEIGHT);

      graphics.lineStyle(2, color);
      graphics.strokeRect(x, billboardY, PIPE_WIDTH, BILLBOARD_HEIGHT);

      graphics.fillStyle(color, 0.7);
      graphics.fillRect(x + 6, billboardY + 5, PIPE_WIDTH - 20, 2);
      graphics.fillRect(x + 6, billboardY + 10, PIPE_WIDTH - 28, 2);

      billboardY += BILLBOARD_HEIGHT + BILLBOARD_GAP;
    }
  }
}

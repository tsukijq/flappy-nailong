// Cyberpunk neon billboard pipe renderer
// All coordinates are LOCAL to the Graphics object (0,0 = top-left of drawn content)
function renderPipe(graphics, x, y, height, isTop) {
  var PIPE_WIDTH = 52;
  var TOTAL_WIDTH = 60; // includes ledge overhang (4px each side)
  var OFFSET = 4; // ledge overhang offset
  var LEDGE_HEIGHT = 6;
  var BILLBOARD_HEIGHT = 18;
  var BILLBOARD_GAP = 8;
  var NEON_COLORS = [0xff00ff, 0x00ffff, 0xffff00, 0xff6600];
  var billboardY, i, color;
  var bodyX = x + OFFSET; // pipe body starts 4px in from left edge

  if (height < 10) return;

  if (isTop) {
    // TOP PIPE: body from y=0 to y=height, ledge at bottom
    graphics.fillStyle(0x1a1a2e);
    graphics.fillRect(bodyX, 0, PIPE_WIDTH, height);
    graphics.lineStyle(2, 0x2a2a4e);
    graphics.strokeRect(bodyX, 0, PIPE_WIDTH, height);

    // Ledge at bottom (facing gap) — full width including overhang
    graphics.fillStyle(0x444466);
    graphics.fillRect(x, height - LEDGE_HEIGHT, TOTAL_WIDTH, LEDGE_HEIGHT);

    // Billboards from bottom up
    billboardY = height - LEDGE_HEIGHT - BILLBOARD_GAP;
    for (i = 0; i < NEON_COLORS.length; i++) {
      billboardY -= BILLBOARD_HEIGHT;
      if (billboardY < 0) break;
      color = NEON_COLORS[i];
      // Glow
      graphics.fillStyle(color, 0.3);
      graphics.fillRect(x, billboardY - 2, TOTAL_WIDTH, BILLBOARD_HEIGHT + 4);
      // Billboard body
      graphics.fillStyle(0x0a0a1e);
      graphics.fillRect(bodyX, billboardY, PIPE_WIDTH, BILLBOARD_HEIGHT);
      // Neon border
      graphics.lineStyle(2, color);
      graphics.strokeRect(bodyX, billboardY, PIPE_WIDTH, BILLBOARD_HEIGHT);
      // Fake text lines
      graphics.fillStyle(color, 0.7);
      graphics.fillRect(bodyX + 6, billboardY + 5, PIPE_WIDTH - 20, 2);
      graphics.fillRect(bodyX + 6, billboardY + 10, PIPE_WIDTH - 28, 2);
      billboardY -= BILLBOARD_GAP;
    }
  } else {
    // BOTTOM PIPE: body from y=0 to y=height, ledge at top
    graphics.fillStyle(0x1a1a2e);
    graphics.fillRect(bodyX, 0, PIPE_WIDTH, height);
    graphics.lineStyle(2, 0x2a2a4e);
    graphics.strokeRect(bodyX, 0, PIPE_WIDTH, height);

    // Ledge at top (facing gap) — full width including overhang
    graphics.fillStyle(0x444466);
    graphics.fillRect(x, 0, TOTAL_WIDTH, LEDGE_HEIGHT);

    // Billboards from top down
    billboardY = LEDGE_HEIGHT + BILLBOARD_GAP;
    for (i = 0; i < NEON_COLORS.length; i++) {
      if (billboardY + BILLBOARD_HEIGHT > height) break;
      color = NEON_COLORS[i];
      // Glow
      graphics.fillStyle(color, 0.3);
      graphics.fillRect(x, billboardY - 2, TOTAL_WIDTH, BILLBOARD_HEIGHT + 4);
      // Billboard body
      graphics.fillStyle(0x0a0a1e);
      graphics.fillRect(bodyX, billboardY, PIPE_WIDTH, BILLBOARD_HEIGHT);
      // Neon border
      graphics.lineStyle(2, color);x``
      graphics.strokeRect(bodyX, billboardY, PIPE_WIDTH, BILLBOARD_HEIGHT);
      // Fake text lines
      graphics.fillStyle(color, 0.7);
      graphics.fillRect(bodyX + 6, billboardY + 5, PIPE_WIDTH - 20, 2);
      graphics.fillRect(bodyX + 6, billboardY + 10, PIPE_WIDTH - 28, 2);
      billboardY += BILLBOARD_HEIGHT + BILLBOARD_GAP;
    }
  }
}

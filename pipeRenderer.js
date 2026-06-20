/**
 * Render a single pipe segment (top or bottom) with body, cap, and highlight.
 * Standalone helper function for drawing textured pipes with a retro pixel-art look.
 *
 * @param {Phaser.GameObjects.Graphics} graphics - The Graphics object to draw on
 * @param {number} x - Left X position of the pipe body
 * @param {number} yStart - Top Y position of the pipe segment
 * @param {number} yEnd - Bottom Y position of the pipe segment
 * @param {boolean} capAtBottom - true: cap at bottom (top pipe, gap-facing end at bottom),
 *                                false: cap at top (bottom pipe, gap-facing end at top)
 */
function renderPipe(graphics, x, yStart, yEnd, capAtBottom) {
  const PIPE_WIDTH = 52;
  const CAP_WIDTH = 60;
  const CAP_HEIGHT = 20;
  const HIGHLIGHT_WIDTH = 4;

  // Body fill: retro green
  graphics.fillStyle(0x3cbf3c);
  graphics.fillRect(x, yStart, PIPE_WIDTH, yEnd - yStart);

  // Body border: dark green, 3px
  graphics.lineStyle(3, 0x1a6b1a);
  graphics.strokeRect(x, yStart, PIPE_WIDTH, yEnd - yStart);

  // Cap: slightly wider rectangle at the gap-facing end
  const capX = x - (CAP_WIDTH - PIPE_WIDTH) / 2;
  const capY = capAtBottom ? yEnd - CAP_HEIGHT : yStart;
  graphics.fillStyle(0x4de64d);
  graphics.fillRect(capX, capY, CAP_WIDTH, CAP_HEIGHT);
  graphics.lineStyle(3, 0x1a6b1a);
  graphics.strokeRect(capX, capY, CAP_WIDTH, CAP_HEIGHT);

  // Highlight strip: 4px wide at 25% from left edge for faux 3D bevel
  graphics.fillStyle(0x6fff6f);
  graphics.fillRect(x + PIPE_WIDTH * 0.25, yStart, HIGHLIGHT_WIDTH, yEnd - yStart);
}

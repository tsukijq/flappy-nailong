# Visual Design Guide — Flappy Kiro

This steering file defines the visual design standards for Flappy Kiro, covering Ghosty character animations, pipe/wall textures, and background parallax effects.

---

## Nailong Character Animations

### Sprite Sheet Setup

- Use `assets/nailong.png` as the base sprite. If a sprite sheet is available, slice it into frames; otherwise generate animation programmatically via Phaser tweens and transforms.
- Target frame size: 48×48 or 64×64 pixels (match the existing asset dimensions).
- The character is a cute orange/yellow dinosaur with a round body, stubby arms, cream belly patch, and brown claws.

### Animation States

| State | Description | Implementation |
|-------|-------------|----------------|
| **Idle / Hover** | Gentle bob up and down on the start screen | Sine-wave tween on Y position, amplitude ~4px, period ~1200ms |
| **Flap** | Quick upward rotation + scale pulse on each flap input | Rotate to -15° over 80ms, then ease back to 0° over 200ms. Scale to 1.05 then back to 1.0 |
| **Falling** | Gradual downward tilt as velocity increases | Linearly interpolate rotation from 0° to +45° based on `body.velocity.y / MAX_FALL_SPEED` |
| **Death** | Spin and fade out on game-over | Rotate 360° over 600ms + fade alpha to 0.3, then transition scene |

### Implementation Notes

```javascript
// Idle bob on start screen
this.tweens.add({
  targets: this.nailong,
  y: this.nailong.y - 4,
  duration: 600,
  yoyo: true,
  repeat: -1,
  ease: 'Sine.easeInOut'
});

// Flap animation
flap() {
  this.nailong.setVelocityY(PHYSICS.FLAP_VELOCITY);
  // Rotation kick
  this.tweens.add({
    targets: this.nailong,
    angle: -15,
    duration: 80,
    ease: 'Power1',
    onComplete: () => {
      this.tweens.add({
        targets: this.nailong,
        angle: 0,
        duration: 200,
        ease: 'Power1'
      });
    }
  });
}

// Falling rotation in update()
const fallRatio = Phaser.Math.Clamp(this.nailong.body.velocity.y / 500, 0, 1);
this.nailong.angle = Phaser.Math.Linear(0, 45, fallRatio);
```

### Trail Effect (Optional Enhancement)

- Spawn semi-transparent nailong afterimages every 80ms during active gameplay.
- Each afterimage fades from alpha 0.4 to 0 over 300ms, then is destroyed.
- Use a pool of 5 sprites to avoid GC pressure.

---

## Pipe / Wall Textures

### Visual Style

- Retro pixel-art aesthetic with bold outlines and flat-shaded fills.
- Pipes are rendered as Phaser Graphics objects (not image sprites) for flexibility.

### Color Palette

| Element | Fill Color | Border Color | Border Width |
|---------|-----------|--------------|-------------|
| Pipe body | `#3cbf3c` (retro green) | `#1a6b1a` (dark green) | 3px |
| Pipe cap (top/bottom lip) | `#4de64d` (lighter green) | `#1a6b1a` | 3px |
| Pipe inner highlight | `#6fff6f` (bright highlight) | — | — |

### Pipe Structure

Each pipe consists of:
1. **Body** — A rectangle spanning from canvas edge to the gap, width 52px.
2. **Cap** — A slightly wider rectangle (60px) at the end facing the gap, height 20px. This gives the classic Flappy Bird lip.
3. **Highlight strip** — A 4px-wide vertical strip at 25% from left edge, using the bright highlight color for a faux 3D bevel.

```javascript
renderPipe(graphics, x, yStart, yEnd, capAtBottom) {
  const PIPE_WIDTH = 52;
  const CAP_WIDTH = 60;
  const CAP_HEIGHT = 20;
  const HIGHLIGHT_WIDTH = 4;

  // Body
  graphics.fillStyle(0x3cbf3c);
  graphics.fillRect(x, yStart, PIPE_WIDTH, yEnd - yStart);

  // Border
  graphics.lineStyle(3, 0x1a6b1a);
  graphics.strokeRect(x, yStart, PIPE_WIDTH, yEnd - yStart);

  // Cap
  const capX = x - (CAP_WIDTH - PIPE_WIDTH) / 2;
  const capY = capAtBottom ? yStart : yEnd - CAP_HEIGHT;
  graphics.fillStyle(0x4de64d);
  graphics.fillRect(capX, capY, CAP_WIDTH, CAP_HEIGHT);
  graphics.strokeRect(capX, capY, CAP_WIDTH, CAP_HEIGHT);

  // Highlight strip
  graphics.fillStyle(0x6fff6f);
  graphics.fillRect(x + PIPE_WIDTH * 0.25, yStart, HIGHLIGHT_WIDTH, yEnd - yStart);
}
```

### Pipe Animation

- Pipes do NOT animate vertically — they scroll at constant horizontal speed only.
- On spawn, apply a subtle scale-in tween (scaleX 0.8 → 1.0 over 150ms) for visual polish.

---

## Background Parallax Effects

### Layer Structure

The background uses 3 parallax layers scrolling at different speeds to create depth:

| Layer | Content | Scroll Speed | Z-Depth |
|-------|---------|-------------|---------|
| **Sky (far)** | Gradient from `#1a1a2e` (dark purple-blue) at top to `#16213e` (navy) at bottom | 0.2× pipe speed | 0 (farthest) |
| **City (mid)** | Silhouette of blocky retro buildings | 0.5× pipe speed | 1 |
| **Ground (near)** | Pixel-art ground strip with grass texture | 1.0× pipe speed | 2 (nearest) |

### Sky Layer

- Rendered as a static gradient rectangle filling the canvas.
- Optional: scattered pixel stars (2×2 white squares) at random positions, twinkling with alpha oscillation.

```javascript
// Sky gradient via Graphics
const sky = this.add.graphics();
sky.fillGradientStyle(0x1a1a2e, 0x1a1a2e, 0x16213e, 0x16213e);
sky.fillRect(0, 0, 400, 600);
sky.setDepth(0);
```

### City Silhouette Layer

- Use a TileSprite with a procedurally generated or pre-drawn city silhouette (dark rectangles of varying height).
- Color: `#0f3460` (dark blue) for buildings against the sky gradient.
- Scroll at 0.5× the pipe speed for mid-ground parallax.
- TileSprite width = canvas width × 2 for seamless looping.

```javascript
// City parallax layer
this.cityLayer = this.add.tileSprite(0, 0, 800, 600, 'city-silhouette');
this.cityLayer.setOrigin(0, 0);
this.cityLayer.setDepth(1);
this.cityLayer.setAlpha(0.7);

// In update():
this.cityLayer.tilePositionX += Math.abs(PHYSICS.PIPE_SPEED) * 0.5 * (delta / 1000);
```

### Ground Layer

- A TileSprite at the bottom of the canvas (height ~60px).
- Two-tone: grass green top strip (`#2d6b2d`, 8px) + dirt brown body (`#8b5e3c`).
- Scrolls at 1.0× pipe speed (matches pipe movement) for a grounded feel.
- The ground is a collision boundary — Ghosty dies on contact.

```javascript
// Ground parallax layer
this.groundLayer = this.add.tileSprite(0, 540, 400, 60, 'ground-texture');
this.groundLayer.setOrigin(0, 0);
this.groundLayer.setDepth(2);

// In update():
this.groundLayer.tilePositionX += Math.abs(PHYSICS.PIPE_SPEED) * (delta / 1000);
```

### Generating Texture Assets Programmatically

If no pre-drawn textures exist, generate them at runtime in BootScene:

```javascript
// Generate city silhouette texture
generateCityTexture() {
  const graphics = this.make.graphics({ x: 0, y: 0, add: false });
  graphics.fillStyle(0x0f3460);
  for (let x = 0; x < 800; x += Phaser.Math.Between(30, 60)) {
    const h = Phaser.Math.Between(80, 250);
    const w = Phaser.Math.Between(25, 50);
    graphics.fillRect(x, 600 - h, w, h);
  }
  graphics.generateTexture('city-silhouette', 800, 600);
  graphics.destroy();
}

// Generate ground texture
generateGroundTexture() {
  const graphics = this.make.graphics({ x: 0, y: 0, add: false });
  // Grass strip
  graphics.fillStyle(0x2d6b2d);
  graphics.fillRect(0, 0, 400, 8);
  // Dirt body
  graphics.fillStyle(0x8b5e3c);
  graphics.fillRect(0, 8, 400, 52);
  graphics.generateTexture('ground-texture', 400, 60);
  graphics.destroy();
}
```

---

## Color Palette Summary

| Role | Hex | Usage |
|------|-----|-------|
| Sky top | `#1a1a2e` | Background gradient top |
| Sky bottom | `#16213e` | Background gradient bottom |
| City silhouette | `#0f3460` | Mid-ground buildings |
| Pipe green | `#3cbf3c` | Pipe body fill |
| Pipe dark | `#1a6b1a` | Pipe border |
| Pipe light | `#4de64d` | Pipe cap |
| Pipe highlight | `#6fff6f` | 3D bevel strip |
| Grass | `#2d6b2d` | Ground top strip |
| Dirt | `#8b5e3c` | Ground body |
| Score text | `#ffffff` | White with 2px black shadow |

---

## Performance Guidelines

- Use object pools for pipe Graphics and nailong trail sprites.
- Limit parallax TileSprites to 3 layers maximum.
- All procedural textures should be generated once in BootScene and cached via `generateTexture()`.
- Keep the total draw call count under 20 per frame for smooth 60fps on mobile.

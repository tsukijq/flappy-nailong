class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    this.load.image('nailong', 'assets/Nailong.png');
    this.load.audio('jump', 'assets/jump.wav');
    this.load.audio('game_over', 'assets/game_over.wav');
  }

  create() {
    this.generateCityTexture();
    this.generateGroundTexture();
    this.generatePipeBodyTexture();
    this.scene.start('PlayScene');
  }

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

  generateGroundTexture() {
    const graphics = this.make.graphics({ x: 0, y: 0, add: false });
    // Grass highlight (lighter top edge)
    graphics.fillStyle(0x4da64d);
    graphics.fillRect(0, 0, 400, 3);
    // Grass strip (darker base)
    graphics.fillStyle(0x2d6b2d);
    graphics.fillRect(0, 3, 400, 5);
    // Dirt body
    graphics.fillStyle(0x8b5e3c);
    graphics.fillRect(0, 8, 400, 44);
    // Darker dirt bottom
    graphics.fillStyle(0x6b4423);
    graphics.fillRect(0, 52, 400, 8);
    graphics.generateTexture('ground-texture', 400, 60);
    graphics.destroy();
  }

  generatePipeBodyTexture() {
    // 1x1 transparent texture used as a valid key for invisible physics bodies
    const graphics = this.make.graphics({ x: 0, y: 0, add: false });
    graphics.fillStyle(0x000000, 0);
    graphics.fillRect(0, 0, 1, 1);
    graphics.generateTexture('pipe-body', 1, 1);
    graphics.destroy();
  }
}

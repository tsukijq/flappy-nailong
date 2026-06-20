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
    // Grass strip
    graphics.fillStyle(0x2d6b2d);
    graphics.fillRect(0, 0, 400, 8);
    // Dirt body
    graphics.fillStyle(0x8b5e3c);
    graphics.fillRect(0, 8, 400, 52);
    graphics.generateTexture('ground-texture', 400, 60);
    graphics.destroy();
  }
}

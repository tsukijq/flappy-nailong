class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOverScene');
  }

  init(data) {
    this.finalScore = data ? data.score : 0;
    this.highScore = data ? data.highScore : 0;
  }

  create() {
    // Play game over sound
    this.sound.play('game_over');

    // Background (reuse same gradient)
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x1a1a2e, 0x1a1a2e, 0x16213e, 0x16213e);
    bg.fillRect(0, 0, 400, 600);

    // Game Over title
    this.add.text(200, 150, 'Game Over', {
      fontFamily: 'monospace',
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    // Final score
    this.add.text(200, 260, 'Score: ' + this.finalScore, {
      fontFamily: 'monospace',
      fontSize: '24px',
      color: '#ffffff'
    }).setOrigin(0.5);

    // High score
    this.add.text(200, 310, 'Best: ' + this.highScore, {
      fontFamily: 'monospace',
      fontSize: '24px',
      color: '#4de64d'
    }).setOrigin(0.5);

    // Restart instruction
    this.add.text(200, 430, 'Press SPACE, UP, Click, or Tap to restart', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#ffffff'
    }).setOrigin(0.5);

    // Setup restart input (bind same keys as gameplay flap)
    this.input.keyboard.on('keydown-SPACE', () => this.restart());
    this.input.keyboard.on('keydown-UP', () => this.restart());
    this.input.on('pointerdown', () => this.restart());
  }

  restart() {
    this.scene.start('PlayScene');
  }
}

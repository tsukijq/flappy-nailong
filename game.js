// Physics constants accessible to all scenes
const PHYSICS = {
  GRAVITY: 800,          // Pixels/sec² downward
  FLAP_VELOCITY: -300,   // Pixels/sec upward on flap
  PIPE_SPEED: -200,      // Pixels/sec leftward
  SPAWN_INTERVAL: 1500,  // Milliseconds between pipe spawns
  GAP_SIZE: 150          // Pixels between top and bottom pipe
};

const config = {
  type: Phaser.AUTO,
  width: 400,
  height: 600,
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: PHYSICS.GRAVITY },
      debug: false,
      maxStep: 0.05
    }
  },
  scene: [BootScene, PlayScene, GameOverScene],
  pixelArt: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  }
};

const game = new Phaser.Game(config);

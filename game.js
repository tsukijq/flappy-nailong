// Physics constants accessible to all scenes
const PHYSICS = {
  GRAVITY: 900,          // Pixels/sec² downward (snappy feel)
  FLAP_VELOCITY: -320,   // Pixels/sec upward on flap
  PIPE_SPEED: -200,      // Pixels/sec leftward
  SPAWN_INTERVAL: 1500,  // Milliseconds between pipe spawns
  GAP_SIZE: 155          // Pixels between top and bottom pipe
};

const config = {
  type: Phaser.AUTO,
  width: 400,
  height: 600,
  fps: {
    target: 60,
    forceSetTimeOut: false
  },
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
    autoCenter: Phaser.Scale.CENTER_BOTH,
    fullscreenTarget: document.body
  }
};

const game = new Phaser.Game(config);

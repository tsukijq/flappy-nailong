# Requirements Document

## Introduction

Flappy Kiro is a retro Flappy Bird-style endless side-scroller browser game built with Phaser 3. The player guides a cute dinosaur character (Nailong) through gaps between pairs of pipes by flapping upward. The game tracks the current score and persists the high score in localStorage. It supports keyboard, mouse, and touch input for desktop and mobile play.

## Glossary

- **Game**: The Flappy Kiro Phaser 3 application running in the browser
- **Nailong**: The player-controlled dinosaur character sprite rendered from `assets/nailong.png`
- **Pipe_Pair**: A top pipe and bottom pipe with a gap between them that scrolls from right to left
- **Score_Display**: The on-screen UI element showing the current score during gameplay
- **High_Score**: The highest score achieved, persisted in the browser's localStorage
- **Flap**: An upward impulse applied to Nailong in response to player input
- **Game_Over_Screen**: The screen displayed when Nailong collides with an obstacle or boundary
- **Start_Screen**: The initial screen displayed before gameplay begins

## Requirements

### Requirement 1: Game Initialization

**User Story:** As a player, I want the game to load in my browser with all assets ready, so that I can start playing without delays.

#### Acceptance Criteria

1. THE Game SHALL initialize a Phaser 3 canvas that fills the browser viewport.
2. WHEN the Game initializes, THE Game SHALL load `assets/nailong.png` as the Nailong sprite.
3. WHEN the Game initializes, THE Game SHALL load `assets/jump.wav` as the flap sound effect.
4. WHEN the Game initializes, THE Game SHALL load `assets/game_over.wav` as the death sound effect.
5. WHEN all assets have loaded, THE Game SHALL display the Start_Screen.

### Requirement 2: Start Screen

**User Story:** As a player, I want to see a start screen with instructions, so that I know how to begin the game.

#### Acceptance Criteria

1. WHILE the Start_Screen is displayed, THE Game SHALL show the game title "Flappy Kiro".
2. WHILE the Start_Screen is displayed, THE Game SHALL show an instruction prompt to press spacebar, up-arrow, click, or tap to start.
3. WHEN the player provides a flap input on the Start_Screen, THE Game SHALL transition to active gameplay.

### Requirement 3: Player Controls

**User Story:** As a player, I want to control Nailong using keyboard, mouse, or touch, so that I can play on any device.

#### Acceptance Criteria

1. WHEN the player presses the spacebar during active gameplay, THE Game SHALL apply a Flap to Nailong.
2. WHEN the player presses the up-arrow key during active gameplay, THE Game SHALL apply a Flap to Nailong.
3. WHEN the player clicks the mouse during active gameplay, THE Game SHALL apply a Flap to Nailong.
4. WHEN the player taps the screen during active gameplay, THE Game SHALL apply a Flap to Nailong.
5. THE Game SHALL play `assets/jump.wav` each time a Flap is applied to Nailong.

### Requirement 4: Nailong Physics

**User Story:** As a player, I want Nailong to fall under gravity and flap upward, so that the game provides a challenging flying mechanic.

#### Acceptance Criteria

1. WHILE active gameplay is running, THE Game SHALL apply downward gravity to Nailong.
2. WHEN a Flap is applied, THE Game SHALL apply an upward velocity impulse to Nailong, counteracting gravity momentarily.
3. WHILE active gameplay is running, THE Game SHALL constrain Nailong within the vertical bounds of the game canvas.

### Requirement 5: Pipe Generation and Scrolling

**User Story:** As a player, I want pipes to scroll toward me with gaps to fly through, so that the game presents obstacles to navigate.

#### Acceptance Criteria

1. WHILE active gameplay is running, THE Game SHALL generate Pipe_Pairs at regular intervals from the right edge of the canvas.
2. THE Game SHALL randomize the vertical position of the gap in each Pipe_Pair within a playable range.
3. WHILE active gameplay is running, THE Game SHALL scroll each Pipe_Pair from right to left at a constant horizontal speed.
4. WHEN a Pipe_Pair scrolls completely off the left edge of the canvas, THE Game SHALL remove that Pipe_Pair from memory.
5. THE Game SHALL render Pipe_Pairs with a retro pixel-art visual style.

### Requirement 6: Collision Detection

**User Story:** As a player, I want the game to detect when Nailong hits a pipe or boundary, so that the game ends on a collision.

#### Acceptance Criteria

1. WHEN Nailong collides with any Pipe_Pair, THE Game SHALL trigger a game-over event. THE Game SHALL use circle-vs-rectangle intersection testing between Nailong's circular hitbox and the pipe's rectangular bounds.
2. WHEN Nailong contacts the top boundary of the canvas, THE Game SHALL trigger a game-over event. THE Game SHALL detect ceiling contact when Nailong's center Y minus hitbox radius is less than or equal to zero.
3. WHEN Nailong contacts the bottom boundary of the canvas, THE Game SHALL trigger a game-over event. THE Game SHALL detect ground contact when Nailong's center Y plus hitbox radius is greater than or equal to the ground boundary Y position.
4. THE Game SHALL use a circular collision boundary for Nailong with radius equal to 60% of the sprite's half-width, centered on the sprite.
5. THE Game SHALL use axis-aligned rectangular collision boundaries for each pipe segment, matching the pipe body width (52px) exactly, excluding the visual cap overhang.

### Requirement 7: Scoring

**User Story:** As a player, I want to see my score increase as I pass pipes, so that I can track my progress.

#### Acceptance Criteria

1. WHEN Nailong passes through the gap of a Pipe_Pair, THE Game SHALL increment the current score by one.
2. WHILE active gameplay is running, THE Score_Display SHALL show the current score on screen.
3. THE Score_Display SHALL render the score in a retro pixel-art font style.

### Requirement 8: High Score Persistence

**User Story:** As a player, I want my high score saved between sessions, so that I can try to beat my personal best.

#### Acceptance Criteria

1. WHEN a game-over event occurs and the current score exceeds the High_Score, THE Game SHALL update the High_Score value in localStorage.
2. WHEN the Game initializes, THE Game SHALL read the High_Score from localStorage.
3. IF localStorage is unavailable or contains no High_Score entry, THEN THE Game SHALL default the High_Score to zero.

### Requirement 9: Game Over

**User Story:** As a player, I want to see a game-over screen with my score and high score, so that I can evaluate my performance and try again.

#### Acceptance Criteria

1. WHEN a game-over event occurs, THE Game SHALL play `assets/game_over.wav`.
2. WHEN a game-over event occurs, THE Game SHALL stop Nailong movement and pipe scrolling.
3. WHEN a game-over event occurs, THE Game SHALL display the Game_Over_Screen.
4. WHILE the Game_Over_Screen is displayed, THE Game SHALL show the final score from the completed session.
5. WHILE the Game_Over_Screen is displayed, THE Game SHALL show the High_Score.
6. WHEN the player provides a flap input on the Game_Over_Screen, THE Game SHALL restart a new gameplay session.

### Requirement 10: Endless Scrolling Background

**User Story:** As a player, I want the background to scroll continuously, so that the game feels like an endless side-scroller.

#### Acceptance Criteria

1. WHILE active gameplay is running, THE Game SHALL scroll the background continuously from right to left.
2. THE Game SHALL loop the background seamlessly so that no visible seam appears during scrolling.

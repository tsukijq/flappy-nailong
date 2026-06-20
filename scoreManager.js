/**
 * ScoreManager — handles high score persistence via localStorage.
 * Fully decoupled from Phaser. Fails silently if localStorage is unavailable.
 */
const ScoreManager = {
  HIGH_SCORE_KEY: 'flappyKiro_highScore',

  /**
   * Reads the high score from localStorage.
   * Returns 0 if localStorage is unavailable, empty, or contains invalid data.
   */
  getHighScore() {
    try {
      const stored = localStorage.getItem(this.HIGH_SCORE_KEY);
      if (stored === null) return 0;
      const parsed = parseInt(stored, 10);
      return isNaN(parsed) ? 0 : parsed;
    } catch (e) {
      return 0;
    }
  },

  /**
   * Saves the given score to localStorage.
   * Silently fails if localStorage is unavailable or write fails.
   */
  saveHighScore(score) {
    try {
      localStorage.setItem(this.HIGH_SCORE_KEY, score.toString());
    } catch (e) {
      // Silently fail if localStorage unavailable
    }
  },

  /**
   * Compares currentScore against the stored high score.
   * If currentScore is higher, saves it and returns currentScore.
   * Otherwise returns the existing high score.
   */
  updateHighScore(currentScore) {
    const highScore = this.getHighScore();
    if (currentScore > highScore) {
      this.saveHighScore(currentScore);
      return currentScore;
    }
    return highScore;
  }
};

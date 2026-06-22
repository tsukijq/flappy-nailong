/**
 * ScoreManager — Point tracking, high score persistence, and display formatting.
 *
 * Fully decoupled from Phaser. Handles:
 * - Session score tracking with increment/reset
 * - High score persistence via localStorage (with NaN/unavailable fallbacks)
 * - Display formatting for score text, high score badges, and milestone detection
 * - Score history tracking per session
 *
 * Domain knowledge applied:
 * - Score increments by 1 per pipe pair passed (Requirements 7.1)
 * - High score saved only when current exceeds stored (Requirements 8.1)
 * - localStorage failures handled silently (Requirements 8.3)
 * - Score display uses retro monospace formatting (Requirements 7.3)
 */
const ScoreManager = {
  HIGH_SCORE_KEY: 'flappyKiro_highScore',
  HISTORY_KEY: 'flappyKiro_history',

  // --- Session State ---

  /** Current session score */
  _score: 0,

  /** Whether a new high score was achieved this session */
  _isNewHighScore: false,

  /** Score milestones reached this session (for visual feedback) */
  _milestonesReached: [],

  /** Milestone thresholds that trigger visual effects */
  MILESTONES: [10, 25, 50, 75, 100],

  // ===========================================================================
  // POINT TRACKING
  // ===========================================================================

  /**
   * Get the current session score.
   * @returns {number}
   */
  getScore() {
    return this._score;
  },

  /**
   * Increment the score by a given amount (default 1).
   * Checks for milestone crossings on each increment.
   * @param {number} [amount=1] - Points to add
   * @returns {number} The new score
   */
  increment(amount) {
    if (amount === undefined) amount = 1;
    const prevScore = this._score;
    this._score += amount;

    // Check milestone crossings
    for (const milestone of this.MILESTONES) {
      if (prevScore < milestone && this._score >= milestone) {
        this._milestonesReached.push(milestone);
      }
    }

    return this._score;
  },

  /**
   * Reset the session score to 0. Call at the start of each new game.
   */
  resetScore() {
    this._score = 0;
    this._isNewHighScore = false;
    this._milestonesReached = [];
  },

  /**
   * Check if a milestone was just reached (and consume it so it only fires once).
   * @returns {number|null} The milestone value, or null if none pending
   */
  consumeMilestone() {
    return this._milestonesReached.shift() || null;
  },

  /**
   * Check if any milestones are pending.
   * @returns {boolean}
   */
  hasPendingMilestone() {
    return this._milestonesReached.length > 0;
  },

  // ===========================================================================
  // HIGH SCORE PERSISTENCE
  // ===========================================================================

  /**
   * Reads the high score from localStorage.
   * Returns 0 if localStorage is unavailable, empty, or contains invalid data.
   * @returns {number}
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
   * @param {number} score - Score value to persist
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
   * If currentScore is higher, saves it and marks as new high score.
   * Otherwise returns the existing high score.
   * @param {number} currentScore - The score to evaluate
   * @returns {number} The resulting high score (new or existing)
   */
  updateHighScore(currentScore) {
    const highScore = this.getHighScore();
    if (currentScore > highScore) {
      this.saveHighScore(currentScore);
      this._isNewHighScore = true;
      return currentScore;
    }
    return highScore;
  },

  /**
   * Check if the current session achieved a new high score.
   * @returns {boolean}
   */
  isNewHighScore() {
    return this._isNewHighScore;
  },

  /**
   * Clear the persisted high score (for debug/reset purposes).
   */
  clearHighScore() {
    try {
      localStorage.removeItem(this.HIGH_SCORE_KEY);
    } catch (e) {
      // Silently fail
    }
  },

  // ===========================================================================
  // SCORE HISTORY
  // ===========================================================================

  /**
   * Save the current session score to the history array in localStorage.
   * Keeps the last 20 entries.
   */
  saveToHistory() {
    try {
      const history = this.getHistory();
      history.push({
        score: this._score,
        timestamp: Date.now()
      });
      // Keep only the last 20 entries
      if (history.length > 20) {
        history.splice(0, history.length - 20);
      }
      localStorage.setItem(this.HISTORY_KEY, JSON.stringify(history));
    } catch (e) {
      // Silently fail
    }
  },

  /**
   * Get the score history from localStorage.
   * @returns {Array<{score: number, timestamp: number}>}
   */
  getHistory() {
    try {
      const stored = localStorage.getItem(this.HISTORY_KEY);
      if (!stored) return [];
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  },

  /**
   * Get the average score from history.
   * @returns {number} Average score rounded to 1 decimal, or 0 if no history
   */
  getAverageScore() {
    const history = this.getHistory();
    if (history.length === 0) return 0;
    const sum = history.reduce((acc, entry) => acc + (entry.score || 0), 0);
    return Math.round((sum / history.length) * 10) / 10;
  },

  /**
   * Get total games played from history.
   * @returns {number}
   */
  getGamesPlayed() {
    return this.getHistory().length;
  },

  // ===========================================================================
  // DISPLAY FORMATTING
  // ===========================================================================

  /**
   * Format a score for retro pixel-art display.
   * Pads with leading zeros to a minimum width.
   * @param {number} score - Score to format
   * @param {number} [minDigits=1] - Minimum digit count (default: no padding)
   * @returns {string} Formatted score string
   */
  formatScore(score, minDigits) {
    if (minDigits === undefined) minDigits = 1;
    return score.toString().padStart(minDigits, '0');
  },

  /**
   * Format the score for the in-game HUD display.
   * Uses no padding — just the raw number as a string.
   * @returns {string}
   */
  formatHUD() {
    return this._score.toString();
  },

  /**
   * Format for the game-over screen with label.
   * @returns {string} e.g., "Score: 42"
   */
  formatGameOver() {
    return 'Score: ' + this._score;
  },

  /**
   * Format the high score with label.
   * @returns {string} e.g., "Best: 99"
   */
  formatHighScore() {
    return 'Best: ' + this.getHighScore();
  },

  /**
   * Get a display object with all formatted strings for the game-over screen.
   * @returns {object} { score, highScore, isNew, gamesPlayed, average }
   */
  getGameOverDisplay() {
    return {
      score: this._score,
      highScore: this.getHighScore(),
      isNew: this._isNewHighScore,
      gamesPlayed: this.getGamesPlayed(),
      average: this.getAverageScore(),
      formatted: {
        score: this.formatGameOver(),
        highScore: this.formatHighScore(),
        newBadge: this._isNewHighScore ? 'NEW!' : ''
      }
    };
  },

  /**
   * Get a brief text summary suitable for a retro score popup.
   * @returns {string}
   */
  getSummaryText() {
    const lines = [
      this.formatGameOver(),
      this.formatHighScore()
    ];
    if (this._isNewHighScore) {
      lines.push('★ NEW HIGH SCORE ★');
    }
    return lines.join('\n');
  }
};

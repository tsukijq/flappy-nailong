/**
 * GameEngine — Core engine with main loop, state management, and rendering system.
 *
 * Follows canvas-patterns.md architecture:
 * - requestAnimationFrame loop with delta-time clamping
 * - State machine for scene transitions (boot, menu, playing, gameover)
 * - Render pipeline with layer sorting and interpolation support
 * - Tab visibility handling to prevent physics explosions on resume
 *
 * This class is a pure-logic companion to Phaser's built-in scene system.
 * Use it for custom rendering overlays, debugging tools, or as a standalone
 * engine for environments without Phaser.
 */
class GameEngine {
  /**
   * @param {object} [options] - Engine configuration
   * @param {number} [options.width] - Canvas width (default: 400)
   * @param {number} [options.height] - Canvas height (default: 600)
   * @param {number} [options.maxDelta] - Max delta clamp in ms (default: 50)
   * @param {number} [options.fixedDt] - Fixed timestep in seconds (default: 1/60)
   * @param {boolean} [options.pixelArt] - Enable crisp pixel-art rendering (default: true)
   */
  constructor(options = {}) {
    this.width = options.width || 400;
    this.height = options.height || 600;
    this.maxDelta = options.maxDelta || 50;
    this.fixedDt = options.fixedDt || (1 / 60);
    this.pixelArt = options.pixelArt !== undefined ? options.pixelArt : true;

    // Main loop state
    this.running = false;
    this.rafId = null;
    this.lastTime = 0;
    this.accumulator = 0;
    this.alpha = 0; // Interpolation factor for rendering

    // State machine
    this.states = {};
    this.currentState = null;
    this.previousState = null;
    this.stateData = null; // Data passed between state transitions

    // Render layers (sorted by depth on each frame)
    this.renderLayers = [];
    this.layersDirty = true;

    // Event listeners
    this.listeners = {};

    // Tab visibility
    this._visibilityHandler = this._onVisibilityChange.bind(this);
    document.addEventListener('visibilitychange', this._visibilityHandler);
  }

  // ===========================================================================
  // MAIN LOOP
  // ===========================================================================

  /**
   * Start the game loop.
   */
  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.accumulator = 0;
    this._tick(this.lastTime);
    this.emit('start');
  }

  /**
   * Stop the game loop.
   */
  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.emit('stop');
  }

  /**
   * Core tick — called each animation frame.
   * Uses fixed timestep for physics with interpolation for rendering.
   * Delta clamped to maxDelta to prevent spiral-of-death after tab unfocus.
   * @private
   */
  _tick(currentTime) {
    if (!this.running) return;

    let frameTime = currentTime - this.lastTime;
    this.lastTime = currentTime;

    // Clamp delta to prevent physics explosions
    frameTime = Math.min(frameTime, this.maxDelta);

    const dt = frameTime / 1000; // Convert to seconds

    this.accumulator += dt;

    // Fixed-step physics updates
    while (this.accumulator >= this.fixedDt) {
      this._update(this.fixedDt);
      this.accumulator -= this.fixedDt;
    }

    // Interpolation factor for smooth rendering between physics steps
    this.alpha = this.accumulator / this.fixedDt;

    // Render pass
    this._render(this.alpha);

    this.rafId = requestAnimationFrame((t) => this._tick(t));
  }

  /**
   * Fixed-step update — physics, input, and game logic.
   * @param {number} dt - Fixed delta time in seconds
   * @private
   */
  _update(dt) {
    const state = this.states[this.currentState];
    if (state && state.update) {
      state.update(dt, this);
    }
    this.emit('update', dt);
  }

  /**
   * Render pass — draw all layers sorted by depth.
   * @param {number} alpha - Interpolation factor (0–1) between physics steps
   * @private
   */
  _render(alpha) {
    // Sort layers by depth if dirty
    if (this.layersDirty) {
      this.renderLayers.sort((a, b) => a.depth - b.depth);
      this.layersDirty = false;
    }

    const state = this.states[this.currentState];
    if (state && state.render) {
      state.render(alpha, this);
    }

    // Render each layer
    for (const layer of this.renderLayers) {
      if (layer.visible && layer.render) {
        layer.render(alpha, this);
      }
    }

    this.emit('render', alpha);
  }

  // ===========================================================================
  // STATE MANAGEMENT
  // ===========================================================================

  /**
   * Register a game state (scene).
   * @param {string} name - Unique state identifier
   * @param {object} state - State object with lifecycle methods:
   *   - enter(engine, data) — called when transitioning into this state
   *   - update(dt, engine) — called each fixed physics step
   *   - render(alpha, engine) — called each frame for drawing
   *   - exit(engine) — called when transitioning out of this state
   */
  addState(name, state) {
    this.states[name] = state;
  }

  /**
   * Transition to a new state.
   * Calls exit() on current state and enter() on the new state.
   * @param {string} name - Target state name
   * @param {*} [data] - Optional data to pass to the new state's enter()
   */
  setState(name, data) {
    if (!this.states[name]) {
      console.warn(`GameEngine: state "${name}" not registered`);
      return;
    }

    // Exit current state
    if (this.currentState && this.states[this.currentState].exit) {
      this.states[this.currentState].exit(this);
    }

    this.previousState = this.currentState;
    this.currentState = name;
    this.stateData = data || null;

    // Enter new state
    if (this.states[name].enter) {
      this.states[name].enter(this, data);
    }

    this.emit('stateChange', { from: this.previousState, to: name, data });
  }

  /**
   * Get the current state name.
   * @returns {string|null}
   */
  getState() {
    return this.currentState;
  }

  /**
   * Check if the engine is in a specific state.
   * @param {string} name - State name to check
   * @returns {boolean}
   */
  isState(name) {
    return this.currentState === name;
  }

  // ===========================================================================
  // RENDER LAYER SYSTEM
  // ===========================================================================

  /**
   * Add a render layer. Layers are drawn sorted by depth (low = behind, high = front).
   * @param {object} layer - Layer object with:
   *   - depth: {number} Z-order for sorting
   *   - visible: {boolean} Whether to draw this layer
   *   - render(alpha, engine): Draw function called each frame
   * @returns {object} The added layer (for later removal)
   */
  addLayer(layer) {
    if (layer.depth === undefined) layer.depth = 0;
    if (layer.visible === undefined) layer.visible = true;
    this.renderLayers.push(layer);
    this.layersDirty = true;
    return layer;
  }

  /**
   * Remove a render layer.
   * @param {object} layer - The layer object to remove
   */
  removeLayer(layer) {
    const idx = this.renderLayers.indexOf(layer);
    if (idx !== -1) {
      this.renderLayers.splice(idx, 1);
    }
  }

  /**
   * Remove all render layers.
   */
  clearLayers() {
    this.renderLayers = [];
    this.layersDirty = false;
  }

  // ===========================================================================
  // EVENT SYSTEM
  // ===========================================================================

  /**
   * Subscribe to an engine event.
   * @param {string} event - Event name (start, stop, update, render, stateChange)
   * @param {function} callback - Handler function
   */
  on(event, callback) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(callback);
  }

  /**
   * Unsubscribe from an engine event.
   * @param {string} event - Event name
   * @param {function} callback - Handler to remove
   */
  off(event, callback) {
    if (!this.listeners[event]) return;
    this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
  }

  /**
   * Emit an event to all registered listeners.
   * @param {string} event - Event name
   * @param {*} [data] - Optional event data
   * @private
   */
  emit(event, data) {
    if (!this.listeners[event]) return;
    for (const cb of this.listeners[event]) {
      cb(data);
    }
  }

  // ===========================================================================
  // UTILITY
  // ===========================================================================

  /**
   * Linear interpolation — for smooth rendering between physics steps.
   * @param {number} a - Previous value
   * @param {number} b - Current value
   * @param {number} t - Factor (0–1)
   * @returns {number}
   */
  static lerp(a, b, t) {
    return a + (b - a) * t;
  }

  /**
   * Easing functions for animations.
   */
  static Easing = {
    linear: t => t,
    sineInOut: t => -(Math.cos(Math.PI * t) - 1) / 2,
    power1In: t => t * t,
    power1Out: t => 1 - (1 - t) * (1 - t),
    backOut: t => {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }
  };

  /**
   * Spawn timer — fires a callback at fixed intervals (frame-rate independent).
   * @param {number} interval - Interval in seconds
   * @returns {object} Timer with update(dt) returning true on fire, and reset()
   */
  static createTimer(interval) {
    return {
      interval,
      elapsed: 0,
      update(dt) {
        this.elapsed += dt;
        if (this.elapsed >= this.interval) {
          this.elapsed -= this.interval;
          return true;
        }
        return false;
      },
      reset() {
        this.elapsed = 0;
      }
    };
  }

  // ===========================================================================
  // TAB VISIBILITY
  // ===========================================================================

  /**
   * Handle tab visibility changes — pause loop when hidden, reset timing on resume.
   * Prevents delta spikes that cause physics explosions.
   * @private
   */
  _onVisibilityChange() {
    if (document.hidden) {
      this.stop();
      this.emit('pause');
    } else {
      // Reset lastTime to prevent accumulated delta on resume
      this.lastTime = performance.now();
      this.accumulator = 0;
      this.start();
      this.emit('resume');
    }
  }

  // ===========================================================================
  // CLEANUP
  // ===========================================================================

  /**
   * Destroy the engine — stops the loop, removes listeners, cleans up.
   */
  destroy() {
    this.stop();
    this.clearLayers();
    this.listeners = {};
    this.states = {};
    this.currentState = null;
    document.removeEventListener('visibilitychange', this._visibilityHandler);
  }
}

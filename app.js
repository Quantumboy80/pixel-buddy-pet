/**
 * Pixel Buddy - Mouse Chaser (Oneko style) JavaScript Logic
 */

// --- Audio Synthesizer (Web Audio API) ---
const SoundEffects = {
  ctx: null,
  
  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  },

  play(type) {
    if (!document.getElementById('sound-toggle').checked) return;
    
    try {
      this.init();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }

      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      const now = this.ctx.currentTime;

      switch(type) {
        case 'chirp': // High alert chirp
          osc.type = 'sine';
          osc.frequency.setValueAtTime(600, now);
          osc.frequency.exponentialRampToValueAtTime(1300, now + 0.08);
          gainNode.gain.setValueAtTime(0.12, now);
          gainNode.gain.linearRampToValueAtTime(0.001, now + 0.08);
          osc.start(now);
          osc.stop(now + 0.08);
          break;
          
        case 'jump': // Pet bounce sound
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(350, now);
          osc.frequency.setValueAtTime(500, now + 0.06);
          osc.frequency.setValueAtTime(700, now + 0.12);
          gainNode.gain.setValueAtTime(0.1, now);
          gainNode.gain.linearRampToValueAtTime(0.001, now + 0.2);
          osc.start(now);
          osc.stop(now + 0.2);
          break;
          
        case 'powerup': // Coffee / cookie chimes
          const notes = [440, 554.37, 659.25, 880];
          notes.forEach((freq, idx) => {
            const nOsc = this.ctx.createOscillator();
            const nGain = this.ctx.createGain();
            nOsc.connect(nGain);
            nGain.connect(this.ctx.destination);
            
            nOsc.frequency.setValueAtTime(freq, now + idx * 0.08);
            nGain.gain.setValueAtTime(0.08, now + idx * 0.08);
            nGain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.2);
            
            nOsc.start(now + idx * 0.08);
            nOsc.stop(now + idx * 0.08 + 0.25);
          });
          break;
          
        case 'slurp':
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(200, now);
          osc.frequency.exponentialRampToValueAtTime(90, now + 0.12);
          gainNode.gain.setValueAtTime(0.15, now);
          gainNode.gain.linearRampToValueAtTime(0.001, now + 0.12);
          osc.start(now);
          osc.stop(now + 0.12);
          break;

        case 'alarm': // Focus complete chime
          osc.type = 'sine';
          osc.frequency.setValueAtTime(587.33, now); // D5
          osc.frequency.setValueAtTime(698.46, now + 0.15); // F5
          osc.frequency.setValueAtTime(880, now + 0.3); // A5
          gainNode.gain.setValueAtTime(0.1, now);
          gainNode.gain.linearRampToValueAtTime(0.001, now + 0.5);
          osc.start(now);
          osc.stop(now + 0.5);
          break;

        case 'snore': // Soft sleeping note
          osc.type = 'sine';
          osc.frequency.setValueAtTime(140, now);
          osc.frequency.linearRampToValueAtTime(160, now + 0.6);
          osc.frequency.linearRampToValueAtTime(140, now + 1.2);
          gainNode.gain.setValueAtTime(0.04, now);
          gainNode.gain.linearRampToValueAtTime(0.06, now + 0.6);
          gainNode.gain.linearRampToValueAtTime(0.001, now + 1.2);
          osc.start(now);
          osc.stop(now + 1.2);
          break;

        case 'click':
          osc.type = 'sine';
          osc.frequency.setValueAtTime(900, now);
          gainNode.gain.setValueAtTime(0.03, now);
          gainNode.gain.linearRampToValueAtTime(0.001, now + 0.04);
          osc.start(now);
          osc.stop(now + 0.04);
          break;
      }
    } catch(e) {
      console.warn("Web Audio API not yet ready: ", e);
    }
  }
};

// --- Cursor-Following Pet Application Engine ---
const PetApp = {
  // DOM Elements
  pet: document.getElementById('pet-container'),
  sprite: document.getElementById('pet-sprite'),
  speechBubble: document.getElementById('speech-bubble'),
  speechText: document.getElementById('speech-text'),
  alertBubble: document.getElementById('alert-bubble'),
  emitter: document.getElementById('particle-emitter'),
  toaster: document.getElementById('dialogue-toaster'),
  
  // UI Panels
  nameInput: document.getElementById('pet-name-input'),
  happinessVal: document.getElementById('happiness-val'),
  happinessFill: document.getElementById('happiness-fill'),
  energyVal: document.getElementById('energy-val'),
  energyFill: document.getElementById('energy-fill'),
  statusBadge: document.getElementById('pet-status-badge'),
  
  // Controls
  speedSlider: document.getElementById('chase-speed-slider'),
  speedLbl: document.getElementById('speed-lbl'),
  delaySlider: document.getElementById('chase-delay-slider'),
  delayLbl: document.getElementById('delay-lbl'),
  soundToggle: document.getElementById('sound-toggle'),
  chaseToggle: document.getElementById('chase-toggle'),
  sleepToggle: document.getElementById('sleep-toggle'),
  
  // Pomodoro
  timerDisplay: document.getElementById('timer-display'),
  timerStateText: document.getElementById('timer-state'),
  btnTimerToggle: document.getElementById('btn-timer-toggle'),
  btnTimerReset: document.getElementById('btn-timer-reset'),
  
  // Chat
  chatInput: document.getElementById('chat-input'),
  chatSend: document.getElementById('chat-send'),

  // Coordinates
  petX: 300,
  petY: 300,
  mouseX: 400,
  mouseY: 400,
  
  // Physics & Chase Tuning
  speed: 8, // pixels per tick
  delay: 0, // ms chase delay
  chaseThreshold: 40, // threshold to decide we arrived (px)
  tickInterval: 100, // 10 FPS tick speed for pixelated animation
  
  // States
  stats: {
    name: 'Sayan Pixel',
    happiness: 100,
    energy: 100,
    state: 'idle' // idle, chasing, sleeping, working, zoomies
  },
  
  frameCount: 0,
  idleTime: 0,
  isSleeping: false,
  isAlertActive: false,
  chaseDelayTimer: 0, // handles alert surprise delays
  
  // Sound loop control
  snoreTimer: 0,
  
  // Dialog lines
  dialogues: {
    idle: [
      "Standing by... feed me a cookie! 🍪",
      "Ready when you are! Chase mode active. 🎯",
      "Don't leave me waiting too long! 🧑‍🦱",
      "Looking clean! Love that curly hair look. ✨",
      "Is that double-click logic working? Let's check! 💻"
    ],
    chasing: [
      "I'm coming! Chasing the cursor! 🏃‍♂️",
      "Wait up! Running at full speed! ⚡",
      "Cursor tracked! Initiating approach! 🎯",
      "Speed run! O(1) velocity vector calculation! 📈"
    ],
    sleeping: [
      "Zzz... compiling dreams... zzz... 😴",
      "Sleep mode active... Zzz... 💤",
      "Shhh... let me rest a bit. Zzz..."
    ],
    zoomies: [
      "ZOOMIES ACTIVATED! SPEEEEEED! ⚡☕",
      "OVERCLOCKED VELOCITY! I AM EVERYWHERE! ⚡👾",
      "CAN'T CATCH ME! LIGHTSPEED RUN! 🚀"
    ]
  },

  // --- Initializer ---
  init() {
    this.loadStats();
    this.setupEventListeners();
    this.centerPetOnScreen();
    this.startLoop();
    
    // Initial hello greeting
    setTimeout(() => {
      this.say("Hello! I'm your pixel chaser. Move your mouse!");
    }, 1000);
  },

  centerPetOnScreen() {
    this.petX = window.innerWidth / 2 - 32;
    this.petY = window.innerHeight / 2 - 32;
    
    // Sync mouse target initially
    this.mouseX = this.petX + 32;
    this.mouseY = this.petY + 32;
    
    this.updatePetPositionDOM();
  },

  // --- Event Bindings ---
  setupEventListeners() {
    // Track cursor movements over the window
    window.addEventListener('mousemove', (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
    });

    // Touch support for mobile dragging / tracking
    window.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches[0]) {
        this.mouseX = e.touches[0].clientX;
        this.mouseY = e.touches[0].clientY;
      }
    });

    // Speed slider
    this.speedSlider.addEventListener('input', (e) => {
      this.speed = parseInt(e.target.value);
      this.speedLbl.textContent = `${this.speed}px`;
    });

    // Delay slider
    this.delaySlider.addEventListener('input', (e) => {
      this.delay = parseInt(e.target.value);
      this.delayLbl.textContent = `${this.delay}ms`;
    });

    // Pet name
    this.nameInput.addEventListener('change', (e) => {
      this.stats.name = e.target.value.trim() || 'Sayan Pixel';
      this.saveStats();
      this.toast(`Renamed to "${this.stats.name}"!`);
      SoundEffects.play('click');
    });

    // Themes
    document.querySelectorAll('.theme-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        SoundEffects.play('click');
        document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const theme = btn.dataset.theme;
        document.body.setAttribute('data-theme', theme);
        this.toast(`Theme: ${theme.toUpperCase()}`);
      });
    });

    // Interactive clicks on pet sprite
    this.sprite.addEventListener('click', (e) => {
      this.handlePetClick();
      e.stopPropagation();
    });

    // Action buttons
    document.getElementById('action-pet').addEventListener('click', () => this.handlePetClick());
    document.getElementById('action-cookie').addEventListener('click', () => this.feedCookie());
    document.getElementById('action-coffee').addEventListener('click', () => this.giveCoffee());
    document.getElementById('action-review').addEventListener('click', () => this.triggerCodeReview());

    // Pomodoro Timer controls
    this.btnTimerToggle.addEventListener('click', () => this.togglePomodoro());
    this.btnTimerReset.addEventListener('click', () => this.resetPomodoro());

    // Chat
    this.chatSend.addEventListener('click', () => this.handleChatSend());
    this.chatInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.handleChatSend();
    });

    // Sleep toggle override
    this.sleepToggle.addEventListener('change', (e) => {
      SoundEffects.play('click');
      if (e.target.checked) {
        this.isSleeping = true;
        this.setState('sleeping');
        this.say("Goodnight! Going to sleep... Zzz.");
      } else {
        this.wakeUp();
      }
    });

    // Chase toggle override
    this.chaseToggle.addEventListener('change', (e) => {
      SoundEffects.play('click');
      if (e.target.checked) {
        this.toast("Chase Mouse Mode enabled!");
      } else {
        this.toast("Chase Mouse Mode disabled! Wandering.");
      }
    });
  },

  // --- Local Storage Stats ---
  loadStats() {
    const saved = localStorage.getItem('pixel_buddy_stats');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        this.stats.name = parsed.name || 'Sayan Pixel';
        this.stats.happiness = parsed.happiness ?? 100;
        this.stats.energy = parsed.energy ?? 100;
        
        this.nameInput.value = this.stats.name;
        this.updateUIStats();
      } catch (e) {
        console.error("Stats parse failed: ", e);
      }
    }
  },

  saveStats() {
    localStorage.setItem('pixel_buddy_stats', JSON.stringify({
      name: this.stats.name,
      happiness: this.stats.happiness,
      energy: this.stats.energy
    }));
  },

  updateUIStats() {
    this.stats.happiness = Math.max(0, Math.min(100, this.stats.happiness));
    this.stats.energy = Math.max(0, Math.min(100, this.stats.energy));

    this.happinessVal.textContent = `${Math.round(this.stats.happiness)}%`;
    this.happinessFill.style.width = `${this.stats.happiness}%`;

    this.energyVal.textContent = `${Math.round(this.stats.energy)}%`;
    this.energyFill.style.width = `${this.stats.energy}%`;

    this.statusBadge.textContent = this.stats.state;
    this.statusBadge.className = `badge status-badge ${this.stats.state}`;
  },

  setState(newState) {
    this.stats.state = newState;
    this.updateUIStats();

    // Clear animations/classes
    this.pet.classList.remove('sleeping');

    switch(newState) {
      case 'chasing':
        this.isSleeping = false;
        break;
      case 'sleeping':
        this.isSleeping = true;
        this.sprite.src = 'assets/pixel_sleep.png';
        this.pet.classList.add('sleeping');
        break;
      case 'working':
        this.sprite.src = 'assets/pixel_idle.png';
        break;
      case 'zoomies':
        break;
      case 'idle':
      default:
        this.sprite.src = 'assets/pixel_idle.png';
        this.isSleeping = false;
        break;
    }
  },

  // --- Particle Spawner ---
  spawnParticles(emoji, count = 4) {
    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = 'particle';
      p.textContent = emoji;
      
      const dx = (Math.random() - 0.5) * 80;
      const dy = -(Math.random() * 60 + 30);
      p.style.setProperty('--dx', `${dx}px`);
      p.style.setProperty('--dy', `${dy}px`);
      
      p.style.left = `24px`;
      p.style.top = `12px`;
      
      this.emitter.appendChild(p);
      setTimeout(() => p.remove(), 1000);
    }
  },

  // --- Dialogue Bubbles ---
  say(text, duration = 3000) {
    this.speechText.textContent = text;
    this.speechBubble.classList.add('active');
    
    if (this.speechTimeout) clearTimeout(this.speechTimeout);
    this.speechTimeout = setTimeout(() => {
      this.speechBubble.classList.remove('active');
    }, duration);
  },

  // --- Toast Toasters ---
  toast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<span>👾</span><div>${message}</div>`;
    this.toaster.appendChild(toast);
    
    setTimeout(() => {
      toast.classList.add('fade-out');
      setTimeout(() => toast.remove(), 350);
    }, 2500);
  },

  // --- Main Tick Animation Loop (Runs at 100ms / 10 FPS) ---
  startLoop() {
    this.loopInterval = setInterval(() => this.tick(), this.tickInterval);
  },

  tick() {
    this.frameCount++;
    
    // Slow stat decays
    if (this.frameCount % 100 === 0) {
      if (this.stats.state !== 'sleeping') {
        this.stats.energy = Math.max(15, this.stats.energy - 1);
      } else {
        this.stats.energy = Math.min(100, this.stats.energy + 3);
      }
      this.stats.happiness = Math.max(15, this.stats.happiness - 0.5);
      this.saveStats();
      this.updateUIStats();
    }

    // Play snoring sound effect and wiggles if sleeping
    if (this.stats.state === 'sleeping') {
      if (this.frameCount % 20 === 0) {
        SoundEffects.play('snore');
        this.spawnParticles('💤', 1);
      }
      return; // Sleeping pet does not chase!
    }

    // Calculate distance vector to the cursor
    // Center point of the pet element
    const centerX = this.petX + 32;
    const centerY = this.petY + 32;
    
    const dx = this.mouseX - centerX;
    const dy = this.mouseY - centerY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // If Chase Mouse Toggle is disabled, execute simple wander AI
    if (!this.chaseToggle.checked) {
      this.executeWanderingAI();
      return;
    }

    // If distance is large, initiate chase
    if (distance > this.chaseThreshold) {
      this.idleTime = 0;

      // Handle waking alert surprise delay
      if (this.isSleeping || this.stats.state === 'idle') {
        if (!this.isAlertActive && this.isSleeping) {
          this.triggerWakeAlert();
          return; // Skip walking this frame to alert
        }
      }

      if (this.chaseDelayTimer > 0) {
        this.chaseDelayTimer -= this.tickInterval;
        return; // Pause during alert surprise
      }

      this.setState('chasing');

      // Compute step sizes
      const currentSpeed = this.stats.state === 'zoomies' ? this.speed * 2.2 : this.speed;
      const angle = Math.atan2(dy, dx);
      
      this.petX += Math.cos(angle) * currentSpeed;
      this.petY += Math.sin(angle) * currentSpeed;

      // Restrict pet coordinates to screen dimensions
      this.constrainPetBounds();

      // Alternate running frames for pixel animation
      if (this.frameCount % 2 === 0) {
        this.sprite.src = 'assets/pixel_run1.png';
      } else {
        this.sprite.src = 'assets/pixel_run2.png';
      }

      // Flip sprite based on travel direction
      // pixel_run1/run2 face LEFT by default.
      if (dx < 0) {
        this.sprite.style.transform = 'scaleX(1)'; // travel left
      } else {
        this.sprite.style.transform = 'scaleX(-1)'; // travel right
      }

      this.updatePetPositionDOM();

      // Random comments occasionally during chase
      if (Math.random() < 0.05 && this.frameCount % 30 === 0) {
        this.say(this.dialogues.chasing[Math.floor(Math.random() * this.dialogues.chasing.length)]);
      }

    } else {
      // Arrived at cursor destination!
      if (this.stats.state === 'chasing' || this.stats.state === 'zoomies') {
        this.setState('idle');
        this.sprite.src = 'assets/pixel_idle.png';
      }

      this.idleTime++;

      // After 30 frames (3 seconds) of idling, go to sleep
      if (this.idleTime > 35) {
        this.setState('sleeping');
        this.say("Time for a quick nap... Zzz.");
      }
    }
  },

  triggerWakeAlert() {
    this.isAlertActive = true;
    this.chaseDelayTimer = 400; // delay chase for 400ms
    SoundEffects.play('chirp');

    this.alertBubble.classList.add('active');
    this.sprite.src = 'assets/pixel_alert.png';
    
    setTimeout(() => {
      this.alertBubble.classList.remove('active');
      this.isAlertActive = false;
      this.isSleeping = false;
    }, 600);
  },

  constrainPetBounds() {
    const minX = 0;
    const maxX = window.innerWidth - 64;
    const minY = 0;
    const maxY = window.innerHeight - 64;

    this.petX = Math.max(minX, Math.min(maxX, this.petX));
    this.petY = Math.max(minY, Math.min(maxY, this.petY));
  },

  updatePetPositionDOM() {
    this.pet.style.left = `${this.petX}px`;
    this.pet.style.top = `${this.petY}px`;
  },

  // --- Wandering AI fallback when cursor chase is OFF ---
  executeWanderingAI() {
    this.setState('idle');
    this.sprite.src = 'assets/pixel_idle.png';
    
    if (Math.random() < 0.15 && this.frameCount % 20 === 0) {
      // Pick a random spot to jump to or walk to
      this.petX += (Math.random() - 0.5) * 60;
      this.petY += (Math.random() - 0.5) * 60;
      this.constrainPetBounds();
      this.updatePetPositionDOM();
      
      SoundEffects.play('jump');
      this.sprite.classList.add('pet-tap');
      setTimeout(() => this.sprite.classList.remove('pet-tap'), 300);
    }
  },

  // --- Interactions & Actions ---
  wakeUp() {
    this.isSleeping = false;
    this.idleTime = 0;
    this.sleepToggle.checked = false;
    this.triggerWakeAlert();
    this.setState('idle');
  },

  handlePetClick() {
    if (this.isSleeping) {
      this.wakeUp();
      return;
    }
    
    SoundEffects.play('jump');
    this.spawnParticles('❤️', 6);
    this.stats.happiness = Math.min(100, this.stats.happiness + 15);
    this.saveStats();
    this.updateUIStats();

    // Trigger bounce tap animation
    this.sprite.classList.add('pet-spin');
    setTimeout(() => this.sprite.classList.remove('pet-spin'), 500);

    const happyQuotes = [
      "Aww, thanks for the headpats! 🥰",
      "I love sitting on your screen! ✨",
      "Happiness levels: 100%! Ready to run!",
      "Let's write bug-free code today! 💻"
    ];
    this.say(happyQuotes[Math.floor(Math.random() * happyQuotes.length)]);
  },

  feedCookie() {
    if (this.isSleeping) this.wakeUp();
    SoundEffects.play('powerup');
    SoundEffects.play('slurp');

    this.spawnParticles('🍪', 4);
    this.stats.happiness = Math.min(100, this.stats.happiness + 10);
    this.stats.energy = Math.min(100, this.stats.energy + 20);
    this.saveStats();
    this.updateUIStats();

    this.say("Yummy cookie! Synthesizing sugar rush... 🍪");
    this.sprite.classList.add('pet-tap');
    setTimeout(() => this.sprite.classList.remove('pet-tap'), 300);
  },

  giveCoffee() {
    if (this.isSleeping) this.wakeUp();
    SoundEffects.play('powerup');
    SoundEffects.play('slurp');

    this.spawnParticles('☕', 5);
    this.stats.energy = 100;
    this.setState('zoomies');
    this.saveStats();
    this.updateUIStats();

    this.say("COFFEE DETECTED! INITIATING OVERCLOCK ZOOMIES! ⚡⚡☕");
    this.toast("Overclock Zoomies: speed is doubled!");
    
    // Zoomies runs for 6 seconds, then settles
    setTimeout(() => {
      if (this.stats.state === 'zoomies' || this.stats.state === 'chasing') {
        this.setState('idle');
        this.say("Phew! That caffeine crash is real. Settle down.");
      }
    }, 6000);
  },

  triggerCodeReview() {
    if (this.isSleeping) this.wakeUp();
    SoundEffects.play('chirp');

    const reviews = [
      "Checking pointer logic... Looks memory safe! 🔍",
      "O(1) complexity target achieved. Excellent code! 🚀",
      "Are you compiling to WASM? Sleek! 🕸️",
      "Git commit message suggestion: 'added pixel companion' 💾",
      "Did you write tests? Let's check those coverage bars! 📊"
    ];
    this.say(reviews[Math.floor(Math.random() * reviews.length)], 4000);
  },

  // --- Pomodoro Workspace System ---
  timerInterval: null,
  timeLeft: 25 * 60,
  timerMode: 'focus', // focus, break
  timerRunning: false,

  togglePomodoro() {
    SoundEffects.play('click');
    if (this.timerRunning) {
      clearInterval(this.timerInterval);
      this.timerRunning = false;
      this.btnTimerToggle.querySelector('span').textContent = 'Start';
      this.btnTimerToggle.querySelector('svg').innerHTML = '<polygon points="5 3 19 12 5 21 5 3"></polygon>';
      this.timerStateText.textContent = 'Timer Paused';
      this.setState('idle');
    } else {
      this.timerRunning = true;
      this.btnTimerToggle.querySelector('span').textContent = 'Pause';
      this.btnTimerToggle.querySelector('svg').innerHTML = '<rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect>';
      
      if (this.timerMode === 'focus') {
        this.timerStateText.textContent = 'Focusing...';
        this.setState('working');
        this.say("Deep work session. I'll stay focused too! 💻");
      } else {
        this.timerStateText.textContent = 'Break Time';
        this.setState('sleeping');
        this.say("Break time! Let's snooze... Zzz.");
      }

      this.timerInterval = setInterval(() => this.tickPomodoro(), 1000);
    }
  },

  resetPomodoro() {
    SoundEffects.play('click');
    clearInterval(this.timerInterval);
    this.timerRunning = false;
    this.timerMode = 'focus';
    this.timeLeft = 25 * 60;
    this.timerDisplay.textContent = "25:00";
    this.timerStateText.textContent = "Ready to focus";
    this.btnTimerToggle.querySelector('span').textContent = 'Start';
    this.btnTimerToggle.querySelector('svg').innerHTML = '<polygon points="5 3 19 12 5 21 5 3"></polygon>';
    this.setState('idle');
  },

  tickPomodoro() {
    if (this.timeLeft > 0) {
      this.timeLeft--;
      const mins = Math.floor(this.timeLeft / 60).toString().padStart(2, '0');
      const secs = (this.timeLeft % 60).toString().padStart(2, '0');
      this.timerDisplay.textContent = `${mins}:${secs}`;
    } else {
      clearInterval(this.timerInterval);
      this.timerRunning = false;
      SoundEffects.play('alarm');

      if (this.timerMode === 'focus') {
        this.timerMode = 'break';
        this.timeLeft = 5 * 60;
        this.timerDisplay.textContent = "05:00";
        this.timerStateText.textContent = "Take a break!";
        this.setState('sleeping');
        this.say("Focus complete! Go get some water. I'll take a nap. Zzz.", 6000);
      } else {
        this.timerMode = 'focus';
        this.timeLeft = 25 * 60;
        this.timerDisplay.textContent = "25:00";
        this.timerStateText.textContent = "Ready to work!";
        this.wakeUp();
        this.say("Break is over! Time to crush some more bugs! 🔥", 6000);
      }

      this.btnTimerToggle.querySelector('span').textContent = 'Start';
      this.btnTimerToggle.querySelector('svg').innerHTML = '<polygon points="5 3 19 12 5 21 5 3"></polygon>';
    }
  },

  // --- Dynamic Chat Console Responses ---
  handleChatSend() {
    const text = this.chatInput.value.trim().toLowerCase();
    if (!text) return;

    this.chatInput.value = '';
    SoundEffects.play('click');

    let reply = "";

    if (text.includes('hello') || text.includes('hi') || text.includes('hey')) {
      reply = `Hello! I'm ${this.stats.name}. Move your cursor around to play with me! 👾`;
    } else if (text.includes('joke')) {
      const codingJokes = [
        "Why do programmers wear glasses? Because they can't C#! 🤓",
        "A SQL query walks into a bar, walks up to two tables and asks, 'Can I join you?' 📊",
        "Why did the functions break up? They had too many arguments! 😂",
        "There are 10 types of people: those who understand binary, and those who don't!"
      ];
      reply = codingJokes[Math.floor(Math.random() * codingJokes.length)];
    } else if (text.includes('sleep') || text.includes('tired')) {
      reply = "Good idea. Let's rest. Zzz...";
      this.setState('sleeping');
    } else if (text.includes('git') || text.includes('commit')) {
      reply = "Don't forget to push! `git push origin main` 🚀";
    } else if (text.includes('dance') || text.includes('jump')) {
      reply = "Let's dance! Check this spin out!";
      SoundEffects.play('jump');
      this.sprite.classList.add('pet-spin');
      setTimeout(() => this.sprite.classList.remove('pet-spin'), 500);
    } else if (text.includes('sayan')) {
      reply = "Sayan is coding right now! We are matching our outfits today. 😎";
    } else {
      const randoms = [
        "Move your cursor around, I will chase it! 🎯",
        "Keep up the great work! You're an awesome dev! 🚀",
        "LGTM! Clean syntax detected! 🔍",
        "Feed me a cookie or give me some coffee! ☕🍪"
      ];
      reply = randoms[Math.floor(Math.random() * randoms.length)];
    }

    this.say(reply);
  }
};

// Start application
PetApp.init();

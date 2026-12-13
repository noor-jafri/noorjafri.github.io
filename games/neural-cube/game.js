(function () {
  'use strict';

  const STORAGE_KEY = 'neural-cube-best';
  const FACE_COLORS = {
    top: 0x4a9eff,
    bottom: 0xffffff,
    left: 0x4cff4a,
    right: 0xff9a4a,
    front: 0xff4a4a,
    back: 0xffea4a
  };

  const FACE_HEX = {
    top: '#4a9eff',
    bottom: '#ffffff',
    left: '#4cff4a',
    right: '#ff9a4a',
    front: '#ff4a4a',
    back: '#ffea4a'
  };

  const FACE_NAMES = ['top', 'bottom', 'left', 'right', 'front', 'back'];
  const FACE_KEYS = { '1': 'top', '2': 'bottom', '3': 'left', '4': 'right', '5': 'front', '6': 'back' };

  let scene, camera, renderer, cube, cubeGroup;
  let isRotating = false;
  let targetRotation = { x: 0, y: 0 };
  let currentRotation = { x: 0, y: 0 };
  let isDragging = false;
  let previousMousePosition = { x: 0, y: 0 };
  let faceMaterials = {};

  let gameState = {
    phase: 'idle',
    level: 1,
    score: 0,
    streak: 0,
    best: 0,
    pattern: [],
    playerInput: [],
    inputIndex: 0,
    timeLeft: 0,
    timer: null,
    showTimer: null
  };

  const $ = (id) => document.getElementById(id);

  function init() {
    loadBest();
    setupThreeJS();
    setupEventListeners();
    updateUI();
  }

  function loadBest() {
    try {
      gameState.best = parseInt(localStorage.getItem(STORAGE_KEY)) || 0;
    } catch (e) {
      gameState.best = 0;
    }
  }

  function saveBest() {
    try {
      localStorage.setItem(STORAGE_KEY, gameState.best.toString());
    } catch (e) {}
  }

  function setupThreeJS() {
    const container = $('cube-container');
    const width = container.clientWidth;
    const height = container.clientHeight;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    camera.position.z = 5;

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    cubeGroup = new THREE.Group();
    scene.add(cubeGroup);

    const geometry = new THREE.BoxGeometry(2, 2, 2);
    
    FACE_NAMES.forEach(face => {
      faceMaterials[face] = new THREE.MeshPhongMaterial({
        color: FACE_COLORS[face],
        transparent: true,
        opacity: 0.85,
        shininess: 60
      });
    });

    const materials = [
      faceMaterials.right,
      faceMaterials.left,
      faceMaterials.top,
      faceMaterials.bottom,
      faceMaterials.front,
      faceMaterials.back
    ];

    cube = new THREE.Mesh(geometry, materials);
    cubeGroup.add(cube);

    const edges = new THREE.EdgesGeometry(geometry);
    const lineMaterial = new THREE.LineBasicMaterial({ color: 0x000000, linewidth: 2 });
    const wireframe = new THREE.LineSegments(edges, lineMaterial);
    cube.add(wireframe);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0xffffff, 0.8);
    pointLight.position.set(5, 5, 5);
    scene.add(pointLight);

    const pointLight2 = new THREE.PointLight(0xffffff, 0.4);
    pointLight2.position.set(-5, -3, 3);
    scene.add(pointLight2);

    cubeGroup.rotation.x = -0.3;
    cubeGroup.rotation.y = 0.5;
    targetRotation.x = cubeGroup.rotation.x;
    targetRotation.y = cubeGroup.rotation.y;

    animate();
  }

  function animate() {
    requestAnimationFrame(animate);

    if (!isDragging) {
      cubeGroup.rotation.x += (targetRotation.x - cubeGroup.rotation.x) * 0.1;
      cubeGroup.rotation.y += (targetRotation.y - cubeGroup.rotation.y) * 0.1;
    }

    if (isRotating) {
      cubeGroup.rotation.y += 0.02;
      if (cubeGroup.rotation.y >= targetRotation.y + Math.PI * 2) {
        isRotating = false;
        targetRotation.y = cubeGroup.rotation.y % (Math.PI * 2);
      }
    }

    renderer.render(scene, camera);
  }

  function setupEventListeners() {
    const container = $('cube-container');

    container.addEventListener('mousedown', (e) => {
      if (gameState.phase !== 'input') return;
      isDragging = true;
      previousMousePosition = { x: e.clientX, y: e.clientY };
    });

    container.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const deltaX = e.clientX - previousMousePosition.x;
      const deltaY = e.clientY - previousMousePosition.y;
      cubeGroup.rotation.y += deltaX * 0.01;
      cubeGroup.rotation.x += deltaY * 0.01;
      targetRotation.x = cubeGroup.rotation.x;
      targetRotation.y = cubeGroup.rotation.y;
      previousMousePosition = { x: e.clientX, y: e.clientY };
    });

    container.addEventListener('mouseup', () => isDragging = false);
    container.addEventListener('mouseleave', () => isDragging = false);

    container.addEventListener('touchstart', (e) => {
      if (gameState.phase !== 'input') return;
      isDragging = true;
      previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    });

    container.addEventListener('touchmove', (e) => {
      if (!isDragging) return;
      e.preventDefault();
      const deltaX = e.touches[0].clientX - previousMousePosition.x;
      const deltaY = e.touches[0].clientY - previousMousePosition.y;
      cubeGroup.rotation.y += deltaX * 0.01;
      cubeGroup.rotation.x += deltaY * 0.01;
      targetRotation.x = cubeGroup.rotation.x;
      targetRotation.y = cubeGroup.rotation.y;
      previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    });

    container.addEventListener('touchend', () => isDragging = false);

    document.querySelectorAll('.face-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (gameState.phase !== 'input') return;
        handleFaceInput(btn.dataset.face);
      });
    });

    $('start-btn').addEventListener('click', startGame);
    $('restart-btn').addEventListener('click', resetGame);
    $('play-again-btn').addEventListener('click', () => {
      $('result-card').classList.add('hidden');
      $('start-btn').classList.remove('hidden');
      resetGame();
    });
    $('menu-btn').addEventListener('click', () => {
      $('result-card').classList.add('hidden');
      $('start-btn').classList.remove('hidden');
      resetGame();
    });

    document.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && gameState.phase === 'input') {
        e.preventDefault();
        rotateCube();
      }
      if (FACE_KEYS[e.key] && gameState.phase === 'input') {
        handleFaceInput(FACE_KEYS[e.key]);
      }
    });

    window.addEventListener('resize', onResize);
  }

  function onResize() {
    const container = $('cube-container');
    const width = container.clientWidth;
    const height = container.clientHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }

  function rotateCube() {
    if (isRotating) return;
    isRotating = true;
    targetRotation.y = cubeGroup.rotation.y + Math.PI * 2;
  }

  function startGame() {
    gameState.phase = 'memorize';
    gameState.level = 1;
    gameState.score = 0;
    gameState.streak = 0;
    gameState.pattern = [];
    gameState.playerInput = [];
    gameState.inputIndex = 0;

    $('start-btn').classList.add('hidden');
    $('result-card').classList.add('hidden');
    updateUI();
    startRound();
  }

  function resetGame() {
    gameState.phase = 'idle';
    gameState.level = 1;
    gameState.score = 0;
    gameState.streak = 0;
    gameState.pattern = [];
    gameState.playerInput = [];
    gameState.inputIndex = 0;

    if (gameState.timer) clearInterval(gameState.timer);
    if (gameState.showTimer) clearTimeout(gameState.showTimer);

    $('start-btn').classList.remove('hidden');
    $('result-card').classList.add('hidden');
    resetCubeFaces();
    updateUI();
  }

  function startRound() {
    gameState.phase = 'memorize';
    gameState.playerInput = [];
    gameState.inputIndex = 0;

    const patternLength = Math.min(3 + Math.floor(gameState.level / 2), 12);
    gameState.pattern = generatePattern(patternLength);
    
    $('message').textContent = `Level ${gameState.level} - Memorize the sequence!`;
    $('message').className = 'status-bar';
    $('face-count').textContent = gameState.pattern.length;
    $('pattern-text').textContent = `0 / ${gameState.pattern.length}`;
    $('pattern-fill').style.width = '0%';
    $('timer').textContent = '--';

    disableFaceButtons();
    showPattern();
  }

  function generatePattern(length) {
    const pattern = [];
    for (let i = 0; i < length; i++) {
      pattern.push(FACE_NAMES[Math.floor(Math.random() * FACE_NAMES.length)]);
    }
    return pattern;
  }

  function showPattern() {
    resetCubeFaces();
    let index = 0;
    
    function showNext() {
      if (index >= gameState.pattern.length) {
        setTimeout(() => {
          resetCubeFaces();
          startInputPhase();
        }, 500);
        return;
      }

      const face = gameState.pattern[index];
      flashFace(face, true);
      playTone(400 + index * 50, 0.15);
      
      setTimeout(() => {
        dimFace(face);
        setTimeout(() => {
          index++;
          showNext();
        }, 200);
      }, 600);
    }

    showNext();
  }

  function startInputPhase() {
    gameState.phase = 'input';
    gameState.timeLeft = Math.max(10, 20 - gameState.level);
    
    $('message').textContent = `Your turn! Select ${gameState.pattern.length} faces.`;
    enableFaceButtons();

    gameState.timer = setInterval(() => {
      gameState.timeLeft--;
      $('timer').textContent = gameState.timeLeft;
      if (gameState.timeLeft <= 0) {
        endRound(false);
      }
    }, 1000);
  }

  function handleFaceInput(face) {
    if (gameState.phase !== 'input') return;

    const expected = gameState.pattern[gameState.inputIndex];
    const btn = document.querySelector(`[data-face="${face}"]`);

    if (face === expected) {
      gameState.inputIndex++;
      gameState.streak++;
      
      const points = 10 * (1 + Math.floor(gameState.streak / 5));
      gameState.score += points;
      
      flashFace(face, true);
      btn.classList.add('correct');
      playTone(660, 0.1);
      
      setTimeout(() => {
        dimFace(face);
        btn.classList.remove('correct');
      }, 200);

      $('pattern-text').textContent = `${gameState.inputIndex} / ${gameState.pattern.length}`;
      $('pattern-fill').style.width = `${(gameState.inputIndex / gameState.pattern.length) * 100}%`;
      updateUI();

      if (gameState.inputIndex >= gameState.pattern.length) {
        endRound(true);
      }
    } else {
      btn.classList.add('incorrect');
      playTone(200, 0.2);
      setTimeout(() => btn.classList.remove('incorrect'), 300);
      endRound(false);
    }
  }

  function endRound(success) {
    clearInterval(gameState.timer);
    gameState.phase = 'result';

    if (success) {
      const bonus = gameState.level * 50;
      gameState.score += bonus;
      gameState.level++;
      
      if (gameState.score > gameState.best) {
        gameState.best = gameState.score;
        saveBest();
      }

      $('message').textContent = `Perfect! +${bonus} bonus points!`;
      $('message').className = 'status-bar success';
      playTone(523, 0.1);
      setTimeout(() => playTone(659, 0.1), 100);
      setTimeout(() => playTone(784, 0.15), 200);

      setTimeout(() => {
        if (gameState.phase === 'result') {
          startRound();
        }
      }, 1500);
    } else {
      gameState.streak = 0;
      
      $('message').textContent = 'Wrong! Game Over.';
      $('message').className = 'status-bar error';

      if (gameState.score > gameState.best) {
        gameState.best = gameState.score;
        saveBest();
      }

      showResults();
    }

    updateUI();
  }

  function showResults() {
    $('result-title').textContent = gameState.timeLeft <= 0 ? 'Time Up!' : 'Wrong Sequence!';
    $('result-text').textContent = `You reached level ${gameState.level} with a streak of ${gameState.streak} correct.`;
    $('final-score').textContent = gameState.score;
    $('result-card').classList.remove('hidden');
    disableFaceButtons();
  }

  function flashFace(face, highlight = false) {
    if (faceMaterials[face]) {
      faceMaterials[face].emissive = new THREE.Color(0xffffff);
      faceMaterials[face].emissiveIntensity = highlight ? 0.5 : 0.3;
      faceMaterials[face].opacity = 1;
    }
  }

  function dimFace(face) {
    if (faceMaterials[face]) {
      faceMaterials[face].emissive = new THREE.Color(0x000000);
      faceMaterials[face].emissiveIntensity = 0;
      faceMaterials[face].opacity = 0.85;
    }
  }

  function resetCubeFaces() {
    FACE_NAMES.forEach(face => dimFace(face));
  }

  function enableFaceButtons() {
    document.querySelectorAll('.face-btn').forEach(btn => btn.disabled = false);
  }

  function disableFaceButtons() {
    document.querySelectorAll('.face-btn').forEach(btn => btn.disabled = true);
  }

  function updateUI() {
    $('score').textContent = gameState.score;
    $('best').textContent = gameState.best;
    $('level').textContent = gameState.level;
    $('streak').textContent = gameState.streak;
  }

  function playTone(freq, duration) {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.value = 0.1;
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

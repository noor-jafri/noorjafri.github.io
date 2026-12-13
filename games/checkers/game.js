(function () {
  'use strict';

  const EMPTY = 0;
  const DARK = 1;
  const LIGHT = 2;
  const DARK_KING = 3;
  const LIGHT_KING = 4;

  let board = [];
  let currentPlayer = DARK;
  let selectedPiece = null;
  let validMoves = [];
  let vsAI = false;
  let moveHistory = [];
  let captures = { dark: 0, light: 0 };
  let totalMoves = 0;
  let mustCapture = false;

  const $ = (id) => document.getElementById(id);

  function init() {
    createBoard();
    setupEventListeners();
    updateUI();
  }

  function createBoard() {
    board = [];
    for (let row = 0; row < 8; row++) {
      board[row] = [];
      for (let col = 0; col < 8; col++) {
        if ((row + col) % 2 === 1) {
          if (row < 3) {
            board[row][col] = DARK;
          } else if (row > 4) {
            board[row][col] = LIGHT;
          } else {
            board[row][col] = EMPTY;
          }
        } else {
          board[row][col] = EMPTY;
        }
      }
    }
    renderBoard();
  }

  function renderBoard() {
    const boardEl = $('board');
    boardEl.innerHTML = '';

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const cell = document.createElement('div');
        cell.className = `cell ${(row + col) % 2 === 0 ? 'light' : 'dark'}`;
        cell.dataset.row = row;
        cell.dataset.col = col;

        const piece = board[row][col];
        if (piece !== EMPTY) {
          const pieceEl = document.createElement('div');
          pieceEl.className = 'piece';
          
          if (piece === DARK || piece === DARK_KING) {
            pieceEl.classList.add('dark');
          } else {
            pieceEl.classList.add('light');
          }
          
          if (piece === DARK_KING || piece === LIGHT_KING) {
            pieceEl.classList.add('king');
          }

          if (selectedPiece && selectedPiece.row === row && selectedPiece.col === col) {
            pieceEl.classList.add('selected');
          }

          pieceEl.dataset.row = row;
          pieceEl.dataset.col = col;
          cell.appendChild(pieceEl);
        }

        boardEl.appendChild(cell);
      }
    }

    highlightValidMoves();
  }

  function highlightValidMoves() {
    document.querySelectorAll('.cell').forEach(cell => {
      cell.classList.remove('valid-move', 'capture-move');
    });

    validMoves.forEach(move => {
      const cell = document.querySelector(`.cell[data-row="${move.row}"][data-col="${move.col}"]`);
      if (cell) {
        cell.classList.add('valid-move');
        if (move.capture) {
          cell.classList.add('capture-move');
        }
      }
    });
  }

  function setupEventListeners() {
    $('board').addEventListener('click', handleBoardClick);
    $('vs-ai-btn').addEventListener('click', () => setGameMode(true));
    $('vs-human-btn').addEventListener('click', () => setGameMode(false));
    $('undo-btn').addEventListener('click', undoMove);
    $('new-game-btn').addEventListener('click', resetGame);
    $('play-again-btn').addEventListener('click', () => {
      $('game-over-modal').classList.add('hidden');
      resetGame();
    });
    $('close-modal-btn').addEventListener('click', () => {
      $('game-over-modal').classList.add('hidden');
    });
  }

  function setGameMode(ai) {
    vsAI = ai;
    $('vs-ai-btn').classList.toggle('active', ai);
    $('vs-human-btn').classList.toggle('active', !ai);
    resetGame();
  }

  function handleBoardClick(e) {
    const cell = e.target.closest('.cell');
    const piece = e.target.closest('.piece');

    if (!cell) return;

    const row = parseInt(cell.dataset.row);
    const col = parseInt(cell.dataset.col);

    if (piece && !piece.classList.contains('selected')) {
      const pieceType = board[row][col];
      
      if ((currentPlayer === DARK && (pieceType === DARK || pieceType === DARK_KING)) ||
          (currentPlayer === LIGHT && (pieceType === LIGHT || pieceType === LIGHT_KING))) {
        
        if (mustCapture && !hasCaptureMoves(row, col)) {
          updateStatus('You must capture!');
          return;
        }

        selectPiece(row, col);
      }
    } else if (selectedPiece) {
      const move = validMoves.find(m => m.row === row && m.col === col);
      if (move) {
        executeMove(move);
      } else {
        deselectPiece();
      }
    }
  }

  function selectPiece(row, col) {
    selectedPiece = { row, col };
    validMoves = getValidMoves(row, col);
    
    if (mustCapture) {
      validMoves = validMoves.filter(m => m.capture);
    }
    
    renderBoard();
  }

  function deselectPiece() {
    selectedPiece = null;
    validMoves = [];
    renderBoard();
  }

  function getValidMoves(row, col) {
    const piece = board[row][col];
    const moves = [];
    const isKing = piece === DARK_KING || piece === LIGHT_KING;
    const isDark = piece === DARK || piece === DARK_KING;

    let directions = [];
    if (isKing) {
      directions = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    } else if (isDark) {
      directions = [[1, -1], [1, 1]];
    } else {
      directions = [[-1, -1], [-1, 1]];
    }

    for (const [dr, dc] of directions) {
      const newRow = row + dr;
      const newCol = col + dc;

      if (isValidCell(newRow, newCol)) {
        if (board[newRow][newCol] === EMPTY) {
          if (!mustCapture) {
            moves.push({ row: newRow, col: newCol, capture: false });
          }
        } else if (isEnemy(piece, board[newRow][newCol])) {
          const jumpRow = newRow + dr;
          const jumpCol = newCol + dc;
          if (isValidCell(jumpRow, jumpCol) && board[jumpRow][jumpCol] === EMPTY) {
            moves.push({ 
              row: jumpRow, 
              col: jumpCol, 
              capture: true, 
              capturedRow: newRow, 
              capturedCol: newCol 
            });
          }
        }
      }
    }

    const backwards = isKing ? [] : isDark ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
    for (const [dr, dc] of backwards) {
      if (isKing) continue;
      
      const newRow = row + dr;
      const newCol = col + dc;

      if (isValidCell(newRow, newCol) && isEnemy(piece, board[newRow][newCol])) {
        const jumpRow = newRow + dr;
        const jumpCol = newCol + dc;
        if (isValidCell(jumpRow, jumpCol) && board[jumpRow][jumpCol] === EMPTY) {
          moves.push({ 
            row: jumpRow, 
            col: jumpCol, 
            capture: true, 
            capturedRow: newRow, 
            capturedCol: newCol 
          });
        }
      }
    }

    return moves;
  }

  function hasCaptureMoves(row, col) {
    return getValidMoves(row, col).some(m => m.capture);
  }

  function playerHasCaptureMoves(player) {
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = board[row][col];
        if (piece !== EMPTY && 
            ((player === DARK && (piece === DARK || piece === DARK_KING)) ||
             (player === LIGHT && (piece === LIGHT || piece === LIGHT_KING)))) {
          if (hasCaptureMoves(row, col)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  function isValidCell(row, col) {
    return row >= 0 && row < 8 && col >= 0 && col < 8;
  }

  function isEnemy(piece1, piece2) {
    if (piece2 === EMPTY) return false;
    const isDark1 = piece1 === DARK || piece1 === DARK_KING;
    const isDark2 = piece2 === DARK || piece2 === DARK_KING;
    return isDark1 !== isDark2;
  }

  function executeMove(move) {
    const { row: fromRow, col: fromCol } = selectedPiece;
    const piece = board[fromRow][fromCol];

    moveHistory.push({
      from: { row: fromRow, col: fromCol },
      to: { row: move.row, col: move.col },
      piece,
      capture: move.capture,
      capturedPiece: move.capture ? board[move.capturedRow][move.capturedCol] : null,
      capturedPos: move.capture ? { row: move.capturedRow, col: move.capturedCol } : null,
      player: currentPlayer
    });

    board[move.row][move.col] = piece;
    board[fromRow][fromCol] = EMPTY;

    if (move.capture) {
      board[move.capturedRow][move.capturedCol] = EMPTY;
      if (currentPlayer === DARK) {
        captures.dark++;
      } else {
        captures.light++;
      }
    }

    if ((piece === DARK && move.row === 7) || (piece === LIGHT && move.row === 0)) {
      board[move.row][move.col] = piece === DARK ? DARK_KING : LIGHT_KING;
    }

    totalMoves++;

    if (move.capture && hasCaptureMoves(move.row, move.col)) {
      selectedPiece = { row: move.row, col: move.col };
      validMoves = getValidMoves(move.row, move.col).filter(m => m.capture);
      mustCapture = true;
      renderBoard();
      updateStatus(`${currentPlayer === DARK ? 'Dark' : 'Light'} must continue capturing!`);
      return;
    }

    deselectPiece();
    switchPlayer();
    checkGameOver();
  }

  function switchPlayer() {
    currentPlayer = currentPlayer === DARK ? LIGHT : DARK;
    mustCapture = playerHasCaptureMoves(currentPlayer);
    updateUI();

    if (vsAI && currentPlayer === LIGHT) {
      setTimeout(aiMove, 500);
    }
  }

  function aiMove() {
    const allMoves = [];

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = board[row][col];
        if (piece === LIGHT || piece === LIGHT_KING) {
          const moves = getValidMoves(row, col);
          moves.forEach(m => {
            allMoves.push({ from: { row, col }, to: m });
          });
        }
      }
    }

    if (allMoves.length === 0) {
      endGame(DARK);
      return;
    }

    const captureMoves = allMoves.filter(m => m.to.capture);
    const movesToConsider = captureMoves.length > 0 ? captureMoves : allMoves;
    const chosen = movesToConsider[Math.floor(Math.random() * movesToConsider.length)];

    selectedPiece = chosen.from;
    validMoves = [chosen.to];
    mustCapture = chosen.to.capture && playerHasCaptureMoves(LIGHT);
    
    executeMove(chosen.to);
  }

  function undoMove() {
    if (moveHistory.length === 0) return;

    const lastMove = moveHistory.pop();
    board[lastMove.from.row][lastMove.from.col] = lastMove.piece;
    board[lastMove.to.row][lastMove.to.col] = EMPTY;

    if (lastMove.capture) {
      board[lastMove.capturedPos.row][lastMove.capturedPos.col] = lastMove.capturedPiece;
      if (lastMove.player === DARK) {
        captures.dark--;
      } else {
        captures.light--;
      }
    }

    currentPlayer = lastMove.player;
    totalMoves--;
    mustCapture = playerHasCaptureMoves(currentPlayer);
    deselectPiece();
    updateUI();
  }

  function checkGameOver() {
    let darkPieces = 0;
    let lightPieces = 0;
    let darkMoves = 0;
    let lightMoves = 0;

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = board[row][col];
        if (piece === DARK || piece === DARK_KING) {
          darkPieces++;
          darkMoves += getValidMoves(row, col).length;
        } else if (piece === LIGHT || piece === LIGHT_KING) {
          lightPieces++;
          lightMoves += getValidMoves(row, col).length;
        }
      }
    }

    if (darkPieces === 0) {
      endGame(LIGHT);
    } else if (lightPieces === 0) {
      endGame(DARK);
    } else if (currentPlayer === DARK && darkMoves === 0) {
      endGame(LIGHT);
    } else if (currentPlayer === LIGHT && lightMoves === 0) {
      endGame(DARK);
    }
  }

  function endGame(winner) {
    $('winner-text').textContent = `${winner === DARK ? 'DARK' : 'LIGHT'} WINS!`;
    $('game-stats').textContent = `${captures.dark + captures.light} captures · ${totalMoves} moves`;
    $('game-over-modal').classList.remove('hidden');
  }

  function updateUI() {
    $('dark-captures').textContent = `${captures.dark} capture${captures.dark !== 1 ? 's' : ''}`;
    $('light-captures').textContent = `${captures.light} capture${captures.light !== 1 ? 's' : ''}`;

    $('player-dark').classList.toggle('active', currentPlayer === DARK);
    $('player-light').classList.toggle('active', currentPlayer === LIGHT);

    updateStatus(`${currentPlayer === DARK ? 'Dark' : 'Light'}'s turn${mustCapture ? ' (must capture!)' : ''}`);
  }

  function updateStatus(text) {
    $('status').textContent = text;
  }

  function resetGame() {
    currentPlayer = DARK;
    selectedPiece = null;
    validMoves = [];
    moveHistory = [];
    captures = { dark: 0, light: 0 };
    totalMoves = 0;
    mustCapture = false;
    createBoard();
    updateUI();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

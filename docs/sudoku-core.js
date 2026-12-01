(function () {
  // Sudoku v0.1: prebuilt puzzles, values, pencil marks, mistakes, undo. No DOM.
  const PUZZLES = {
    easy: [
      {
        puzzle: '810095060400200903703061052100000006300652178507140009280730091070800230900006004',
        solution: '812395467456287913793461852128973546349652178567148329285734691674819235931526784'
      },
      {
        puzzle: '008309465600005070975004283806932704009000020050000301091603040307490002080020906',
        solution: '128379465643285179975164283816932754439517628752846391291653847367498512584721936'
      },
      {
        puzzle: '007503000046892030053710098300000075400300916005920004581000769900005043704089100',
        solution: '897543621146892537253716498319468275428357916675921384581234769962175843734689152'
      }
    ],
    medium: [
      {
        puzzle: '010926004200100500037000010690400000003069140401300650000605000005897400106000900',
        solution: '518926734264173598937548216692451387853769142471382659749615823325897461186234975'
      },
      {
        puzzle: '004000080008400070600035004060704018781003000900180000270950800010040256003260000',
        solution: '124679385538412679697835124365724918781593462942186537276951843819347256453268791'
      },
      {
        puzzle: '040623007608740300200000006092000030063905004005200000520004008081500060004008905',
        solution: '149623857658741392237859146792486531863915274415237689526394718981572463374168925'
      }
    ],
    hard: [
      {
        puzzle: '050380006060000089000400500900002018002000007000790300000900062080000095194600000',
        solution: '751389246463251789829467531947532618632814957518796324375948162286173495194625873'
      },
      {
        puzzle: '006070030097008004800000970000400083060000007289000005050000000970004026600520000',
        solution: '546179832197238654823645971715496283364852197289713465452967318971384526638521749'
      },
      {
        puzzle: '034000090600000403018000002062400300001090800409007000720509000000000007043701000',
        solution: '234678591697152483518943762862415379371296845459837216726589134185364927943721658'
      }
    ]
  };

  function digits(value) {
    return value.split('').map((digit) => Number(digit));
  }

  function toGrid(value) {
    const flat = digits(value);
    return Array.from({ length: 9 }, (unused, row) => flat.slice(row * 9, row * 9 + 9));
  }

  function createNotes() {
    return Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => new Set()));
  }

  function cloneNotes(notes) {
    return notes.map((row) => row.map((cell) => new Set(cell)));
  }

  function create(difficulty, puzzleIndex) {
    const level = PUZZLES[difficulty] ? difficulty : 'easy';
    const list = PUZZLES[level];
    const index = Number.isInteger(puzzleIndex)
      ? Math.max(0, Math.min(list.length - 1, puzzleIndex))
      : Math.floor(Math.random() * list.length);
    const entry = list[index];
    const board = toGrid(entry.puzzle);
    const solution = toGrid(entry.solution);
    const given = board.map((row) => row.map((value) => value !== 0));
    return {
      difficulty: level,
      puzzleIndex: index,
      board,
      solution,
      given,
      notes: createNotes(),
      mistakes: 0,
      phase: 'playing',
      undoStack: []
    };
  }

  function snapshot(state) {
    return {
      board: state.board.map((row) => row.slice()),
      notes: cloneNotes(state.notes),
      mistakes: state.mistakes,
      phase: state.phase
    };
  }

  function pushUndo(state) {
    state.undoStack.push(snapshot(state));
  }

  function isSolved(state) {
    return state.board.every((row, rowIndex) => (
      row.every((value, colIndex) => value === state.solution[rowIndex][colIndex])
    ));
  }

  function peerCells(row, col) {
    const cells = [];
    for (let index = 0; index < 9; index += 1) {
      if (index !== col) cells.push({ row, col: index });
      if (index !== row) cells.push({ row: index, col });
    }
    const boxRow = Math.floor(row / 3) * 3;
    const boxCol = Math.floor(col / 3) * 3;
    for (let r = boxRow; r < boxRow + 3; r += 1) {
      for (let c = boxCol; c < boxCol + 3; c += 1) {
        if (r !== row || c !== col) {
          cells.push({ row: r, col: c });
        }
      }
    }
    return cells;
  }

  function removePeerNotes(state, row, col, value) {
    peerCells(row, col).forEach((cell) => {
      state.notes[cell.row][cell.col].delete(value);
    });
  }

  function setValue(state, row, col, value) {
    if (state.phase === 'solved' || state.given[row][col]) {
      return false;
    }
    const next = value === 0 ? 0 : value;
    if (state.board[row][col] === next) {
      if (next === 0 && state.notes[row][col].size === 0) {
        return false;
      }
      pushUndo(state);
      state.board[row][col] = 0;
      state.notes[row][col].clear();
      state.phase = 'playing';
      return true;
    }
    pushUndo(state);
    state.board[row][col] = next;
    state.notes[row][col].clear();
    if (next !== 0) {
      removePeerNotes(state, row, col, next);
      if (next !== state.solution[row][col]) {
        state.mistakes += 1;
      }
    }
    state.phase = isSolved(state) ? 'solved' : 'playing';
    return true;
  }

  function toggleNote(state, row, col, value) {
    if (state.phase === 'solved' || state.given[row][col] || state.board[row][col] !== 0) {
      return false;
    }
    pushUndo(state);
    const notes = state.notes[row][col];
    if (notes.has(value)) {
      notes.delete(value);
    } else {
      notes.add(value);
    }
    return true;
  }

  function erase(state, row, col) {
    if (state.phase === 'solved' || state.given[row][col]) {
      return false;
    }
    if (state.board[row][col] === 0 && state.notes[row][col].size === 0) {
      return false;
    }
    pushUndo(state);
    state.board[row][col] = 0;
    state.notes[row][col].clear();
    state.phase = 'playing';
    return true;
  }

  function undo(state) {
    if (state.undoStack.length === 0) {
      return false;
    }
    const previous = state.undoStack.pop();
    state.board = previous.board;
    state.notes = previous.notes;
    state.mistakes = previous.mistakes;
    state.phase = previous.phase;
    return true;
  }

  function emptyCount(state) {
    return state.board.reduce((total, row) => (
      total + row.filter((value) => value === 0).length
    ), 0);
  }

  function isWrong(state, row, col) {
    const value = state.board[row][col];
    return value !== 0 && value !== state.solution[row][col];
  }

  window.SudokuCore = {
    PUZZLES,
    create,
    setValue,
    toggleNote,
    erase,
    undo,
    emptyCount,
    isWrong,
    isSolved
  };
})();

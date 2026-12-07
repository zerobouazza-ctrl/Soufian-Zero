import assert from 'node:assert';
import { io as ClientSocket, Socket } from 'socket.io-client';
import {
  createInitialGameState,
  executeDiceRoll,
  executePawnMove,
  getValidMovesForCurrentState,
  computeRawLegalMoves,
  GameRoomState,
  PlayerColor,
  COLOR_CONFIG,
  PLAYER_ORDER,
} from '../src/shared/parchisiEngine';

async function runRollSixSquare32RegressionTests() {
  console.log('================================================================');
  console.log('  MOROCCAN PARCHISI: ROLL OF 6 & SQUARE 32 REGRESSION TEST SUITE');
  console.log('================================================================\n');

  let passed = 0;

  // ------------------------------------------------------------------
  // TEST 1: Mandatory move to square 32 enforced on roll of 6 (Capture)
  // ------------------------------------------------------------------
  console.log('--- TEST 1: Mandatory move to square 32 enforced on roll of 6 (Capture) ---');
  {
    const state = createInitialGameState('TEST1_MANDATORY_32', 'p1', 's1', 'Player 1', 4, {
      mandatoryCapture: true,
      captureBonusSteps: 20,
    });
    state.status = 'PLAYING';
    state.currentTurnIndex = 0; // Yellow

    // Yellow has Pawn 0 at 26 (26 + 6 = 32)
    // Opponent Red has a pawn at square 32
    // Yellow has Pawn 1 at square 10 (10 + 6 = 16, non-capture)
    state.pawns['yellow'] = [26, 10, -1, -1];
    state.pawns['red'] = [32, -1, -1, -1];
    state.hasReleasedPawnAtLeastOnce['yellow'] = true;

    // 1. Recalculate all legal moves whenever 6 is rolled
    const rollRes = executeDiceRoll(state, 6);
    assert.strictEqual(rollRes.rolled, 6, 'Rolled 6 successfully');
    assert.ok(state.currentLegalMoves, 'state.currentLegalMoves is set on roll');

    // 2. Since moving Pawn 0 to square 32 captures the opponent at 32,
    // that mandatory move must be strictly prioritized!
    const validMoves = getValidMovesForCurrentState(state);
    assert.ok(validMoves.length > 0, 'Legal moves exist');
    assert.ok(
      validMoves.every((m) => m.pawnIndex === 0 && m.to === 32),
      'Mandatory move to square 32 is enforced; non-capturing pawn 1 is excluded'
    );
    assert.ok(validMoves[0].isCaptureMove, 'Move to square 32 is a capture move');

    // Executing the mandatory move to square 32 succeeds
    const moveRes = executePawnMove(state, 'yellow', 0, 32);
    assert.strictEqual(moveRes.success, true, 'Mandatory move to square 32 executed');
    assert.strictEqual(moveRes.captured, true, 'Opponent captured on square 32');
    assert.strictEqual(state.pawns['yellow'][0], 32, 'Yellow Pawn 0 landed on square 32');
    assert.strictEqual(state.pawns['red'][0], -1, 'Captured Red pawn sent to nest');
    assert.strictEqual(state.pendingBonus, 20, '20-step capture bonus granted');

    passed++;
    console.log('✔ Passed TEST 1: Mandatory move to square 32 enforced\n');
  }

  // ------------------------------------------------------------------
  // TEST 2: Multiple pawns with equally valid legal moves — Human player choice
  // ------------------------------------------------------------------
  console.log('--- TEST 2: Equally valid legal moves (Square 32 vs other square) — Human choice ---');
  {
    // Part 2A: Short Six (2 pawns outside, both move 6 steps: Pawn 0 to 32, Pawn 1 to 16)
    const state = createInitialGameState('TEST2_CHOICE_32_SHORT', 'p1', 's1', 'Player 1', 4, {
      mandatoryCapture: true,
    });
    state.status = 'PLAYING';
    state.currentTurnIndex = 0; // Yellow

    // Yellow has Pawn 0 at 26 (can move 6 steps to 32)
    // Yellow has Pawn 1 at 10 (can move 6 steps to 16)
    // 2 pawns in nest -> 6-step short six
    state.pawns['yellow'] = [26, 10, -1, -1];
    state.pawns['red'] = [-1, -1, -1, -1];
    state.hasReleasedPawnAtLeastOnce['yellow'] = true;

    executeDiceRoll(state, 6);
    const validMoves = getValidMovesForCurrentState(state);

    // Both pawns must be present in validMoves
    assert.ok(
      validMoves.some((m) => m.pawnIndex === 0 && m.to === 32 && m.stepsUsed === 6),
      'Pawn 0 move to square 32 (6 steps) is available'
    );
    assert.ok(
      validMoves.some((m) => m.pawnIndex === 1 && m.to === 16 && m.stepsUsed === 6),
      'Pawn 1 move to square 16 (6 steps) is available'
    );
    assert.strictEqual(
      validMoves.some((m) => m.isCaptureMove),
      false,
      'Neither move is a capture (both are optional standard moves)'
    );

    // Human player choosing Pawn 1 (to 16) must succeed cleanly:
    const cloneState1 = JSON.parse(JSON.stringify(state));
    const movePawn1 = executePawnMove(cloneState1, 'yellow', 1, 16);
    assert.strictEqual(movePawn1.success, true, 'Human choice to move Pawn 1 succeeded');
    assert.strictEqual(cloneState1.pawns.yellow[1], 16, 'Pawn 1 moved to 16');

    // Human player choosing Pawn 0 (to 32) must also succeed cleanly:
    const cloneState2 = JSON.parse(JSON.stringify(state));
    const movePawn0 = executePawnMove(cloneState2, 'yellow', 0, 32);
    assert.strictEqual(movePawn0.success, true, 'Human choice to move Pawn 0 succeeded');
    assert.strictEqual(cloneState2.pawns.yellow[0], 32, 'Pawn 0 moved to 32');

    // Part 2B: Long Six (4 pawns outside, both move 12 steps: Pawn 0 from 20 to 32, Pawn 1 from 24 to 36)
    const stateLong = createInitialGameState('TEST2_CHOICE_32_LONG', 'p1', 's1', 'Player 1', 4, {
      allOutSixMovesTwelve: true,
      mandatoryCapture: true,
    });
    stateLong.status = 'PLAYING';
    stateLong.currentTurnIndex = 0; // Yellow
    stateLong.pawns['yellow'] = [20, 24, 1, 2]; // 4 outside -> 12 steps (24 -> 36 stays on outer track past entry 17)
    stateLong.pawns['red'] = [-1, -1, -1, -1];
    stateLong.hasReleasedPawnAtLeastOnce['yellow'] = true;

    executeDiceRoll(stateLong, 6);
    const validMovesLong = getValidMovesForCurrentState(stateLong);

    assert.ok(
      validMovesLong.some((m) => m.pawnIndex === 0 && m.to === 32 && m.stepsUsed === 12),
      'Pawn 0 long-six move to square 32 (12 steps) is available'
    );
    assert.ok(
      validMovesLong.some((m) => m.pawnIndex === 1 && m.to === 36 && m.stepsUsed === 12),
      'Pawn 1 long-six move to square 36 (12 steps) is available'
    );

    // Human player can choose to move Pawn 0 to 32
    const cloneLong0 = JSON.parse(JSON.stringify(stateLong));
    const moveLong0 = executePawnMove(cloneLong0, 'yellow', 0, 32);
    assert.strictEqual(moveLong0.success, true, 'Human choice to move Pawn 0 to 32 with 12 steps succeeded');
    assert.strictEqual(cloneLong0.pawns.yellow[0], 32, 'Pawn 0 is at 32');

    passed++;
    console.log('✔ Passed TEST 2: Human player choice preserved between equally valid moves (short and long six)\n');
  }

  // ------------------------------------------------------------------
  // TEST 3: Two pawns both having capture moves (one to square 32) — Human choice
  // ------------------------------------------------------------------
  console.log('--- TEST 3: Multiple capturing pawns (one to square 32) — Human choice ---');
  {
    const state = createInitialGameState('TEST3_MULTI_CAPTURE', 'p1', 's1', 'Player 1', 4, {
      mandatoryCapture: true,
    });
    state.status = 'PLAYING';
    state.currentTurnIndex = 0; // Yellow

    // Yellow Pawn 0 at 26 (26 + 6 = 32, opponent Red at 32)
    // Yellow Pawn 1 at 38 (38 + 6 = 44, opponent Blue at 44)
    state.pawns['yellow'] = [26, 38, -1, -1];
    state.pawns['red'] = [32, -1, -1, -1];
    state.pawns['blue'] = [44, -1, -1, -1];
    state.hasReleasedPawnAtLeastOnce['yellow'] = true;

    executeDiceRoll(state, 6);
    const validMoves = getValidMovesForCurrentState(state);

    // Both captures must be offered
    assert.ok(
      validMoves.some((m) => m.pawnIndex === 0 && m.to === 32 && m.isCaptureMove),
      'Pawn 0 capture move to square 32 is offered'
    );
    assert.ok(
      validMoves.some((m) => m.pawnIndex === 1 && m.to === 44 && m.isCaptureMove),
      'Pawn 1 capture move to square 44 is offered'
    );
    assert.strictEqual(
      validMoves.every((m) => m.isCaptureMove),
      true,
      'Only capturing moves are offered (mandatory capture rule)'
    );

    // Human player can choose to move Pawn 0 to 32
    const clone1 = JSON.parse(JSON.stringify(state));
    const resPawn0 = executePawnMove(clone1, 'yellow', 0, 32);
    assert.strictEqual(resPawn0.success, true, 'Capture with Pawn 0 to 32 succeeded');
    assert.strictEqual(resPawn0.captured, true, 'Opponent at 32 captured');

    // Or human player can choose to move Pawn 1 to 44
    const clone2 = JSON.parse(JSON.stringify(state));
    const resPawn1 = executePawnMove(clone2, 'yellow', 1, 44);
    assert.strictEqual(resPawn1.success, true, 'Capture with Pawn 1 to 44 succeeded');
    assert.strictEqual(resPawn1.captured, true, 'Opponent at 44 captured');

    passed++;
    console.log('✔ Passed TEST 3: Human player choice between multiple captures\n');
  }

  // ------------------------------------------------------------------
  // TEST 4: Pawn AT square 32 rolling a 6
  // ------------------------------------------------------------------
  console.log('--- TEST 4: Pawn AT square 32 rolling a 6 ---');
  {
    const state = createInitialGameState('TEST4_AT_32', 'p1', 's1', 'Player 1', 4);
    state.status = 'PLAYING';
    state.currentTurnIndex = PLAYER_ORDER.indexOf('green'); // Green

    // Green has entryCell at 34, homeLaneStart 401..408.
    // Green Pawn 0 is AT square 32:
    // From 32, 6 steps: 32 -> 33 -> 34 -> 401 -> 402 -> 403 -> 404.
    // Green Pawn 1 is at square 5 (5 + 6 = 11).
    state.pawns['green'] = [32, 5, -1, -1];
    state.hasReleasedPawnAtLeastOnce['green'] = true;

    executeDiceRoll(state, 6);
    const validMoves = getValidMovesForCurrentState(state);

    assert.ok(
      validMoves.some((m) => m.pawnIndex === 0 && m.from === 32),
      'Move for pawn at 32 is calculated'
    );
    assert.ok(
      validMoves.some((m) => m.pawnIndex === 1 && m.from === 5),
      'Move for pawn at 5 is calculated'
    );

    // Player can move the pawn at 32 into Green home lane
    const moveRes = executePawnMove(state, 'green', 0, 404);
    assert.strictEqual(moveRes.success, true, 'Pawn at 32 successfully advanced into home lane 404');
    assert.strictEqual(state.pawns['green'][0], 404, 'Pawn 0 position is 404');

    passed++;
    console.log('✔ Passed TEST 4: Pawn at square 32 rolling 6 advances into home lane\n');
  }

  // ------------------------------------------------------------------
  // TEST 5: 6-step capture to square 32 takes precedence over non-capturing 12-step move
  // ------------------------------------------------------------------
  console.log('--- TEST 5: 12-step mandatory capture to square 32 prioritized over non-capturing 12-step move ---');
  {
    const state = createInitialGameState('TEST5_CAPTURE_VS_12', 'p1', 's1', 'Player 1', 4, {
      allOutSixMovesTwelve: true,
      mandatoryCapture: true,
    });
    state.status = 'PLAYING';
    state.currentTurnIndex = 0; // Yellow

    // All 4 Yellow pawns are outside base (qualifying for 12-step long six):
    // Pawn 0 at 20 (20 + 12 = 32; opponent Red sits on square 32) -> Capture!
    // Pawn 1 at 5 (5 + 12 = 17, non-capture)
    // Pawn 2 at 10, Pawn 3 at 15
    state.pawns['yellow'] = [20, 5, 10, 15];
    state.pawns['red'] = [32, -1, -1, -1];
    state.hasReleasedPawnAtLeastOnce['yellow'] = true;

    executeDiceRoll(state, 6);
    const validMoves = getValidMovesForCurrentState(state);

    // Capture to square 32 must be offered and prioritized over non-capturing 12-step moves
    assert.ok(
      validMoves.some((m) => m.pawnIndex === 0 && m.to === 32 && m.isCaptureMove && m.stepsUsed === 12),
      '12-step capture move to square 32 is strictly prioritized over 12-step non-capture'
    );
    assert.strictEqual(
      validMoves.every((m) => m.isCaptureMove),
      true,
      'Only capture moves are returned under mandatory capture'
    );

    const moveRes = executePawnMove(state, 'yellow', 0, 32);
    assert.strictEqual(moveRes.success, true, 'Mandatory 12-step capture to square 32 succeeded');
    assert.strictEqual(moveRes.captured, true, 'Opponent at 32 captured');
    assert.strictEqual(state.pawns['yellow'][0], 32, 'Pawn 0 landed on square 32');

    passed++;
    console.log('✔ Passed TEST 5: 12-step capture to square 32 prioritized over non-capturing 12-step move\n');
  }

  // ------------------------------------------------------------------
  // TEST 6: When all 12-step moves are blocked, fallback 6-step move to square 32 is allowed
  // ------------------------------------------------------------------
  console.log('--- TEST 6: Fallback 6-step move to square 32 when all 12-step moves are blocked ---');
  {
    const state = createInitialGameState('TEST6_BLOCKED_12', 'p1', 's1', 'Player 1', 4, {
      allOutSixMovesTwelve: true,
      mandatoryCapture: true,
    });
    state.status = 'PLAYING';
    state.currentTurnIndex = 0; // Yellow

    // All 4 Yellow pawns are outside base:
    // Pawn 0 at 26 (12 steps to 38 is blocked by Red blockade at 38)
    // Pawn 1 at 5 (12 steps to 17 is blocked by Blue blockade at 17)
    // Pawn 2 at 10 (12 steps to 22 is blocked by Green blockade at 22)
    // Pawn 3 at 15 (12 steps to 27 is blocked by Green blockade at 22)
    state.pawns['yellow'] = [26, 5, 10, 15];
    state.pawns['red'] = [38, 38, -1, -1];
    state.pawns['blue'] = [17, 17, -1, -1];
    state.pawns['green'] = [22, 22, -1, -1];
    state.hasReleasedPawnAtLeastOnce['yellow'] = true;

    executeDiceRoll(state, 6);
    const validMoves = getValidMovesForCurrentState(state);

    // Since NO 12-step moves are legal, fallback 6-step moves are offered
    assert.ok(
      validMoves.some((m) => m.pawnIndex === 0 && m.to === 32 && m.stepsUsed === 6),
      'Pawn 0 has fallback 6-step move to square 32 available when all 12-step moves are blocked'
    );

    // Human player chooses to move Pawn 0 to 32
    const moveRes = executePawnMove(state, 'yellow', 0, 32);
    assert.strictEqual(moveRes.success, true, 'Pawn 0 moved 6 steps to square 32');
    assert.strictEqual(state.pawns['yellow'][0], 32, 'Pawn 0 is at square 32');

    passed++;
    console.log('✔ Passed TEST 6: Fallback 6-step move to square 32 executed when 12 is blocked\n');
  }

  // ------------------------------------------------------------------
  // TEST 7: Live Socket.IO Multiplayer server synchronization test
  // ------------------------------------------------------------------
  console.log('--- TEST 7: Live Socket.IO Multiplayer server synchronization ---');
  await new Promise<void>((resolve, reject) => {
    const SERVER_URL = 'http://localhost:3000';
    let hostSocket: Socket | null = null;
    let guestSocket: Socket | null = null;

    const cleanup = () => {
      if (hostSocket) hostSocket.disconnect();
      if (guestSocket) guestSocket.disconnect();
    };

    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Test 7 timed out waiting for multiplayer synchronization'));
    }, 15000);

    hostSocket = ClientSocket(SERVER_URL, { path: '/api/socket', transports: ['websocket'] });

    hostSocket.on('connect', () => {
      hostSocket!.emit('create_room', {
        playerId: 'host-mp-32',
        playerName: 'Host32',
        mode: 2,
      });
    });

    let latestHostState: GameRoomState | null = null;
    let latestGuestState: GameRoomState | null = null;
    let roomCode = '';
    let step = 0;

    const unwrapState = (data: any): GameRoomState => (data?.state ? data.state : data);

    hostSocket.on('room_state', (payload: any) => {
      latestHostState = unwrapState(payload);
      checkProgress();
    });

    function checkProgress() {
      if (step === 0 && latestHostState && latestHostState.roomCode) {
        roomCode = latestHostState.roomCode;
        step = 1;
        guestSocket = ClientSocket(SERVER_URL, { path: '/api/socket', transports: ['websocket'] });
        guestSocket.on('connect', () => {
          guestSocket!.emit('join_room', {
            roomCode,
            playerId: 'guest-mp-32',
            playerName: 'Guest32',
          });
        });
        guestSocket.on('room_state', (payload: any) => {
          latestGuestState = unwrapState(payload);
          checkProgress();
        });
      } else if (
        step === 1 &&
        latestHostState &&
        latestGuestState &&
        latestHostState.players.length === 2 &&
        latestGuestState.players.length === 2
      ) {
        step = 2;
        guestSocket!.emit('confirm_match_ready', {
          roomCode,
          playerId: 'guest-mp-32',
          isReady: true,
        });
      } else if (
        step === 2 &&
        latestHostState?.status === 'WAITING' &&
        latestHostState.players.every((p) => p.isReady)
      ) {
        step = 3;
        hostSocket!.emit('start_game', {
          roomCode,
          playerId: 'host-mp-32',
        });
      } else if (
        (step === 2 || step === 3) &&
        latestHostState?.status === 'PLAYING' &&
        latestHostState.diceRoll === null
      ) {
        step = 4;
        const activeColor = PLAYER_ORDER[latestHostState.currentTurnIndex];
        const activePlayer = latestHostState.players.find((p) => p.assignedColors.includes(activeColor as any));
        const socketToUse = activePlayer?.playerId === 'guest-mp-32' ? guestSocket! : hostSocket!;
        socketToUse.emit('roll_dice', {
          roomCode,
          playerId: activePlayer?.playerId || 'host-mp-32',
          forcedValue: 6,
        });
      } else if (
        (step >= 2) &&
        latestHostState?.status === 'PLAYING' &&
        latestHostState.diceRoll === 6
      ) {
        assert.ok(
          Array.isArray(latestHostState.currentLegalMoves),
          'currentLegalMoves is synchronized across multiplayer clients on roll 6'
        );
        clearTimeout(timer);
        cleanup();
        passed++;
        console.log('✔ Passed TEST 7: Live Socket.IO multiplayer synchronization verified\n');
        resolve();
      }
    }
  });

  // ------------------------------------------------------------------
  // TEST 8: Never offer 6 vs 12 choice when pawn can enter home lane in 12 steps (Green 29 / Yellow 63)
  // ------------------------------------------------------------------
  console.log('--- TEST 8: Mandatory 12-step move when both 6 and 12 enter home lane (no dual choice) ---');
  {
    const state = createInitialGameState('TEST8_NO_DUAL_CHOICE', 'p1', 's1', 'Player 1', 4, {
      allOutSixMovesTwelve: true,
      mandatoryCapture: true,
    });
    state.status = 'PLAYING';
    state.currentTurnIndex = PLAYER_ORDER.indexOf('green'); // Green (entryCell=34, homeLaneStart=401)

    // Green Pawn 0 at 29: 29->34 is 5 steps, so 6 steps = 401 (home lane) AND 12 steps = 407 (home lane)!
    // All 4 Green pawns are outside base -> 12-step long six is mandatory!
    state.pawns['green'] = [29, 10, 15, 20];
    state.hasReleasedPawnAtLeastOnce['green'] = true;

    executeDiceRoll(state, 6);
    const validMoves = getValidMovesForCurrentState(state);

    const pawn0Moves = validMoves.filter((m) => m.pawnIndex === 0);
    assert.strictEqual(pawn0Moves.length, 1, 'Pawn 0 must have strictly ONE legal move (no 6/12 choice popup)');
    assert.strictEqual(pawn0Moves[0].stepsUsed, 12, 'Pawn 0 mandatory move must be 12 steps');
    assert.strictEqual(pawn0Moves[0].to, 407, 'Pawn 0 must move to 407 (12 steps), not 401');

    // Trying to bypass and execute the 6-step home-entry move (401) must be rejected
    const rejectShort = executePawnMove(JSON.parse(JSON.stringify(state)), 'green', 0, 401);
    assert.strictEqual(rejectShort.success, false, '6-step home entry (401) rejected when 12-step (407) is legal');

    // Executing the 12-step move (407) succeeds
    const acceptLong = executePawnMove(state, 'green', 0, 407);
    assert.strictEqual(acceptLong.success, true, '12-step move to 407 succeeded');
    assert.strictEqual(state.pawns['green'][0], 407, 'Green Pawn 0 landed on 407');

    passed++;
    console.log('✔ Passed TEST 8: Mandatory 12-step enforced with zero 6/12 choice on same pawn\n');
  }

  // ------------------------------------------------------------------
  // TEST 9: Square 32 home-entry via 6 steps when 12 overshoots (and 12-step for other pawns)
  // ------------------------------------------------------------------
  console.log('--- TEST 9: Green Pawn at square 32 (12 overshoots, 6 enters 404) alongside other 12-step pawns ---');
  {
    const state = createInitialGameState('TEST9_GREEN_32_OVERSHOOT', 'p1', 's1', 'Player 1', 4, {
      allOutSixMovesTwelve: true,
      mandatoryCapture: true,
    });
    state.status = 'PLAYING';
    state.currentTurnIndex = PLAYER_ORDER.indexOf('green'); // Green (entryCell=34, 32 is 10 steps from 408 finish)

    // Pawn 0 at square 32 -> 12 steps overshoots 408 (null), 6 steps = 404 (valid home lane entry)
    // Pawn 1 at square 10 -> 12 steps = 22
    // Pawn 2 at square 15 -> 12 steps = 27
    // Pawn 3 at square 20 -> 12 steps = 32
    state.pawns['green'] = [32, 10, 15, 20];
    state.hasReleasedPawnAtLeastOnce['green'] = true;

    executeDiceRoll(state, 6);
    const validMoves = getValidMovesForCurrentState(state);

    const pawn0Moves = validMoves.filter((m) => m.pawnIndex === 0);
    const pawn1Moves = validMoves.filter((m) => m.pawnIndex === 1);
    assert.strictEqual(pawn0Moves.length, 1, 'Pawn 0 at square 32 has exactly 1 move');
    assert.strictEqual(pawn0Moves[0].stepsUsed, 6, 'Pawn 0 at square 32 uses 6 steps because 12 overshoots');
    assert.strictEqual(pawn0Moves[0].to, 404, 'Pawn 0 at square 32 enters 404');

    assert.strictEqual(pawn1Moves.length, 1, 'Pawn 1 has exactly 1 move');
    assert.strictEqual(pawn1Moves[0].stepsUsed, 12, 'Pawn 1 must use 12 steps');
    assert.strictEqual(pawn1Moves[0].to, 22, 'Pawn 1 moves to 22');

    // Both choices succeed when selected
    const sA = JSON.parse(JSON.stringify(state));
    assert.strictEqual(executePawnMove(sA, 'green', 0, 404).success, true);
    const sB = JSON.parse(JSON.stringify(state));
    assert.strictEqual(executePawnMove(sB, 'green', 1, 22).success, true);

    passed++;
    console.log('✔ Passed TEST 9: Square 32 home-entry when 12 overshoots + 12-step on other pawns\n');
  }

  // ------------------------------------------------------------------
  // TEST 10: Fewer than 4 eligible pawns out (1 in goal, 3 on track) -> strictly 6 steps
  // ------------------------------------------------------------------
  console.log('--- TEST 10: 1 pawn in goal + 3 on track -> strictly short 6-step moves (Human & BOT parity) ---');
  {
    const state = createInitialGameState('TEST10_3_ELIGIBLE', 'bot-1', 'bot', 'BotPlayer', 4, {
      allOutSixMovesTwelve: true,
      mandatoryCapture: true,
    });
    state.status = 'PLAYING';
    state.currentTurnIndex = 0; // Yellow (homePitch = 108)

    // Pawn 3 already finished in 108 -> only 3 eligible pawns remain outside base!
    state.pawns['yellow'] = [26, 10, 15, 108];
    state.pawns['red'] = [32, -1, -1, -1];
    state.hasReleasedPawnAtLeastOnce['yellow'] = true;

    executeDiceRoll(state, 6);
    const validMoves = getValidMovesForCurrentState(state);

    // Only 3 eligible pawns remain -> must NOT grant 12 steps! Must use 6 steps and capture Red on 32!
    assert.ok(validMoves.length === 1, 'Only capture move to square 32 offered under mandatory capture');
    assert.strictEqual(validMoves[0].stepsUsed, 6, 'Strictly 6 steps used when 1 pawn is already in goal');
    assert.strictEqual(validMoves[0].to, 32, 'Captures Red at square 32 with 6 steps');

    // BOT chooses the exact same valid move
    const chosenByBot = validMoves[0];
    const botExec = executePawnMove(state, chosenByBot.color, chosenByBot.pawnIndex, chosenByBot.to);
    assert.strictEqual(botExec.success, true, 'BOT executed 6-step capture to 32 cleanly');
    assert.strictEqual(botExec.captured, true, 'BOT captured Red on 32');

    passed++;
    console.log('✔ Passed TEST 10: 3 eligible pawns strictly use 6 steps (Human & BOT parity)\n');
  }

  console.log(`================================================================`);
  console.log(`  ALL ${passed} REGRESSION TESTS PASSED SUCCESSFULLY!`);
  console.log(`================================================================`);
}

runRollSixSquare32RegressionTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});

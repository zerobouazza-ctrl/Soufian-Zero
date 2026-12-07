/**
 * Moroccan Parchisi Tanjawi - Table Economy & Coin-Stake Lobby Verification Test Suite
 *
 * Verifies:
 * 1. All configured coin stake fees (Beginner: 500, Bronze: 2000, Silver: 5000, Gold: 10000, Diamond: 20000).
 * 2. Successful entry with sufficient coins.
 * 3. Rejection when coins are insufficient (zero deduction, explicit shortfall, no negative balance).
 * 4. Exactly one deduction per successful entry.
 * 5. Duplicate request / idempotency protection (rapid clicks or retries do not double-charge).
 * 6. Safe validation / zero-charge rollback when room creation or joining fails.
 * 7. Preserved coin & gem balances across reconnection / profile retrieval.
 * 8. Correct player counts for each game mode (2-player duel, 3-player guard, 4-player tournament).
 * 9. Existing Moroccan Parchisi game rules remain intact.
 */

import { TABLE_TIERS, getTierConfig, TableTierId } from '../src/shared/tableTiers.ts';
import { processPaidTableEntry, getOrCreateUserProfile, rooms } from '../server.ts';
import {
  createInitialGameState,
  executeDiceRoll,
  executePawnMove,
  getValidMovesForCurrentState,
  GameRoomState,
} from '../src/shared/parchisiEngine.ts';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  } else {
    console.log(`✅ PASSED: ${message}`);
  }
}

console.log('======================================================');
console.log('MOROCCAN PARCHISI — COIN STAKE ECONOMY & LOBBY TESTS');
console.log('======================================================');

// --- Test 1: Configured Coin Stake Entry Fees & Rewards ---
console.log('\n--- 1. Configured Coin Stake Entry Fees ---');
const expectedFees: Record<TableTierId, number> = {
  beginner: 500,
  bronze: 2000,
  silver: 5000,
  gold: 10000,
  diamond: 20000,
};

TABLE_TIERS.forEach((tier) => {
  const stake = tier.entryCoins ?? tier.entryGems;
  assert(stake === expectedFees[tier.id], `${tier.name} coin stake is exactly ${expectedFees[tier.id]} coins`);
  assert(tier.winPrizeCoins > stake, `${tier.name} win prize coins (${tier.winPrizeCoins}) exceeds entry stake`);
  assert(tier.starReward > 0, `${tier.name} star reward is positive (${tier.starReward})`);
});

// --- Test 2: Successful Entry with Sufficient Coins & Exactly One Deduction ---
console.log('\n--- 2. Successful Entry with Sufficient Coins & Single Deduction ---');
const testPlayerId1 = `test-player-sufficient-${Date.now()}`;
const profile1 = getOrCreateUserProfile(testPlayerId1, 'سفيان طنجة', '👑');
profile1.coins = 15000; // Starting with 15,000 coins

const txId1 = `tx-entry-1-${Date.now()}`;
const entryRes1 = processPaidTableEntry({
  playerId: testPlayerId1,
  playerName: 'سفيان طنجة',
  mode: 2,
  tableTierId: 'silver', // 5,000 coins
  transactionId: txId1,
});

assert(entryRes1.success === true, 'Entry Res 1 was successful');
assert(entryRes1.deductedCoins === 5000, 'Exactly 5,000 coins deducted for Silver tier');
assert(profile1.coins === 10000, 'Authoritative coin balance is now exactly 10,000 (15,000 - 5,000)');
assert(Boolean(entryRes1.roomCode), `Room was created with code: ${entryRes1.roomCode}`);
assert(entryRes1.mode === 2, 'Room configured with 2 players as requested');

// --- Test 3: Rejection When Coins are Insufficient (Zero Deduction & Clear Shortfall) ---
console.log('\n--- 3. Rejection When Coins are Insufficient ---');
const testPlayerId2 = `test-player-lowcoins-${Date.now()}`;
const profile2 = getOrCreateUserProfile(testPlayerId2, 'لاعب محتاج', '👑');
profile2.coins = 1200; // Has only 1,200 coins, trying to enter Bronze (2,000 coins)

const initialBalance = profile2.coins;
const entryRes2 = processPaidTableEntry({
  playerId: testPlayerId2,
  playerName: 'لاعب محتاج',
  mode: 2,
  tableTierId: 'bronze', // requires 2,000 coins
  transactionId: `tx-insufficient-${Date.now()}`,
});

assert(entryRes2.success === false, 'Entry was rejected due to insufficient coins');
assert(entryRes2.error === 'INSUFFICIENT_COINS', 'Error code is INSUFFICIENT_COINS');
assert(entryRes2.shortfall === 800, 'Calculated shortfall is exactly 800 coins (2000 - 1200)');
assert(profile2.coins === initialBalance && profile2.coins >= 0, `Zero coins deducted! Balance remains untouched at ${initialBalance}`);
assert(entryRes2.messageDarija.includes('800') || entryRes2.messageDarija.includes('2,000'), 'Error message informs player of required coins and shortfall');

// --- Test 4: Duplicate Request & Idempotency Protection ---
console.log('\n--- 4. Duplicate Request / Double-Click Idempotency Protection ---');
const testPlayerId3 = `test-player-idempotent-${Date.now()}`;
const profile3 = getOrCreateUserProfile(testPlayerId3, 'سفيان الفايز', '👑');
profile3.coins = 10000;

const idempotentTxId = `tx-once-only-${Date.now()}`;
// First call
const firstAttempt = processPaidTableEntry({
  playerId: testPlayerId3,
  mode: 4,
  tableTierId: 'bronze', // 2,000 coins
  transactionId: idempotentTxId,
});
assert(firstAttempt.success === true, 'First attempt succeeded');
assert(profile3.coins === 8000, 'Balance is 8,000 coins after first attempt');

// Immediate rapid double-click with identical transactionId
const duplicateAttempt = processPaidTableEntry({
  playerId: testPlayerId3,
  mode: 4,
  tableTierId: 'bronze',
  transactionId: idempotentTxId,
});
assert(duplicateAttempt.success === true, 'Duplicate request returned success without error');
assert(duplicateAttempt.deductedCoins === 0, 'Duplicate request deducted 0 additional coins');
assert(profile3.coins === 8000, 'Balance remained at 8,000 coins: ZERO double charging!');
assert(duplicateAttempt.roomCode === firstAttempt.roomCode, 'Same room returned for idempotent call');

// --- Test 5: Safe Validation / Zero Deduction When Joining Full Room Fails ---
console.log('\n--- 5. Safe Zero-Deduction / Refund on Full Room Failure ---');
const testPlayerId4 = `test-player-rollback-${Date.now()}`;
const profile4 = getOrCreateUserProfile(testPlayerId4, 'لاعب الاختبار', '👑');
profile4.coins = 30000;

// Create a full 2-player room manually to simulate joining a full room
const fullRoomCode = 'FULL99';
const fullRoom = createInitialGameState(fullRoomCode, 'p1', 's1', 'Player 1', 2);
fullRoom.players.push({
  playerId: 'p2',
  socketId: 's2',
  name: 'Player 2',
  assignedColors: ['red', 'blue'],
  connected: true,
  isHost: false,
  capturesCount: 0,
});
rooms.set(fullRoomCode, fullRoom);

// Attempt to enter the full room
const failedRes = processPaidTableEntry({
  playerId: testPlayerId4,
  mode: 2,
  tableTierId: 'gold', // 10,000 coins
  roomCode: fullRoomCode,
  transactionId: `tx-fail-rollback-${Date.now()}`,
});

assert(profile4.coins === 30000, 'Balance untouched / restored to full 30,000 coins on failure');
assert(failedRes.success === false, 'Result indicates failure');

// --- Test 6: Preserved Coin & Gem Balances after Reconnection ---
console.log('\n--- 6. Preserved Balances After Reconnection ---');
const testPlayerId5 = `test-player-reconnect-${Date.now()}`;
const profile5 = getOrCreateUserProfile(testPlayerId5, 'سفيان العائد', '👑');
profile5.gems = 18450;
profile5.coins = 9200;

// Simulate reload / reconnection by re-fetching profile
const reconnected = getOrCreateUserProfile(testPlayerId5);
assert(reconnected.gems === 18450, 'Gem balance preserved after reconnection (18,450)');
assert(reconnected.coins === 9200, 'Coin balance preserved after reconnection (9,200)');

// --- Test 7: Correct Player Counts for Each Game Mode ---
console.log('\n--- 7. Correct Player Counts for Each Game Mode ---');
[2, 3, 4].forEach((mode) => {
  const modeRes = processPaidTableEntry({
    playerId: `p-mode-${mode}-${Date.now()}`,
    mode: mode as 2 | 3 | 4,
    tableTierId: 'beginner',
  });
  assert(modeRes.success === true, `Successfully created room for ${mode}-player mode`);
  assert(modeRes.mode === mode, `Room mode matches requested player count (${mode})`);
});

// --- Test 8: Game Rules and Engine Integrity Intact ---
console.log('\n--- 8. Tangier Parchisi Game Engine Integrity ---');
const engineRoom = createInitialGameState('ENG01', 'host', 'sock', 'Host', 2);
assert(engineRoom.mode === 2, 'Initial mode 2 created');
assert(engineRoom.status === 'WAITING', 'Initial status is WAITING');
assert(engineRoom.rules.allOutSixMovesTwelve === true, 'Tangier allOutSixMovesTwelve rule enabled');
assert(engineRoom.rules.mandatoryCapture === true, 'Tangier mandatoryCapture rule enabled');
assert(engineRoom.currentTurnIndex === 3, 'Tangier Blue-starts-first rule maintained');

console.log('\n🎉 ALL TABLE ECONOMY & LOBBY VERIFICATION TESTS PASSED!');

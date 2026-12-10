import type { GameConfig } from '@ttr/engine';
import { hannoverMap } from '@ttr/map-data';
import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from './store.js';

function cfg(): GameConfig {
  return {
    seed: 42,
    map: hannoverMap,
    players: [
      { id: 'a', name: 'Alice', color: 'red', isAI: false },
      { id: 'b', name: 'Bob', color: 'blue', isAI: false },
    ],
  };
}

describe('useGameStore', () => {
  beforeEach(() => {
    useGameStore.getState().reset();
  });

  it('starts with no state', () => {
    expect(useGameStore.getState().state).toBeNull();
  });

  it('startGame initialises state and seats the first player', () => {
    useGameStore.getState().startGame(cfg());
    const s = useGameStore.getState();
    expect(s.state?.phase).toBe('setup');
    expect(s.state?.players).toHaveLength(2);
    expect(s.seatedPlayerId).toBe(s.state?.turn);
  });

  it('dispatch advances state through the reducer', () => {
    useGameStore.getState().startGame(cfg());
    const before = useGameStore.getState().state!;
    const firstTurn = before.turn;
    const offered = before.pendingTicketDraw!.offered;

    useGameStore.getState().dispatch({
      type: 'KeepTickets',
      playerId: firstTurn,
      keep: offered.slice(0, 2).map((t) => t.id),
    });

    const after = useGameStore.getState().state!;
    expect(after).not.toBe(before);
    // Second player now has their setup ticket draw.
    expect(after.pendingTicketDraw?.playerId).not.toBe(firstTurn);
  });

  it('dispatch with no state is a no-op (does not throw)', () => {
    expect(() =>
      useGameStore.getState().dispatch({ type: 'DrawBlind', playerId: 'x' }),
    ).not.toThrow();
  });

  it('reset clears state and seat', () => {
    useGameStore.getState().startGame(cfg());
    useGameStore.getState().reset();
    expect(useGameStore.getState().state).toBeNull();
    expect(useGameStore.getState().seatedPlayerId).toBeNull();
  });

  it('routes to scoring when a local dispatch finishes the game', () => {
    useGameStore.getState().startGame(cfg());

    // Complete setup: each player keeps their offered tickets in turn.
    while (useGameStore.getState().state?.phase === 'setup') {
      const s = useGameStore.getState().state!;
      const pending = s.pendingTicketDraw!;
      useGameStore.getState().dispatch({
        type: 'KeepTickets',
        playerId: pending.playerId,
        keep: pending.offered.slice(0, pending.minKeep).map((t) => t.id),
      });
    }

    // Arrange a state one action away from finishing: it's the trigger
    // player's final turn in the last round, and they've already drawn one card.
    const playing = useGameStore.getState().state!;
    useGameStore.setState({
      screen: 'play',
      state: {
        ...playing,
        phase: 'lastRound',
        lastRoundTrigger: playing.turn,
        turnsRemaining: 1,
        pendingSecondCard: true,
      },
    });

    // Drawing the second card ends the turn, wraps to the trigger player → finished.
    useGameStore.getState().dispatch({ type: 'DrawBlind', playerId: playing.turn });

    expect(useGameStore.getState().state?.phase).toBe('finished');
    expect(useGameStore.getState().screen).toBe('scoring');
  });

  it('buffers remote actions that arrive before the engine boots, then applies them', () => {
    // reset() leaves pending as the same Map instance across tests; start clean.
    useGameStore.setState({ pending: new Map(), seq: 0 });
    const room = {
      type: 'roomState' as const,
      code: 'ABCD',
      hostId: 'a',
      players: [
        { id: 'a', name: 'Alice', ready: true },
        { id: 'b', name: 'Bob', ready: true },
      ],
      status: 'playing' as const,
      seq: 0,
      youId: 'a',
    };
    // Action #1 arrives first: no engine yet, so nothing may be consumed.
    const probe = useGameStore.getState();
    probe.applyRemote({
      type: 'actionApplied',
      seq: 1,
      action: { type: 'KeepTickets', playerId: 'a', keep: [] },
    });
    expect(useGameStore.getState().seq).toBe(0);
    expect(useGameStore.getState().pending.size).toBe(1);

    // The seed arrives: the engine boots and drains the buffer.
    useGameStore.getState().onRoomState({ ...room, seed: 7 });
    const after = useGameStore.getState();
    expect(after.seq).toBe(1);
    expect(after.pending.size).toBe(0);
    expect(after.state?.log.some((e) => e.type === 'invalid')).toBe(true);
  });
});

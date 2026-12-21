import { chooseBotMove, type BotLevel } from '../core/botEngine';
import { moveToUsi, type GameState } from '../core';

export interface BotWorkerRequest {
  requestId: number;
  state: GameState;
  level: BotLevel;
}

export interface BotWorkerResponse {
  requestId: number;
  moveUsi: string | null;
}

self.onmessage = (event: MessageEvent<BotWorkerRequest>) => {
  const { requestId, state, level } = event.data;
  try {
    const move = chooseBotMove(state, level);
    const response: BotWorkerResponse = {
      requestId,
      moveUsi: move ? moveToUsi(move) : null,
    };
    self.postMessage(response);
  } catch {
    const response: BotWorkerResponse = {
      requestId,
      moveUsi: null,
    };
    self.postMessage(response);
  }
};

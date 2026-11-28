import { useEffect, useRef, useState } from 'react';
import { askChat } from '@/client/chat';
import {
  CHAT_HISTORY_LIMIT,
  chatRequestSchema,
  type ChatRequest,
  type ChatResponse,
} from '@/domain/chat-contracts';
import { createChatFallback } from '@/domain/chat-answer';
import type { Profile } from '@/domain/contracts';

export type ChatTurn = {
  id: number;
  question: string;
  response: ChatResponse | null;
};
type Pending = {
  id: number;
  request: ChatRequest;
  controller: AbortController;
  timer: ReturnType<typeof setTimeout>;
};
type Active = { current: Pending | null };
type Update = (update: (turns: ChatTurn[]) => ChatTurn[]) => void;

function dispose(active: Active) {
  const pending = active.current;
  active.current = null;
  if (!pending) return;
  clearTimeout(pending.timer);
  pending.controller.abort();
}

function finish(turns: ChatTurn[], id: number, response: ChatResponse) {
  return turns.map((turn) => (turn.id === id ? { ...turn, response } : turn));
}

function stopRequest(active: Active, update: Update) {
  const pending = active.current;
  dispose(active);
  if (!pending) return;
  const response = createChatFallback(pending.request, 'offline');
  update((turns) => finish(turns, pending.id, response));
}

function buildRequest(profile: Profile, turns: ChatTurn[], question: string) {
  const topic = turns.at(-1)?.response?.topic;
  const parsed = chatRequestSchema.safeParse({
    profile,
    question,
    ...(topic && topic !== 'unknown' ? { previousTopic: topic } : {}),
  });
  return parsed.success ? parsed.data : null;
}

export function useChat(profile: Profile) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const sequence = useRef(0);
  const active = useRef<Pending | null>(null);
  useEffect(() => () => dispose(active), []);
  async function send(question: string) {
    const request = buildRequest(profile, turns, question);
    if (!request || active.current) return;
    const id = ++sequence.current;
    const controller = new AbortController();
    const timer = setTimeout(() => stopRequest(active, setTurns), 10_000);
    active.current = { id, controller, timer, request };
    setTurns((previous) =>
      [...previous, { id, question: request.question, response: null }].slice(
        -CHAT_HISTORY_LIMIT,
      ),
    );
    const response = await askChat(request, controller.signal);
    if (active.current?.id !== id) return;
    dispose(active);
    setTurns((previous) => finish(previous, id, response));
  }
  return {
    turns,
    loading: turns.at(-1)?.response === null,
    send,
    stop: () => stopRequest(active, setTurns),
    clear: () => {
      dispose(active);
      setTurns([]);
    },
  };
}

export type ChatSession = ReturnType<typeof useChat>;

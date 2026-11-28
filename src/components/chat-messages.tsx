import { useEffect, useRef } from 'react';
import type { ChatResponse } from '@/domain/chat-contracts';
import { getChatSources } from '@/domain/chat-knowledge';
import type { ChatTurn } from './use-chat';

const labels: Record<ChatResponse['reason'], string> = {
  none: 'Gemini answer · check the sources and your plan',
  'no-key': 'Built-in answer · Gemini is not configured',
  unavailable: 'Built-in answer · Gemini is unavailable',
  invalid: 'Built-in answer · AI response was rejected',
  limited: 'Built-in answer · request limit reached',
  offline: 'Built-in answer · request interrupted',
  unauthorized: 'Built-in answer · AI service unavailable',
  unsupported: 'Built-in answer · help within BreathPrint’s scope',
};

function ChatReply({ response }: { response: ChatResponse | null }) {
  if (!response)
    return (
      <div className="chat-message chat-reply">
        <span className="chat-answer-label">BreathPrint</span>
        <p>Preparing your answer…</p>
      </div>
    );
  const sources = getChatSources(response.topic);
  return (
    <div className="chat-message chat-reply">
      <span className="chat-answer-label">{labels[response.reason]}</span>
      <p>{response.answer}</p>
      {sources.length > 0 && (
        <ul className="chat-sources" aria-label="Answer sources">
          {sources.map((source) => (
            <li key={source.id}>
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.title}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ChatMessages({ turns }: { turns: ChatTurn[] }) {
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns]);
  return (
    <div
      ref={log}
      className="chat-messages"
      role="log"
      aria-label="Conversation"
      aria-live="polite"
      aria-relevant="additions text"
      tabIndex={0}
    >
      <div className="chat-welcome">
        <p>
          Hello, I’m your BreathPrint guide. Ask about the app, your routine,
          indoor air or the impact of your choices.
        </p>
        <span>Everyday guidance, grounded in this project’s sources.</span>
      </div>
      {turns.map((turn) => (
        <div className="chat-turn" key={turn.id}>
          <p className="chat-message chat-question">
            <span className="sr-only">You: </span>
            {turn.question}
          </p>
          <ChatReply response={turn.response} />
        </div>
      ))}
    </div>
  );
}

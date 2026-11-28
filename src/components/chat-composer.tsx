import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { CHAT_QUESTION_LIMIT } from '@/domain/chat-contracts';
import { CHAT_SUGGESTIONS } from '@/domain/chat-knowledge';
import type { ChatSession } from './use-chat';

type Props = { chat: ChatSession; privacyId: string };

function CommonQuestions({ onAsk }: { onAsk: (question: string) => void }) {
  return (
    <div className="chat-suggestions" aria-label="Common questions">
      {CHAT_SUGGESTIONS.map((suggestion) => (
        <button
          key={suggestion}
          type="button"
          onClick={() => onAsk(suggestion)}
        >
          {suggestion}
        </button>
      ))}
    </div>
  );
}

function submitOnEnter(
  event: KeyboardEvent<HTMLTextAreaElement>,
  send: () => void,
) {
  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing)
    return;
  event.preventDefault();
  send();
}

export function ChatComposer({ chat, privacyId }: Props) {
  const id = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const [question, setQuestion] = useState('');
  const valid =
    question.trim().length > 0 && question.length <= CHAT_QUESTION_LIMIT;
  function send() {
    if (!valid || chat.loading) return;
    void chat.send(question);
    setQuestion('');
    input.current?.focus();
  }
  return (
    <form
      className="chat-composer"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      {chat.turns.length === 0 && (
        <CommonQuestions
          onAsk={(suggestion) => {
            void chat.send(suggestion);
            input.current?.focus();
          }}
        />
      )}
      <label htmlFor={`${id}-question`}>Your question</label>
      <textarea
        ref={input}
        id={`${id}-question`}
        maxLength={CHAT_QUESTION_LIMIT}
        placeholder="How does BreathPrint help my family?"
        value={question}
        aria-describedby={`${id}-count ${privacyId}`}
        onChange={(event) => setQuestion(event.target.value)}
        onKeyDown={(event) => submitOnEnter(event, send)}
      />
      <div className="chat-compose-actions">
        <span id={`${id}-count`}>
          {question.length} / {CHAT_QUESTION_LIMIT} · Shift+Enter for a new line
        </span>
        {chat.loading ? (
          <button
            type="button"
            className="button secondary"
            onClick={chat.stop}
          >
            Stop answer
          </button>
        ) : (
          <button type="submit" className="button primary" disabled={!valid}>
            Send question
          </button>
        )}
      </div>
    </form>
  );
}

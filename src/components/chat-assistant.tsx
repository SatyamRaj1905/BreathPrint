import { useEffect, useId, useRef, useState } from 'react';
import type { Profile } from '@/domain/contracts';
import { CHAT_HISTORY_LIMIT } from '@/domain/chat-contracts';
import { ChatComposer } from './chat-composer';
import { ChatMessages } from './chat-messages';
import { useChat, type ChatSession } from './use-chat';
import { Icon } from './icon';

function ChatSessionActions({ chat }: { chat: ChatSession }) {
  const last = chat.turns.at(-1);
  const retry =
    last?.response &&
    ['offline', 'unavailable', 'invalid', 'limited', 'unauthorized'].includes(
      last.response.reason,
    );
  return (
    <div className="chat-session-actions">
      <span>
        {CHAT_HISTORY_LIMIT} recent exchanges in this tab only · not saved
      </span>
      {retry && (
        <button
          type="button"
          className="text-button"
          onClick={() => void chat.send(last.question)}
        >
          Try again
        </button>
      )}
      <button
        type="button"
        className="text-button"
        disabled={chat.turns.length === 0}
        onClick={chat.clear}
      >
        Clear chat
      </button>
    </div>
  );
}

function ChatDialog({
  chat,
  onClose,
}: {
  chat: ChatSession;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const opener = document.activeElement;
    dialog.current?.showModal();
    dialog.current?.querySelector('textarea')?.focus();
    return () => {
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="chat-dialog"
      aria-labelledby={`${id}-title`}
      onCancel={onClose}
    >
      <header className="chat-heading">
        <div>
          <span className="eyebrow">A LITTLE HELP, ANYTIME</span>
          <h2 id={`${id}-title`}>Ask BreathPrint</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Close chat"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </header>
      <p className="chat-privacy" id={`${id}-privacy`}>
        Your question and coarse plan settings go to this app’s server and
        Gemini when available. Avoid personal or medical details. Google may use
        free-tier inputs to improve products.
      </p>
      <ChatMessages turns={chat.turns} />
      <ChatSessionActions chat={chat} />
      <ChatComposer chat={chat} privacyId={`${id}-privacy`} />
    </dialog>
  );
}

function ChatWidget({ profile }: { profile: Profile }) {
  const [open, setOpen] = useState(false);
  const chat = useChat(profile);
  function close() {
    chat.stop();
    setOpen(false);
  }
  return (
    <>
      <button
        type="button"
        className="chat-launcher"
        aria-label="Open BreathPrint chat"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Icon name="sparkle" size={20} />
        <span>BreathPrint chat</span>
      </button>
      {open && <ChatDialog chat={chat} onClose={close} />}
    </>
  );
}

export function ChatAssistant({ profile }: { profile: Profile }) {
  // New profile context must not retain an old plan's answers or pending work.
  return <ChatWidget key={JSON.stringify(profile)} profile={profile} />;
}

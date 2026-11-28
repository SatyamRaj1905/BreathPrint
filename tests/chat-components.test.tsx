import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ChatAssistant } from '@/components/chat-assistant';
import {
  CHAT_HISTORY_LIMIT,
  CHAT_QUESTION_LIMIT,
  chatRequestSchema,
} from '@/domain/chat-contracts';
import { createChatFallback } from '@/domain/chat-answer';
import { DEFAULT_PROFILE } from '@/domain/planner';
import type { Profile } from '@/domain/contracts';

function deferred() {
  let resolve: (value: Response) => void = () => {};
  const promise = new Promise<Response>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function fallbackFetch() {
  return vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
    const request = chatRequestSchema.parse(JSON.parse(String(init?.body)));
    return Response.json(createChatFallback(request));
  });
}

function generated(
  answer = 'A grounded answer about your current BreathPrint project and plan.',
) {
  return Response.json({
    ...createChatFallback({
      question: 'Is the AQI live?',
      profile: DEFAULT_PROFILE,
    }),
    mode: 'gemini',
    reason: 'none',
    answer,
  });
}

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value() {
      this.setAttribute('open', '');
    },
  });
  vi.stubGlobal('fetch', fallbackFetch());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('opens a named dialog with focused input, useful quick questions, sources and explicit privacy', async () => {
  const user = userEvent.setup();
  render(<ChatAssistant profile={DEFAULT_PROFILE} />);
  const launcher = screen.getByRole('button', {
    name: 'Open BreathPrint chat',
  });
  await user.click(launcher);
  expect(screen.getByRole('dialog', { name: 'Ask BreathPrint' })).toBeVisible();
  const input = screen.getByRole('textbox', { name: 'Your question' });
  expect(input).toHaveFocus();
  expect(input).toHaveAttribute('maxLength', String(CHAT_QUESTION_LIMIT));
  expect(screen.getByText(/Avoid personal or medical details/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Send question' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Is the AQI live?' }));
  const log = screen.getByRole('log', { name: 'Conversation' });
  expect(await within(log).findByText(/Built-in answer/)).toBeVisible();
  expect(within(log).getByText(/illustrative city scenario/)).toBeVisible();
  expect(within(log).getByRole('link', { name: /CPCB/ })).toHaveAttribute(
    'href',
    expect.stringContaining('airquality.cpcb.gov.in'),
  );
  await user.click(screen.getByRole('button', { name: 'Close chat' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(launcher).toHaveFocus();
  await user.click(launcher);
  expect(
    within(screen.getByRole('log')).getByText(/illustrative city scenario/),
  ).toBeVisible();
});

it('keeps Shift+Enter and composition as typing, sends Enter, and renders model text literally', async () => {
  const user = userEvent.setup();
  const text =
    '<script>untrustedMarkup()</script> Your AQI is a labeled scenario.';
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(generated(text));
  vi.stubGlobal('fetch', fetcher);
  render(<ChatAssistant profile={DEFAULT_PROFILE} />);
  await user.click(
    screen.getByRole('button', { name: 'Open BreathPrint chat' }),
  );
  const input = screen.getByRole('textbox', { name: 'Your question' });
  await user.type(input, 'Is the AQI live?');
  await user.keyboard('{Shift>}{Enter}{/Shift}');
  expect(input).toHaveValue('Is the AQI live?\n');
  fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
  expect(fetcher).not.toHaveBeenCalled();
  await user.keyboard('{Enter}');
  expect(await screen.findByText(/Gemini answer/)).toBeVisible();
  expect(screen.getByText(text)).toBeVisible();
  expect(document.querySelector('script')).not.toBeInTheDocument();
  expect(input).toHaveValue('');
  expect(input).toHaveFocus();
  expect(fetcher).toHaveBeenCalledOnce();
});

it('stops pending answers, permits retry and ignores a late superseded reply', async () => {
  const user = userEvent.setup();
  const old = deferred();
  const fetcher = vi
    .fn<typeof fetch>()
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce(
      generated(
        'Your current AQI question now has a grounded, recovered answer.',
      ),
    );
  vi.stubGlobal('fetch', fetcher);
  render(<ChatAssistant profile={DEFAULT_PROFILE} />);
  await user.click(
    screen.getByRole('button', { name: 'Open BreathPrint chat' }),
  );
  await user.click(screen.getByRole('button', { name: 'Is the AQI live?' }));
  expect(screen.getByText('Preparing your answer…')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Stop answer' }));
  expect(fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  expect(screen.getByText(/request interrupted/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText(/grounded, recovered answer/)).toBeVisible();
  await act(async () =>
    old.resolve(
      generated(
        'This obsolete answer must never replace the recovered response.',
      ),
    ),
  );
  expect(screen.queryByText(/This obsolete answer/)).not.toBeInTheDocument();
});

it('clears pending work and conversation while preventing a late answer from reappearing', async () => {
  const user = userEvent.setup();
  const old = deferred();
  const fetcher = vi.fn<typeof fetch>().mockReturnValue(old.promise);
  vi.stubGlobal('fetch', fetcher);
  render(<ChatAssistant profile={DEFAULT_PROFILE} />);
  await user.click(
    screen.getByRole('button', { name: 'Open BreathPrint chat' }),
  );
  await user.click(screen.getByRole('button', { name: 'Is the AQI live?' }));
  await user.click(screen.getByRole('button', { name: 'Clear chat' }));
  expect(fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  expect(screen.queryByText('Preparing your answer…')).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Is the AQI live?' }),
  ).toBeVisible();
  await act(async () =>
    old.resolve(
      generated(
        'This cleared reply must never return into a new conversation.',
      ),
    ),
  );
  expect(screen.queryByText(/This cleared reply/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Clear chat' })).toBeDisabled();
});

it('cancels on close, preserves safe local fallback and restores focus on native cancel', async () => {
  const user = userEvent.setup();
  const old = deferred();
  const fetcher = vi.fn<typeof fetch>().mockReturnValue(old.promise);
  vi.stubGlobal('fetch', fetcher);
  render(<ChatAssistant profile={DEFAULT_PROFILE} />);
  const launcher = screen.getByRole('button', {
    name: 'Open BreathPrint chat',
  });
  await user.click(launcher);
  await user.click(screen.getByRole('button', { name: 'Is the AQI live?' }));
  fireEvent(
    screen.getByRole('dialog'),
    new Event('cancel', { bubbles: false, cancelable: true }),
  );
  expect(fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(launcher).toHaveFocus();
  await user.click(launcher);
  expect(screen.getByText(/request interrupted/)).toBeVisible();
  await act(async () =>
    old.resolve(
      generated('This closed request is obsolete and should remain hidden.'),
    ),
  );
  expect(screen.queryByText(/This closed request/)).not.toBeInTheDocument();
});

it('discards conversation and aborts work when the profile or selected city changes', async () => {
  const user = userEvent.setup();
  const updatedProfile: Profile = {
    ...DEFAULT_PROFILE,
    city: 'Mumbai',
    aqi: 164,
  };
  const old = deferred();
  const fetcher = vi
    .fn<typeof fetch>()
    .mockReturnValueOnce(old.promise)
    .mockImplementationOnce(async (_url, init) =>
      Response.json(
        createChatFallback(
          chatRequestSchema.parse(JSON.parse(String(init?.body))),
        ),
      ),
    );
  vi.stubGlobal('fetch', fetcher);
  const { rerender } = render(<ChatAssistant profile={DEFAULT_PROFILE} />);
  await user.click(
    screen.getByRole('button', { name: 'Open BreathPrint chat' }),
  );
  await user.click(screen.getByRole('button', { name: 'Is the AQI live?' }));
  rerender(<ChatAssistant profile={updatedProfile} />);
  expect(fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await user.click(
    screen.getByRole('button', { name: 'Open BreathPrint chat' }),
  );
  expect(
    screen.getByRole('button', { name: 'Is the AQI live?' }),
  ).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Is the AQI live?' }));
  const updatedAnswer = createChatFallback({
    question: 'Is the AQI live?',
    profile: updatedProfile,
  }).answer;
  expect(await screen.findByText(updatedAnswer, { exact: true })).toBeVisible();
  await act(async () =>
    old.resolve(
      generated(
        'The old city answer must not be shown in the changed profile.',
      ),
    ),
  );
  expect(screen.queryByText(/The old city answer/)).not.toBeInTheDocument();
  expect(
    JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body)).profile.city,
  ).toBe('Mumbai');
});

it('retains only six exchanges and sends topic context instead of the full transcript', async () => {
  const user = userEvent.setup();
  const fetcher = fallbackFetch();
  vi.stubGlobal('fetch', fetcher);
  render(<ChatAssistant profile={DEFAULT_PROFILE} />);
  await user.click(
    screen.getByRole('button', { name: 'Open BreathPrint chat' }),
  );
  const input = screen.getByRole('textbox', { name: 'Your question' });
  for (let index = 0; index < CHAT_HISTORY_LIMIT + 2; index++) {
    await user.type(input, `What is BreathPrint? Question ${index}`);
    await user.keyboard('{Enter}');
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Stop answer' }),
      ).not.toBeInTheDocument(),
    );
  }
  const log = screen.getByRole('log');
  expect(log.querySelectorAll('.chat-turn')).toHaveLength(CHAT_HISTORY_LIMIT);
  expect(
    within(log).queryByText('What is BreathPrint? Question 0'),
  ).not.toBeInTheDocument();
  expect(
    within(log).getByText('What is BreathPrint? Question 7'),
  ).toBeVisible();
  const request = JSON.parse(String(fetcher.mock.calls.at(-1)?.[1]?.body));
  expect(request.previousTopic).toBe('about');
  expect(request).not.toHaveProperty('history');
});

it('falls back at the client deadline even when transport does not settle', async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn<typeof fetch>().mockReturnValue(new Promise(() => {}));
  vi.stubGlobal('fetch', fetcher);
  render(<ChatAssistant profile={DEFAULT_PROFILE} />);
  fireEvent.click(
    screen.getByRole('button', { name: 'Open BreathPrint chat' }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Is the AQI live?' }));
  await act(async () => vi.advanceTimersByTime(10_000));
  expect(fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  expect(screen.getByText(/request interrupted/)).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Stop answer' }),
  ).not.toBeInTheDocument();
});

it('does not send whitespace or oversized question drafts', async () => {
  const user = userEvent.setup();
  const fetcher = fallbackFetch();
  vi.stubGlobal('fetch', fetcher);
  render(<ChatAssistant profile={DEFAULT_PROFILE} />);
  await user.click(
    screen.getByRole('button', { name: 'Open BreathPrint chat' }),
  );
  const input = screen.getByRole('textbox', { name: 'Your question' });
  await user.type(input, '   ');
  await user.keyboard('{Enter}');
  expect(fetcher).not.toHaveBeenCalled();
  fireEvent.change(input, {
    target: { value: 'x'.repeat(CHAT_QUESTION_LIMIT + 1) },
  });
  expect(screen.getByRole('button', { name: 'Send question' })).toBeDisabled();
  await user.keyboard('{Enter}');
  expect(fetcher).not.toHaveBeenCalled();
});

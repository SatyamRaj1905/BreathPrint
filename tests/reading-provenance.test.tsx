import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReadingProvenance } from '@/components/reading-provenance';
import {
  assistantRequestSchema,
  profileSchema,
  savedStateSchema,
} from '@/domain/contracts';
import { DEFAULT_PROFILE } from '@/domain/planner';
import { createStore, STORAGE_KEY } from '@/client/storage';

const savedAt = '2026-11-28T07:30:00.000Z';
const legacyState = { version: 1, profile: DEFAULT_PROFILE, completed: [] };

describe('reading save-time storage metadata', () => {
  it('keeps valid version-one legacy state backward compatible', () => {
    expect(savedStateSchema.parse(legacyState)).toEqual(legacyState);
    expect(
      savedStateSchema.parse({ ...legacyState, readingSavedAt: savedAt })
        .readingSavedAt,
    ).toBe(savedAt);
  });

  it.each([
    'today',
    '',
    '2026-11-28',
    '2026-02-30T07:30:00.000Z',
    '2026-11-28T25:30:00.000Z',
    null,
    123,
  ])('rejects non-ISO or invalid save metadata %j', (readingSavedAt) => {
    expect(
      savedStateSchema.safeParse({ ...legacyState, readingSavedAt }).success,
    ).toBe(false);
  });

  it('stores metadata locally without adding it to profile or assistant contracts', () => {
    const data = new Map<string, string>();
    const store = createStore(() => ({
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => {
        data.set(key, value);
      },
    }));
    const state = {
      version: 1 as const,
      profile: { ...DEFAULT_PROFILE, aqiSource: 'user' as const },
      completed: [],
      readingSavedAt: savedAt,
    };
    store.update(state);
    expect(data.get(STORAGE_KEY)).toContain(savedAt);
    expect(
      createStore(() => ({
        getItem: (key) => data.get(key) ?? null,
        setItem() {},
      })).getSnapshot().state,
    ).toEqual(state);
    expect(
      profileSchema.safeParse({ ...DEFAULT_PROFILE, readingSavedAt: savedAt })
        .success,
    ).toBe(false);
    expect(
      assistantRequestSchema.safeParse({
        profile: DEFAULT_PROFILE,
        goal: 'home',
        readingSavedAt: savedAt,
      }).success,
    ).toBe(false);
  });
});

describe('truthful reading provenance', () => {
  it('keeps scenario provenance distinct and ignores irrelevant saved metadata', () => {
    const { container } = render(
      <ReadingProvenance source="scenario" savedAt={savedAt} />,
    );
    expect(screen.getByText('Not a live sensor or forecast')).toBeVisible();
    expect(container.querySelector('time')).toBeNull();
  });

  it.each([undefined, 'invalid'])(
    'shows unknown save time safely for %s',
    (value) => {
      render(<ReadingProvenance source="user" savedAt={value} />);
      expect(
        screen.getByText('Saved reading · time unknown; verify current AQI'),
      ).toBeVisible();
    },
  );

  it('labels the localized save time without claiming an observation time or freshness', () => {
    const { container } = render(
      <ReadingProvenance source="user" savedAt={savedAt} />,
    );
    const time = container.querySelector('time');
    expect(time).toHaveAttribute('datetime', savedAt);
    expect(time).toHaveTextContent('2026');
    expect(time?.textContent).not.toBe(savedAt);
    expect(container).toHaveTextContent(/^Saved .+ · freshness not verified$/);
    expect(container).not.toHaveTextContent(
      /observed|measured|live reading|updated now/,
    );
  });
});

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { Dashboard } from '@/components/dashboard';
import { householdStore, STORAGE_KEY } from '@/client/storage';
import { DEFAULT_PROFILE, cityScenario } from '@/domain/planner';
import { savedStateSchema } from '@/domain/contracts';

beforeEach(() => {
  householdStore.update({
    version: 1,
    profile: { ...DEFAULT_PROFILE, aqi: 450, aqiSource: 'user' },
    completed: ['sources'],
    readingSavedAt: '2026-11-28T08:00:00.000Z',
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value() {
      this.setAttribute('open', '');
    },
  });
});

it('applies suggestion selection immediately while preserving unsaved lifestyle edits until Save', async () => {
  const user = userEvent.setup();
  render(<Dashboard />);
  await user.click(screen.getByRole('button', { name: 'Personalize my plan' }));
  fireEvent.change(screen.getByLabelText('Household members'), {
    target: { value: '7' },
  });
  await user.selectOptions(screen.getByLabelText('Usual commute'), 'public');
  await user.type(
    screen.getByRole('combobox', { name: 'Search cities' }),
    'Bangalore',
  );
  expect(householdStore.getSnapshot().state.profile.city).toBe('New Delhi');
  await user.click(
    screen.getByRole('option', { name: /Bengaluru.*Karnataka/ }),
  );
  const committed = householdStore.getSnapshot().state;
  expect(committed.profile).toEqual({
    ...DEFAULT_PROFILE,
    city: 'Bengaluru',
    aqi: cityScenario('Bengaluru'),
    aqiSource: 'scenario',
  });
  expect(committed.completed).toEqual([]);
  expect(committed.readingSavedAt).toBeUndefined();
  expect(screen.getByLabelText('Household members')).toHaveValue(7);
  expect(screen.getByLabelText('Usual commute')).toHaveValue('public');
  expect(screen.getByRole('dialog')).toBeVisible();
  expect(
    savedStateSchema.parse(
      JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}'),
    ).profile.city,
  ).toBe('Bengaluru');
  await user.click(screen.getByRole('button', { name: 'Save my plan' }));
  expect(householdStore.getSnapshot().state.profile).toMatchObject({
    city: 'Bengaluru',
    householdSize: 7,
    commute: 'public',
  });
});

it('Cancel discards other edits while retaining the explicitly selected and saved city', async () => {
  const user = userEvent.setup();
  render(<Dashboard />);
  await user.click(screen.getByRole('button', { name: 'Personalize my plan' }));
  fireEvent.change(screen.getByLabelText('Household members'), {
    target: { value: '9' },
  });
  await user.type(
    screen.getByRole('combobox', { name: 'Search cities' }),
    'Mum',
  );
  await user.click(
    screen.getByRole('option', { name: /^Mumbai.*Maharashtra/ }),
  );
  await user.click(screen.getByRole('button', { name: /^Cancel$/ }));
  expect(householdStore.getSnapshot().state.profile).toMatchObject({
    city: 'Mumbai',
    householdSize: 4,
  });
  expect(screen.getByRole('button', { name: /Mumbai/ })).toBeVisible();
  expect(screen.getByText('164', { exact: true })).toBeVisible();
});

it('commits a city from the valid saved profile even while another numeric draft field is blank', async () => {
  const user = userEvent.setup();
  const errors = vi.spyOn(console, 'error');
  try {
    render(<Dashboard />);
    await user.click(
      screen.getByRole('button', { name: 'Personalize my plan' }),
    );
    await user.clear(screen.getByLabelText('Household members'));
    await user.type(
      screen.getByRole('combobox', { name: 'Search cities' }),
      'Calcutta',
    );
    await user.click(screen.getByRole('option', { name: /Kolkata/ }));
    expect(householdStore.getSnapshot().state.profile).toMatchObject({
      city: 'Kolkata',
      householdSize: 4,
    });
    expect(screen.getByLabelText('Household members')).toHaveValue(null);
    expect(errors).not.toHaveBeenCalled();
  } finally {
    errors.mockRestore();
  }
});

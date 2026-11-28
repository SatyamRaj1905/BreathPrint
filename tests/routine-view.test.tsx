import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { RoutineView } from '@/components/routine-view';
import { ACTION_IDS, type ActionId, type Plan } from '@/domain/contracts';
import { createPlan, DEFAULT_PROFILE } from '@/domain/planner';

const plan = createPlan(DEFAULT_PROFILE);
function properties(
  overrides: Partial<Parameters<typeof RoutineView>[0]> = {},
) {
  return {
    plan,
    completed: [],
    onToggle: vi.fn(),
    onReset: vi.fn(),
    onUndo: vi.fn(),
    canUndo: false,
    ...overrides,
  };
}

it('separates pending and completed actions with accurate counts and pressed filters', async () => {
  const user = userEvent.setup();
  render(<RoutineView {...properties({ completed: ['commute'] })} />);
  expect(
    screen.getByRole('heading', {
      name: 'Your routine, one choice at a time.',
    }),
  ).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent(
    '1 of 6 steps checked in this plan.',
  );
  expect(screen.getByRole('button', { name: /^All/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(screen.getAllByRole('checkbox')).toHaveLength(6);
  expect(
    screen.getByRole('checkbox', { name: /Replace one car/ }),
  ).toBeChecked();
  const completed = screen.getByRole('button', { name: /^Completed/ });
  await user.click(completed);
  expect(completed).toHaveAttribute('aria-pressed', 'true');
  expect(completed).toHaveFocus();
  expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  expect(
    screen.queryByRole('checkbox', { name: /Move your workout/ }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /^To do/ }));
  expect(screen.getAllByRole('checkbox')).toHaveLength(5);
  expect(
    screen.queryByRole('checkbox', { name: /Replace one car/ }),
  ).not.toBeInTheDocument();
});

it('shows a useful empty completed state and permits keyboard filter selection', async () => {
  const user = userEvent.setup();
  render(<RoutineView {...properties()} />);
  const filter = screen.getByRole('button', { name: /^Completed/ });
  filter.focus();
  await user.keyboard('{Enter}');
  expect(filter).toHaveAttribute('aria-pressed', 'true');
  expect(filter).toHaveFocus();
  expect(
    screen.getByRole('heading', { name: 'Your first step is waiting.' }),
  ).toBeVisible();
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  expect(
    screen.getByRole('button', { name: 'Reset checklist' }),
  ).toBeDisabled();
  expect(
    screen.queryByRole('button', { name: 'Undo' }),
  ).not.toBeInTheDocument();
});

it('keeps keyboard focus on the active filter when checking a step removes its row', async () => {
  const user = userEvent.setup();
  function Interactive() {
    const [completed, setCompleted] = useState<ActionId[]>([]);
    return (
      <RoutineView
        {...properties({
          completed,
          onToggle: (id) =>
            setCompleted((current) =>
              current.includes(id)
                ? current.filter((item) => item !== id)
                : [...current, id],
            ),
        })}
      />
    );
  }
  render(<Interactive />);
  const filter = screen.getByRole('button', { name: /^To do/ });
  await user.click(filter);
  const checkbox = screen.getByRole('checkbox', { name: /Replace one car/ });
  checkbox.focus();
  await user.keyboard(' ');
  expect(
    screen.queryByRole('checkbox', { name: /Replace one car/ }),
  ).not.toBeInTheDocument();
  expect(filter).toHaveFocus();
  expect(screen.getByRole('status')).toHaveTextContent('1 of 6');
  await user.click(screen.getByRole('button', { name: /^Completed/ }));
  await user.click(screen.getByRole('checkbox', { name: /Replace one car/ }));
  expect(screen.getByRole('button', { name: /^Completed/ })).toHaveFocus();
  expect(
    screen.getByRole('heading', { name: 'Your first step is waiting.' }),
  ).toBeVisible();
});

it('recognizes all completed actions without claiming a health or pollution outcome', async () => {
  const user = userEvent.setup();
  render(<RoutineView {...properties({ completed: [...ACTION_IDS] })} />);
  expect(screen.getByText(/Every step in this plan is checked/)).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('6 of 6');
  await user.click(screen.getByRole('button', { name: /^To do/ }));
  expect(
    screen.getByRole('heading', { name: 'Nothing left to do in this plan.' }),
  ).toBeVisible();
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
});

it('delegates reset and undo explicitly and preserves the profile explanation', async () => {
  const user = userEvent.setup();
  const props = properties({ completed: ['sources'], canUndo: true });
  render(<RoutineView {...props} />);
  await user.click(screen.getByRole('button', { name: 'Reset checklist' }));
  await user.click(screen.getByRole('button', { name: 'Undo' }));
  expect(props.onReset).toHaveBeenCalledTimes(1);
  expect(props.onUndo).toHaveBeenCalledTimes(1);
  expect(
    screen.getByText(
      'Resetting clears only checkmarks; your profile stays saved.',
    ),
  ).toBeVisible();
  expect(props.onToggle).not.toHaveBeenCalled();
});

it('keeps a zero-action plan honest and ignores unrelated completed identifiers in its count', () => {
  const empty: Plan = { ...plan, actions: [] };
  render(
    <RoutineView {...properties({ plan: empty, completed: ['sources'] })} />,
  );
  const region = screen.getByRole('region', {
    name: 'Your routine, one choice at a time.',
  });
  expect(
    within(region).getByRole('heading', { name: 'No steps in this plan' }),
  ).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('0 of 0');
  expect(
    screen.getByRole('button', { name: 'Reset checklist' }),
  ).toBeDisabled();
});

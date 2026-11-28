import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { CommuteComparison } from '@/components/commute-comparison';
import { createPlan, DEFAULT_PROFILE } from '@/domain/planner';

it('updates a clearly labeled hypothetical estimate without changing the plan', () => {
  const plan = createPlan(DEFAULT_PROFILE);
  render(<CommuteComparison plan={plan} />);
  expect(screen.getByRole('status')).toHaveTextContent('7.97');
  fireEvent.change(screen.getByRole('slider'), { target: { value: '7' } });
  expect(screen.getByRole('status')).toHaveTextContent('27.89');
  expect(screen.getByRole('status')).toHaveTextContent('not completed impact');
  fireEvent.change(screen.getByRole('slider'), { target: { value: '0' } });
  expect(screen.getByRole('status')).toHaveTextContent('0.00');
  expect(plan.avoidedKg).toBe(3.98);
});
it('never attributes an existing public-transport routine to an avoided car trip', () => {
  render(
    <CommuteComparison
      plan={createPlan({ ...DEFAULT_PROFILE, commute: 'public' })}
    />,
  );
  expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('0.00');
  expect(screen.getByText(/no private-car commute/)).toBeVisible();
});

import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Navigation } from '@/components/navigation';

it('returns to Today without replacing the household session', () => {
  const onChange = vi.fn();
  render(<Navigation view="Community" onChange={onChange} />);
  const home = screen.getByRole('link', { name: 'BreathPrint home' });
  expect(home).toHaveAttribute('href', '#main-content');
  expect(fireEvent.click(home, { button: 0 })).toBe(false);
  expect(onChange).toHaveBeenCalledExactlyOnceWith('Today');
});

it.each([
  { ctrlKey: true },
  { metaKey: true },
  { shiftKey: true },
  { altKey: true },
  { button: 1 },
])('preserves native modified-link behavior: %j', (modifiers) => {
  const onChange = vi.fn();
  render(<Navigation view="Community" onChange={onChange} />);
  expect(
    fireEvent.click(
      screen.getByRole('link', { name: 'BreathPrint home' }),
      modifiers,
    ),
  ).toBe(true);
  expect(onChange).not.toHaveBeenCalled();
});

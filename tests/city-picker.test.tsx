import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { CityPicker } from '@/components/city-picker';
import { MAX_CITY_RESULTS, searchCities } from '@/domain/cities';

it('shows clickable alias matches without injecting an unrelated selected city', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<CityPicker value="New Delhi" onChange={onChange} />);
  const search = screen.getByRole('combobox', { name: 'Search cities' });
  expect(search).toHaveValue('');
  expect(screen.getByText(/Selected city:/)).toHaveTextContent('New Delhi');
  await user.type(search, 'Bangalore');
  expect(screen.getByRole('status')).toHaveTextContent('1 matching cities');
  expect(screen.getAllByRole('option')).toHaveLength(1);
  const option = screen.getByRole('option', { name: 'Bengaluru Karnataka' });
  expect(option.textContent).toBe('Bengaluru Karnataka');
  expect(option).not.toHaveAttribute('aria-label');
  expect(onChange).not.toHaveBeenCalled();
  await user.click(option);
  expect(onChange).toHaveBeenCalledExactlyOnceWith('Bengaluru');
  expect(search).toHaveValue('Bengaluru');
  expect(search).toHaveFocus();
  expect(search).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
});

it('opens a bounded list and navigates it with arrows and Enter without submitting', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
  render(
    <form onSubmit={onSubmit}>
      <CityPicker value="Mumbai" onChange={onChange} />
      <button type="submit">Save</button>
    </form>,
  );
  const search = screen.getByRole('combobox');
  await user.click(search);
  expect(screen.getAllByRole('option')).toHaveLength(MAX_CITY_RESULTS);
  await user.keyboard('{ArrowUp}');
  const options = screen.getAllByRole('option');
  expect(search).toHaveAttribute('aria-activedescendant', options.at(-1)?.id);
  await user.keyboard('{ArrowDown}');
  expect(search).toHaveAttribute('aria-activedescendant', options[0]?.id);
  await user.keyboard('{ArrowDown}{ArrowUp}{Enter}');
  expect(onChange).toHaveBeenCalledExactlyOnceWith(searchCities('')[0]?.name);
  expect(onSubmit).not.toHaveBeenCalled();
  expect(search).not.toHaveAttribute('aria-activedescendant');
  await user.keyboard('{Enter}');
  expect(onSubmit).not.toHaveBeenCalled();
});

it('keeps the selected city for empty matches, supports recovery, and never commits text', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<CityPicker value="Mumbai" onChange={onChange} />);
  const search = screen.getByRole('combobox');
  await user.type(search, 'nothing-matches');
  expect(screen.getByRole('status')).toHaveTextContent('No matching cities');
  expect(screen.queryByRole('option')).not.toBeInTheDocument();
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(search).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByText(/Selected city:/)).toHaveTextContent('Mumbai');
  await user.keyboard('{ArrowDown}{Enter}');
  expect(search).not.toHaveAttribute('aria-activedescendant');
  expect(onChange).not.toHaveBeenCalled();
  await user.clear(search);
  expect(screen.getAllByRole('option')).toHaveLength(MAX_CITY_RESULTS);
  expect(screen.getByRole('status')).toHaveTextContent('Type to narrow');
  await user.type(search, 'Tamil Madurai');
  await user.keyboard('{ArrowDown}{Enter}');
  expect(onChange).toHaveBeenCalledExactlyOnceWith('Madurai');
});

it('closes suggestions on Escape, Tab and outside blur without selecting', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const onKeyDown = vi.fn();
  render(
    <div onKeyDown={onKeyDown}>
      <CityPicker value="Mumbai" onChange={onChange} />
      <button type="button">Outside</button>
    </div>,
  );
  const search = screen.getByRole('combobox');
  await user.type(search, 'Bangalore');
  onKeyDown.mockClear();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(onKeyDown).not.toHaveBeenCalled();
  await user.keyboard('{Escape}');
  expect(onKeyDown).toHaveBeenCalledOnce();
  await user.keyboard('{ArrowDown}');
  await user.tab();
  expect(screen.getByRole('button', { name: 'Outside' })).toHaveFocus();
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  await user.click(search);
  await user.click(screen.getByRole('button', { name: 'Outside' }));
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
});

it('updates the selected label from the value prop without discarding the current query', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { rerender } = render(
    <CityPicker value="Mumbai" onChange={onChange} />,
  );
  await user.type(screen.getByRole('combobox'), 'Bangalore');
  rerender(<CityPicker value="Kolkata" onChange={onChange} />);
  expect(screen.getByText(/Selected city:/)).toHaveTextContent('Kolkata');
  expect(screen.getByRole('combobox')).toHaveValue('Bangalore');
  expect(screen.getAllByRole('option')).toHaveLength(1);
  expect(onChange).not.toHaveBeenCalled();
});

it('connects each picker to its own label, status, list and active option', async () => {
  const user = userEvent.setup();
  render(
    <>
      <CityPicker value="Mumbai" onChange={vi.fn()} />
      <CityPicker value="New Delhi" onChange={vi.fn()} />
    </>,
  );
  const [first, second] = screen.getAllByRole('combobox', {
    name: 'Search cities',
  });
  if (!first || !second)
    throw Error('Expected two independently labelled pickers');
  expect(first.id).not.toBe(second.id);
  expect(first.getAttribute('aria-describedby')).not.toBe(
    second.getAttribute('aria-describedby'),
  );
  await user.click(first);
  const firstListId = first.getAttribute('aria-controls');
  await user.click(second);
  expect(first).toHaveAttribute('aria-expanded', 'false');
  expect(second.getAttribute('aria-controls')).not.toBe(firstListId);
  await user.keyboard('{ArrowDown}');
  const list = screen.getByRole('listbox');
  const option = within(list).getAllByRole('option')[0];
  expect(second).toHaveAttribute('aria-activedescendant', option?.id);
  expect(list.id).toBe(second.getAttribute('aria-controls'));
});

it('prevents option pointerdown from moving focus before a click can select', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<CityPicker value="Mumbai" onChange={onChange} />);
  const search = screen.getByRole('combobox');
  await user.type(search, 'Bangalore');
  const option = screen.getByRole('option', { name: 'Bengaluru Karnataka' });
  expect(fireEvent.pointerDown(option)).toBe(false);
  expect(search).toHaveFocus();
  fireEvent.click(option);
  expect(onChange).toHaveBeenCalledExactlyOnceWith('Bengaluru');
});

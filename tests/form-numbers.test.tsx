import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { LocationFields, LifestyleFields } from '@/components/profile-fields';
import { profileSchema, type Profile } from '@/domain/contracts';
import { DEFAULT_PROFILE } from '@/domain/planner';

function Form({ onSave }: { onSave: (profile: Profile) => void }) {
  const [draft, setDraft] = useState(DEFAULT_PROFILE);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const result = profileSchema.safeParse(draft);
        if (result.success) onSave(result.data);
      }}
    >
      <LocationFields draft={draft} onChange={setDraft} />
      <LifestyleFields draft={draft} onChange={setDraft} />
      <button type="submit">Save profile</button>
    </form>
  );
}

it.each([
  ['India AQI reading (0–500)', '450', 'aqi'],
  ['Household members', '5', 'householdSize'],
  ['One-way commute distance (km)', '12.5', 'distanceKm'],
] as const)(
  'allows clearing and retyping %s without console errors or an invalid save',
  async (label, value, field) => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const errors = vi.spyOn(console, 'error');
    try {
      render(<Form onSave={onSave} />);
      const input = screen.getByRole('spinbutton', { name: label });
      await user.clear(input);
      expect(input).toHaveValue(null);
      expect(input).toBeInvalid();
      await user.click(screen.getByRole('button', { name: 'Save profile' }));
      expect(onSave).not.toHaveBeenCalled();
      await user.type(input, value);
      expect(input).toHaveValue(Number(value));
      await user.click(screen.getByRole('button', { name: 'Save profile' }));
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ [field]: Number(value) }),
      );
      expect(errors).not.toHaveBeenCalled();
    } finally {
      errors.mockRestore();
    }
  },
);

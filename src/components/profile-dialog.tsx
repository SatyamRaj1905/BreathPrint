import { useEffect, useRef, useState } from 'react';
import { profileSchema, type Profile } from '@/domain/contracts';
import { LifestyleFields, LocationFields } from './profile-fields';
import { Icon } from './icon';

type DialogProps = {
  profile: Profile;
  onSave: (profile: Profile) => void;
  onClose: () => void;
  onCitySelect: (city: Profile['city']) => void;
};

function ProfileForm({ profile, onSave, onClose, onCitySelect }: DialogProps) {
  const [draft, setDraft] = useState(profile);
  const [error, setError] = useState('');
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = profileSchema.safeParse(draft);
        if (!parsed.success) {
          setError(
            'Check your values. AQI: 0–500; members: 1–12; distance: 0–80 km.',
          );
          return;
        }
        onSave(parsed.data);
      }}
    >
      <LocationFields
        draft={draft}
        onChange={setDraft}
        onCitySelect={onCitySelect}
      />
      <LifestyleFields draft={draft} onChange={setDraft} />
      <p className="field-hint">
        Your profile is saved on this device. Asking for guidance sends settings
        to this app’s server; plan explanations share coarse settings with
        Gemini. Chat also sends your current question. Saving starts a fresh
        checklist. City selections apply immediately; Save and Cancel apply to
        your other edits.
      </p>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button type="button" className="button secondary" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="button primary">
          Save my plan
        </button>
      </div>
    </form>
  );
}

export function ProfileDialog({
  profile,
  onSave,
  onClose,
  onCitySelect,
}: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    dialog.current?.showModal();
    return () => {
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="profile-dialog"
      onCancel={onClose}
      aria-labelledby="profile-title"
    >
      <div className="dialog-heading">
        <div>
          <span className="eyebrow">A PLAN THAT FITS YOU</span>
          <h2 id="profile-title">Make it your everyday.</h2>
        </div>
        <button
          className="icon-button"
          aria-label="Close personalization"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      <ProfileForm
        profile={profile}
        onSave={onSave}
        onClose={onClose}
        onCitySelect={onCitySelect}
      />
    </dialog>
  );
}

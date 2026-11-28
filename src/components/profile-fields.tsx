import { COMMUTES, type Profile } from '@/domain/contracts';
import { profileForCity } from '@/domain/city-selection';
import { CityPicker } from './city-picker';

type Props = {
  draft: Profile;
  onChange: (value: Profile) => void;
  onCitySelect?: ((city: Profile['city']) => void) | undefined;
};

function numberFieldValue(value: number): number | '' {
  return Number.isNaN(value) ? '' : value;
}

const commuteNames = {
  car: 'Private car',
  public: 'Public transport',
  walk: 'Walk / cycle',
  home: 'Work from home',
};

export function LocationFields({ draft, onChange, onCitySelect }: Props) {
  return (
    <fieldset>
      <legend>Your local air</legend>
      <CityPicker
        value={draft.city}
        onChange={(city) => {
          onChange(profileForCity(draft, city));
          onCitySelect?.(city);
        }}
      />
      <label>
        India AQI reading (0–500)
        <input
          type="number"
          min="0"
          max="500"
          step="1"
          required
          value={numberFieldValue(draft.aqi)}
          onChange={(event) =>
            onChange({
              ...draft,
              aqi: event.target.valueAsNumber,
              aqiSource: 'user',
            })
          }
        />
      </label>
      <p className="field-hint">
        {onCitySelect
          ? 'Choosing a different city applies it across the app immediately and starts a fresh city checklist. '
          : 'Changing city loads an illustrative scenario. '}
        Enter an official local reading to use your own.{' '}
        <a
          href="https://airquality.cpcb.gov.in/AQI_India/"
          target="_blank"
          rel="noreferrer"
        >
          Check CPCB AQI
        </a>
        .
      </p>
    </fieldset>
  );
}

function CommuteFields({ draft, onChange }: Props) {
  return (
    <>
      <div className="form-grid">
        <label>
          Household members
          <input
            type="number"
            required
            min="1"
            max="12"
            step="1"
            value={numberFieldValue(draft.householdSize)}
            onChange={(event) =>
              onChange({ ...draft, householdSize: event.target.valueAsNumber })
            }
          />
        </label>
        <label>
          Usual commute
          <select
            value={draft.commute}
            onChange={(event) => {
              const commute = COMMUTES.find(
                (item) => item === event.target.value,
              );
              if (commute) onChange({ ...draft, commute });
            }}
          >
            {COMMUTES.map((mode) => (
              <option key={mode} value={mode}>
                {commuteNames[mode]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        One-way commute distance (km)
        <input
          type="number"
          required
          min="0"
          max="80"
          step="0.5"
          value={numberFieldValue(draft.distanceKm)}
          onChange={(event) =>
            onChange({ ...draft, distanceKm: event.target.valueAsNumber })
          }
        />
      </label>
    </>
  );
}

export function LifestyleFields({ draft, onChange }: Props) {
  return (
    <fieldset>
      <legend>Your everyday</legend>
      <CommuteFields draft={draft} onChange={onChange} />
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={draft.sensitive}
          onChange={(event) =>
            onChange({ ...draft, sensitive: event.target.checked })
          }
        />
        Include extra care for children, older adults or sensitive members
      </label>
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={draft.purifier}
          onChange={(event) =>
            onChange({ ...draft, purifier: event.target.checked })
          }
        />
        We have a non-ozone portable air cleaner
      </label>
    </fieldset>
  );
}

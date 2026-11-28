import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import {
  CITY_CATALOG,
  findCity,
  searchCities,
  type City,
  type CityName,
} from '@/domain/cities';

type Props = { value: CityName; onChange: (city: CityName) => void };

function useCityPicker(onChange: Props['onChange']) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const matches = searchCities(query);
  function close() {
    setOpen(false);
    setActiveIndex(-1);
  }
  function select(city: City) {
    setQuery(city.name);
    close();
    onChange(city.name);
  }
  function search(nextQuery: string) {
    setQuery(nextQuery);
    setActiveIndex(-1);
    setOpen(true);
  }
  return {
    query,
    open,
    activeIndex,
    matches,
    setOpen,
    setActiveIndex,
    close,
    select,
    search,
  };
}

type PickerState = ReturnType<typeof useCityPicker>;

function moveActive(picker: PickerState, direction: number) {
  const count = picker.matches.length;
  if (!count) return;
  const next = picker.activeIndex + direction;
  const index = (next + count) % count;
  picker.setActiveIndex(
    picker.activeIndex < 0 && direction < 0 ? count - 1 : index,
  );
}

function handleKey(
  event: KeyboardEvent<HTMLInputElement>,
  picker: PickerState,
) {
  switch (event.key) {
    case 'ArrowDown':
    case 'ArrowUp':
      event.preventDefault();
      moveActive(picker, event.key === 'ArrowUp' ? -1 : 1);
      picker.setOpen(true);
      break;
    case 'Enter': {
      event.preventDefault();
      const city = picker.matches[picker.activeIndex];
      if (picker.open && city) picker.select(city);
      break;
    }
    case 'Escape':
      if (picker.open) {
        event.preventDefault();
        event.stopPropagation();
        picker.close();
      }
      break;
    case 'Tab':
      picker.close();
  }
}

function searchStatus(picker: PickerState): string {
  if (!picker.open)
    return 'Search by city, state or a familiar former name. Choose a suggestion to change city.';
  if (!picker.query.trim())
    return `Showing ${picker.matches.length} suggestions from ${CITY_CATALOG.length - 1} major Indian cities. Type to narrow the list.`;
  if (!picker.matches.length)
    return 'No matching cities. Try a state or another spelling; your selected city is kept.';
  return `${picker.matches.length} matching cities. Choose a suggestion or use the arrow keys and Enter.`;
}

type SearchProps = { picker: PickerState; id: string };

function CitySearch({ picker, id }: SearchProps) {
  const expanded = picker.open && picker.matches.length > 0;
  return (
    <label className="city-picker-label" htmlFor={`${id}-search`}>
      Search cities
      <input
        id={`${id}-search`}
        type="text"
        role="combobox"
        value={picker.query}
        maxLength={80}
        placeholder={`Search ${CITY_CATALOG.length - 1} cities or a state…`}
        autoComplete="off"
        spellCheck={false}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? `${id}-suggestions` : undefined}
        aria-activedescendant={
          expanded && picker.activeIndex >= 0
            ? `${id}-option-${picker.activeIndex}`
            : undefined
        }
        aria-describedby={`${id}-selected ${id}-status`}
        onChange={(event) => picker.search(event.target.value)}
        onFocus={() => picker.setOpen(true)}
        onKeyDown={(event) => handleKey(event, picker)}
      />
    </label>
  );
}

function CitySuggestions({
  picker,
  id,
  value,
}: SearchProps & { value: CityName }) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    list.current?.children.item(picker.activeIndex)?.scrollIntoView?.({
      block: 'nearest',
    });
  }, [picker.activeIndex]);
  return (
    <ul
      ref={list}
      id={`${id}-suggestions`}
      className="city-picker-suggestions"
      role="listbox"
      aria-label="City suggestions"
    >
      {picker.matches.map((city, index) => (
        <li
          key={city.name}
          id={`${id}-option-${index}`}
          role="option"
          aria-selected={city.name === value}
          className={`city-picker-option${index === picker.activeIndex ? ' is-active' : ''}`}
          onPointerDown={(event) => event.preventDefault()}
          onPointerMove={() => picker.setActiveIndex(index)}
          onClick={() => picker.select(city)}
        >
          <span className="city-option-name">{city.name}</span>{' '}
          <span className="city-option-state">{city.state}</span>
        </li>
      ))}
    </ul>
  );
}

export function CityPicker({ value, onChange }: Props) {
  const id = useId();
  const picker = useCityPicker(onChange);
  const current = findCity(value);
  return (
    <div
      className="city-picker"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) picker.close();
      }}
    >
      <CitySearch picker={picker} id={id} />
      {picker.open && picker.matches.length > 0 && (
        <CitySuggestions picker={picker} id={id} value={value} />
      )}
      <p className="city-picker-current" id={`${id}-selected`}>
        Selected city: <strong>{value}</strong> · {current?.state}
      </p>
      <p id={`${id}-status`} className="field-hint" role="status">
        {searchStatus(picker)}
      </p>
    </div>
  );
}

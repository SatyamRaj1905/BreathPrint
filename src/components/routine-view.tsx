'use client';

import { useRef, useState, type RefObject } from 'react';
import type { Action, ActionId, Plan } from '@/domain/contracts';
import { ActionCard } from './action-card';
import { Icon } from './icon';

type Filter = 'all' | 'todo' | 'completed';
type Props = {
  plan: Plan;
  completed: ActionId[];
  onToggle: (id: ActionId) => void;
  onReset: () => void;
  onUndo: () => void;
  canUndo: boolean;
};
const FILTERS: ReadonlyArray<{ id: Filter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'todo', label: 'To do' },
  { id: 'completed', label: 'Completed' },
];

function RoutineTools({
  onReset,
  onUndo,
  canUndo,
  count,
}: Pick<Props, 'onReset' | 'onUndo' | 'canUndo'> & { count: number }) {
  return (
    <div className="routine-tools">
      <p>Resetting clears only checkmarks; your profile stays saved.</p>
      <div>
        {canUndo && (
          <button type="button" className="button secondary" onClick={onUndo}>
            Undo
          </button>
        )}
        <button
          type="button"
          className="button secondary"
          disabled={count === 0}
          onClick={onReset}
        >
          Reset checklist
        </button>
      </div>
    </div>
  );
}

function RoutineFilters({
  filter,
  counts,
  onChange,
  activeRef,
}: {
  filter: Filter;
  counts: Record<Filter, number>;
  onChange: (filter: Filter) => void;
  activeRef: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <div
      className="routine-filters"
      role="group"
      aria-label="Filter routine steps"
    >
      {FILTERS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          ref={filter === id ? activeRef : undefined}
          aria-pressed={filter === id}
          onClick={() => onChange(id)}
        >
          {label} <span>{counts[id]}</span>
          <span className="sr-only">
            {' '}
            {counts[id] === 1 ? 'step' : 'steps'}
          </span>
        </button>
      ))}
    </div>
  );
}

function RoutineGroup({
  label,
  actions,
  checked,
  onToggle,
}: {
  label: string;
  actions: Action[];
  checked: boolean;
  onToggle: Props['onToggle'];
}) {
  return (
    <div className="routine-group">
      <p className="routine-group-label">
        {label}
        <span>
          {actions.length} {actions.length === 1 ? 'step' : 'steps'}
        </span>
      </p>
      <div className="action-list">
        {actions.map((action) => (
          <ActionCard
            key={action.id}
            action={action}
            completed={checked}
            onToggle={onToggle}
          />
        ))}
      </div>
    </div>
  );
}

function EmptyRoutine({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="routine-empty">
      <span className="routine-empty-icon">
        <Icon name="leaf" size={27} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

function RoutineResults({
  filter,
  pending,
  finished,
  onToggle,
}: {
  filter: Filter;
  pending: Action[];
  finished: Action[];
  onToggle: Props['onToggle'];
}) {
  if (pending.length + finished.length === 0)
    return (
      <EmptyRoutine
        title="No steps in this plan"
        description="Update your household settings to create a practical routine."
      />
    );
  if (filter === 'todo' && pending.length === 0)
    return (
      <EmptyRoutine
        title="Nothing left to do in this plan."
        description="Your checked steps are in Completed. Keep checking current local advisories."
      />
    );
  if (filter === 'completed' && finished.length === 0)
    return (
      <EmptyRoutine
        title="Your first step is waiting."
        description="Check a step after you do it. Your completed choices will appear here."
      />
    );
  return (
    <div className="routine-results">
      {filter !== 'completed' && pending.length > 0 && (
        <RoutineGroup
          label="Still to do"
          actions={pending}
          checked={false}
          onToggle={onToggle}
        />
      )}
      {filter !== 'todo' && finished.length > 0 && (
        <RoutineGroup
          label="You’ve checked these"
          actions={finished}
          checked
          onToggle={onToggle}
        />
      )}
    </div>
  );
}

function RoutineHeading() {
  return (
    <div className="routine-view-heading">
      <span className="eyebrow">MAKE ROOM FOR WHAT’S POSSIBLE</span>
      <h2 id="routine-view-title">Your routine, one choice at a time.</h2>
      <p>
        A practical checklist, at your pace. Mark only the choices you actually
        make.
      </p>
    </div>
  );
}

function RoutineCompletion({ allComplete }: { allComplete: boolean }) {
  if (!allComplete) return null;
  return (
    <div className="routine-complete">
      <Icon name="leaf" size={21} />
      <p>
        Every step in this plan is checked. Thanks for making a little room for
        cleaner-air habits.
      </p>
    </div>
  );
}

export function RoutineView({
  plan,
  completed,
  onToggle,
  onReset,
  onUndo,
  canUndo,
}: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const activeFilter = useRef<HTMLButtonElement>(null);
  function toggle(id: ActionId) {
    onToggle(id);
    if (filter !== 'all') activeFilter.current?.focus();
    else
      requestAnimationFrame(() =>
        document.getElementById(`complete-${id}`)?.focus(),
      );
  }
  const pending = plan.actions.filter(
    (action) => !completed.includes(action.id),
  );
  const finished = plan.actions.filter((action) =>
    completed.includes(action.id),
  );
  const counts = {
    all: plan.actions.length,
    todo: pending.length,
    completed: finished.length,
  };
  return (
    <section className="routine-view" aria-labelledby="routine-view-title">
      <RoutineHeading />
      <div className="routine-progress">
        <Icon name="check" size={19} />
        <p role="status">
          {finished.length} of {plan.actions.length} steps checked in this plan.
        </p>
      </div>
      <RoutineFilters
        filter={filter}
        counts={counts}
        onChange={setFilter}
        activeRef={activeFilter}
      />
      <RoutineCompletion allComplete={counts.all > 0 && counts.todo === 0} />
      <RoutineResults
        filter={filter}
        pending={pending}
        finished={finished}
        onToggle={toggle}
      />
      <RoutineTools
        count={finished.length}
        onReset={onReset}
        onUndo={onUndo}
        canUndo={canUndo}
      />
    </section>
  );
}

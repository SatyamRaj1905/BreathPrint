'use client';

import type { ActionId, Plan } from '@/domain/contracts';
import { Navigation, type View } from './navigation';
import { AirCard, Hero } from './air-card';
import { ActionCard } from './action-card';
import { ImpactCard } from './impact-card';
import { AssistantCard } from './assistant-card';
import { ChatAssistant } from './chat-assistant';
import { ProfileDialog } from './profile-dialog';
import { Community } from './community';
import { Approach } from './approach';
import { RoutineView } from './routine-view';
import { CommuteComparison } from './commute-comparison';
import { useDashboard } from './use-dashboard';

type DashboardState = ReturnType<typeof useDashboard>;
function DashboardFooter({ onView }: { onView: (view: View) => void }) {
  return (
    <footer className="page-footer">
      <span>Made for a lighter footprint.</span>
      <button className="text-button" onClick={() => onView('Our approach')}>
        Sources, assumptions & privacy
      </button>
      <span>Small steps count.</span>
    </footer>
  );
}

export function Dashboard() {
  const dashboard = useDashboard();
  return (
    <div className="app-shell">
      <Navigation
        view={dashboard.view}
        onChange={dashboard.setView}
        persistent={dashboard.persistent}
      />
      <main id="main-content" className="main-content">
        <Hero
          onEdit={() => dashboard.setEditing(true)}
          onAsk={dashboard.ask}
          city={dashboard.state.profile.city}
        />
        {!dashboard.persistent && (
          <p className="storage-notice" role="status">
            Device storage is unavailable. Your plan works for this session;
            changes may not be saved.
          </p>
        )}
        <section
          id="view-workspace"
          tabIndex={-1}
          className="view-workspace"
          aria-label={`${dashboard.view} workspace`}
        >
          <DashboardBody dashboard={dashboard} />
        </section>
        <DashboardFooter onView={dashboard.setView} />
      </main>
      <ChatAssistant profile={dashboard.state.profile} />
      {dashboard.editing && (
        <ProfileDialog
          profile={dashboard.state.profile}
          onSave={dashboard.saveProfile}
          onCitySelect={dashboard.selectCity}
          onClose={() => dashboard.setEditing(false)}
        />
      )}
    </div>
  );
}

type RoutineProps = {
  view: View;
  plan: Plan;
  actions: Plan['actions'];
  completed: ActionId[];
  onToggle: (id: ActionId) => void;
};
function RoutineSection({
  view,
  plan,
  actions,
  completed,
  onToggle,
}: RoutineProps) {
  return (
    <section className="routine-section" aria-labelledby="routine-title">
      <div className="section-heading">
        <div>
          <span className="eyebrow">A FEW GOOD CHOICES</span>
          <h2 id="routine-title">
            {view === 'Indoor air'
              ? 'A little more care, indoors.'
              : 'Your clean-air day, made doable.'}
          </h2>
        </div>
        <span className="count-badge">{actions.length} steps</span>
      </div>
      <p className="section-description">
        {view === 'Indoor air'
          ? 'Start with the sources you can control. A purifier is optional.'
          : `Thoughtfully tailored for your household of ${plan.profile.householdSize}. Check off what you actually do.`}
      </p>
      <div className="action-list">
        {actions.map((action) => (
          <ActionCard
            key={action.id}
            action={action}
            completed={completed.includes(action.id)}
            onToggle={onToggle}
          />
        ))}
      </div>
    </section>
  );
}

function CommunityView({
  plan,
  completed,
}: {
  plan: Plan;
  completed: ActionId[];
}) {
  return (
    <>
      <Community plan={plan} completed={completed} />
      <section className="community-details card">
        <h2>Start a conversation, not a competition.</h2>
        <p>
          Your downloaded plan includes a practical checklist, sources and your
          scenario label. Discuss what is realistic with your neighbors. This
          app does not count community participation or post publicly.
        </p>
      </section>
    </>
  );
}

function PlanContent({ dashboard }: { dashboard: DashboardState }) {
  const { view, plan, state, actions, toggle } = dashboard;
  if (view === 'Community')
    return <CommunityView plan={plan} completed={state.completed} />;
  if (view === 'My routine')
    return (
      <>
        <CommuteComparison plan={plan} />
        <RoutineView
          plan={plan}
          completed={state.completed}
          onToggle={toggle}
          onReset={dashboard.reset}
          onUndo={dashboard.restore}
          canUndo={dashboard.canUndo}
        />
      </>
    );
  return (
    <>
      <RoutineSection
        view={view}
        plan={plan}
        actions={actions}
        completed={state.completed}
        onToggle={toggle}
      />
      {view === 'Today' && (
        <Community plan={plan} completed={state.completed} />
      )}
    </>
  );
}

function TaskContext({ plan }: { plan: Plan }) {
  return (
    <p className="task-context">
      <strong>{plan.profile.city}</strong>
      <span>
        {plan.profile.aqiSource === 'scenario' ? 'Scenario' : 'Entered reading'}
        : India AQI {plan.profile.aqi} · {plan.band.label}
      </span>
      <span>Household of {plan.profile.householdSize}</span>
    </p>
  );
}

function DashboardSecondary({ dashboard }: { dashboard: DashboardState }) {
  const { plan, state, setView } = dashboard;
  return (
    <aside className="secondary-column" aria-label="Your impact and assistant">
      <AssistantCard plan={plan} />
      <ImpactCard
        plan={plan}
        completed={state.completed}
        onMethod={() => setView('Our approach')}
      />
      <div className="gentle-note">
        <span className="eyebrow">A GENTLE REMINDER</span>
        <p>
          You don’t have to change everything.
          <br />
          One thoughtful choice is a start.
        </p>
      </div>
    </aside>
  );
}

function DashboardBody({ dashboard }: { dashboard: DashboardState }) {
  const { view, plan, state } = dashboard;
  if (view === 'Our approach') return <Approach />;
  const taskView = view === 'My routine' || view === 'Community';
  if (taskView)
    return (
      <div className="dashboard-grid task-grid">
        <div className="primary-column">
          <TaskContext plan={plan} />
          <PlanContent dashboard={dashboard} />
        </div>
        <DashboardSecondary dashboard={dashboard} />
      </div>
    );
  return (
    <div className="dashboard-grid">
      <AirCard
        plan={plan}
        savedAt={state.readingSavedAt}
        onEdit={() => dashboard.setEditing(true)}
      />
      <DashboardSecondary dashboard={dashboard} />
      <div className="primary-column">
        <PlanContent dashboard={dashboard} />
      </div>
    </div>
  );
}

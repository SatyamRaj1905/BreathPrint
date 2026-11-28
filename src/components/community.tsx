import type { ActionId, Plan } from '@/domain/contracts';
import { createCommunityText } from '@/domain/export';
import { Icon } from './icon';

export function Community({
  plan,
  completed,
}: {
  plan: Plan;
  completed: ActionId[];
}) {
  function download() {
    const url = URL.createObjectURL(
      new Blob([createCommunityText(plan, completed)], {
        type: 'text/plain;charset=utf-8',
      }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'breathprint-community-plan.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className="community-card">
      <div>
        <span className="eyebrow">BETTER, TOGETHER</span>
        <h2>Make clean air a shared habit.</h2>
        <p>
          Start with a no-idling pickup zone, combine essential errands, and
          share a cleaner indoor gathering space. Invite your building, school
          or street to take one small step with you.
        </p>
        <button className="button secondary" onClick={download}>
          <Icon name="download" size={17} />
          Download community plan
        </button>
        <p className="field-hint">
          A local text download. No profile is posted or shared automatically.
        </p>
      </div>
      <div className="community-art" aria-hidden="true">
        <div>
          <Icon name="home" size={38} />
        </div>
        <div>
          <Icon name="leaf" size={38} />
        </div>
        <div>
          <Icon name="people" size={38} />
        </div>
      </div>
    </section>
  );
}

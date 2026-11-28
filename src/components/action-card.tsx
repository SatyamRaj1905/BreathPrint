import type { Action, ActionId } from '@/domain/contracts';
import { Icon } from './icon';
import { SOURCES } from '@/domain/catalog';

type Props = {
  action: Action;
  completed: boolean;
  onToggle: (id: ActionId) => void;
};
export function ActionCard({ action, completed, onToggle }: Props) {
  const source = SOURCES.find((item) => item.id === action.sourceId);
  return (
    <article className={`action-card ${completed ? 'is-complete' : ''}`}>
      <div className={`action-icon category-${action.category}`}>
        <Icon name={action.category === 'indoor' ? 'home' : 'leaf'} size={23} />
      </div>
      <div className="action-content">
        <div className="action-meta">
          <span>{action.time}</span>
          <span>·</span>
          <span>{action.effort}</span>
        </div>
        <h3>{action.title}</h3>
        <p>{action.detail}</p>
        <div className="impact-label">
          <Icon name="leaf" size={14} />
          {action.impact}
        </div>
        {source && (
          <a
            className="action-source"
            href={source.url}
            target="_blank"
            rel="noreferrer"
            aria-label={`Read the source for ${action.title}: ${source.title}`}
          >
            Read the source <Icon name="info" size={13} />
          </a>
        )}
      </div>
      <label className="completion">
        <input
          id={`complete-${action.id}`}
          type="checkbox"
          checked={completed}
          onChange={() => onToggle(action.id)}
        />
        <span className="completion-box">
          <Icon name="check" size={16} />
        </span>
        <span className="sr-only">Complete: {action.title}</span>
      </label>
    </article>
  );
}

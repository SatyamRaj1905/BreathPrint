import { Icon, type IconName } from './icon';

export const VIEWS = [
  'Today',
  'My routine',
  'Indoor air',
  'Community',
  'Our approach',
] as const;
export type View = (typeof VIEWS)[number];
const icons: Record<View, IconName> = {
  Today: 'grid',
  'My routine': 'sun',
  'Indoor air': 'home',
  Community: 'people',
  'Our approach': 'info',
};

function Brand({ onHome }: { onHome: () => void }) {
  return (
    <a
      className="brand"
      href="#main-content"
      aria-label="BreathPrint home"
      onClick={(event) => {
        if (
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        // Views share one route. Preserve the session on an ordinary Home click.
        event.preventDefault();
        onHome();
      }}
    >
      <span className="brand-symbol">
        <Icon name="leaf" size={27} />
      </span>
      breathprint<span className="brand-period">.</span>
    </a>
  );
}

export function Navigation({
  view,
  onChange,
  persistent = true,
}: {
  view: View;
  onChange: (view: View) => void;
  persistent?: boolean;
}) {
  return (
    <aside className="sidebar">
      <Brand onHome={() => onChange('Today')} />
      <p className="brand-caption">Small choices. Cleaner tomorrows.</p>
      <p className="nav-label">YOUR CLEAN AIR COMPANION</p>
      <nav aria-label="Main navigation">
        {VIEWS.map((item) => (
          <button
            key={item}
            type="button"
            aria-label={item}
            title={item}
            className={`nav-item ${view === item ? 'active' : ''}`}
            aria-current={view === item ? 'page' : undefined}
            onClick={() => onChange(item)}
          >
            <Icon name={icons[item]} />
            <span>{item}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-note">
        <div className="little-leaf">
          <Icon name="leaf" size={27} />
        </div>
        <h2>A little better, together.</h2>
        <p>Cleaner air starts with the everyday choices we share.</p>
        <span>MADE FOR PEOPLE & THE PLANET</span>
      </div>
      <div className="local-profile">
        <span className="avatar">B</span>
        <div>
          <strong>Your household</strong>
          <small>{persistent ? 'Saved on this device' : 'Session only'}</small>
        </div>
        <Icon name="shield" size={18} />
      </div>
    </aside>
  );
}

import type { Profile } from '@/domain/contracts';

const savedTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});
const UNKNOWN_SAVE_TIME = 'Saved reading · time unknown; verify current AQI';
type Props = {
  source: Profile['aqiSource'];
  savedAt: string | undefined;
};

export function ReadingProvenance({ source, savedAt }: Props) {
  if (source === 'scenario') return <>Not a live sensor or forecast</>;
  if (!savedAt) return <>{UNKNOWN_SAVE_TIME}</>;
  const date = new Date(savedAt);
  if (Number.isNaN(date.getTime())) return <>{UNKNOWN_SAVE_TIME}</>;
  return (
    <>
      Saved <time dateTime={savedAt}>{savedTimeFormatter.format(date)}</time>
      {' · freshness not verified'}
    </>
  );
}

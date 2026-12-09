import { useTranslation } from 'react-i18next';
import type { Page } from '../../types/navigation';
import { isAxonHubAllowed, useOverrideConfigStore } from '../overrideStore';
import { AxonHubIcon } from './AxonHubIcon';

/** Sidebar entry rendered as a sibling of the platform entries. */
export function AxonHubNavButton({
  page,
  setPage,
  isClassicLayout,
  showClassicLabels,
  iconSize,
}: {
  page: Page;
  setPage: (page: Page) => void;
  isClassicLayout: boolean;
  showClassicLabels: boolean;
  iconSize: number;
}) {
  const { t } = useTranslation();
  const visible = useOverrideConfigStore((state) => isAxonHubAllowed(state.config));
  if (!visible) return null;
  const label = t('axonhub.nav', 'AxonHub');
  return (
    <button
      type="button"
      className={`nav-item ${page === 'axonhub' ? 'active' : ''}`}
      onClick={() => setPage('axonhub')}
      title={label}
    >
      <AxonHubIcon size={iconSize} />
      {showClassicLabels ? (
        <span className="nav-item-text">{label}</span>
      ) : !isClassicLayout ? (
        <span className="tooltip">{label}</span>
      ) : null}
    </button>
  );
}

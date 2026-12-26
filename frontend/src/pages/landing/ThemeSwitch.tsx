import { Moon, Sun } from 'lucide-react';
import { setThemeChoice } from '../../lib/theme';
import { FOCUS } from './parts';

// Sun/moon button. Both icons are in the HTML and CSS shows the right one, so
// the static page is correct before scripts run. Same saved choice as the app.
export function ThemeSwitch() {
  const flip = () => setThemeChoice(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
  return (
    <button
      type="button"
      onClick={flip}
      aria-label="Switch between light and dark mode"
      title="Light or dark mode"
      className={`grid h-11 w-11 place-items-center rounded-pill text-slate transition hover:bg-mist hover:text-ink ${FOCUS}`}
    >
      <Sun size={20} aria-hidden className="lp-dark-only" />
      <Moon size={20} aria-hidden className="lp-light-only" />
    </button>
  );
}

'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';
import { Button } from '@neumae/ui';
type Theme = 'light' | 'dark' | 'system';
const options = [
  { theme: 'light', name: 'Light', Icon: Sun },
  { theme: 'dark', name: 'Dark', Icon: Moon },
  { theme: 'system', name: 'System', Icon: Monitor },
] as const;
const preferenceEvent = 'neumae-theme-change';
let fallback: Theme = 'system';
function getTheme(): Theme {
  try {
    const value = localStorage.getItem('neumae-theme');
    return value === 'light' || value === 'dark' || value === 'system' ? value : fallback;
  } catch {
    return fallback;
  }
}
function subscribe(onChange: () => void) {
  window.addEventListener(preferenceEvent, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(preferenceEvent, onChange);
    window.removeEventListener('storage', onChange);
  };
}
function getServerTheme(): Theme {
  return 'system';
}
function choose(value: Theme) {
  fallback = value;
  try {
    localStorage.setItem('neumae-theme', value);
  } catch {}
  window.dispatchEvent(new Event(preferenceEvent));
}
export function ThemeControl() {
  const theme = useSyncExternalStore(subscribe, getTheme, getServerTheme);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const selected = getTheme();
      document.documentElement.dataset.theme =
        selected === 'system' ? (media.matches ? 'dark' : 'light') : selected;
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);
  return (
    <div className="theme-control" role="group" aria-label="Color theme">
      {options.map(({ theme: value, name, Icon }) => (
        <Button
          key={value}
          variant="ghost"
          size="icon"
          className={theme === value ? 'theme-active' : ''}
          aria-label={`${name} theme`}
          aria-pressed={theme === value}
          onClick={() => choose(value)}
          title={`${name} theme`}
        >
          <Icon size={16} />
        </Button>
      ))}
    </div>
  );
}

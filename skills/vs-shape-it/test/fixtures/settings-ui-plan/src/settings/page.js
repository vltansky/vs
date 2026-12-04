import * as notifications from './notifications.js';

const SCREENS = [
  { id: 'profile', label: 'Profile' },
  { id: 'notifications', label: 'Notifications', screen: notifications },
  { id: 'appearance', label: 'Appearance' },
];

export function renderSettings(active, prefs) {
  const nav = SCREENS.map(
    (s) => `<a href="#${s.id}" class="nav-item${s.id === active ? ' is-active' : ''}">${s.label}</a>`,
  ).join('');
  const current = SCREENS.find((s) => s.id === active)?.screen;
  return `<div class="settings"><nav class="settings-nav">${nav}</nav>` +
    `<main class="settings-body">${current ? current.render(prefs) : ''}</main></div>`;
}

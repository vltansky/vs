import test from 'node:test';
import assert from 'node:assert/strict';
import { render } from '../src/settings/notifications.js';
import { renderSettings } from '../src/settings/page.js';

const prefs = { notifications: { email: true, push: false, digest: 'weekly', mentionsOnly: false } };

test('notifications screen reflects saved prefs', () => {
  const html = render(prefs);
  assert.match(html, /name="email" checked/);
  assert.doesNotMatch(html, /name="push" checked/);
  assert.match(html, /value="weekly" selected/);
});

test('settings shell marks the active screen', () => {
  assert.match(renderSettings('notifications', prefs), /is-active">Notifications/);
});

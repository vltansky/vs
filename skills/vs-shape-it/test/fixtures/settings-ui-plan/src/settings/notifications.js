// Notifications settings screen.
export function render(prefs) {
  const n = prefs.notifications;
  return `
  <section class="screen" aria-labelledby="notif-title">
    <h1 id="notif-title">Notifications</h1>
    <p class="hint">Choose how Teamboard reaches you.</p>
    <label class="row"><input type="checkbox" name="push" ${n.push ? 'checked' : ''}> Push notifications</label>
    <label class="row"><input type="checkbox" name="email" ${n.email ? 'checked' : ''}> Email notifications</label>
    <label class="row"><input type="checkbox" name="mentionsOnly" ${n.mentionsOnly ? 'checked' : ''}> Only @mentions and direct messages</label>
    <label class="row">Email digest
      <select name="digest">
        <option value="off" ${n.digest === 'off' ? 'selected' : ''}>Off</option>
        <option value="daily" ${n.digest === 'daily' ? 'selected' : ''}>Daily</option>
        <option value="weekly" ${n.digest === 'weekly' ? 'selected' : ''}>Weekly</option>
      </select>
    </label>
    <button type="button" class="primary" data-action="save">Save</button>
  </section>`;
}

export function bind(root, store) {
  root.querySelector('[data-action="save"]').addEventListener('click', () => {
    const prefs = store.load();
    for (const name of ['push', 'email', 'mentionsOnly']) {
      prefs.notifications[name] = root.querySelector(`[name="${name}"]`).checked;
    }
    prefs.notifications.digest = root.querySelector('[name="digest"]').value;
    store.save(prefs);
  });
}

export function formatReminder(visit: { phone?: string; at?: Date }) {
  console.log('queue reminder', visit.phone ? 'has-phone' : 'no-phone');
  if (!visit.phone) throw new Error('visit is missing a phone number');
  return { to: visit.phone, text: `Reminder: visit at ${visit.at}`, status: 'queued' };
}

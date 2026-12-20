// Recent > Conversations row text. Titles used to be the session's raw
// first-message title (often a bare phone number) with the same number or
// name repeated underneath. Prefer who it is, then what was last said.
const digits = (s) => String(s || '').replace(/\D/g, '');
const sameText = (a, b) => {
  const x = String(a || '').trim().toLowerCase();
  const y = String(b || '').trim().toLowerCase();
  if (!x || !y) return false;
  if (x === y) return true;
  const dx = digits(x); const dy = digits(y);
  return dx.length >= 7 && dx === dy;
};

export function conversationRowText(session = {}) {
  const contactName = String(session.contact_name || '').trim();
  const number = String(session.to_number || '').trim();
  const label = String(session.call_label || '').trim();
  const title = String(session.title || '').trim();
  const preview = String(session.preview || '').trim().replace(/\s+/g, ' ');

  // A label that is just the number is not a name.
  const labelName = label && !sameText(label, number) ? label : '';
  const primary = contactName || labelName || number || title || 'Conversation';

  let secondary = '';
  if (preview && !sameText(preview, primary)) secondary = preview;
  else if (number && !sameText(number, primary)) secondary = number;
  else if (title && !sameText(title, primary) && !title.toLowerCase().startsWith(primary.toLowerCase())) secondary = title;
  if (secondary.length > 90) secondary = `${secondary.slice(0, 89).trimEnd()}…`;
  return { primary, secondary: secondary || null };
}

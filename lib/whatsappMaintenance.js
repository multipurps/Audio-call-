// WhatsApp (WaCalls) is back, audio only. To switch it off again for repairs set WHATSAPP_MAINTENANCE=on on Vercel
// (and flip WHATSAPP_MAINTENANCE in app.js).
export const WHATSAPP_MAINTENANCE_MESSAGE = 'WhatsApp is under maintenance. It will be back soon. You can still call on your phone line.';

export function whatsappUnderMaintenance(env = process.env) {
  return String(env?.WHATSAPP_MAINTENANCE ?? '').trim().toLowerCase() === 'on';
}

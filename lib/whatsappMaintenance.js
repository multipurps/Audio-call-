// WhatsApp (WaCalls) is switched off while the service is being repaired. One switch for the whole server:
// set WHATSAPP_MAINTENANCE=off on Vercel (and flip WHATSAPP_MAINTENANCE in app.js) to bring it back.
export const WHATSAPP_MAINTENANCE_MESSAGE = 'WhatsApp is under maintenance. It will be back soon. You can still call on your phone line.';

export function whatsappUnderMaintenance(env = process.env) {
  return String(env?.WHATSAPP_MAINTENANCE ?? '').trim().toLowerCase() !== 'off';
}

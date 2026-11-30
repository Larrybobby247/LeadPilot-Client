// Pick the right link for the button. WhatsApp Business: Android opens that app directly, desktop uses WhatsApp Web, iPhone has no
// per-app link so it uses the normal link (it opens whichever app is set for WhatsApp links).
export const pickUrl = (links, business) => {
  if (!business) return links.standard;
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return links.androidBusiness;
  if (/iPhone|iPad|iPod/i.test(ua)) return links.standard;
  return links.web;
};

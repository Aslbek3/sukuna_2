// "Ortga" tugmasi uchun: hozirgi sahifadan oldin saytimizning boshqa sahifasi bormi?
// Havola yoki kanaldan to'g'ridan-to'g'ri ochilgan sahifa brauzer tarixida belgilab qo'yiladi:
// undan orqaga qaytilsa, saytdan chiqib ketiladi, shuning uchun u yerdan bosh sahifaga o'tiladi.
const ENTRY = "pbEntry";

let pending =
  typeof window !== "undefined" &&
  (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "navigate";

// Keyingi ko'rsatiladigan sahifa kirish sahifasi bo'ladi (kanal havolasi bosh sahifadan telefonga almashtirilganda)
export function expectEntry() {
  pending = true;
}

export function markEntry() {
  if (!pending) return;
  pending = false;
  window.history.replaceState({ ...window.history.state, [ENTRY]: true }, "");
}

export function isEntry() {
  return !!window.history.state?.[ENTRY];
}

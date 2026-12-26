/* What this machine can take. Same names as in VR Lab, so that rack-vr.js is the same file in both. */
const ua = navigator.userAgent, quest = /OculusBrowser|Quest/.test(ua);
export const QUEST = quest, HAND = matchMedia('(pointer: coarse)').matches && !quest, PHONE = HAND, FLAT = false;
export const HEADSET2 = quest && /Quest (1|2)[;)]/.test(ua);

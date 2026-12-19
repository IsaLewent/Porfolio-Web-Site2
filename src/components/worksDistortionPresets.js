// Kilitlenen Works Hover Distortion Ayarı — Örnek 3: "Sinematik İvmeli Süpürge"
// - Başta ters alt köşeden dar boğazla yavaşça süzülür, ortada geniş süpürge hamlesiyle hızlanıp üstte ipeksi frenler
// - Satırlar arası yönlü sıvı ipek geçişi + fare hareketinde 2D yay-sönümlemeli elastik esneme
export const WORKS_DISTORTION_LOCKED = {
  id: 3,
  name: "Sinematik İvmeli Süpürge",
  enterDuration: 0.92,
  leaveDuration: 0.58,
  enterEase: "power3.inOut",
  leaveEase: "power3.inOut",
  switchDuration: 0.5,
  switchEase: "power3.inOut",
  neckWidth: 0.085,
  curveSoftness: 0.38,
  sweepReach: 0.76,
  tiltZ: 0.3,
  arcLift: 0.15,
  silkWave: 0.048,
  chromaAmount: 0.005,
  goldRim: 0.22,
  elasticStrength: 1.05,
  elasticStiffness: 120,
  elasticDamping: 11.8,
  elasticBillow: 0.18,
  switchWarp: 0.44,
};

/**
 * Fare yatay konumuna (-1 sol .. 0 orta .. +1 sağ) göre süpürge başlangıç köşesini hesaplar:
 * - Fare sağdaysa (> +0.16): sol-alttan (-sweepOrigin) sağ-yukarıya çeker
 * - Fare soldaysa (< -0.16): sağ-alttan (+sweepOrigin) sol-yukarıya çeker
 * - Fare ortadaysa (|x| <= 0.16): tam alt-ortadan (0) yükselir.
 */
export const computeBroomSweepOrigin = (normX) => {
  const deadzone = 0.16;
  const clamped = Math.max(-1, Math.min(1, normX || 0));
  const absX = Math.abs(clamped);
  if (absX <= deadzone) return 0;
  const t = Math.min(1, (absX - deadzone) / (1 - deadzone));
  const strength = 0.58 + 0.42 * t;
  return clamped > 0 ? -strength : strength;
};

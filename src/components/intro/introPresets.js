import * as THREE from "three";

/**
 * Kilitlenen Stage 3 Kamera Profili (Örnek 1 · Sinematik Fren):
 * - Yukarıdan J-eğrisi boyunca arc-length parametreli `getPointAt` + `lookAtCurve` + Dinamik FOV
 * - Stage 2 kağıt yanma animasyonu tam %30'a ulaştığında beklemeden ivmelenmeye başlar.
 */
export const CAMERA_CURVE_PRESET = {
  id: 1,
  name: "Sinematik Fren",
  duration: 2.5,
  ease: "expo.inOut",
  burnOverlapAt: 0.3,
  startOffset: [0, 5.2, 2.2],
  controlOffset: [0, 0.45, 1.65],
  lookStart: [0, 0.75, 0],
  lookControl: [0, 0.2, 0],
  startFov: 88,
  endFov: 75,
};

/**
 * Kilitlenen Parçacık Aşama 1 Profili (Örnek 3 · Sarmal Kademeli Açılım & İnce Katman):
 * - Paper Burn %30 anında Kamera Curve ile senkron içten dışa kademeli açılım (clamped [0..1])
 * - Ücretsiz 3D curl().z + hafif harmonik Z dalgası (sabit olmayan yumuşak 3D derinlik)
 */
export const PARTICLE_STAGE1_LOCKED = {
  id: 3,
  name: "Sarmal Kademeli Açılım & İnce Katman",
  spreadDelay: 0.05,
  spreadDuration: 2.35,
  spreadEase: "power3.inOut",
  spreadLag: 0.42,
  zAmplitude: 0.24,
  zCurlScale: 0.0055,
  zFreq: 2.0,
  zSpeed: 0.42,
};

/**
 * Kilitlenen Parçacık Aşama 2 Profili (Örnek 2 · Sıcak Kehribar & Yüksek Kontrast):
 * - Doygun kehribar-altın iç çekirdek → saf beyaz dış kenar
 * - Yörünge hızına duyarlı bal-altın ışıltı + FBO pos.w kanalında ~1.8s altın fare/dokunma izi
 */
export const PARTICLE_STAGE2_LOCKED = {
  id: 2,
  name: "Sıcak Kehribar & Yüksek Kontrast",
  innerColor: [0.94, 0.64, 0.18],
  outerColor: [1.0, 1.0, 1.0],
  speedColor: [1.0, 0.82, 0.36],
  pointerColor: [1.0, 0.74, 0.2],
  innerRadius: 0.78,
  outerRadius: 1.48,
  speedMix: 0.42,
  mouseGlowDecay: 0.972,
  pointerBoost: 0.52,
};

/**
 * Kilitlenen Parçacık Aşama 3 Profili (Hover Ön-Kilitlenme + Second-Order Dynamics 3D Paralaks):
 * - Masaüstünde (ve fareli ortamlarda) Second-Order Dynamics (f=1.15, ζ=0.74, r=-0.6, gain=1.25)
 *   ile hafif ön-gerilimli, ağır ve organik 3D fare paralaksı (kamera sallantısı olmadan).
 * - Butona hover olunca nişangah köşeleriyle eş zamanlı %11 manyetik yaklaşma,
 *   1.45× yörünge hızlanması ve sıcak kehribar ön-parıltısı oluşturur.
 * - Mobilde (`isPhone`) ve dokunmatik (`pointerType === "touch"`) etkileşimde sıfır yükle devre dışı bırakılır.
 */
export const PARTICLE_STAGE3_LOCKED = {
  id: 2,
  name: "Güçlü Çekirdek Kilitlenmesi",
  // Second-Order Dynamics parallax (parallaxGain = 1.25 uygulanmış değerler)
  parallaxX: 0.54,
  parallaxY: 0.3775,
  parallaxLookOffset: 0.135,
  parallaxFreqF: 1.15,
  parallaxZeta: 0.74,
  parallaxResponseR: -0.6,
  hoverContract: 0.11,
  hoverSpeedBoost: 0.45,
  hoverColor: [1.0, 0.72, 0.22],
  hoverColorMix: 0.36,
  hoverLumaBoost: 0.14,
  hoverInDuration: 0.42,
  hoverOutDuration: 0.68,
  hoverEase: "power3.out",
};

/**
 * Çift Kapaklı Teknik Kilit Hold Senkronizasyonu (Tüm cihazlarda 0 ekstra doku yükü):
 * - Basılı tuttukça (0 -> 1) buton kapaklarıyla aynı karede parçacıkları ek %22 merkeze çeker
 *   (hover ile birlikte toplam %33 çekirdek daralması), yörüngeyi ivmelendirir, erimiş altın
 *   parıltıyı artırır ve kamerayı portal dalışına hazırlayan ince Z/FOV gerilimi uygular.
 */
export const PARTICLE_HOLD_SYNC = {
  holdContract: 0.22,
  holdSpeedBoost: 1.25,
  holdColorMix: 0.56,
  holdLumaBoost: 0.38,
  cameraPullZ: 0.34,
  cameraFovBoost: 3.5,
};

/**
 * Ekran oranına göre parçacık dairesinin (r ≈ 1.8) telefon (360px+), tablet ve masaüstünde
 * taşmadan tam sığacağı ideal ön kamera Z mesafesini hesaplar.
 */
export function computeResponsiveFrontZ(width, height, fovDeg = 75) {
  const aspect = width / Math.max(1, height);
  if (aspect >= 1.15) return 3.0;
  const halfFovTan = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
  const neededZ = 2.08 / (aspect * halfFovTan);
  return THREE.MathUtils.clamp(neededZ, 3.3, 6.4);
}

/**
 * Kilitlenen Loading %100 -> Ses İzni Animasyon Profili (Varyant 1 · Akıcı & Sinematik):
 * - "Crafting Interactive Space" harf harf yukarı pozisyon + scale küçülerek çıkar ve DOM'dan temizlenir.
 * - "You wanna hear something?" harf harf aşağıdan pozisyon + scale büyüyerek yerleşir.
 * - Tam altında ortalı "Yeah, sure!" ve "Definitely yes :)" butonları pürüzsüz belirir.
 */
export const AUDIO_PROMPT_LOCKED = {
  exit: {
    y: -20,
    scale: 0.72,
    duration: 0.44,
    stagger: 0.018,
    ease: "power3.in",
  },
  questionEnterDelay: 0.34,
  enter: {
    y: 22,
    scale: 0.74,
    duration: 0.58,
    stagger: 0.022,
    ease: "expo.out",
  },
  buttonsDelay: 0.62,
  buttons: {
    y: 16,
    scale: 0.88,
    duration: 0.52,
    stagger: 0.09,
    ease: "power3.out",
  },
};

/**
 * Works bölümündeki tüm proje görsellerini Loading ekranı sırasında paralel olarak indirir
 * ve ana iş parçacığını (main thread) dondurmadan `img.decode()` ile önceden çözer.
 *
 * - React StrictMode çift-efektlerine karşı tekil promise önbelleği (0 çift ağ isteği)
 * - Her görsel indirilip decode edildikçe `onProgress(0..1)` geri çağrımı
 * - Yavaş ağlarda loader'ı asla kilitlememek için güvenli zaman aşımı (fallback)
 * - Safari/Chrome bellek önbelleğinde çözülmüş bitmap'in tahliye edilmemesi için referans koruması
 */

const retainedImages = new Map();
let activePreloadPromise = null;
let loadedRatio = 0;

const preloadSingleImage = (url) => {
  if (retainedImages.has(url)) {
    return Promise.resolve(retainedImages.get(url));
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    if ("fetchPriority" in img) {
      img.fetchPriority = "high";
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      retainedImages.set(url, img);
      resolve(img);
    };

    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().then(finish).catch(finish);
      } else {
        finish();
      }
    };

    img.onerror = finish;
    img.src = url;

    // Handle images already synchronously complete in browser cache
    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === "function") {
        img.decode().then(finish).catch(finish);
      } else {
        finish();
      }
    }
  });
};

export const preloadProjectImages = (urls = [], onProgress, timeoutMs = 5000) => {
  if (typeof window === "undefined") {
    onProgress?.(1);
    return Promise.resolve();
  }

  const uniqueUrls = Array.from(new Set(urls.filter(Boolean)));
  if (uniqueUrls.length === 0) {
    loadedRatio = 1;
    onProgress?.(1);
    return Promise.resolve();
  }

  if (loadedRatio >= 1 && uniqueUrls.every((u) => retainedImages.has(u))) {
    onProgress?.(1);
    return Promise.resolve();
  }

  if (activePreloadPromise) {
    onProgress?.(loadedRatio);
    return activePreloadPromise.then(() => {
      onProgress?.(1);
    });
  }

  let completed = 0;
  const total = uniqueUrls.length;

  const allImagesPromise = Promise.all(
    uniqueUrls.map((url) =>
      preloadSingleImage(url).then(() => {
        completed += 1;
        loadedRatio = completed / total;
        onProgress?.(loadedRatio);
      }),
    ),
  );

  const timeoutPromise = new Promise((resolve) => {
    setTimeout(() => {
      loadedRatio = 1;
      onProgress?.(1);
      resolve();
    }, timeoutMs);
  });

  activePreloadPromise = Promise.race([allImagesPromise, timeoutPromise]).then(
    () => {
      loadedRatio = 1;
      onProgress?.(1);
    },
  );

  return activePreloadPromise;
};

export default preloadProjectImages;

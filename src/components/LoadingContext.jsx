import { createContext, useState } from "react";
/* eslint-disable react-refresh/only-export-components */

export const LoadingContext = createContext();

export const LoadingProvider = ({ children }) => {
  // heroMountReady: Intro ilk açılış kasılmasını (özellikle iPhone 7'de) önlemek için Hero Canvas'ı erteler
  const [heroMountReady, setHeroMountReady] = useState(false);
  // assetsReady: Planet.glb + Hero GPU shader warmup bittiğinde true olur
  const [assetsReady, setAssetsReady] = useState(false);
  // isLoaded: Hero intro animasyonları (Planet düşüşü, ISA başlık, AnimateText) ne zaman başlamalı
  const [isLoaded, setIsLoaded] = useState(false);
  // introBlocking: Intro WebGL sahnesi aktifken Hero Canvas'ı frameloop="never" uyku modunda tutar
  const [introBlocking, setIntroBlocking] = useState(false);

  return (
    <LoadingContext.Provider
      value={{
        heroMountReady,
        setHeroMountReady,
        assetsReady,
        setAssetsReady,
        isLoaded,
        setIsLoaded,
        introBlocking,
        setIntroBlocking,
      }}
    >
      {children}
    </LoadingContext.Provider>
  );
};

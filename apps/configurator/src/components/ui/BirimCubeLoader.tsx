"use client";

import React from "react";

export interface BirimCubeLoaderProps {
  /** Tam ekran stüdyo açılış yükleyicisi (varsayılan: true) */
  fullscreen?: boolean;
  /** Alt bilgi metni */
  label?: string;
  /** İkinci satır teknik alt başlık */
  sublabel?: string;
  /** Küp boyutu (px, varsayılan: 64) */
  size?: number;
}

/**
 * Birim 3B Parametrik Stüdyo — Dönen 3B İzometrik Modül & Tel Kafes Küp Yükleyici.
 * Dışta CAD tel kafes ölçü çerçevesi, içte sıcak ahşap/kapak bölmeli parametrik modül küpü
 * sıfır harici bağımlılıkla 60fps CSS 3D preserve-3d ile döner.
 */
export const BirimCubeLoader: React.FC<BirimCubeLoaderProps> = ({
  fullscreen = true,
  label = "3B Parametrik Stüdyo Yükleniyor…",
  sublabel = "CAD Geometri & Malzeme Motoru",
  size = 64,
}) => {
  const half = size / 2;
  const innerSize = Math.round(size * 0.56);
  const innerHalf = innerSize / 2;

  const faceStyleBase: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    border: "1.5px solid rgba(56, 189, 248, 0.78)",
    background:
      "linear-gradient(135deg, rgba(56, 189, 248, 0.09) 0%, rgba(15, 23, 42, 0.12) 100%)",
    boxShadow: "inset 0 0 12px rgba(56, 189, 248, 0.14)",
    backfaceVisibility: "visible",
    borderRadius: "4px",
  };

  const innerFaceBase: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    border: "1px solid rgba(245, 158, 11, 0.65)",
    background:
      "linear-gradient(145deg, rgba(217, 119, 6, 0.34) 0%, rgba(120, 53, 15, 0.24) 100%)",
    boxShadow: "inset 0 0 8px rgba(251, 191, 36, 0.22)",
    borderRadius: "2px",
  };

  const content = (
    <div className="flex flex-col items-center justify-center gap-6 select-none font-sans">
      <style>{`
        @keyframes birimCubeOrbit {
          0% {
            transform: rotateX(-26deg) rotateY(0deg) rotateZ(0deg);
          }
          50% {
            transform: rotateX(-34deg) rotateY(180deg) rotateZ(4deg);
          }
          100% {
            transform: rotateX(-26deg) rotateY(360deg) rotateZ(0deg);
          }
        }
        @keyframes birimInnerModulePulse {
          0%, 100% {
            transform: rotateX(0deg) rotateY(0deg) scale3d(0.94, 0.94, 0.94);
          }
          50% {
            transform: rotateX(90deg) rotateY(-180deg) scale3d(1.04, 1.04, 1.04);
          }
        }
        @keyframes birimShadowBreath {
          0%, 100% {
            transform: scale(0.92);
            opacity: 0.45;
          }
          50% {
            transform: scale(1.08);
            opacity: 0.78;
          }
        }
        @keyframes birimProgressSlide {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(260%);
          }
        }
      `}</style>

      {/* 3D Sahne Kapsayıcısı */}
      <div
        className="relative flex items-center justify-center"
        style={{
          width: `${size * 1.9}px`,
          height: `${size * 1.9}px`,
          perspective: "560px",
        }}
      >
        {/* Alt CAD Eksen Halesi */}
        <div
          className="absolute rounded-full pointer-events-none"
          style={{
            width: `${size * 1.45}px`,
            height: `${size * 0.44}px`,
            bottom: `${Math.round(size * 0.08)}px`,
            background:
              "radial-gradient(ellipse at center, rgba(56, 189, 248, 0.32) 0%, rgba(56, 189, 248, 0.08) 52%, transparent 75%)",
            filter: "blur(6px)",
            animation: "birimShadowBreath 3.6s ease-in-out infinite",
          }}
        />

        {/* Dış Tel Kafes Parametrik CAD Küpü */}
        <div
          style={{
            width: `${size}px`,
            height: `${size}px`,
            position: "relative",
            transformStyle: "preserve-3d",
            animation: "birimCubeOrbit 4.8s cubic-bezier(0.42, 0.08, 0.58, 0.92) infinite",
          }}
        >
          {/* Ön yüz (+Z) — çift kapak / Gola eksen çizgisi */}
          <div style={{ ...faceStyleBase, transform: `translateZ(${half}px)` }}>
            <div
              style={{
                position: "absolute",
                top: "12%",
                bottom: "12%",
                left: "50%",
                width: "1px",
                background: "rgba(56, 189, 248, 0.45)",
              }}
            />
          </div>
          {/* Arka yüz (-Z) */}
          <div style={{ ...faceStyleBase, transform: `rotateY(180deg) translateZ(${half}px)` }} />
          {/* Sağ yüz (+X) */}
          <div style={{ ...faceStyleBase, transform: `rotateY(90deg) translateZ(${half}px)` }} />
          {/* Sol yüz (-X) */}
          <div style={{ ...faceStyleBase, transform: `rotateY(-90deg) translateZ(${half}px)` }} />
          {/* Üst yüz (+Y) */}
          <div style={{ ...faceStyleBase, transform: `rotateX(90deg) translateZ(${half}px)` }} />
          {/* Alt yüz (-Y) */}
          <div style={{ ...faceStyleBase, transform: `rotateX(-90deg) translateZ(${half}px)` }} />

          {/* İç Modül Çekirdek Küpü (Sıcak Ahşap / Mobilya Modülü Vurgusu) */}
          <div
            style={{
              width: `${innerSize}px`,
              height: `${innerSize}px`,
              position: "absolute",
              top: `${(size - innerSize) / 2}px`,
              left: `${(size - innerSize) / 2}px`,
              transformStyle: "preserve-3d",
              animation: "birimInnerModulePulse 4.8s ease-in-out infinite",
            }}
          >
            <div style={{ ...innerFaceBase, transform: `translateZ(${innerHalf}px)` }} />
            <div style={{ ...innerFaceBase, transform: `rotateY(180deg) translateZ(${innerHalf}px)` }} />
            <div style={{ ...innerFaceBase, transform: `rotateY(90deg) translateZ(${innerHalf}px)` }} />
            <div style={{ ...innerFaceBase, transform: `rotateY(-90deg) translateZ(${innerHalf}px)` }} />
            <div style={{ ...innerFaceBase, transform: `rotateX(90deg) translateZ(${innerHalf}px)` }} />
            <div style={{ ...innerFaceBase, transform: `rotateX(-90deg) translateZ(${innerHalf}px)` }} />
          </div>
        </div>
      </div>

      {/* Marka ve Durum Bilgisi */}
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold tracking-[0.28em] text-sky-400/95 uppercase">
            BİRİM
          </span>
          <span className="w-1 h-1 rounded-full bg-amber-400/80" />
          <span className="text-[10.5px] font-medium tracking-[0.14em] text-slate-400 uppercase">
            STUDIO 3D
          </span>
        </div>

        <p className="text-[12.5px] font-medium tracking-wide text-slate-200">{label}</p>

        {/* İnce CAD İlerleme Çubuğu */}
        <div className="w-44 h-[2px] rounded-full bg-white/10 overflow-hidden mt-0.5">
          <div
            className="h-full w-16 rounded-full bg-gradient-to-r from-transparent via-sky-400 to-amber-300"
            style={{ animation: "birimProgressSlide 1.5s ease-in-out infinite" }}
          />
        </div>

        {sublabel && (
          <span className="text-[10px] tracking-wider text-slate-500 uppercase mt-0.5">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );

  if (!fullscreen) {
    return content;
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#141619] text-[#F3F4F6] flex items-center justify-center overflow-hidden">
      {/* İnce Mimari Arka Plan Izgarası */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.07]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #38bdf8 1px, transparent 1px), linear-gradient(to bottom, #38bdf8 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
      <div className="relative z-10">{content}</div>
    </div>
  );
};

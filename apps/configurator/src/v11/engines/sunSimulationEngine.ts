export interface SunSimulationFrame {
  hour: number;
  formattedTime: string;
  phaseLabelTr: string;
  kelvinLabel: string;
  keyPosition: [number, number, number];
  keyColorHex: number;
  keyIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  rimColorHex: number;
  rimIntensity: number;
  enableInteriorLed: boolean;
  mappedPreset: "daylight" | "showroom_warm" | "night_led";
}

export function computeSunLightingForHour(rawHour: number): SunSimulationFrame {
  const hour = Math.max(6, Math.min(23, Math.round(rawHour * 2) / 2));
  const wholeH = Math.floor(hour);
  const mins = Math.round((hour - wholeH) * 60);
  const formattedTime = `${String(wholeH).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;

  // Sun arc from 06:30 (east/left) -> 13:00 (high noon) -> 19:30 (west/right)
  const dayT = Math.max(0, Math.min(1, (hour - 6.5) / 13));
  const azimuthRad = (dayT - 0.5) * Math.PI * 0.85;
  const elevationSin = Math.sin(dayT * Math.PI);

  const keyX = Math.round(Math.sin(azimuthRad) * 3800);
  const keyY = Math.round(1400 + elevationSin * 2600);
  const keyZ = Math.round(2200 + Math.cos(azimuthRad) * 1400);

  if (hour < 9.5) {
    return {
      hour,
      formattedTime,
      phaseLabelTr: "Sabah Güneşi",
      kelvinLabel: "4200K",
      keyPosition: [keyX, keyY, keyZ],
      keyColorHex: 0xffe4c4,
      keyIntensity: 1.72,
      hemiSkyHex: 0xdbeafe,
      hemiGroundHex: 0x292524,
      hemiIntensity: 0.22,
      rimColorHex: 0x93c5fd,
      rimIntensity: 0.65,
      enableInteriorLed: false,
      mappedPreset: "daylight",
    };
  }

  if (hour < 16.5) {
    return {
      hour,
      formattedTime,
      phaseLabelTr: "Öğlen Doğal",
      kelvinLabel: "5500K",
      keyPosition: [keyX, keyY, keyZ],
      keyColorHex: 0xfff7ed,
      keyIntensity: 2.02,
      hemiSkyHex: 0xe0f2fe,
      hemiGroundHex: 0x1c1917,
      hemiIntensity: 0.26,
      rimColorHex: 0xbae6fd,
      rimIntensity: 0.78,
      enableInteriorLed: false,
      mappedPreset: "daylight",
    };
  }

  if (hour < 19.5) {
    return {
      hour,
      formattedTime,
      phaseLabelTr: "Altın Saat",
      kelvinLabel: "3200K",
      keyPosition: [keyX, keyY, keyZ],
      keyColorHex: 0xffcfa3,
      keyIntensity: 1.58,
      hemiSkyHex: 0xfed7aa,
      hemiGroundHex: 0x1c1917,
      hemiIntensity: 0.18,
      rimColorHex: 0xfdba74,
      rimIntensity: 0.72,
      enableInteriorLed: true,
      mappedPreset: "showroom_warm",
    };
  }

  return {
    hour,
    formattedTime,
    phaseLabelTr: "Akşam & İç LED",
    kelvinLabel: "2700K LED",
    keyPosition: [-1800, 2900, 2400],
    keyColorHex: 0xffd2a6,
    keyIntensity: 0.78,
    hemiSkyHex: 0x475569,
    hemiGroundHex: 0x0f172a,
    hemiIntensity: 0.14,
    rimColorHex: 0x38bdf8,
    rimIntensity: 0.85,
    enableInteriorLed: true,
    mappedPreset: "night_led",
  };
}

import {
  drawAnimatedDetailInset,
  type AssemblyDetailInsetKind,
} from "./assemblyDetailInsetRenderer";

export interface AssemblyVideoStepMeta {
  num: number;
  title: string;
  desc: string;
  partCodes: string[];
}

export interface VideoCodecSelection {
  mimeType: string;
  extension: "mp4" | "webm";
}

export interface AssemblyStepOverlayFrame {
  stepIndex: number;
  totalSteps: number;
  progressRatio: number;
  headerTitle: string;
  stepTitle: string;
  stepDesc: string;
  partCodesLabel: string;
}

export interface Timeline3DFrame {
  tNorm: number;
  explodedFactor: number;
  doorOpenAngleDeg: number;
  drawerOpenMm: number;
  phaseLabelTr: string;
}

export function selectSupportedVideoMimeType(
  isTypeSupported?: (mime: string) => boolean
): VideoCodecSelection {
  const checker =
    isTypeSupported ||
    (typeof MediaRecorder !== "undefined" && typeof MediaRecorder.isTypeSupported === "function"
      ? (m: string) => MediaRecorder.isTypeSupported(m)
      : () => false);

  const candidates: Array<VideoCodecSelection> = [
    { mimeType: "video/mp4;codecs=avc1.42E01E", extension: "mp4" },
    { mimeType: "video/mp4", extension: "mp4" },
    { mimeType: "video/webm;codecs=vp9", extension: "webm" },
    { mimeType: "video/webm;codecs=vp8", extension: "webm" },
    { mimeType: "video/webm", extension: "webm" },
  ];

  for (const c of candidates) {
    try {
      if (checker(c.mimeType)) return c;
    } catch {
      // ignore probe failure
    }
  }
  return { mimeType: "video/webm", extension: "webm" };
}

export function buildAssemblyStepOverlayFrame(
  step: AssemblyVideoStepMeta,
  index: number,
  totalSteps: number,
  projectTitle: string,
  moduleName: string
): AssemblyStepOverlayFrame {
  const safeTotal = Math.max(1, totalSteps);
  const clampedIdx = Math.max(0, Math.min(safeTotal - 1, index));
  return {
    stepIndex: clampedIdx + 1,
    totalSteps: safeTotal,
    progressRatio: (clampedIdx + 1) / safeTotal,
    headerTitle: `${projectTitle || "BİRİM"} • ${moduleName || "Modül"}`,
    stepTitle: `ADIM ${step.num} / ${safeTotal} — ${step.title}`,
    stepDesc: step.desc || "",
    partCodesLabel:
      step.partCodes.length > 0
        ? `Parçalar: ${step.partCodes.slice(0, 12).join(", ")}${step.partCodes.length > 12 ? "…" : ""}`
        : "Genel Montaj Kontrolü",
  };
}


export interface StagedPartTransform {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  visible: boolean;
}

export function classifyPartAssemblyStage(roleRaw: string, nameRaw = ""): 1 | 2 | 3 | 4 | 5 | 6 {
  const r = `${roleRaw || ""} ${nameRaw || ""}`.toLowerCase();
  if (r.includes("plinth") || r.includes("baza") || r.includes("foot") || r.includes("leg") || r.includes("bottom")) {
    return 1;
  }
  if (
    r.includes("back_panel") ||
    r.includes("back") ||
    r.includes("arkalik")
  ) {
    return 3;
  }
  if (
    r.includes("door") ||
    r.includes("handle") ||
    r.includes("hinge") ||
    r.includes("kapak") ||
    r.includes("kulp") ||
    r.includes("mentese")
  ) {
    return 6;
  }
  if (
    r.includes("drawer") ||
    r.includes("cekmece") ||
    r.includes("runner")
  ) {
    return 5;
  }
  if (
    r.includes("shelf") ||
    r.includes("rail") ||
    r.includes("sub_divider") ||
    r.includes("fitting") ||
    r.includes("led") ||
    r.includes("flange") ||
    r.includes("wardrobe_lift") ||
    r.includes("trouser") ||
    r.includes("shoe") ||
    r.includes("raf") ||
    r.includes("aski")
  ) {
    return 4;
  }
  // Default carcass structural members: left/right sides, dividers, top, crown
  return 2;
}


export interface FlatLayPartInput {
  id: string;
  stage: 1 | 2 | 3 | 4 | 5 | 6;
  sizeX: number;
  sizeY: number;
  sizeZ: number;
}

export interface FlatLaySlot {
  id: string;
  stage: 1 | 2 | 3 | 4 | 5 | 6;
  centerX: number;
  centerY: number;
  centerZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  footprintX: number;
  footprintZ: number;
  flatThicknessY: number;
}

export interface FlatLayFlightPose {
  centerX: number;
  centerY: number;
  centerZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  localProgress: number;
}

/**
 * Arranges all parts flat on the studio floor (Y = thickness/2, zero floor clipping,
 * zero overlap) in neat workshop rows in front of the cabinet assembly footprint.
 */
export function computeFlatLayFloorLayout(
  parts: FlatLayPartInput[],
  cabinetCenterX: number,
  cabinetFrontZ: number,
  maxRowWidthMm = 4400,
  gapMm = 130
): Map<string, FlatLaySlot> {
  const sorted = [...parts].sort((a, b) => a.stage - b.stage || b.sizeY - a.sizeY);
  const result = new Map<string, FlatLaySlot>();

  // First determine each part's flat orientation & floor footprint
  const oriented = sorted.map((p) => {
    const sx = Math.max(16, p.sizeX);
    const sy = Math.max(16, p.sizeY);
    const sz = Math.max(16, p.sizeZ);

    // Side vertical panels (tall Y, deep Z, thin X) -> lay flat by rotating 90 deg around Z
    if (sy > sx * 1.45 && sz > sx * 1.45) {
      return {
        ...p,
        rotX: 0,
        rotY: 0,
        rotZ: Math.PI / 2,
        footprintX: sy,
        footprintZ: sz,
        flatThicknessY: sx,
      };
    }
    // Front/back vertical panels (tall Y, wide X, thin Z) -> lay flat by rotating -90 deg around X
    if (sy > sz * 1.45 && sx >= sz) {
      return {
        ...p,
        rotX: -Math.PI / 2,
        rotY: 0,
        rotZ: 0,
        footprintX: sx,
        footprintZ: sy,
        flatThicknessY: sz,
      };
    }
    // Already horizontal (shelves, top/bottom, drawers, plinths)
    return {
      ...p,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      footprintX: sx,
      footprintZ: sz,
      flatThicknessY: sy,
    };
  });

  // Pack into neat centered rows starting in front of the cabinet footprint
  const rows: Array<typeof oriented> = [];
  let curRow: typeof oriented = [];
  let curRowW = 0;

  for (const item of oriented) {
    const needed = curRow.length === 0 ? item.footprintX : curRowW + gapMm + item.footprintX;
    if (curRow.length > 0 && needed > maxRowWidthMm) {
      rows.push(curRow);
      curRow = [item];
      curRowW = item.footprintX;
    } else {
      curRow.push(item);
      curRowW = needed;
    }
  }
  if (curRow.length > 0) rows.push(curRow);

  let cursorZ = cabinetFrontZ + 380;
  for (const row of rows) {
    const totalW =
      row.reduce((acc, it) => acc + it.footprintX, 0) + Math.max(0, row.length - 1) * gapMm;
    const rowMaxZ = row.reduce((mx, it) => Math.max(mx, it.footprintZ), 200);
    let cursorX = cabinetCenterX - totalW / 2;

    for (const it of row) {
      result.set(it.id, {
        id: it.id,
        stage: it.stage,
        centerX: cursorX + it.footprintX / 2,
        centerY: it.flatThicknessY / 2 + 2,
        centerZ: cursorZ + rowMaxZ / 2,
        rotX: it.rotX,
        rotY: it.rotY,
        rotZ: it.rotZ,
        footprintX: it.footprintX,
        footprintZ: it.footprintZ,
        flatThicknessY: it.flatThicknessY,
      });
      cursorX += it.footprintX + gapMm;
    }
    cursorZ += rowMaxZ + gapMm + 40;
  }

  return result;
}

/**
 * Computes smooth parabolic flight pose from a flat-lay floor slot to the exact
 * assembled 3D target center & orientation.
 */
export function computeFlatLayFlightPose(
  slot: FlatLaySlot,
  targetCenterX: number,
  targetCenterY: number,
  targetCenterZ: number,
  tNormRaw: number,
  indexInStage: number,
  totalInStage: number
): FlatLayFlightPose {
  const t = Math.max(0, Math.min(1, tNormRaw));
  const windows: Record<1 | 2 | 3 | 4 | 5 | 6, [number, number]> = {
    1: [0.16, 0.28],
    2: [0.28, 0.43],
    3: [0.43, 0.54],
    4: [0.54, 0.67],
    5: [0.67, 0.79],
    6: [0.79, 0.91],
  };
  const [winStart, winEnd] = windows[slot.stage];
  const safeTotal = Math.max(1, totalInStage);
  // Stagger parts smoothly while keeping each part's flight calm & slow (~1.3-1.6s at 18s total)
  const staggerSpan = (winEnd - winStart) * 0.36;
  const partDelay = safeTotal > 1 ? (indexInStage / (safeTotal - 1)) * staggerSpan : 0;
  const partStart = winStart + partDelay;
  const partDur = Math.max(0.07, winEnd - winStart - staggerSpan);

  if (t <= partStart) {
    return {
      centerX: slot.centerX,
      centerY: slot.centerY,
      centerZ: slot.centerZ,
      rotX: slot.rotX,
      rotY: slot.rotY,
      rotZ: slot.rotZ,
      localProgress: 0,
    };
  }

  if (t >= partStart + partDur) {
    return {
      centerX: targetCenterX,
      centerY: targetCenterY,
      centerZ: targetCenterZ,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      localProgress: 1,
    };
  }

  const u = (t - partStart) / partDur;
  // Smooth S-curve (easeInOutCubic) for position & rotation + graceful parabolic lift arc
  const eased = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  const arcLiftMm = Math.sin(u * Math.PI) * 260;
  const remain = 1 - eased;

  return {
    centerX: slot.centerX * remain + targetCenterX * eased,
    centerY: slot.centerY * remain + targetCenterY * eased + arcLiftMm,
    centerZ: slot.centerZ * remain + targetCenterZ * eased,
    rotX: slot.rotX * remain,
    rotY: slot.rotY * remain,
    rotZ: slot.rotZ * remain,
    localProgress: u,
  };
}


export interface BuildUpPartPose {
  visible: boolean;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  localProgress: number;
}


export interface RaniStageMeta {
  phaseIndex: number;
  isIntroCard: boolean;
  isOutroCard: boolean;
  isInventorySpread: boolean;
  titleTr: string;
  hardwareHintTr: string;
  detailInsetKind: AssemblyDetailInsetKind | null;
  localStageProgress: number;
}

export function computeRaniStageMeta(tNormRaw: number): RaniStageMeta {
  const t = Math.max(0, Math.min(1, tNormRaw));
  const seg = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / Math.max(0.001, b - a)));

  if (t < 0.09) {
    return {
      phaseIndex: 0,
      isIntroCard: true,
      isOutroCard: false,
      isInventorySpread: false,
      titleTr: "3B Montaj Kılavuzu",
      hardwareHintTr: "Kuruluma Hazırlık",
      detailInsetKind: null,
      localStageProgress: seg(0, 0.09),
    };
  }
  if (t < 0.21) {
    return {
      phaseIndex: 1,
      isIntroCard: false,
      isOutroCard: false,
      isInventorySpread: true,
      titleTr: "1 / 8 • Parça Envanteri & Dizilim",
      hardwareHintTr: "Tüm panelleri kontrol edin",
      detailInsetKind: null,
      localStageProgress: seg(0.09, 0.21),
    };
  }
  if (t < 0.32) {
    return {
      phaseIndex: 2,
      isIntroCard: false,
      isOutroCard: false,
      isInventorySpread: false,
      titleTr: "2 / 8 • Baza & Alt Tabla",
      hardwareHintTr: "Baza ayar ayağı & alt kavela",
      detailInsetKind: "plinth_foot",
      localStageProgress: seg(0.21, 0.32),
    };
  }
  if (t < 0.46) {
    return {
      phaseIndex: 3,
      isIntroCard: false,
      isOutroCard: false,
      isInventorySpread: false,
      titleTr: "3 / 8 • Yan Dikmeler, Ara Dikmeler & Üst Tabla",
      hardwareHintTr: "Minifix mil + çektirme + kavela",
      detailInsetKind: "minifix_dowel",
      localStageProgress: seg(0.32, 0.46),
    };
  }
  if (t < 0.56) {
    return {
      phaseIndex: 4,
      isIntroCard: false,
      isOutroCard: false,
      isInventorySpread: false,
      titleTr: "4 / 8 • Arkalık Paneli",
      hardwareHintTr: "8 mm arkalık kanalı & sabitleme",
      detailInsetKind: "back_groove",
      localStageProgress: seg(0.46, 0.56),
    };
  }
  if (t < 0.68) {
    return {
      phaseIndex: 5,
      isIntroCard: false,
      isOutroCard: false,
      isInventorySpread: false,
      titleTr: "5 / 8 • Raflar, Askılıklar & İç Düzen",
      hardwareHintTr: "System-32 5 mm raf pimi",
      detailInsetKind: "system32_shelf",
      localStageProgress: seg(0.56, 0.68),
    };
  }
  if (t < 0.78) {
    return {
      phaseIndex: 6,
      isIntroCard: false,
      isOutroCard: false,
      isInventorySpread: false,
      titleTr: "6 / 8 • Çekmece Kasaları & Raylar",
      hardwareHintTr: "Tam açılım teleskopik / gizli ray",
      detailInsetKind: "drawer_slide",
      localStageProgress: seg(0.68, 0.78),
    };
  }
  if (t < 0.87) {
    return {
      phaseIndex: 7,
      isIntroCard: false,
      isOutroCard: false,
      isInventorySpread: false,
      titleTr: "7 / 8 • Kapaklar, Menteşeler & Kulplar",
      hardwareHintTr: "35 mm frenli tas menteşe & kulp",
      detailInsetKind: "hinge_handle",
      localStageProgress: seg(0.78, 0.87),
    };
  }
  if (t < 0.94) {
    return {
      phaseIndex: 8,
      isIntroCard: false,
      isOutroCard: false,
      isInventorySpread: false,
      titleTr: "8 / 8 • Menteşe Gönye & Boşluk Ayarı",
      hardwareHintTr: "3 yönlü (sağ-sol / derinlik / yükseklik) ayar",
      detailInsetKind: "hinge_adjust",
      localStageProgress: seg(0.87, 0.94),
    };
  }
  return {
    phaseIndex: 9,
    isIntroCard: false,
    isOutroCard: true,
    isInventorySpread: false,
    titleTr: "Montaj Tamamlandı",
    hardwareHintTr: "Teslimata hazır",
    detailInsetKind: null,
    localStageProgress: seg(0.94, 1.0),
  };
}

export interface RaniPartPose {
  visible: boolean;
  /** 0 = assembled target, 1 = inventory spread slot */
  spreadFactor: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  doorSwingRad: number;
  /** 0..1 warm copper active-part highlight pulse while part is being mounted */
  activeHighlight?: number;
}

/**
 * Rani F3M8 style 3D choreography:
 * - [0.00..0.11]: Intro card with completed cabinet
 * - [0.11..0.25]: Reverse disassemble smoothly into neat top-down single-row inventory
 * - [0.25..0.92]: Sequential assembly (Plinth -> Carcass -> Back -> Shelves -> Drawers -> Doors swing shut)
 * - [0.92..1.00]: Outro card with completed cabinet
 */
export function computeRaniPartPose(
  stage: 1 | 2 | 3 | 4 | 5 | 6,
  tNormRaw: number,
  indexInStage: number,
  totalInStage: number,
  roleRaw = ""
): RaniPartPose {
  const t = Math.max(0, Math.min(1, tNormRaw));
  const r = (roleRaw || "").toLowerCase();

  // Intro, Hinge Adjust & Outro: show complete assembled cabinet
  if (t < 0.09 || t >= 0.87) {
    return { visible: true, spreadFactor: 0, offsetX: 0, offsetY: 0, offsetZ: 0, doorSwingRad: 0 };
  }

  // Reverse disassemble into neat horizontal inventory row [0.09..0.21]
  if (t < 0.21) {
    const u = Math.min(1, (t - 0.09) / 0.085);
    const eased = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    return { visible: true, spreadFactor: eased, offsetX: 0, offsetY: 0, offsetZ: 0, doorSwingRad: 0 };
  }

  // Sequential assembly windows [0.21..0.87]
  const windows: Record<1 | 2 | 3 | 4 | 5 | 6, [number, number]> = {
    1: [0.21, 0.32],
    2: [0.32, 0.46],
    3: [0.46, 0.56],
    4: [0.56, 0.68],
    5: [0.68, 0.78],
    6: [0.78, 0.87],
  };

  const [winStart, rawWinEnd] = windows[stage];
  // Reserve final 22% of each stage window as a calm SOLIDWORKS Composer "Hold & Inspect" beat!
  const activeSpan = (rawWinEnd - winStart) * 0.78;
  const winEnd = winStart + activeSpan;
  const safeTotal = Math.max(1, totalInStage);
  const staggerSpan = activeSpan * 0.36;
  const partDelay = safeTotal > 1 ? (indexInStage / (safeTotal - 1)) * staggerSpan : 0;
  const partStart = winStart + partDelay;
  const partDur = Math.max(0.042, activeSpan - staggerSpan);

  if (t < partStart) {
    return { visible: false, spreadFactor: 0, offsetX: 0, offsetY: 0, offsetZ: 0, doorSwingRad: 0 };
  }

  // Directional entry vectors (short, crisp architectural glide)
  let dx = 0;
  let dy = 0;
  let dz = 0;
  if (stage === 1) {
    dy = 140;
  } else if (stage === 2) {
    if (r.includes("left")) dx = -280;
    else if (r.includes("right")) dx = 280;
    else if (r.includes("top") || r.includes("crown")) dy = 260;
    else dz = 260;
  } else if (stage === 3) {
    dz = -260;
  } else if (stage === 4) {
    dz = 320;
  } else if (stage === 5) {
    dz = 360;
  } else {
    dz = 260;
  }

  if (t >= partStart + partDur) {
    // Brief warm settle glow right as part locks into joint
    const postU = Math.max(0, 1 - (t - (partStart + partDur)) / 0.018);
    return {
      visible: true,
      spreadFactor: 0,
      offsetX: 0,
      offsetY: 0,
      offsetZ: 0,
      doorSwingRad: 0,
      activeHighlight: postU * 0.35,
    };
  }

  const u = (t - partStart) / partDur;
  const hl = Math.sin(Math.min(1, u) * Math.PI) * 0.85 + 0.15;
  if (stage === 6) {
    const swingDir = r.includes("right") ? 1 : -1;
    if (u < 0.45) {
      const slideU = u / 0.45;
      const slideRem = Math.pow(1 - slideU, 3);
      return {
        visible: true,
        spreadFactor: 0,
        offsetX: 0,
        offsetY: 0,
        offsetZ: dz * slideRem,
        doorSwingRad: swingDir * 0.88,
        activeHighlight: hl,
      };
    }
    const closeU = (u - 0.45) / 0.55;
    const closeRem = Math.pow(1 - closeU, 3);
    return {
      visible: true,
      spreadFactor: 0,
      offsetX: 0,
      offsetY: 0,
      offsetZ: 0,
      doorSwingRad: swingDir * 0.88 * closeRem,
      activeHighlight: hl * 0.6,
    };
  }

  const remain = Math.pow(1 - u, 4);
  return {
    visible: true,
    spreadFactor: 0,
    offsetX: dx * remain,
    offsetY: dy * remain,
    offsetZ: dz * remain,
    doorSwingRad: 0,
    activeHighlight: hl,
  };
}

export function computeBuildUpPhaseLabel(tNormRaw: number): string {
  const t = Math.max(0, Math.min(1, tNormRaw));
  if (t < 0.14) return "1 / 6 • Baza & Alt Tabla";
  if (t < 0.32) return "2 / 6 • Yan Dikmeler, Ara Dikmeler & Üst Tabla";
  if (t < 0.44) return "3 / 6 • Arkalık Paneli";
  if (t < 0.63) return "4 / 6 • Raflar, Askılıklar & İç Düzen";
  if (t < 0.77) return "5 / 6 • Çekmece Kasaları & Raylar";
  if (t < 0.91) return "6 / 6 • Kapaklar, Menteşeler & Kulplar";
  return "Montaj Tamamlandı • Final Görünüm";
}

/**
 * Clean Architectural Build-Up (BILT/IKEA style):
 * Parts appear sequentially ONLY when their assembly stage arrives and glide smoothly
 * from a short, clear directional offset (~260-340mm) right into their exact assembled slot.
 */
export function computeBuildUpPartPose(
  stage: 1 | 2 | 3 | 4 | 5 | 6,
  tNormRaw: number,
  indexInStage: number,
  totalInStage: number,
  roleRaw = ""
): BuildUpPartPose {
  const t = Math.max(0, Math.min(1, tNormRaw));
  const r = (roleRaw || "").toLowerCase();

  const windows: Record<1 | 2 | 3 | 4 | 5 | 6, [number, number]> = {
    1: [0.02, 0.14],
    2: [0.14, 0.32],
    3: [0.32, 0.44],
    4: [0.44, 0.63],
    5: [0.63, 0.77],
    6: [0.77, 0.91],
  };

  const [winStart, winEnd] = windows[stage];
  const safeTotal = Math.max(1, totalInStage);
  const staggerSpan = (winEnd - winStart) * 0.45;
  const partDelay = safeTotal > 1 ? (indexInStage / (safeTotal - 1)) * staggerSpan : 0;
  const partStart = winStart + partDelay;
  const partDur = Math.max(0.055, winEnd - winStart - staggerSpan);

  // Hidden before its stage starts -> spotless interior visibility before doors arrive!
  if (t < partStart) {
    return { visible: false, offsetX: 0, offsetY: 0, offsetZ: 0, localProgress: 0 };
  }

  // Short, clean directional slide vector per assembly role (no chaotic flying across the room)
  let dx = 0;
  let dy = 0;
  let dz = 0;

  if (stage === 1) {
    dy = 160;
  } else if (stage === 2) {
    if (r.includes("left")) dx = -280;
    else if (r.includes("right")) dx = 280;
    else if (r.includes("top") || r.includes("crown")) dy = 260;
    else dz = 260;
  } else if (stage === 3) {
    dz = -260;
  } else if (stage === 4) {
    dz = 300;
  } else if (stage === 5) {
    dz = 360;
  } else {
    // Stage 6: doors glide straight in from front
    dz = 360;
  }

  if (t >= partStart + partDur) {
    return { visible: true, offsetX: 0, offsetY: 0, offsetZ: 0, localProgress: 1 };
  }

  const u = (t - partStart) / partDur;
  // Smooth easeOutQuart: glides gently and settles softly into place
  const remain = Math.pow(1 - u, 4);
  return {
    visible: true,
    offsetX: dx * remain,
    offsetY: dy * remain,
    offsetZ: dz * remain,
    localProgress: u,
  };
}

export function computeStagedAssemblyPhaseLabel(tNormRaw: number): string {
  const t = Math.max(0, Math.min(1, tNormRaw));
  if (t < 0.16) return "0 / 7 • Parçaların Zemin Dizilimi";
  if (t < 0.28) return "1 / 7 • Baza & Alt Tabla Yerleşimi";
  if (t < 0.42) return "2 / 7 • Yan Dikmeler, Ara Dikmeler & Üst Tabla";
  if (t < 0.54) return "3 / 7 • Arkalık Paneli Kanal Montajı";
  if (t < 0.67) return "4 / 7 • Raflar, Askılıklar & İç Dikmeler";
  if (t < 0.79) return "5 / 7 • Çekmece Kasaları & Ray Montajı";
  if (t < 0.91) return "6 / 7 • Kapaklar, Menteşeler & Kulplar";
  return "7 / 7 • Montaj Tamamlandı";
}

export function computeStagedPartTransform(
  stage: 1 | 2 | 3 | 4 | 5 | 6,
  tNormRaw: number,
  indexInStage: number,
  totalInStage: number,
  roleRaw = ""
): StagedPartTransform {
  const t = Math.max(0, Math.min(1, tNormRaw));
  const r = (roleRaw || "").toLowerCase();

  // Stage landing windows inside [0.16, 0.91]
  const windows: Record<1 | 2 | 3 | 4 | 5 | 6, [number, number]> = {
    1: [0.16, 0.28],
    2: [0.28, 0.42],
    3: [0.42, 0.54],
    4: [0.54, 0.67],
    5: [0.67, 0.79],
    6: [0.79, 0.91],
  };
  const [winStart, winEnd] = windows[stage];
  const safeTotal = Math.max(1, totalInStage);
  const staggerSpan = (winEnd - winStart) * 0.42;
  const partDelay = safeTotal > 1 ? (indexInStage / (safeTotal - 1)) * staggerSpan : 0;
  const partStart = winStart + partDelay;
  const partDur = Math.max(0.035, winEnd - winStart - staggerSpan);

  // Starting showcase (exploded + slight rotation) offset per part role/stage
  let startX = 0;
  let startY = 0;
  let startZ = 0;
  let startRotX = 0;
  let startRotY = 0;
  let startRotZ = 0;

  if (stage === 1) {
    startY = -280;
    startZ = 420;
    startRotY = 0.22;
  } else if (stage === 2) {
    if (r.includes("left")) {
      startX = -560;
      startRotY = -0.32;
    } else if (r.includes("right")) {
      startX = 560;
      startRotY = 0.32;
    } else if (r.includes("top") || r.includes("crown")) {
      startY = 580;
      startRotX = -0.18;
    } else {
      startZ = 520;
      startY = 180;
      startRotY = indexInStage % 2 === 0 ? -0.24 : 0.24;
    }
  } else if (stage === 3) {
    startZ = -580;
    startY = 120;
    startRotX = 0.14;
  } else if (stage === 4) {
    startZ = 660;
    startY = 90 + (indexInStage % 4) * 55;
    startRotX = -0.16;
  } else if (stage === 5) {
    startZ = 760;
    startY = -40;
    startRotY = indexInStage % 2 === 0 ? 0.14 : -0.14;
  } else {
    // Stage 6: doors & handles swing/glide smoothly from front
    startZ = 820;
    startX = indexInStage % 2 === 0 ? -180 : 180;
    startRotY = indexInStage % 2 === 0 ? -0.45 : 0.45;
  }

  // Before this part's landing window: float gently in exploded showcase formation
  if (t < partStart) {
    const floatWave = Math.sin(t * Math.PI * 6 + indexInStage * 0.7) * 14;
    return {
      offsetX: startX,
      offsetY: startY + floatWave,
      offsetZ: startZ,
      rotX: startRotX,
      rotY: startRotY,
      rotZ: startRotZ,
      visible: true,
    };
  }

  // After landing: locked cleanly at exact target coordinates
  if (t >= partStart + partDur) {
    return { offsetX: 0, offsetY: 0, offsetZ: 0, rotX: 0, rotY: 0, rotZ: 0, visible: true };
  }

  // Smooth cubic ease-out glide & spin into exact assembled slot
  const localT = (t - partStart) / partDur;
  const remain = Math.pow(1 - localT, 3);
  return {
    offsetX: startX * remain,
    offsetY: startY * remain,
    offsetZ: startZ * remain,
    rotX: startRotX * remain,
    rotY: startRotY * remain,
    rotZ: startRotZ * remain,
    visible: true,
  };
}

export function compute3DAssemblyTimelineFrame(tNormRaw: number): Timeline3DFrame {
  const t = Math.max(0, Math.min(1, tNormRaw));
  const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
  const easeInOutSine = (x: number) => -(Math.cos(Math.PI * x) - 1) / 2;

  // 0.00 -> 0.45: Exploded parts assemble smoothly into final cabinet
  if (t <= 0.45) {
    const localT = t / 0.45;
    const exploded = Math.max(0, Number((0.72 * (1 - easeOutCubic(localT))).toFixed(3)));
    return {
      tNorm: t,
      explodedFactor: exploded,
      doorOpenAngleDeg: 0,
      drawerOpenMm: 0,
      phaseLabelTr: "1 / 3 • Gövde & Parça Birleşimi",
    };
  }

  // 0.45 -> 0.78: Doors and drawers smoothly open to showcase interior
  if (t <= 0.78) {
    const localT = (t - 0.45) / 0.33;
    const eased = easeInOutSine(localT);
    return {
      tNorm: t,
      explodedFactor: 0,
      doorOpenAngleDeg: Math.round(eased * 74),
      drawerOpenMm: Math.round(eased * 220),
      phaseLabelTr: "2 / 3 • Kapak & İç Donanım Kontrolü",
    };
  }

  // 0.78 -> 1.00: Doors and drawers smoothly close to final showroom finish
  const localT = (t - 0.78) / 0.22;
  const eased = 1 - easeInOutSine(localT);
  return {
    tNorm: t,
    explodedFactor: 0,
    doorOpenAngleDeg: Math.round(eased * 74),
    drawerOpenMm: Math.round(eased * 220),
    phaseLabelTr: "3 / 3 • Tamamlanmış Ürün Görünümü",
  };
}

function waitFrames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    let left = count;
    const tick = () => {
      left -= 1;
      if (left <= 0) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function triggerVideoDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function svgElementToImage(svgEl: SVGSVGElement): Promise<HTMLImageElement> {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  if (!clone.getAttribute("xmlns")) {
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  }
  const serialized = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export async function recordStepByStepAssemblyVideo(opts: {
  getSvgElement: () => SVGSVGElement | null;
  steps: AssemblyVideoStepMeta[];
  setActiveStep: (stepNum: number) => void;
  restoreStep?: number;
  projectTitle: string;
  moduleName: string;
  secondsPerStep?: number;
  onProgress?: (pct: number) => void;
}): Promise<{ ok: boolean; error?: string; filename?: string }> {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return { ok: false, error: "Bu tarayıcı yerleşik video kaydını (MediaRecorder) desteklemiyor." };
  }
  const steps = opts.steps;
  if (!steps || steps.length === 0) {
    return { ok: false, error: "Kaydedilecek montaj adımı bulunamadı." };
  }

  const width = 1280;
  const height = 720;
  const fps = 30;
  const secPerStep = Math.max(1.2, opts.secondsPerStep ?? 1.8);
  const framesPerStep = Math.round(secPerStep * fps);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { ok: false, error: "2B video tuvali başlatılamadı." };

  const codec = selectSupportedVideoMimeType();
  const stream = canvas.captureStream(fps);
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, {
    mimeType: codec.mimeType,
    videoBitsPerSecond: 4_000_000,
  });
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: codec.mimeType }));
  });

  recorder.start(100);
  try {
    for (let sIdx = 0; sIdx < steps.length; sIdx++) {
      const st = steps[sIdx];
      opts.setActiveStep(st.num);
      await waitFrames(3);
      const svgEl = opts.getSvgElement();
      const svgImg = svgEl ? await svgElementToImage(svgEl) : null;
      const meta = buildAssemblyStepOverlayFrame(
        st,
        sIdx,
        steps.length,
        opts.projectTitle,
        opts.moduleName
      );

      for (let f = 0; f < framesPerStep; f++) {
        const subProgress = (sIdx + (f + 1) / framesPerStep) / steps.length;
        // Dark architectural canvas background
        ctx.fillStyle = "#161B24";
        ctx.fillRect(0, 0, width, height);

        // Top header strip
        ctx.fillStyle = "#1F2633";
        ctx.fillRect(0, 0, width, 62);
        ctx.fillStyle = "#F8FAFC";
        ctx.font = "700 20px Inter, system-ui, sans-serif";
        ctx.fillText("BİRİM® MONTAJ VİDEOSU", 28, 38);
        ctx.fillStyle = "#94A3B8";
        ctx.font = "600 15px Inter, system-ui, sans-serif";
        ctx.fillText(meta.headerTitle, 290, 38);

        // Center diagram card
        const cardX = 28;
        const cardY = 78;
        const cardW = width - 56;
        const cardH = height - 210;
        drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 18);
        ctx.fillStyle = "#FAF8F4";
        ctx.fill();
        if (svgImg) {
          const pad = 16;
          const availW = cardW - pad * 2;
          const availH = cardH - pad * 2;
          const scale = Math.min(availW / Math.max(1, svgImg.width), availH / Math.max(1, svgImg.height));
          const drawW = svgImg.width * scale;
          const drawH = svgImg.height * scale;
          ctx.drawImage(
            svgImg,
            cardX + (cardW - drawW) / 2,
            cardY + (cardH - drawH) / 2,
            drawW,
            drawH
          );
        }

        // Bottom step info & progress bar
        const botY = height - 116;
        drawRoundedRect(ctx, 28, botY, width - 56, 94, 16);
        ctx.fillStyle = "#1F2633";
        ctx.fill();

        ctx.fillStyle = "#38BDF8";
        ctx.font = "800 18px Inter, system-ui, sans-serif";
        ctx.fillText(meta.stepTitle, 48, botY + 30);

        ctx.fillStyle = "#E2E8F0";
        ctx.font = "500 14px Inter, system-ui, sans-serif";
        ctx.fillText(meta.stepDesc.slice(0, 118), 48, botY + 54);

        ctx.fillStyle = "#94A3B8";
        ctx.font = "600 12px monospace";
        ctx.fillText(meta.partCodesLabel.slice(0, 110), 48, botY + 76);

        // Progress bar
        const barX = 48;
        const barY = botY + 84;
        const barW = width - 96;
        ctx.fillStyle = "rgba(255,255,255,0.14)";
        ctx.fillRect(barX, barY, barW, 5);
        ctx.fillStyle = "#0EA5E9";
        ctx.fillRect(barX, barY, Math.round(barW * subProgress), 5);

        opts.onProgress?.(Math.min(99, Math.round(subProgress * 100)));
        await new Promise((r) => window.setTimeout(r, Math.round(1000 / fps)));
      }
    }
  } finally {
    recorder.stop();
    stream.getTracks().forEach((tr) => tr.stop());
    opts.setActiveStep(opts.restoreStep ?? 0);
  }

  const blob = await stopPromise;
  const safeSlug = (opts.projectTitle || "Birim_Montaj").replace(/[^a-zA-Z0-9_-]/g, "_");
  const filename = `${safeSlug}_Adim_Adim_Montaj.${codec.extension}`;
  triggerVideoDownload(blob, filename);
  opts.onProgress?.(100);
  return { ok: true, filename };
}

export async function record3DExplodeAssemblyVideo(opts: {
  projectTitle: string;
  materialSpecSummary?: string;
  initialExplodedFactor: number;
  initialDoorOpenAngleDeg: number;
  initialDrawerOpenMm: number;
  setExplodedFactor: (val: number) => void;
  setDoorOpenAngleDeg: (deg: number) => void;
  setDrawerOpenMm: (mm: number) => void;
  durationSec?: number;
  onProgress?: (pct: number) => void;
}): Promise<{ ok: boolean; error?: string; filename?: string }> {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return { ok: false, error: "Bu tarayıcı yerleşik video kaydını (MediaRecorder) desteklemiyor." };
  }

  const threeHost = document.querySelector('[data-testid="v3-three-canvas"]');
  const webglCanvas = threeHost?.querySelector("canvas") as HTMLCanvasElement | null;
  if (!webglCanvas || webglCanvas.width === 0 || webglCanvas.height === 0) {
    return {
      ok: false,
      error: "3B sahne kanvası aktif değil. Önce 3B görünümde olduğunuzdan emin olun.",
    };
  }

  const width = 1920;
  const height = 1080;
  const fps = 30;
  const winStaged = window as unknown as {
    __birimStaged3DAssembly?: {
      begin: () => boolean;
      renderFrame: (tNorm: number) => void;
      renderMacroInsetFrame?: (tNorm: number) => { anchorScreenNorm?: [number, number] } | null;
      end: () => void;
    };
  };
  const useStagedDirector = Boolean(winStaged.__birimStaged3DAssembly?.begin());
  const totalFrames = Math.round((opts.durationSec ?? (useStagedDirector ? 42 : 10)) * fps);

  const outCanvas = document.createElement("canvas");
  outCanvas.width = width;
  outCanvas.height = height;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) {
    if (useStagedDirector) winStaged.__birimStaged3DAssembly?.end();
    return { ok: false, error: "3B video birleştirici tuval oluşturulamadı." };
  }

  // Helper: wrap Turkish storytelling text cleanly into max 2 lines
  const drawWrappedLines = (
    c: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxW: number,
    lineH: number,
    maxLines = 2
  ) => {
    const words = text.split(/\s+/);
    let line = "";
    let lineIdx = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (c.measureText(test).width > maxW && line) {
        c.fillText(line, x, y + lineIdx * lineH);
        lineIdx++;
        if (lineIdx >= maxLines) return;
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line && lineIdx < maxLines) {
      c.fillText(line, x, y + lineIdx * lineH);
    }
  };

  // Resolve matching rich Turkish storytelling step (narration + hardware chips) for current tNorm
  const resolveStoryStep = (t: number): Interactive3DStepSpec => {
    let best = INTERACTIVE_3D_ASSEMBLY_STEPS[0];
    for (const st of INTERACTIVE_3D_ASSEMBLY_STEPS) {
      if (t >= st.tNormTarget - 0.08) best = st;
    }
    return best;
  };

  const codec = selectSupportedVideoMimeType();
  const stream = outCanvas.captureStream(fps);
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, {
    mimeType: codec.mimeType,
    videoBitsPerSecond: 9_500_000,
  });
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };
  const stopPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: codec.mimeType }));
  });

  recorder.start(100);
  try {
    for (let f = 0; f <= totalFrames; f++) {
      const tNorm = f / Math.max(1, totalFrames);
      const raniMeta = computeRaniStageMeta(tNorm);
      const storyStep = resolveStoryStep(tNorm);
      let phaseLabelTr = raniMeta.titleTr;
      if (useStagedDirector) {
        winStaged.__birimStaged3DAssembly?.renderFrame(tNorm);
      } else {
        const frame = compute3DAssemblyTimelineFrame(tNorm);
        opts.setExplodedFactor(frame.explodedFactor);
        opts.setDoorOpenAngleDeg(frame.doorOpenAngleDeg);
        opts.setDrawerOpenMm(frame.drawerOpenMm);
        phaseLabelTr = frame.phaseLabelTr;
        await waitFrames(1);
      }

      // 1. Luxury Scandinavian Warm Limestone Studio Cyclorama Backdrop (#EAE5DC -> #DDD6C8)
      const bgGrad = ctx.createRadialGradient(
        width * 0.56,
        height * 0.42,
        120,
        width * 0.5,
        height * 0.5,
        width * 0.72
      );
      bgGrad.addColorStop(0, "#F1ECE4");
      bgGrad.addColorStop(0.62, "#EAE5DC");
      bgGrad.addColorStop(1, "#D8D0C2");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Fit live 3D WebGL canvas preserving aspect ratio
      const scale = Math.min(width / webglCanvas.width, height / webglCanvas.height);
      const dw = webglCanvas.width * scale;
      const dh = webglCanvas.height * scale;
      const shiftRight = useStagedDirector && (raniMeta.isIntroCard || raniMeta.isOutroCard) ? 260 : 0;
      ctx.drawImage(webglCanvas, (width - dw) / 2 + shiftRight, (height - dh) / 2, dw, dh);

      // Subtle architectural vignette along bottom edge for crisp HUD readability
      const botVig = ctx.createLinearGradient(0, height - 240, 0, height);
      botVig.addColorStop(0, "rgba(22, 22, 21, 0)");
      botVig.addColorStop(1, "rgba(22, 22, 21, 0.24)");
      ctx.fillStyle = botVig;
      ctx.fillRect(0, height - 240, width, 240);

      // Top-left editorial brand mark
      drawRoundedRect(ctx, 40, 34, 152, 44, 22);
      ctx.fillStyle = "rgba(22, 22, 21, 0.86)";
      ctx.fill();
      ctx.strokeStyle = "rgba(200, 168, 120, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#C8A878";
      ctx.beginPath();
      ctx.arc(64, 56, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FAF8F5";
      ctx.font = "800 18px Inter, system-ui, sans-serif";
      ctx.fillText("BİRİM®", 80, 62);

      if (useStagedDirector && (raniMeta.isIntroCard || raniMeta.isOutroCard)) {
        // Smooth kinetic ease-out entrance for Editorial Intro / Outro Card
        const cardT = Math.min(1, Math.max(0, raniMeta.localStageProgress * 3.2));
        const easeOut = 1 - Math.pow(1 - cardT, 3);
        const slideX = Math.round((1 - easeOut) * -42);

        ctx.save();
        ctx.globalAlpha = easeOut;
        // Frosted dark-espresso architectural editorial panel on left third
        drawRoundedRect(ctx, 56 + slideX, 168, 660, 740, 32);
        ctx.fillStyle = "rgba(22, 22, 21, 0.90)";
        ctx.fill();
        ctx.strokeStyle = "rgba(200, 168, 120, 0.38)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Champagne-gold eyebrow tag
        ctx.fillStyle = "#C8A878";
        ctx.font = "800 16px Inter, system-ui, sans-serif";
        ctx.fillText(
          raniMeta.isIntroCard ? "3B MİMARİ MONTAJ KILAVUZU" : "✓ KURULUM TAMAMLANDI",
          104 + slideX,
          252
        );

        // Large editorial display title
        ctx.fillStyle = "#FAF8F5";
        ctx.font = "800 50px Inter, system-ui, sans-serif";
        drawWrappedLines(
          ctx,
          opts.projectTitle || "Modüler Dolap Sistemi",
          104 + slideX,
          324,
          560,
          60,
          2
        );

        // Champagne accent rule
        ctx.fillStyle = "#C8A878";
        ctx.fillRect(104 + slideX, 418, 120, 4);

        // Material & Spec Summary
        ctx.fillStyle = "rgba(245, 242, 236, 0.88)";
        ctx.font = "600 21px Inter, system-ui, sans-serif";
        drawWrappedLines(
          ctx,
          opts.materialSpecSummary || "18 mm Gövde • System-32 CNC Delik • Blum/Hettich Donanım",
          104 + slideX,
          472,
          560,
          32,
          2
        );

        // Spec KPI pills
        const kpiPills = raniMeta.isIntroCard
          ? ["8 Adım Kurulum", "System-32 CNC", "Full HD 1080p"]
          : ["Gönye Kontrolü ✓", "Duvar Sabitleme ✓", "Kullanıma Hazır ✓"];
        let px = 104 + slideX;
        for (const pill of kpiPills) {
          ctx.font = "700 15px Inter, system-ui, sans-serif";
          const pw = Math.round(ctx.measureText(pill).width + 32);
          drawRoundedRect(ctx, px, 566, pw, 42, 21);
          ctx.fillStyle = "rgba(200, 168, 120, 0.16)";
          ctx.fill();
          ctx.strokeStyle = "rgba(200, 168, 120, 0.5)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = "#F5E6CC";
          ctx.fillText(pill, px + 16, 592);
          px += pw + 12;
        }

        // Bottom safety / guidance note inside card
        ctx.fillStyle = "rgba(226, 222, 214, 0.72)";
        ctx.font = "500 18px Inter, system-ui, sans-serif";
        drawWrappedLines(
          ctx,
          raniMeta.isIntroCard
            ? "Her aşamada kullanılan bağlantı elemanları ve yakın plan montaj detayları sağ alt pencerede gösterilir."
            : "Güvenlik için yüksek dolapları mutlaka devrilme önleyici L-braket ile duvara sabitleyin.",
          104 + slideX,
          668,
          560,
          28,
          3
        );
        ctx.restore();
      } else {
        // 2. Top-Center 8-Chapter Broadcast Stepper Timeline
        const totalStepsCount = INTERACTIVE_3D_ASSEMBLY_STEPS.length;
        const barW = 720;
        const barX = Math.round((width - barW) / 2);
        drawRoundedRect(ctx, barX, 30, barW, 52, 26);
        ctx.fillStyle = "rgba(22, 22, 21, 0.86)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const stepSpacing = (barW - 180) / Math.max(1, totalStepsCount - 1);
        const startDotX = barX + 46;
        // Connecting rail
        ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
        ctx.fillRect(startDotX, 54, barW - 180, 4);
        const activeRatio = (storyStep.stepNum - 1) / Math.max(1, totalStepsCount - 1);
        ctx.fillStyle = "#C8A878";
        ctx.fillRect(startDotX, 54, Math.round((barW - 180) * activeRatio), 4);

        for (let si = 0; si < totalStepsCount; si++) {
          const dx = Math.round(startDotX + si * stepSpacing);
          const isDone = si + 1 < storyStep.stepNum;
          const isCur = si + 1 === storyStep.stepNum;
          ctx.beginPath();
          ctx.arc(dx, 56, isCur ? 13 : 9, 0, Math.PI * 2);
          ctx.fillStyle = isCur ? "#C8A878" : isDone ? "#4ADE80" : "rgba(255,255,255,0.22)";
          ctx.fill();
          ctx.fillStyle = isCur || isDone ? "#161615" : "#E2E8F0";
          ctx.font = "800 12px Inter, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(isDone ? "✓" : String(si + 1), dx, 60);
        }
        ctx.textAlign = "left";
        ctx.fillStyle = "#FAF8F5";
        ctx.font = "800 14px Inter, system-ui, sans-serif";
        ctx.fillText(
          `ADIM 0${storyStep.stepNum} / 0${totalStepsCount}`,
          barX + barW - 114,
          61
        );

        // 3. Bottom-Left Kinetic Editorial Storytelling Card (Title + 2-Line Turkish Narration + Hardware Chips)
        const stageIntroEase = 1 - Math.pow(1 - Math.min(1, raniMeta.localStageProgress * 5), 3);
        const cardSlideY = Math.round((1 - stageIntroEase) * 18);
        const cardX = 40;
        const cardW = 840;
        const cardH = 196;
        const cardY = height - cardH - 34 + cardSlideY;

        ctx.save();
        ctx.globalAlpha = 0.25 + 0.75 * stageIntroEase;
        drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
        ctx.fillStyle = "rgba(22, 22, 21, 0.88)";
        ctx.fill();
        ctx.strokeStyle = "rgba(200, 168, 120, 0.36)";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Left champagne accent bar
        drawRoundedRect(ctx, cardX + 18, cardY + 22, 5, cardH - 44, 3);
        ctx.fillStyle = "#C8A878";
        ctx.fill();

        // Stage Eyebrow + Material Spec
        ctx.fillStyle = "#C8A878";
        ctx.font = "800 14px Inter, system-ui, sans-serif";
        ctx.fillText(`AŞAMA ${storyStep.stepNum} • ADIM ADIM ANLATIM`, cardX + 38, cardY + 38);
        if (opts.materialSpecSummary) {
          ctx.fillStyle = "rgba(226, 222, 214, 0.65)";
          ctx.font = "600 13px Inter, system-ui, sans-serif";
          ctx.fillText(opts.materialSpecSummary.slice(0, 56), cardX + 340, cardY + 38);
        }

        // Bold Headline
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "800 26px Inter, system-ui, sans-serif";
        ctx.fillText(phaseLabelTr, cardX + 38, cardY + 74);

        // Clear 2-Line Turkish Storytelling Subtitle
        ctx.fillStyle = "rgba(241, 245, 249, 0.90)";
        ctx.font = "500 17px Inter, system-ui, sans-serif";
        drawWrappedLines(ctx, storyStep.voiceNarrationTr, cardX + 38, cardY + 106, cardW - 64, 24, 2);

        // Hardware & Tool Micro-Chips along bottom of card
        let chipX = cardX + 38;
        const chipY = cardY + 150;
        const chips = storyStep.hardwareTrayTr.slice(0, 3);
        for (const chipTxt of chips) {
          const label = `🔩 ${chipTxt}`;
          ctx.font = "700 13px Inter, system-ui, sans-serif";
          const cw = Math.min(280, Math.round(ctx.measureText(label).width + 24));
          if (chipX + cw > cardX + cardW - 20) break;
          drawRoundedRect(ctx, chipX, chipY, cw, 30, 15);
          ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
          ctx.fill();
          ctx.strokeStyle = "rgba(200, 168, 120, 0.35)";
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = "#F5E6CC";
          ctx.fillText(label.slice(0, 34), chipX + 12, chipY + 20);
          chipX += cw + 10;
        }
        ctx.restore();

        // 4. True Dual-Camera 3D Picture-in-Picture (PiP) Macro Lens + Callout Leader Line!
        if (raniMeta.detailInsetKind) {
          const lx = width - 208;
          const ly = height - 214;
          const lr = 154;

          // Render genuine 2nd-pass 3D Macro Camera if supported, else fall back to schematic vector inset
          const has3DMacro = Boolean(useStagedDirector && winStaged.__birimStaged3DAssembly?.renderMacroInsetFrame);
          let macroMeta: { anchorScreenNorm?: [number, number] } | null = null;
          if (has3DMacro) {
            macroMeta = winStaged.__birimStaged3DAssembly!.renderMacroInsetFrame!(tNorm);
          }

          // Leader callout line from real 3D joint anchor to Macro Lens!
          if (macroMeta?.anchorScreenNorm) {
            const ax = Math.round(
              (width - dw) / 2 + shiftRight + macroMeta.anchorScreenNorm[0] * dw
            );
            const ay = Math.round((height - dh) / 2 + macroMeta.anchorScreenNorm[1] * dh);
            if (ax > 120 && ax < width - 260 && ay > 90 && ay < height - 80) {
              ctx.save();
              ctx.strokeStyle = "rgba(200, 168, 120, 0.85)";
              ctx.lineWidth = 2.2;
              ctx.setLineDash([7, 5]);
              ctx.beginPath();
              ctx.moveTo(ax, ay);
              ctx.lineTo(lx - lr * 0.78, ly - lr * 0.48);
              ctx.stroke();
              ctx.setLineDash([]);
              // Pulsing target reticle on the exact 3D joint
              ctx.beginPath();
              ctx.arc(ax, ay, 13, 0, Math.PI * 2);
              ctx.fillStyle = "rgba(200, 168, 120, 0.25)";
              ctx.fill();
              ctx.lineWidth = 2.5;
              ctx.strokeStyle = "#C8A878";
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(ax, ay, 4.5, 0, Math.PI * 2);
              ctx.fillStyle = "#FAF8F5";
              ctx.fill();
              ctx.restore();
            }
          }

          // Outer dark espresso glass ring
          ctx.save();
          ctx.beginPath();
          ctx.arc(lx, ly, lr + 11, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(22, 22, 21, 0.82)";
          ctx.fill();
          ctx.restore();

          if (has3DMacro) {
            // Clip circular 3D macro camera view directly from WebGL canvas!
            ctx.save();
            ctx.beginPath();
            ctx.arc(lx, ly, lr, 0, Math.PI * 2);
            ctx.clip();
            ctx.fillStyle = "#EFEAE0";
            ctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
            const cropSide = Math.min(webglCanvas.width, webglCanvas.height) * 0.78;
            const sx = (webglCanvas.width - cropSide) / 2;
            const sy = (webglCanvas.height - cropSide) / 2;
            ctx.drawImage(webglCanvas, sx, sy, cropSide, cropSide, lx - lr, ly - lr, lr * 2, lr * 2);
            // Subtle bottom label strip inside macro lens
            ctx.fillStyle = "rgba(22, 22, 21, 0.78)";
            ctx.fillRect(lx - lr, ly + lr - 38, lr * 2, 40);
            ctx.fillStyle = "#F5E6CC";
            ctx.font = "700 12.5px Inter, system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(raniMeta.hardwareHintTr.slice(0, 32), lx, ly + lr - 14);
            ctx.textAlign = "left";
            ctx.restore();
            // Restore main wide camera state for any subsequent inspection
            winStaged.__birimStaged3DAssembly?.renderFrame(tNorm);
          } else {
            drawAnimatedDetailInset(
              ctx,
              lx,
              ly,
              lr,
              raniMeta.detailInsetKind,
              raniMeta.localStageProgress
            );
          }

          // Champagne-gold circular progress arc around loupe
          ctx.save();
          ctx.beginPath();
          ctx.arc(
            lx,
            ly,
            lr + 7,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * Math.max(0.05, raniMeta.localStageProgress)
          );
          ctx.strokeStyle = "#C8A878";
          ctx.lineWidth = 5;
          ctx.lineCap = "round";
          ctx.stroke();
          ctx.restore();

          // Micro-label above loupe
          drawRoundedRect(ctx, lx - 86, ly - lr - 36, 172, 28, 14);
          ctx.fillStyle = "rgba(22, 22, 21, 0.88)";
          ctx.fill();
          ctx.fillStyle = "#C8A878";
          ctx.font = "800 12px Inter, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("YAKIN PLAN DETAY", lx, ly - lr - 18);
          ctx.textAlign = "left";
        } else {
          drawRoundedRect(ctx, width - 480, height - 106, 440, 72, 20);
          ctx.fillStyle = "rgba(22, 22, 21, 0.88)";
          ctx.fill();
          ctx.strokeStyle = "rgba(200, 168, 120, 0.36)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = "#C8A878";
          ctx.font = "800 13px Inter, system-ui, sans-serif";
          ctx.fillText("BAĞLANTI & DONANIM", width - 456, height - 76);
          ctx.fillStyle = "#FAF8F5";
          ctx.font = "600 16px Inter, system-ui, sans-serif";
          ctx.fillText(raniMeta.hardwareHintTr, width - 456, height - 50);
        }
      }

      // Sleek champagne-gold progress bar along bottom edge
      ctx.fillStyle = "rgba(22, 22, 21, 0.25)";
      ctx.fillRect(0, height - 7, width, 7);
      ctx.fillStyle = "#C8A878";
      ctx.fillRect(0, height - 7, Math.round(width * tNorm), 7);

      opts.onProgress?.(Math.min(99, Math.round(tNorm * 100)));
      await new Promise((r) => window.setTimeout(r, Math.round(1000 / fps)));
    }
  } finally {
    recorder.stop();
    stream.getTracks().forEach((tr) => tr.stop());
    if (useStagedDirector) {
      winStaged.__birimStaged3DAssembly?.end();
    } else {
      opts.setExplodedFactor(opts.initialExplodedFactor);
      opts.setDoorOpenAngleDeg(opts.initialDoorOpenAngleDeg);
      opts.setDrawerOpenMm(opts.initialDrawerOpenMm);
    }
  }

  const blob = await stopPromise;
  const safeSlug = (opts.projectTitle || "Birim_3B_Montaj").replace(/[^a-zA-Z0-9_-]/g, "_");
  const filename = `${safeSlug}_3B_Birlesme_Videosu.${codec.extension}`;
  triggerVideoDownload(blob, filename);
  opts.onProgress?.(100);
  return { ok: true, filename };
}


export interface Interactive3DStepSpec {
  stepNum: number;
  tNormTarget: number;
  titleTr: string;
  voiceNarrationTr: string;
  hardwareTrayTr: string[];
  detailInsetKind: AssemblyDetailInsetKind | null;
}

export const INTERACTIVE_3D_ASSEMBLY_STEPS: Interactive3DStepSpec[] = [
  {
    stepNum: 1,
    tNormTarget: 0.16,
    titleTr: "1. Parça Envanteri",
    voiceNarrationTr: "Adım bir. Tüm panelleri ve bağlantı elemanlarını kontrol ederek kuruluma hazırlanın.",
    hardwareTrayTr: ["Tüm Gövde & Kapak Panelleri", "Kavela, Minifix, Raf Pimi & Menteşe Seti"],
    detailInsetKind: null,
  },
  {
    stepNum: 2,
    tNormTarget: 0.31,
    titleTr: "2. Baza & Alt Tabla",
    voiceNarrationTr: "Adım iki. Baza ayaklarını alt tablaya vidalayıp su terazisi ile tesviye edin.",
    hardwareTrayTr: ["Baza Ayar Ayakları", "Alt Tabla & Baza Paneli", "4×16 mm Montaj Vidası"],
    detailInsetKind: "plinth_foot",
  },
  {
    stepNum: 3,
    tNormTarget: 0.45,
    titleTr: "3. Gövde Dikmeleri & Üst Tabla",
    voiceNarrationTr: "Adım üç. Minifix millerini ve kavelaları yan dikmelere takın, üst tablayı oturtup çektirmeleri doksan derece kilitleyin.",
    hardwareTrayTr: ["Yan & Ara Dikmeler", "Üst Tabla", "Minifix Mil + Eksantrik Çektirme + 8×30 Kavela"],
    detailInsetKind: "minifix_dowel",
  },
  {
    stepNum: 4,
    tNormTarget: 0.55,
    titleTr: "4. Arkalık Paneli",
    voiceNarrationTr: "Adım dört. Arkalık panelini gövde kanalına oturtup gönye kontrolü yaptıktan sonra sabitleyin.",
    hardwareTrayTr: ["8 mm Arkalık Paneli", "Arkalık Sabitleme Vidası / Çivisi"],
    detailInsetKind: "back_groove",
  },
  {
    stepNum: 5,
    tNormTarget: 0.67,
    titleTr: "5. Raflar & İç Düzen",
    voiceNarrationTr: "Adım beş. Beş milimetrelik raf pimlerini istediğiniz otuz iki milimetre delik sırasına takıp rafları yerleştirin.",
    hardwareTrayTr: ["Hareketli & Sabit Raflar", "System-32 5 mm Çelik Raf Pimleri", "Askı Borusu & Flanşlar"],
    detailInsetKind: "system32_shelf",
  },
  {
    stepNum: 6,
    tNormTarget: 0.77,
    titleTr: "6. Çekmece Kasaları & Raylar",
    voiceNarrationTr: "Adım altı. Çekmece raylarını gövde deliklerine sabitleyip çekmece kasalarını tık sesi gelene kadar sürün.",
    hardwareTrayTr: ["Çekmece Kasaları & Ön Klapalar", "Tam Açılım Teleskopik / Gizli Ray"],
    detailInsetKind: "drawer_slide",
  },
  {
    stepNum: 7,
    tNormTarget: 0.86,
    titleTr: "7. Kapaklar, Menteşeler & Kulplar",
    voiceNarrationTr: "Adım yedi. Otuz beş milimetrelik frenli menteşeleri kapaklara takıp gövde tabanlarına kilitleyin ve kulpları vidalayın.",
    hardwareTrayTr: ["Kapak Panelleri", "35 mm Frenli Tas Menteşeler", "Kulp & M4 Bağlantı Vidaları"],
    detailInsetKind: "hinge_handle",
  },
  {
    stepNum: 8,
    tNormTarget: 0.93,
    titleTr: "8. Menteşe Gönye Ayarı",
    voiceNarrationTr: "Adım sekiz. Kapak derz boşlukları eşit olana kadar menteşelerin sağ sol, derinlik ve yükseklik ayar vidalarını kalibre edin.",
    hardwareTrayTr: ["PZ2 Yıldız Tornavida", "3 Yönlü Menteşe Ayar Vidaları"],
    detailInsetKind: "hinge_adjust",
  },
];

export function speakTurkishAssemblyStep(text: string, enabled: boolean): void {
  if (!enabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "tr-TR";
    utter.rate = 0.96;
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech synthesis restrictions
  }
}

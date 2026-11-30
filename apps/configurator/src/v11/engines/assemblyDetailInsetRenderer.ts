export type AssemblyDetailInsetKind =
  | "plinth_foot"
  | "minifix_dowel"
  | "back_groove"
  | "system32_shelf"
  | "drawer_slide"
  | "hinge_handle"
  | "hinge_adjust";

export function getDetailInsetLabelTr(kind: AssemblyDetailInsetKind): string {
  switch (kind) {
    case "plinth_foot":
      return "Baza Ayağı & Tesviye";
    case "minifix_dowel":
      return "Minifix & Kavela Kilidi";
    case "back_groove":
      return "Arkalık Kanal & Sabitleme";
    case "system32_shelf":
      return "System-32 Raf Pimi";
    case "drawer_slide":
      return "Çekmece Ray Kilidi";
    case "hinge_handle":
      return "35 mm Menteşe & Kulp";
    case "hinge_adjust":
      return "3 Yönlü Menteşe Ayarı";
  }
}

/**
 * Draws a crisp Rani-style animated circular close-up technical diagram (PiP)
 * showing exact joinery & hardware motion synchronized to `localT` (0..1).
 */
export function drawAnimatedDetailInset(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  kind: AssemblyDetailInsetKind,
  localTRaw: number
): void {
  const u = Math.max(0, Math.min(1, localTRaw));
  const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;

  ctx.save();

  // Outer drop shadow + white circle badge
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.shadowColor = "rgba(15, 23, 42, 0.36)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.shadowColor = "transparent";

  // Clip interior drawings to circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 3, 0, Math.PI * 2);
  ctx.clip();

  // Subtle architectural grid inside loupe
  ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
  ctx.lineWidth = 1;
  for (let gx = cx - radius; gx <= cx + radius; gx += 20) {
    ctx.beginPath();
    ctx.moveTo(gx, cy - radius);
    ctx.lineTo(gx, cy + radius);
    ctx.stroke();
  }
  for (let gy = cy - radius; gy <= cy + radius; gy += 20) {
    ctx.beginPath();
    ctx.moveTo(cx - radius, gy);
    ctx.lineTo(cx + radius, gy);
    ctx.stroke();
  }

  if (kind === "plinth_foot") {
    // Bottom board + leveling foot screwing in
    ctx.fillStyle = "#E2E8F0";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.fillRect(cx - 72, cy - 42, 144, 20);
    ctx.strokeRect(cx - 72, cy - 42, 144, 20);

    const footDrop = (1 - ease) * 34;
    ctx.fillStyle = "#334155";
    ctx.fillRect(cx - 22, cy - 22 + footDrop, 44, 12);
    ctx.fillStyle = "#64748B";
    ctx.fillRect(cx - 12, cy - 10 + footDrop, 24, 46);
    ctx.fillStyle = "#1E293B";
    ctx.fillRect(cx - 20, cy + 34 + footDrop, 40, 10);

    // Red vertical leveling arrow
    ctx.strokeStyle = "#DC2626";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + 38, cy - 6);
    ctx.lineTo(cx + 38, cy + 36);
    ctx.stroke();
    drawArrowHead(ctx, cx + 38, cy - 10, -Math.PI / 2, "#DC2626");
    drawArrowHead(ctx, cx + 38, cy + 40, Math.PI / 2, "#DC2626");
  } else if (kind === "minifix_dowel") {
    // Vertical side panel (left) + horizontal top/bottom panel (right)
    ctx.fillStyle = "#F1F5F9";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.fillRect(cx - 68, cy - 64, 24, 128);
    ctx.strokeRect(cx - 68, cy - 64, 24, 128);

    const gap = (1 - ease) * 36;
    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(cx - 44 + gap, cy - 18, 106, 26);
    ctx.strokeRect(cx - 44 + gap, cy - 18, 106, 26);

    // Minifix bolt shaft
    ctx.fillStyle = "#475569";
    ctx.fillRect(cx - 50, cy - 8, 38, 6);
    // Cam lock wheel rotating 90 deg with red circular arrow
    const camX = cx - 10 + gap;
    const camY = cy - 5;
    ctx.beginPath();
    ctx.arc(camX, camY, 11, 0, Math.PI * 2);
    ctx.fillStyle = "#94A3B8";
    ctx.fill();
    ctx.strokeStyle = "#1E293B";
    ctx.stroke();
    ctx.save();
    ctx.translate(camX, camY);
    ctx.rotate(ease * Math.PI * 0.65);
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 6);
    ctx.stroke();
    ctx.restore();

    // Red rotation arc around cam lock
    ctx.strokeStyle = "#DC2626";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(camX, camY, 18, -Math.PI * 0.7, Math.PI * 0.3);
    ctx.stroke();
    drawArrowHead(ctx, camX + Math.cos(Math.PI * 0.3) * 18, camY + Math.sin(Math.PI * 0.3) * 18, Math.PI * 0.8, "#DC2626");

    // Wooden dowel below
    ctx.fillStyle = "#B45309";
    ctx.fillRect(cx - 54 + gap * 0.4, cy + 20, 32, 8);
  } else if (kind === "back_groove") {
    // Side carcass wall with 8mm back groove
    ctx.fillStyle = "#F1F5F9";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.fillRect(cx - 66, cy - 56, 26, 112);
    ctx.strokeRect(cx - 66, cy - 56, 26, 112);

    // Groove cutout
    ctx.fillStyle = "#CBD5E1";
    ctx.fillRect(cx - 48, cy - 12, 8, 24);

    // Back panel sliding into groove
    const slideX = (1 - ease) * 48;
    ctx.fillStyle = "#D4A373";
    ctx.strokeStyle = "#78350F";
    ctx.fillRect(cx - 46 + slideX, cy - 9, 108, 18);
    ctx.strokeRect(cx - 46 + slideX, cy - 9, 108, 18);

    // Red directional arrow
    ctx.strokeStyle = "#DC2626";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + 44, cy - 32);
    ctx.lineTo(cx - 6, cy - 32);
    ctx.stroke();
    drawArrowHead(ctx, cx - 10, cy - 32, Math.PI, "#DC2626");
  } else if (kind === "system32_shelf") {
    // Side wall with 32mm vertical hole row
    ctx.fillStyle = "#F1F5F9";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.fillRect(cx - 66, cy - 68, 24, 136);
    ctx.strokeRect(cx - 66, cy - 68, 24, 136);

    for (const dy of [-36, 0, 36]) {
      ctx.beginPath();
      ctx.arc(cx - 54, cy + dy, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = "#64748B";
      ctx.fill();
    }

    // 5mm steel shelf pin inserting horizontally
    const pinSlide = Math.max(0, 1 - ease * 2) * 24;
    ctx.fillStyle = "#334155";
    ctx.fillRect(cx - 44 + pinSlide, cy - 3, 20, 6);

    // Shelf lowering gently onto pin
    const shelfDrop = Math.max(0, 1 - Math.max(0, ease - 0.35) / 0.65) * 38;
    ctx.fillStyle = "#E2E8F0";
    ctx.strokeStyle = "#334155";
    ctx.fillRect(cx - 40, cy - 23 - shelfDrop, 104, 20);
    ctx.strokeRect(cx - 40, cy - 23 - shelfDrop, 104, 20);

    // Red downward arrow
    ctx.strokeStyle = "#DC2626";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + 22, cy - 58);
    ctx.lineTo(cx + 22, cy - 30);
    ctx.stroke();
    drawArrowHead(ctx, cx + 22, cy - 26, Math.PI / 2, "#DC2626");
  } else if (kind === "drawer_slide") {
    // Carcass wall + metallic telescopic runner
    ctx.fillStyle = "#F1F5F9";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.fillRect(cx - 72, cy + 16, 144, 18);
    ctx.strokeRect(cx - 72, cy + 16, 144, 18);

    // Steel rail track
    ctx.fillStyle = "#64748B";
    ctx.fillRect(cx - 62, cy + 2, 124, 12);
    // Sliding drawer box gliding onto runner
    const slideX = (1 - ease) * 52;
    ctx.fillStyle = "#D4A373";
    ctx.strokeStyle = "#78350F";
    ctx.fillRect(cx - 56 + slideX, cy - 42, 98, 44);
    ctx.strokeRect(cx - 56 + slideX, cy - 42, 98, 44);

    // Red motion arrow
    ctx.strokeStyle = "#DC2626";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + 50, cy - 54);
    ctx.lineTo(cx - 8, cy - 54);
    ctx.stroke();
    drawArrowHead(ctx, cx - 12, cy - 54, Math.PI, "#DC2626");
  } else if (kind === "hinge_handle") {
    // Side wall (right) + door (left) with 35mm cup hinge
    ctx.fillStyle = "#F1F5F9";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.fillRect(cx + 24, cy - 64, 24, 128);
    ctx.strokeRect(cx + 24, cy - 64, 24, 128);

    // Door rotating into position
    const doorGap = (1 - ease) * 30;
    ctx.fillStyle = "#D4A373";
    ctx.strokeStyle = "#78350F";
    ctx.fillRect(cx - 64 - doorGap, cy - 58, 22, 116);
    ctx.strokeRect(cx - 64 - doorGap, cy - 58, 22, 116);

    // 35mm hinge cup + arm + mounting plate
    ctx.fillStyle = "#64748B";
    ctx.fillRect(cx - 46 - doorGap, cy - 14, 14, 28);
    ctx.fillStyle = "#94A3B8";
    ctx.fillRect(cx - 32 - doorGap * 0.5, cy - 6, 56, 12);
    ctx.fillStyle = "#334155";
    ctx.fillRect(cx + 16, cy - 18, 10, 36);

    // Red screw tightening arrow
    ctx.strokeStyle = "#DC2626";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 36);
    ctx.lineTo(cx + 18, cy - 18);
    ctx.stroke();
    drawArrowHead(ctx, cx + 20, cy - 16, 0.55, "#DC2626");
  } else {
    // hinge_adjust: 3-way hinge calibration (Rani 01:27 style!)
    ctx.fillStyle = "#E2E8F0";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    // Hinge arm & plate
    ctx.fillRect(cx - 56, cy - 24, 34, 48);
    ctx.strokeRect(cx - 56, cy - 24, 34, 48);
    ctx.fillStyle = "#94A3B8";
    ctx.fillRect(cx - 22, cy - 10, 56, 20);
    ctx.strokeRect(cx - 22, cy - 10, 56, 20);
    ctx.fillStyle = "#CBD5E1";
    ctx.fillRect(cx + 22, cy - 32, 26, 64);
    ctx.strokeRect(cx + 22, cy - 32, 26, 64);

    // Two calibration screws
    for (const sx of [cx - 4, cx + 14]) {
      ctx.beginPath();
      ctx.arc(sx, cy, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#334155";
      ctx.fill();
    }

    // Cycle 3 adjustment axes: horizontal <->, depth, vertical
    const axisPhase = Math.floor(u * 3);
    ctx.strokeStyle = "#DC2626";
    ctx.lineWidth = 2.8;
    if (axisPhase === 0) {
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy - 42);
      ctx.lineTo(cx + 16, cy - 42);
      ctx.stroke();
      drawArrowHead(ctx, cx - 38, cy - 42, Math.PI, "#DC2626");
      drawArrowHead(ctx, cx + 20, cy - 42, 0, "#DC2626");
    } else if (axisPhase === 1) {
      ctx.beginPath();
      ctx.moveTo(cx + 58, cy - 30);
      ctx.lineTo(cx + 58, cy + 30);
      ctx.stroke();
      drawArrowHead(ctx, cx + 58, cy - 34, -Math.PI / 2, "#DC2626");
      drawArrowHead(ctx, cx + 58, cy + 34, Math.PI / 2, "#DC2626");
    } else {
      ctx.beginPath();
      ctx.arc(cx - 4, cy, 13, 0, Math.PI * 1.45);
      ctx.stroke();
      drawArrowHead(ctx, cx - 4 + Math.cos(Math.PI * 1.45) * 13, cy + Math.sin(Math.PI * 1.45) * 13, Math.PI * 1.95, "#DC2626");
    }
  }

  ctx.restore();

  // Crisp outer ring & label pill under the circle
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = "#0EA5E9";
  ctx.lineWidth = 3.5;
  ctx.stroke();

  const label = getDetailInsetLabelTr(kind);
  ctx.font = "800 12px Inter, system-ui, sans-serif";
  const tw = ctx.measureText(label).width;
  const pillW = Math.max(150, tw + 24);
  const pillX = cx - pillW / 2;
  const pillY = cy + radius - 14;
  ctx.fillStyle = "#0F172A";
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, 24, 12);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.fillText(label, cx, pillY + 16);
  ctx.textAlign = "start";

  ctx.restore();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-9, -4.5);
  ctx.lineTo(-9, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

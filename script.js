/**
 * TALLAP — Interactive 3D Kinetic Stardust, Cursor Ribbon & Singularity Physics
 *
 * Pure HTML5 Canvas + vanilla JavaScript (60fps, HiDPI/Retina sharp).
 * Interactions:
 * - Move cursor: 3D depth parallax tilt, cursor-lit holographic sheen, silky light
 *   ribbon + comet sparks, magnetic energy arcs, and fluid vortex wake through TALLAP.
 * - Click & hold: Gravity singularity vortex spirals particles into a spinning halo.
 * - Click / release: Chromatic supernova shockwave + spark burst, then elastic reform.
 */

(() => {
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReducedMotion) return;

  const canvas = document.getElementById("tallapCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: true });

  const WORD = "TALLAP";
  const FONT_FAMILY = '"Space Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  // Electric aurora spectrum across TALLAP (cyan -> azure -> indigo -> violet -> neon fuchsia)
  const PALETTE = [
    { r: 34, g: 211, b: 238 },   // Electric Cyan
    { r: 56, g: 189, b: 248 },   // Sky
    { r: 99, g: 102, b: 241 },   // Indigo
    { r: 168, g: 85, b: 247 },   // Violet
    { r: 232, g: 121, b: 249 },  // Neon Orchid
    { r: 244, g: 114, b: 182 },  // Rose Star
  ];

  let width = 0;
  let height = 0;
  let dpr = 1;

  let textMetrics = {
    fontSize: 160,
    letterSpacing: 24,
    startX: 0,
    centerY: 0,
    totalWidth: 0,
    charCenters: [],
  };

  let particles = [];
  let ambientStars = [];
  let shockwaves = [];
  let cursorTrail = [];
  let cursorSparks = [];

  // Smooth 3D tilt state driven by cursor position
  const tilt = {
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
  };

  const pointer = {
    x: -9999,
    y: -9999,
    smoothX: -9999,
    smoothY: -9999,
    vx: 0,
    vy: 0,
    speed: 0,
    active: false,
    down: false,
    holdTime: 0,
    radius: 170,
    arcRadius: 185,
  };

  let time = 0;
  let introProgress = 0;
  let lastSweepTime = -1.8;
  let isLaunching = false;

  /* --------------------------------------------------------------------------
     Utilities
     -------------------------------------------------------------------------- */
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function samplePalette(t) {
    const clamped = Math.max(0, Math.min(1, t));
    const scaled = clamped * (PALETTE.length - 1);
    const idx = Math.floor(scaled);
    const nextIdx = Math.min(PALETTE.length - 1, idx + 1);
    const frac = scaled - idx;
    const c1 = PALETTE[idx];
    const c2 = PALETTE[nextIdx];
    return {
      r: Math.round(lerp(c1.r, c2.r, frac)),
      g: Math.round(lerp(c1.g, c2.g, frac)),
      b: Math.round(lerp(c1.b, c2.b, frac)),
    };
  }

  /* --------------------------------------------------------------------------
     Layout & Particle Sampling
     -------------------------------------------------------------------------- */
  function computeTextLayout(measureCtx) {
    const maxTargetWidth = Math.min(width * 0.78, 1020);
    const minTargetWidth = Math.min(width * 0.86, 300);
    const targetWidth = Math.max(minTargetWidth, maxTargetWidth);

    let fontSize = Math.min(width * 0.2, height * 0.35, 220);
    fontSize = Math.max(54, fontSize);

    const spacingRatio = 0.16;

    const measureTotal = (size) => {
      measureCtx.font = `700 ${size}px ${FONT_FAMILY}`;
      const spacing = size * spacingRatio;
      let total = 0;
      const widths = [];
      for (let i = 0; i < WORD.length; i++) {
        const w = measureCtx.measureText(WORD[i]).width;
        widths.push(w);
        total += w + (i < WORD.length - 1 ? spacing : 0);
      }
      return { total, widths, spacing };
    };

    let m = measureTotal(fontSize);
    if (m.total > targetWidth) {
      fontSize *= targetWidth / m.total;
      m = measureTotal(fontSize);
    }

    const startX = (width - m.total) / 2;
    const centerY = height / 2;
    const charCenters = [];
    let cursorX = startX;

    for (let i = 0; i < WORD.length; i++) {
      charCenters.push({
        char: WORD[i],
        x: cursorX,
        cx: cursorX + m.widths[i] / 2,
        w: m.widths[i],
      });
      cursorX += m.widths[i] + m.spacing;
    }

    textMetrics = {
      fontSize,
      letterSpacing: m.spacing,
      startX,
      centerY,
      totalWidth: m.total,
      charCenters,
    };
  }

  function buildParticles(preservePositions = false) {
    const offCanvas = document.createElement("canvas");
    offCanvas.width = Math.max(1, Math.floor(width));
    offCanvas.height = Math.max(1, Math.floor(height));
    const offCtx = offCanvas.getContext("2d", { willReadFrequently: true });

    computeTextLayout(offCtx);

    offCtx.clearRect(0, 0, offCanvas.width, offCanvas.height);
    offCtx.font = `700 ${textMetrics.fontSize}px ${FONT_FAMILY}`;
    offCtx.textBaseline = "middle";
    offCtx.textAlign = "left";
    offCtx.fillStyle = "#ffffff";

    for (const item of textMetrics.charCenters) {
      offCtx.fillText(item.char, item.x, textMetrics.centerY);
    }

    const imgData = offCtx.getImageData(0, 0, offCanvas.width, offCanvas.height).data;

    const padY = Math.ceil(textMetrics.fontSize * 0.75);
    const minY = Math.max(0, Math.floor(textMetrics.centerY - padY));
    const maxY = Math.min(offCanvas.height - 1, Math.ceil(textMetrics.centerY + padY));
    const minX = Math.max(0, Math.floor(textMetrics.startX - 24));
    const maxX = Math.min(offCanvas.width - 1, Math.ceil(textMetrics.startX + textMetrics.totalWidth + 24));

    const area = Math.max(1, (maxX - minX) * (maxY - minY));
    const targetSamples = width < 640 ? 1550 : 2550;
    const rawStep = Math.sqrt((area * 0.24) / targetSamples);
    const step = Math.max(3, Math.min(7, Math.round(rawStep)));

    const points = [];
    for (let y = minY; y <= maxY; y += step) {
      for (let x = minX; x <= maxX; x += step) {
        const alpha = imgData[(y * offCanvas.width + x) * 4 + 3];
        if (alpha > 135) {
          const jx = x + (Math.random() - 0.5) * (step * 0.52);
          const jy = y + (Math.random() - 0.5) * (step * 0.52);
          points.push({ x: jx, y: jy });
        }
      }
    }

    const prev = preservePositions ? particles : [];
    const centerX = width / 2;
    const centerY = height / 2;
    const maxOrbit = Math.min(width, height) * 0.58;

    particles = points.map((pt, i) => {
      const normX = Math.max(0, Math.min(1, (pt.x - textMetrics.startX) / Math.max(1, textMetrics.totalWidth)));
      const color = samplePalette(normX * 0.88 + Math.random() * 0.12);

      let startX;
      let startY;
      if (preservePositions && prev.length > 0) {
        const old = prev[i % prev.length];
        startX = old.x;
        startY = old.y;
      } else {
        const angle = i * 2.39996 + normX * 4.5;
        const radius = (0.3 + Math.random() * 0.85) * maxOrbit;
        startX = centerX + Math.cos(angle) * radius;
        startY = centerY + Math.sin(angle) * radius * 0.65;
      }

      const isStarNode = Math.random() < 0.12;
      // Subtle 3D depth plane per particle for true parallax sensation
      const depth = (Math.random() - 0.5) * 2; // -1..1

      return {
        x: startX,
        y: startY,
        tx: pt.x,
        ty: pt.y,
        vx: (Math.random() - 0.5) * 1.6,
        vy: (Math.random() - 0.5) * 1.6,
        normX,
        depth,
        size: isStarNode ? 2.1 + Math.random() * 1.35 : 1.05 + Math.random() * 1.1,
        isStarNode,
        r: color.r,
        g: color.g,
        b: color.b,
        phase: Math.random() * Math.PI * 2,
        speed: 0.75 + Math.random() * 1.15,
        spring: 0.052 + Math.random() * 0.032,
        friction: 0.84 + Math.random() * 0.05,
        delay: normX * 0.5 + Math.random() * 0.22,
        energy: 0,
      };
    });
  }

  function buildAmbientStars() {
    const count = width < 640 ? 65 : 125;
    ambientStars = Array.from({ length: count }, () => {
      const c = samplePalette(Math.random());
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.24,
        vy: -0.08 - Math.random() * 0.2,
        size: 0.7 + Math.random() * 1.85,
        alpha: 0.2 + Math.random() * 0.48,
        phase: Math.random() * Math.PI * 2,
        depth: 0.35 + Math.random() * 1.4,
        r: c.r,
        g: c.g,
        b: c.b,
      };
    });
  }

  /* --------------------------------------------------------------------------
     Dynamic Cursor Sparks & Chromatic Shockwaves
     -------------------------------------------------------------------------- */
  function spawnCursorSparks(x, y, vx, vy, count = 2, burst = false, speedScale = 1) {
    const maxSparks = burst && speedScale > 1.2 ? 320 : 160;
    for (let i = 0; i < count; i++) {
      if (cursorSparks.length >= maxSparks) cursorSparks.shift();
      const angle = burst
        ? Math.random() * Math.PI * 2
        : Math.atan2(vy, vx) + Math.PI + (Math.random() - 0.5) * 1.4;
      const spd = burst
        ? (2.5 + Math.random() * 8.5) * speedScale
        : (0.6 + Math.random() * 2.4) * speedScale;
      const c = samplePalette(Math.random());
      cursorSparks.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(angle) * spd + (burst ? 0 : vx * 0.12),
        vy: Math.sin(angle) * spd + (burst ? 0 : vy * 0.12),
        life: 1,
        decay: burst ? 0.015 + Math.random() * 0.016 : 0.025 + Math.random() * 0.025,
        size: burst ? (1.6 + Math.random() * 2.6) * Math.min(1.4, speedScale) : 1 + Math.random() * 1.6,
        r: c.r,
        g: c.g,
        b: c.b,
      });
    }
  }

  function triggerShockwave(x, y, power = 1) {
    shockwaves.push({
      x,
      y,
      radius: 12,
      maxRadius: Math.max(width, height) * (0.52 + power * 0.25),
      speed: 14 + power * 5,
      strength: 24 * power,
      alpha: 0.95,
    });
    spawnCursorSparks(x, y, 0, 0, Math.round(24 * power), true, Math.min(1.8, 0.9 + power * 0.35));
  }

  /* --------------------------------------------------------------------------
     Resize
     -------------------------------------------------------------------------- */
  function resize(preserve = false) {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    pointer.radius = Math.min(185, Math.max(110, width * 0.14));
    pointer.arcRadius = pointer.radius * 1.12;

    buildParticles(preserve);
    buildAmbientStars();
  }

  /* --------------------------------------------------------------------------
     Drawing Layers
     -------------------------------------------------------------------------- */
  function drawAmbientStars() {
    const px = tilt.x * 32;
    const py = tilt.y * 24;

    for (const s of ambientStars) {
      s.x += s.vx;
      s.y += s.vy;

      if (s.y < -10) s.y = height + 10;
      if (s.x < -10) s.x = width + 10;
      if (s.x > width + 10) s.x = -10;

      const twinkle = 0.52 + 0.48 * Math.sin(time * 1.8 + s.phase);
      const sx = s.x - px * s.depth;
      const sy = s.y - py * s.depth;

      ctx.fillStyle = `rgba(${s.r}, ${s.g}, ${s.b}, ${(s.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHolographicBase(sweepNorm) {
    if (introProgress < 0.3 || isLaunching) return;

    const fade = Math.min(1, (introProgress - 0.3) / 1.0);
    const offsetX = tilt.x * 16;
    const offsetY = tilt.y * 12;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.font = `700 ${textMetrics.fontSize}px ${FONT_FAMILY}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    // Reactive sheen follows either the autonomous sweep OR the live cursor spotlight!
    let highlightNorm = sweepNorm;
    let highlightStrength = 0.18;
    if (pointer.active && sweepNorm < 0) {
      highlightNorm = (pointer.smoothX - textMetrics.startX) / Math.max(1, textMetrics.totalWidth);
      highlightStrength = 0.24;
    }

    const grad = ctx.createLinearGradient(
      textMetrics.startX,
      textMetrics.centerY,
      textMetrics.startX + textMetrics.totalWidth,
      textMetrics.centerY
    );

    const c = Math.max(-0.2, Math.min(1.2, highlightNorm));
    const s0 = Math.max(0, Math.min(1, c - 0.18));
    const s1 = Math.max(0, Math.min(1, c));
    const s2 = Math.max(0, Math.min(1, c + 0.18));

    grad.addColorStop(0, `rgba(34, 211, 238, ${(0.045 * fade).toFixed(3)})`);
    grad.addColorStop(s0, `rgba(99, 102, 241, ${(0.06 * fade).toFixed(3)})`);
    grad.addColorStop(s1, `rgba(224, 242, 254, ${(highlightStrength * fade).toFixed(3)})`);
    grad.addColorStop(s2, `rgba(217, 70, 239, ${(0.06 * fade).toFixed(3)})`);
    grad.addColorStop(1, `rgba(244, 114, 182, ${(0.045 * fade).toFixed(3)})`);

    ctx.fillStyle = grad;
    ctx.shadowColor = pointer.down
      ? "rgba(232, 121, 249, 0.55)"
      : "rgba(99, 102, 241, 0.38)";
    ctx.shadowBlur = pointer.down ? 38 : 28;

    for (const item of textMetrics.charCenters) {
      ctx.fillText(item.char, item.x, textMetrics.centerY);
    }

    // Crisp illuminated rim outline
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(165, 180, 252, ${(0.1 * fade).toFixed(3)})`;
    for (const item of textMetrics.charCenters) {
      ctx.strokeText(item.char, item.x, textMetrics.centerY);
    }

    ctx.restore();
  }

  function drawCursorRibbonAndSparks() {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // Tapered bioluminescent ribbon along cursor movement history
    if (cursorTrail.length > 2) {
      for (let i = 1; i < cursorTrail.length; i++) {
        const prev = cursorTrail[i - 1];
        const curr = cursorTrail[i];
        const progress = i / cursorTrail.length;
        const alpha = progress * progress * curr.life * 0.55;
        if (alpha < 0.01) continue;

        const col = samplePalette(1 - progress);
        ctx.strokeStyle = `rgba(${col.r}, ${col.g}, ${col.b}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(0.8, progress * (pointer.down ? 6.5 : 4.2));
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
      }
    }

    // Decay & prune ribbon points
    for (let i = cursorTrail.length - 1; i >= 0; i--) {
      cursorTrail[i].life -= 0.045;
      if (cursorTrail[i].life <= 0) {
        cursorTrail.splice(i, 1);
      }
    }

    // Glowing sparks peeled off cursor & shockwaves
    for (let i = cursorSparks.length - 1; i >= 0; i--) {
      const sp = cursorSparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vx *= 0.96;
      sp.vy *= 0.96;
      sp.life -= sp.decay;

      if (sp.life <= 0) {
        cursorSparks.splice(i, 1);
        continue;
      }

      const alpha = sp.life * sp.life;
      ctx.fillStyle = `rgba(${sp.r}, ${sp.g}, ${sp.b}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size * sp.life, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawCustomCursor() {
    if (!pointer.active) return;

    const x = pointer.smoothX;
    const y = pointer.smoothY;
    const holdBoost = Math.min(1, pointer.holdTime * 1.4);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // Soft ambient cursor spotlight
    const auraR = pointer.radius * (pointer.down ? 1.35 : 1.05);
    const halo = ctx.createRadialGradient(x, y, 0, x, y, auraR);
    if (pointer.down) {
      halo.addColorStop(0, "rgba(232, 121, 249, 0.28)");
      halo.addColorStop(0.35, "rgba(99, 102, 241, 0.14)");
      halo.addColorStop(1, "rgba(34, 211, 238, 0)");
    } else {
      halo.addColorStop(0, "rgba(56, 189, 248, 0.16)");
      halo.addColorStop(0.45, "rgba(139, 92, 246, 0.07)");
      halo.addColorStop(1, "rgba(99, 102, 241, 0)");
    }
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Precision outer kinetic ring (contracts & spins when holding to pull gravity)
    const ringR = pointer.down
      ? 14 + Math.sin(time * 10) * 2.5 + holdBoost * 10
      : 16 + Math.min(14, pointer.speed * 0.45);
    ctx.strokeStyle = pointer.down
      ? "rgba(240, 171, 252, 0.85)"
      : "rgba(125, 211, 252, 0.55)";
    ctx.lineWidth = pointer.down ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.arc(x, y, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Orbiting micro-satellites on the cursor ring when holding
    if (pointer.down) {
      for (let k = 0; k < 3; k++) {
        const a = time * 5.5 + (k * Math.PI * 2) / 3;
        const sx = x + Math.cos(a) * (ringR + 5);
        const sy = y + Math.sin(a) * (ringR + 5);
        ctx.fillStyle = "rgba(224, 242, 254, 0.95)";
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crisp glowing center dot
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, pointer.down ? 3.8 : 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawShockwaves() {
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.radius += sw.speed;
      sw.alpha *= 0.94;

      if (sw.radius > sw.maxRadius || sw.alpha < 0.015) {
        shockwaves.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // Leading electric cyan ring
      ctx.strokeStyle = `rgba(56, 189, 248, ${(sw.alpha * 0.72).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Trailing chromatic magenta-violet bloom ring
      ctx.strokeStyle = `rgba(217, 70, 239, ${(sw.alpha * 0.36).toFixed(3)})`;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, Math.max(1, sw.radius - 7), 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }
  }

  /* --------------------------------------------------------------------------
     Main Animation Loop
     -------------------------------------------------------------------------- */
  function animate() {
    time += 0.016;
    introProgress = Math.min(3, introProgress + 0.016);

    // Smooth pointer interpolation & 3D tilt tracking
    if (pointer.active) {
      if (pointer.smoothX < -5000) {
        pointer.smoothX = pointer.x;
        pointer.smoothY = pointer.y;
      } else {
        pointer.smoothX = lerp(pointer.smoothX, pointer.x, 0.32);
        pointer.smoothY = lerp(pointer.smoothY, pointer.y, 0.32);
      }
      tilt.targetX = ((pointer.smoothX / Math.max(1, width)) - 0.5) * 2;
      tilt.targetY = ((pointer.smoothY / Math.max(1, height)) - 0.5) * 2;

      if (pointer.down) {
        pointer.holdTime += 0.016;
      }
    } else {
      tilt.targetX = 0;
      tilt.targetY = 0;
    }

    tilt.x = lerp(tilt.x, tilt.targetX, 0.06);
    tilt.y = lerp(tilt.y, tilt.targetY, 0.06);

    // Silky motion-trail clear
    ctx.fillStyle = "rgba(3, 4, 10, 0.25)";
    ctx.fillRect(0, 0, width, height);

    drawAmbientStars();

    // Periodic autonomous light-wave sweep across TALLAP every 5.4s
    const sweepCycle = 5.4;
    if (time - lastSweepTime > sweepCycle) {
      lastSweepTime = time;
    }
    const sweepElapsed = time - lastSweepTime;
    const sweepDuration = 1.9;
    const sweepActive = sweepElapsed >= 0 && sweepElapsed <= sweepDuration;
    const sweepNorm = sweepActive ? -0.2 + (sweepElapsed / sweepDuration) * 1.4 : -1;

    drawHolographicBase(sweepNorm);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    const brightNodes = [];
    const cursorArcTargets = [];

    const px = pointer.smoothX;
    const py = pointer.smoothY;
    const maxR = pointer.radius * (pointer.down ? 1.65 : 1);
    const maxRSq = maxR * maxR;
    const arcRSq = pointer.arcRadius * pointer.arcRadius;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];

      // 3D parallax offset unique to each particle's depth layer
      const parallaxX = tilt.x * (16 + p.depth * 14);
      const parallaxY = tilt.y * (12 + p.depth * 10);

      // Smooth breathing wave
      const breathX = Math.cos(time * p.speed + p.phase) * 1.4;
      const breathY = Math.sin(time * (p.speed * 0.9) + p.phase) * 1.7;

      // Autonomous energy wave lift
      let waveBoost = 0;
      let waveLiftY = 0;
      if (sweepActive) {
        const distToSweep = Math.abs(p.normX - sweepNorm);
        if (distToSweep < 0.16) {
          const factor = 1 - distToSweep / 0.16;
          waveBoost = factor * factor;
          waveLiftY = -Math.sin(factor * Math.PI) * 15;
        }
      }

      const arrival = Math.max(0, Math.min(1, (introProgress - p.delay) / 1.0));
      const easeArrival = arrival * arrival * (3 - 2 * arrival);

      const targetX = p.tx + parallaxX + breathX;
      const targetY = p.ty + parallaxY + breathY + waveLiftY;

      if (!isLaunching) {
        if (easeArrival > 0) {
          const pull = p.spring * (0.35 + 0.65 * easeArrival);
          p.vx += (targetX - p.x) * pull;
          p.vy += (targetY - p.y) * pull;
        } else {
          const angle = Math.atan2(p.y - height / 2, p.x - width / 2) + 0.025;
          p.vx += Math.cos(angle) * 0.1;
          p.vy += Math.sin(angle) * 0.1;
        }
      }

      // Rich dual-mode cursor physics
      if (pointer.active) {
        const dx = p.x - px;
        const dy = p.y - py;
        const distSq = dx * dx + dy * dy;

        if (distSq < maxRSq && distSq > 0.01) {
          const dist = Math.sqrt(distSq);
          const falloff = 1 - dist / maxR;
          const nx = dx / dist;
          const ny = dy / dist;

          if (pointer.down) {
            // Singularity Gravity Vortex: pull particles into a glowing spinning ring!
            const orbitRadius = 38 + (i % 7) * 5;
            const radialPull = (dist - orbitRadius) * 0.065 * falloff;
            const spin = 4.6 * falloff;
            p.vx += -nx * radialPull - ny * spin;
            p.vy += -ny * radialPull + nx * spin;
            p.energy = Math.min(1, p.energy + falloff * 0.28);
          } else {
            // Fluid Vortex Wake + Velocity Shear
            const speedBoost = 1 + Math.min(2.2, pointer.speed * 0.075);
            const force = falloff * falloff * 8.2 * speedBoost;
            p.vx += nx * force - ny * force * 0.45 + pointer.vx * 0.18 * falloff;
            p.vy += ny * force + nx * force * 0.45 + pointer.vy * 0.18 * falloff;
            p.energy = Math.min(1, p.energy + falloff * 0.32 * speedBoost);
          }
        }

        // Gather closest star nodes for live magnetic energy arcs from the cursor
        if (p.isStarNode && distSq < arcRSq && cursorArcTargets.length < 22) {
          cursorArcTargets.push({ p, distSq });
        }
      }

      // Expanding shockwave impulses
      for (let j = 0; j < shockwaves.length; j++) {
        const sw = shockwaves[j];
        const dx = p.x - sw.x;
        const dy = p.y - sw.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const band = Math.abs(dist - sw.radius);
        if (band < 48) {
          const impulse = (1 - band / 48) * sw.strength * sw.alpha * 0.28;
          p.vx += (dx / dist) * impulse;
          p.vy += (dy / dist) * impulse;
          p.energy = Math.min(1, p.energy + impulse * 0.18);
        }
      }

      const drag = isLaunching ? 0.965 : p.friction;
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx;
      p.y += p.vy;

      const velSq = p.vx * p.vx + p.vy * p.vy;
      p.energy = Math.max(waveBoost * 0.92, Math.min(1, p.energy * 0.91 + Math.min(0.4, velSq * 0.008)));

      // Velocity-reactive iridescent color shift
      const e = p.energy;
      const r = Math.min(255, Math.round(lerp(p.r, pointer.down ? 245 : 238, e * 0.82)));
      const g = Math.min(255, Math.round(lerp(p.g, pointer.down ? 208 : 250, e * 0.8)));
      const b = Math.min(255, Math.round(lerp(p.b, 255, e * 0.85)));

      const shimmer = 0.74 + 0.26 * Math.sin(time * 2.5 + p.phase);
      const alpha = Math.min(1, (0.64 + e * 0.36) * shimmer);
      const radius = p.size * (1 + e * 0.65);

      // Draw kinetic light-streak when particle moves fast, glowing orb at rest
      if (velSq > 5.5) {
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, radius * 1.15);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 2.1, p.y - p.vy * 2.1);
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (p.isStarNode && (e > 0.2 || i % 3 === 0)) {
        brightNodes.push(p);
      }
    }

    // Delicate constellation filaments inside TALLAP
    const linkDist = width < 640 ? 28 : 40;
    const linkDistSq = linkDist * linkDist;
    ctx.lineWidth = 0.75;
    for (let i = 0; i < brightNodes.length; i++) {
      const a = brightNodes[i];
      for (let j = i + 1; j < brightNodes.length; j++) {
        const b = brightNodes[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < linkDistSq) {
          const strength = (1 - Math.sqrt(dSq) / linkDist) * (0.14 + Math.max(a.energy, b.energy) * 0.42);
          ctx.strokeStyle = `rgba(147, 197, 253, ${strength.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    // Live magnetic energy arcs jumping from cursor to nearby TALLAP star nodes
    if (pointer.active && cursorArcTargets.length > 0) {
      ctx.lineWidth = pointer.down ? 1.35 : 0.95;
      for (let i = 0; i < cursorArcTargets.length; i++) {
        const { p, distSq } = cursorArcTargets[i];
        const dist = Math.sqrt(distSq);
        const strength = (1 - dist / pointer.arcRadius) * (pointer.down ? 0.65 : 0.36);
        const midX = (px + p.x) * 0.5 + Math.sin(time * 8 + i) * 7;
        const midY = (py + p.y) * 0.5 + Math.cos(time * 8 + i) * 7;

        ctx.strokeStyle = pointer.down
          ? `rgba(240, 171, 252, ${strength.toFixed(3)})`
          : `rgba(103, 232, 249, ${strength.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(midX, midY, p.x, p.y);
        ctx.stroke();
      }
    }

    ctx.restore();

    drawCursorRibbonAndSparks();
    drawShockwaves();
    drawCustomCursor();

    // Decay pointer motion
    pointer.vx *= 0.78;
    pointer.vy *= 0.78;
    pointer.speed = Math.hypot(pointer.vx, pointer.vy);

    requestAnimationFrame(animate);
  }

  /* --------------------------------------------------------------------------
     Pointer & Touch Events
     -------------------------------------------------------------------------- */
  function updatePointer(clientX, clientY) {
    if (pointer.active) {
      pointer.vx = clientX - pointer.x;
      pointer.vy = clientY - pointer.y;
      pointer.speed = Math.hypot(pointer.vx, pointer.vy);
    }
    pointer.x = clientX;
    pointer.y = clientY;
    pointer.active = true;

    cursorTrail.push({ x: clientX, y: clientY, life: 1 });
    if (cursorTrail.length > 26) cursorTrail.shift();

    // Emit glowing sparks when sweeping the cursor across the stage
    if (pointer.speed > 4) {
      const sparkCount = pointer.speed > 22 ? 3 : 1;
      spawnCursorSparks(clientX, clientY, pointer.vx, pointer.vy, sparkCount, false);
    }
  }

  window.addEventListener("pointermove", (e) => {
    updatePointer(e.clientX, e.clientY);
  });

  window.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a, button")) return;
    updatePointer(e.clientX, e.clientY);
    pointer.down = true;
    pointer.holdTime = 0;
  });

  window.addEventListener("pointerup", (e) => {
    if (pointer.down) {
      // Longer hold = bigger supernova release!
      const power = 1 + Math.min(1.1, pointer.holdTime * 0.9);
      triggerShockwave(e.clientX, e.clientY, power);
    }
    pointer.down = false;
    pointer.holdTime = 0;

    if (window.matchMedia("(pointer: coarse)").matches) {
      pointer.active = false;
    }
  });

  window.addEventListener("pointerleave", () => {
    pointer.active = false;
    pointer.down = false;
    pointer.holdTime = 0;
  });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => resize(true), 120);
  });

  /* --------------------------------------------------------------------------
     Magnetic Pull, Inner Spotlight & Canvas Sparks for Portal Pill(s)
     -------------------------------------------------------------------------- */
  const portalPills = document.querySelectorAll(".portal-pill");
  portalPills.forEach((pill) => {
    let hoverSparkTick = 0;

    pill.addEventListener("pointermove", (e) => {
      const rect = pill.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      pill.style.setProperty("--px", `${relX}px`);
      pill.style.setProperty("--py", `${relY}px`);

      // Subtle magnetic pull toward cursor (zero-G float)
      const dx = (relX / rect.width - 0.5) * 14;
      const dy = (relY / rect.height - 0.5) * 10;
      pill.style.setProperty("--mag-x", `${dx.toFixed(1)}px`);
      pill.style.setProperty("--mag-y", `${(dy - 2).toFixed(1)}px`);

      // Emit matching stardust sparks around the pill on the canvas
      hoverSparkTick++;
      if (hoverSparkTick % 3 === 0) {
        const edgeX = rect.left + Math.random() * rect.width;
        const edgeY = rect.top + Math.random() * rect.height;
        spawnCursorSparks(edgeX, edgeY, dx * 0.4, dy * 0.4 - 1.5, 1, false);
      }
    });

    pill.addEventListener("pointerenter", () => {
      const rect = pill.getBoundingClientRect();
      spawnCursorSparks(rect.left + rect.width / 2, rect.top + rect.height / 2, 0, 0, 10, true);
    });

    pill.addEventListener("pointerleave", () => {
      if (isLaunching) return;
      pill.style.setProperty("--mag-x", "0px");
      pill.style.setProperty("--mag-y", "0px");
      pill.style.setProperty("--px", "50%");
      pill.style.setProperty("--py", "50%");
    });

    pill.addEventListener("click", (e) => {
      // Preserve normal modifier-key clicks (Cmd/Ctrl/Shift/Alt open-in-new-tab)
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      if (isLaunching) return;

      const targetUrl = pill.href;
      const rect = pill.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const veil = document.getElementById("warpVeil");

      // Phase 1: Charge / Ignition (0-190ms)
      pill.classList.add("is-charging");
      portalPills.forEach((other) => {
        if (other !== pill) other.classList.add("is-fading");
      });
      spawnCursorSparks(cx, cy, 0, 0, 24, true, 0.9);

      // Gentle inward pull toward the portal before the blast
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const dx = cx - p.x;
        const dy = cy - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        p.vx += (dx / dist) * 3.8;
        p.vy += (dy / dist) * 3.8;
        p.energy = Math.min(1, p.energy + 0.55);
      }

      // Phase 2: SUPERNOVA BLAST! (190ms)
      setTimeout(() => {
        isLaunching = true;
        pill.classList.remove("is-charging");
        pill.classList.add("is-blasting");

        // Triple staggered chromatic shockwaves radiating from the button
        triggerShockwave(cx, cy, 2.5);
        setTimeout(() => triggerShockwave(cx, cy, 2.0), 75);
        setTimeout(() => triggerShockwave(width / 2, height / 2, 2.3), 130);

        // Super-burst of radiant starlight sparks
        spawnCursorSparks(cx, cy, 0, 0, 95, true, 2.1);

        // Shatter every TALLAP particle outward into blazing comet streaks
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const dx = p.x - cx;
          const dy = p.y - cy;
          const dist = Math.hypot(dx, dy) || 1;
          const nx = dx / dist;
          const ny = dy / dist;
          const blastSpeed = 14 + Math.random() * 24 + Math.max(0, 14 - dist * 0.015);
          // Outward radial blast + slight golden spiral twist
          p.vx = nx * blastSpeed - ny * (blastSpeed * 0.22);
          p.vy = ny * blastSpeed + nx * (blastSpeed * 0.22);
          p.energy = 1;
        }

        // Expanding warp-flash veil synced to the blast epicenter
        if (veil) {
          veil.style.setProperty("--blast-x", `${cx}px`);
          veil.style.setProperty("--blast-y", `${cy}px`);
          requestAnimationFrame(() => veil.classList.add("is-active"));
          setTimeout(() => veil.classList.add("is-closing"), 320);
        }
      }, 190);

      // Phase 3: Smooth redirect right as the warp blast crests (740ms)
      setTimeout(() => {
        window.location.assign(targetUrl);
      }, 740);
    });
  });

  // Cleanly restore state if user navigates back via browser Back button (bfcache)
  window.addEventListener("pageshow", () => {
    isLaunching = false;
    const veil = document.getElementById("warpVeil");
    if (veil) veil.classList.remove("is-active", "is-closing");
    portalPills.forEach((pill) => {
      pill.classList.remove("is-charging", "is-blasting", "is-fading");
      pill.style.setProperty("--mag-x", "0px");
      pill.style.setProperty("--mag-y", "0px");
    });
  });

  /* --------------------------------------------------------------------------
     Boot
     -------------------------------------------------------------------------- */
  resize(false);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      buildParticles(true);
    });
  }

  requestAnimationFrame(animate);
})();

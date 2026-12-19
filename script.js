/**
 * TALLAP — Luminous Kinetic Particle & Light-Sweep Animation
 *
 * Pure HTML5 Canvas + vanilla JavaScript (60fps, Retina/HiDPI aware).
 * - Stardust swirls in from an orbital vortex to form "TALLAP"
 * - Smooth autonomous iridescent light wave glides across each letter
 * - Subtle glowing holographic base shimmer for crisp legibility
 * - Interactive cursor gravity ripple + click/tap shockwave bursts
 */

(() => {
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReducedMotion) return;

  const canvas = document.getElementById("tallapCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: true });

  const WORD = "TALLAP";
  const FONT_FAMILY = '"Space Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  // Color palette across the word (cyan -> sky -> indigo -> violet -> magenta-pearl)
  const PALETTE = [
    { r: 56, g: 189, b: 248 },   // Cyan
    { r: 99, g: 102, b: 241 },   // Indigo
    { r: 139, g: 92, b: 246 },   // Violet
    { r: 192, g: 132, b: 252 },  // Orchid
    { r: 224, g: 242, b: 254 },  // Ice White
  ];

  let width = 0;
  let height = 0;
  let dpr = 1;

  // Text layout bounds (shared between particle sampling & holographic glow)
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

  const pointer = {
    x: -9999,
    y: -9999,
    vx: 0,
    vy: 0,
    active: false,
    radius: 130,
  };

  let time = 0;
  let introProgress = 0;
  let lastSweepTime = -2.2; // Triggers first light sweep shortly after intro settles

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
     Compute Word Geometry & Sample Particles
     -------------------------------------------------------------------------- */
  function computeTextLayout(measureCtx) {
    // Fit "TALLAP" generously across ~72% of viewport width (clamped for ultra-wide & mobile)
    const maxTargetWidth = Math.min(width * 0.76, 980);
    const minTargetWidth = Math.min(width * 0.86, 300);
    const targetWidth = Math.max(minTargetWidth, maxTargetWidth);

    let fontSize = Math.min(width * 0.19, height * 0.34, 210);
    fontSize = Math.max(54, fontSize);

    const spacingRatio = 0.16;

    // Measure and fine-tune font size so total width matches target nicely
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

    // Bounding scan window for speed
    const padY = Math.ceil(textMetrics.fontSize * 0.75);
    const minY = Math.max(0, Math.floor(textMetrics.centerY - padY));
    const maxY = Math.min(offCanvas.height - 1, Math.ceil(textMetrics.centerY + padY));
    const minX = Math.max(0, Math.floor(textMetrics.startX - 24));
    const maxX = Math.min(offCanvas.width - 1, Math.ceil(textMetrics.startX + textMetrics.totalWidth + 24));

    // Adaptive sampling density: ~1,900–2,600 silky-smooth particles across all screen sizes
    const area = Math.max(1, (maxX - minX) * (maxY - minY));
    const targetSamples = width < 640 ? 1500 : 2400;
    const rawStep = Math.sqrt((area * 0.24) / targetSamples);
    const step = Math.max(3, Math.min(7, Math.round(rawStep)));

    const points = [];
    for (let y = minY; y <= maxY; y += step) {
      for (let x = minX; x <= maxX; x += step) {
        const alpha = imgData[(y * offCanvas.width + x) * 4 + 3];
        if (alpha > 135) {
          // Slight sub-pixel jitter avoids rigid grid banding
          const jx = x + (Math.random() - 0.5) * (step * 0.55);
          const jy = y + (Math.random() - 0.5) * (step * 0.55);
          points.push({ x: jx, y: jy });
        }
      }
    }

    const prev = preservePositions ? particles : [];
    const centerX = width / 2;
    const centerY = height / 2;
    const maxOrbit = Math.min(width, height) * 0.55;

    particles = points.map((pt, i) => {
      const normX = Math.max(0, Math.min(1, (pt.x - textMetrics.startX) / Math.max(1, textMetrics.totalWidth)));
      const color = samplePalette(normX * 0.85 + Math.random() * 0.15);

      let startX;
      let startY;
      if (preservePositions && prev.length > 0) {
        const old = prev[i % prev.length];
        startX = old.x;
        startY = old.y;
      } else {
        // Golden-angle cosmic spiral launch coordinates
        const angle = i * 2.39996 + normX * 4;
        const radius = (0.28 + Math.random() * 0.85) * maxOrbit;
        startX = centerX + Math.cos(angle) * radius;
        startY = centerY + Math.sin(angle) * radius * 0.65;
      }

      const isStarNode = Math.random() < 0.11;

      return {
        x: startX,
        y: startY,
        tx: pt.x,
        ty: pt.y,
        vx: (Math.random() - 0.5) * 1.4,
        vy: (Math.random() - 0.5) * 1.4,
        normX,
        size: isStarNode ? 2.1 + Math.random() * 1.3 : 1.05 + Math.random() * 1.05,
        isStarNode,
        r: color.r,
        g: color.g,
        b: color.b,
        phase: Math.random() * Math.PI * 2,
        speed: 0.7 + Math.random() * 1.1,
        spring: 0.048 + Math.random() * 0.032,
        friction: 0.84 + Math.random() * 0.05,
        delay: normX * 0.55 + Math.random() * 0.25, // Staggered T -> A -> L -> L -> A -> P arrival
        energy: 0,
      };
    });
  }

  function buildAmbientStars() {
    const count = width < 640 ? 55 : 105;
    ambientStars = Array.from({ length: count }, () => {
      const c = samplePalette(Math.random());
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.08 - Math.random() * 0.18,
        size: 0.7 + Math.random() * 1.7,
        alpha: 0.18 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        depth: 0.3 + Math.random() * 0.9,
        r: c.r,
        g: c.g,
        b: c.b,
      };
    });
  }

  /* --------------------------------------------------------------------------
     Shockwave Burst on Click / Tap
     -------------------------------------------------------------------------- */
  function triggerShockwave(x, y) {
    shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius: Math.max(width, height) * 0.55,
      speed: 14,
      strength: 22,
      alpha: 0.85,
    });
  }

  /* --------------------------------------------------------------------------
     Resize Handling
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

    pointer.radius = Math.min(155, Math.max(95, width * 0.12));

    buildParticles(preserve);
    buildAmbientStars();
  }

  /* --------------------------------------------------------------------------
     Render Loop
     -------------------------------------------------------------------------- */
  function drawAmbientStars() {
    const px = pointer.active ? (pointer.x - width / 2) * 0.015 : 0;
    const py = pointer.active ? (pointer.y - height / 2) * 0.015 : 0;

    for (const s of ambientStars) {
      s.x += s.vx;
      s.y += s.vy;

      if (s.y < -10) s.y = height + 10;
      if (s.x < -10) s.x = width + 10;
      if (s.x > width + 10) s.x = -10;

      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.6 + s.phase);
      const sx = s.x - px * s.depth;
      const sy = s.y - py * s.depth;

      ctx.fillStyle = `rgba(${s.r}, ${s.g}, ${s.b}, ${(s.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHolographicBase(sweepNorm) {
    if (introProgress < 0.35) return;

    const fade = Math.min(1, (introProgress - 0.35) / 1.1);
    ctx.save();
    ctx.font = `700 ${textMetrics.fontSize}px ${FONT_FAMILY}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    // Soft glowing ghost fill + travelling specular sheen across TALLAP
    const grad = ctx.createLinearGradient(
      textMetrics.startX,
      textMetrics.centerY,
      textMetrics.startX + textMetrics.totalWidth,
      textMetrics.centerY
    );

    const sweepCenter = Math.max(-0.2, Math.min(1.2, sweepNorm));
    const s0 = Math.max(0, Math.min(1, sweepCenter - 0.16));
    const s1 = Math.max(0, Math.min(1, sweepCenter));
    const s2 = Math.max(0, Math.min(1, sweepCenter + 0.16));

    grad.addColorStop(0, `rgba(56, 189, 248, ${(0.045 * fade).toFixed(3)})`);
    grad.addColorStop(s0, `rgba(99, 102, 241, ${(0.055 * fade).toFixed(3)})`);
    grad.addColorStop(s1, `rgba(224, 242, 254, ${(0.18 * fade).toFixed(3)})`);
    grad.addColorStop(s2, `rgba(168, 85, 247, ${(0.055 * fade).toFixed(3)})`);
    grad.addColorStop(1, `rgba(192, 132, 252, ${(0.045 * fade).toFixed(3)})`);

    ctx.fillStyle = grad;
    ctx.shadowColor = "rgba(99, 102, 241, 0.35)";
    ctx.shadowBlur = 28;

    for (const item of textMetrics.charCenters) {
      ctx.fillText(item.char, item.x, textMetrics.centerY);
    }

    // Crisp whisper-thin rim highlight
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(165, 180, 252, ${(0.09 * fade).toFixed(3)})`;
    for (const item of textMetrics.charCenters) {
      ctx.strokeText(item.char, item.x, textMetrics.centerY);
    }

    ctx.restore();
  }

  function drawShockwaves() {
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.radius += sw.speed;
      sw.alpha *= 0.945;

      if (sw.radius > sw.maxRadius || sw.alpha < 0.015) {
        shockwaves.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.strokeStyle = `rgba(125, 211, 252, ${(sw.alpha * 0.55).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(168, 85, 247, ${(sw.alpha * 0.25).toFixed(3)})`;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, Math.max(1, sw.radius - 6), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function animate() {
    time += 0.016;
    introProgress = Math.min(3, introProgress + 0.016);

    // Subtle motion-trail clear (gives flying sparks silky comet tails)
    ctx.fillStyle = "rgba(4, 5, 10, 0.26)";
    ctx.fillRect(0, 0, width, height);

    drawAmbientStars();

    // Periodic autonomous light-wave sweep across TALLAP every 5.8s
    const sweepCycle = 5.8;
    if (time - lastSweepTime > sweepCycle) {
      lastSweepTime = time;
    }
    const sweepElapsed = time - lastSweepTime;
    const sweepDuration = 2.0;
    const sweepActive = sweepElapsed >= 0 && sweepElapsed <= sweepDuration;
    const sweepNorm = sweepActive ? -0.2 + (sweepElapsed / sweepDuration) * 1.4 : -1;

    drawHolographicBase(sweepNorm);

    // Subtle pointer aura halo
    if (pointer.active) {
      const halo = ctx.createRadialGradient(
        pointer.x,
        pointer.y,
        0,
        pointer.x,
        pointer.y,
        pointer.radius * 1.15
      );
      halo.addColorStop(0, "rgba(56, 189, 248, 0.11)");
      halo.addColorStop(0.5, "rgba(99, 102, 241, 0.05)");
      halo.addColorStop(1, "rgba(99, 102, 241, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, pointer.radius * 1.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Additive glow blending for vibrant luminous stardust
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    const brightNodes = [];

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];

      // Smooth breathing wave around each particle's letter anchor
      const breathX = Math.cos(time * p.speed + p.phase) * 1.35;
      const breathY = Math.sin(time * (p.speed * 0.9) + p.phase) * 1.65;

      // Autonomous energy-wave lift as the light beam passes over this particle
      let waveBoost = 0;
      let waveLiftY = 0;
      if (sweepActive) {
        const distToSweep = Math.abs(p.normX - sweepNorm);
        if (distToSweep < 0.15) {
          const factor = 1 - distToSweep / 0.15;
          waveBoost = factor * factor;
          waveLiftY = -Math.sin(factor * Math.PI) * 13;
        }
      }

      // Smooth staggered intro arrival
      const arrival = Math.max(0, Math.min(1, (introProgress - p.delay) / 1.05));
      const easeArrival = arrival * arrival * (3 - 2 * arrival);

      const targetX = p.tx + breathX;
      const targetY = p.ty + breathY + waveLiftY;

      if (easeArrival > 0) {
        const pull = p.spring * (0.35 + 0.65 * easeArrival);
        p.vx += (targetX - p.x) * pull;
        p.vy += (targetY - p.y) * pull;
      } else {
        // Gentle swirl before this letter's particles engage
        const angle = Math.atan2(p.y - height / 2, p.x - width / 2) + 0.02;
        p.vx += Math.cos(angle) * 0.08;
        p.vy += Math.sin(angle) * 0.08;
      }

      // Interactive pointer repulsion + tangential swirl
      if (pointer.active) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const distSq = dx * dx + dy * dy;
        const maxR = pointer.radius;
        if (distSq < maxR * maxR && distSq > 0.01) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / maxR) * 5.8;
          const nx = dx / dist;
          const ny = dy / dist;
          // Radial push + silky swirl tangent
          p.vx += nx * force - ny * force * 0.35 + pointer.vx * 0.06;
          p.vy += ny * force + nx * force * 0.35 + pointer.vy * 0.06;
          p.energy = Math.min(1, p.energy + force * 0.16);
        }
      }

      // Click / tap shockwave impulses
      for (let j = 0; j < shockwaves.length; j++) {
        const sw = shockwaves[j];
        const dx = p.x - sw.x;
        const dy = p.y - sw.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const band = Math.abs(dist - sw.radius);
        if (band < 42) {
          const impulse = (1 - band / 42) * sw.strength * sw.alpha * 0.25;
          p.vx += (dx / dist) * impulse;
          p.vy += (dy / dist) * impulse;
          p.energy = Math.min(1, p.energy + impulse * 0.15);
        }
      }

      p.vx *= p.friction;
      p.vy *= p.friction;
      p.x += p.vx;
      p.y += p.vy;

      // Energy decay (brightens particles when disturbed or swept)
      p.energy = Math.max(waveBoost * 0.9, p.energy * 0.92);

      // Blend base color toward radiant white-cyan as energy increases
      const e = p.energy;
      const r = Math.min(255, Math.round(lerp(p.r, 240, e * 0.78)));
      const g = Math.min(255, Math.round(lerp(p.g, 249, e * 0.78)));
      const b = Math.min(255, Math.round(lerp(p.b, 255, e * 0.82)));

      const shimmer = 0.74 + 0.26 * Math.sin(time * 2.4 + p.phase);
      const alpha = Math.min(1, (0.62 + e * 0.38) * shimmer);
      const radius = p.size * (1 + e * 0.65);

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();

      // Collect energized star nodes for subtle constellation filaments
      if (p.isStarNode && (e > 0.22 || i % 3 === 0)) {
        brightNodes.push(p);
      }
    }

    // Draw delicate constellation links between nearby bright star nodes
    const linkDist = width < 640 ? 28 : 38;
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
          const strength = (1 - Math.sqrt(dSq) / linkDist) * (0.14 + Math.max(a.energy, b.energy) * 0.35);
          ctx.strokeStyle = `rgba(147, 197, 253, ${strength.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    ctx.restore();

    drawShockwaves();

    // Decay pointer velocity
    pointer.vx *= 0.82;
    pointer.vy *= 0.82;

    requestAnimationFrame(animate);
  }

  /* --------------------------------------------------------------------------
     Pointer & Touch Interaction
     -------------------------------------------------------------------------- */
  function updatePointer(clientX, clientY) {
    if (pointer.active) {
      pointer.vx = clientX - pointer.x;
      pointer.vy = clientY - pointer.y;
    }
    pointer.x = clientX;
    pointer.y = clientY;
    pointer.active = true;
  }

  window.addEventListener("pointermove", (e) => {
    updatePointer(e.clientX, e.clientY);
  });

  window.addEventListener("pointerdown", (e) => {
    updatePointer(e.clientX, e.clientY);
    triggerShockwave(e.clientX, e.clientY);
  });

  window.addEventListener("pointerleave", () => {
    pointer.active = false;
  });

  window.addEventListener("pointerup", () => {
    // Keep hover active on mouse, release on touch
    if (window.matchMedia("(pointer: coarse)").matches) {
      pointer.active = false;
    }
  });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => resize(true), 120);
  });

  /* --------------------------------------------------------------------------
     Boot Sequence (Wait briefly for Space Grotesk font, then sample cleanly)
     -------------------------------------------------------------------------- */
  resize(false);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      buildParticles(true);
    });
  }

  requestAnimationFrame(animate);
})();

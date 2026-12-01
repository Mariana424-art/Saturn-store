// Saturn Store — Motor 3D espacial em Canvas (Saturno 3D + Base Projetora Holográfica + Anéis Neon + Retícula Orbital)
(function () {
  'use strict';

  function createPlanetTexture() {
    const w = 720, h = 360;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');

    const g = ctx.createLinearGradient(0, 0, 0, h);
    const stops = [
      [0.00, '#0c031f'], [0.10, '#240c4f'], [0.18, '#4c1d95'], [0.26, '#6d28d9'],
      [0.34, '#3b1578'], [0.42, '#8b5cf6'], [0.50, '#c084fc'], [0.58, '#6d28d9'],
      [0.66, '#4c1d95'], [0.74, '#2e1065'], [0.84, '#1b083b'], [1.00, '#070212'],
    ];
    for (const [p, col] of stops) g.addColorStop(p, col);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Faixas e nuvens luminosas estilo sci-fi
    for (let i = 0; i < 48; i++) {
      const y = (i / 48) * h;
      const bh = 1.5 + (i % 4) * 1.6;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(243, 232, 255, 0.14)' : i % 2 === 0 ? 'rgba(168, 85, 247, 0.16)' : 'rgba(9, 3, 22, 0.25)';
      ctx.fillRect(0, y, w, bh);
    }

    // Detalhes orgânicos / continentes luminosos sutis com wrap horizontal
    for (let i = 0; i < 44; i++) {
      const x = ((i * 83) % w);
      const y = 32 + ((i * 61) % (h - 64));
      const rx = 20 + (i % 5) * 15;
      const ry = 4 + (i % 4) * 3;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(233, 213, 254, 0.14)' : 'rgba(139, 92, 246, 0.14)';
      for (const ox of [-w, 0, w]) {
        ctx.beginPath();
        ctx.ellipse(x + ox, y, rx, ry, (i % 3) * 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return c;
  }

  function mount(canvas) {
    const ctx = canvas.getContext('2d', { alpha: false });
    const tex = createPlanetTexture();
    const tw = tex.width, th = tex.height;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let W = 0, H = 0, dpr = 1, raf = 0, destroyed = false;
    let pulseEnergy = 0;

    const stars = Array.from({ length: 220 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: (i % 10 === 0 ? 1.8 : i % 3 === 0 ? 1.15 : 0.7),
      phase: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 1.8,
      drift: (0.002 + Math.random() * 0.005) * (i % 2 === 0 ? 1 : -1),
      tint: i % 5 === 0 ? '#e9d5ff' : i % 7 === 0 ? '#c4b5fd' : '#ffffff',
    }));

    const particles = Array.from({ length: 70 }, (_, i) => ({
      angle: Math.random() * Math.PI * 2,
      dist: 1.2 + Math.random() * 1.5,
      yOff: (Math.random() - 0.5) * 0.5,
      speed: (0.05 + Math.random() * 0.08) * (i % 2 === 0 ? 1 : 0.7),
      size: 0.9 + Math.random() * 2.0,
      alpha: 0.3 + Math.random() * 0.65,
      white: i % 5 === 0,
    }));

    const ringSpecks = Array.from({ length: 240 }, (_, i) => ({
      angle: Math.random() * Math.PI * 2,
      radiusFrac: 1.3 + Math.random() * 1.05,
      speed: 0.22 / Math.pow(1.3 + (i % 10) * 0.09, 1.15),
      size: 0.8 + Math.random() * 1.8,
      alpha: 0.28 + Math.random() * 0.7,
      bright: i % 4 === 0,
    }));

    const asteroids = Array.from({ length: 9 }, (_, i) => {
      const pts = [];
      const sides = 7 + (i % 3);
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const rad = 0.68 + ((Math.sin(i * 3.1 + k * 2.7) + 1) * 0.18);
        pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
      }
      return {
        x: Math.random(),
        y: 0.12 + Math.random() * 0.76,
        vx: (0.004 + Math.random() * 0.007) * (i % 2 === 0 ? 1 : -1),
        vy: (Math.random() - 0.5) * 0.003,
        size: 5 + (i % 4) * 3.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.35,
        pts,
        depth: 0.4 + Math.random() * 0.6,
      };
    });

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth || window.innerWidth;
      H = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.floor(W * dpr));
      canvas.height = Math.max(1, Math.floor(H * dpr));
    }

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    function drawPedestal(cx, cy, R, t, pulse) {
      const py = cy + R * 1.38;
      const rw = R * 1.72;
      const rh = rw * 0.21;

      ctx.save();
      // Reflexo roxo no chão
      const floorGlow = ctx.createRadialGradient(cx, py + rh * 0.3, 10, cx, py + rh * 0.3, rw * 1.45);
      floorGlow.addColorStop(0, `rgba(168, 85, 247, ${0.42 + pulse * 0.3})`);
      floorGlow.addColorStop(0.5, `rgba(109, 40, 217, ${0.18 + pulse * 0.14})`);
      floorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = floorGlow;
      ctx.beginPath();
      ctx.ellipse(cx, py + rh * 0.35, rw * 1.45, rh * 1.85, 0, 0, Math.PI * 2);
      ctx.fill();

      // Feixes verticais do projetor holográfico subindo para Saturno
      const beam = ctx.createLinearGradient(cx, py, cx, cy - R * 0.25);
      beam.addColorStop(0, `rgba(192, 132, 252, ${0.34 + pulse * 0.3})`);
      beam.addColorStop(0.55, `rgba(139, 92, 246, ${0.12 + pulse * 0.14})`);
      beam.addColorStop(1, 'rgba(139, 92, 246, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(cx - rw * 0.72, py);
      ctx.lineTo(cx - R * 0.88, cy + R * 0.2);
      ctx.lineTo(cx + R * 0.88, cy + R * 0.2);
      ctx.lineTo(cx + rw * 0.72, py);
      ctx.closePath();
      ctx.fill();

      // Feixe central brilhante
      const coreBeam = ctx.createLinearGradient(cx, py, cx, cy + R * 0.3);
      coreBeam.addColorStop(0, `rgba(255, 255, 255, ${0.42 + pulse * 0.35})`);
      coreBeam.addColorStop(1, 'rgba(192, 132, 252, 0)');
      ctx.fillStyle = coreBeam;
      ctx.fillRect(cx - R * 0.08, cy + R * 0.3, R * 0.16, py - (cy + R * 0.3));

      // Anéis concêntricos da base projetora
      const rings = [
        [1.0, 2.4, '#a855f7', 0.8],
        [0.84, 1.6, '#d8b4fe', 0.65],
        [0.64, 2.2, '#c084fc', 0.85],
        [0.42, 1.8, '#ffffff', 0.7],
      ];
      for (const [f, lw, col, a] of rings) {
        ctx.save();
        ctx.strokeStyle = col;
        ctx.globalAlpha = Math.min(1, a + pulse * 0.2);
        ctx.lineWidth = lw * (R / 170);
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = 14 + pulse * 14;
        ctx.beginPath();
        ctx.ellipse(cx, py, rw * f, rh * f, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Segmentos giratórios na base
      ctx.save();
      ctx.strokeStyle = '#e9d5ff';
      ctx.lineWidth = 2.2 * (R / 170);
      ctx.globalAlpha = 0.65 + pulse * 0.3;
      const segs = 12;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2 + (reduced ? 0 : t * 0.25);
        ctx.beginPath();
        ctx.ellipse(cx, py, rw * 0.92, rh * 0.92, 0, a0, a0 + 0.16);
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
    }

    function drawTopReticle(cx, cy, R, t, pulse) {
      const ry = cy - R * 1.18;
      const rx = R * 1.15;
      const ryy = rx * 0.16;
      ctx.save();
      ctx.strokeStyle = '#c084fc';
      ctx.globalAlpha = 0.45 + pulse * 0.35;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([8, 10]);
      ctx.lineDashOffset = reduced ? 0 : -t * 18;
      ctx.beginPath();
      ctx.ellipse(cx, ry, rx, ryy, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Brilho estelar no topo
      const sy = ry - ryy;
      const star = ctx.createRadialGradient(cx, sy, 1, cx, sy, R * 0.28);
      star.addColorStop(0, '#ffffff');
      star.addColorStop(0.25, '#e9d5ff');
      star.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = star;
      ctx.globalAlpha = 0.75 + pulse * 0.25;
      ctx.beginPath();
      ctx.arc(cx, sy, R * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawRingsHalf(cx, cy, R, tilt, back, rot, pulse) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);

      ctx.beginPath();
      if (back) ctx.rect(-R * 3.2, -R * 1.5, R * 6.4, R * 1.5);
      else ctx.rect(-R * 3.2, 0, R * 6.4, R * 1.5);
      ctx.clip();

      const bands = [
        [1.32, 1.44, 0.22, '#7c3aed', 1.6],
        [1.46, 1.65, 0.55, '#a855f7', 3.0],
        [1.67, 1.84, 0.78, '#e9d5ff', 3.4],
        [1.92, 2.13, 0.62, '#c084fc', 3.0],
        [2.16, 2.30, 0.42, '#ffffff', 1.8],
      ];

      const squash = 0.27;
      for (const [rIn, rOut, baseA, col, lw] of bands) {
        const rMid = ((rIn + rOut) * 0.5) * R;
        ctx.save();
        ctx.globalAlpha = Math.min(1, baseA + pulse * 0.26);
        ctx.strokeStyle = col;
        ctx.lineWidth = lw * (R / 170) * (1 + pulse * 0.2);
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = (14 + pulse * 20) * (R / 180);
        ctx.beginPath();
        ctx.ellipse(0, 0, rMid, rMid * squash, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < 7; i++) {
        const rr = (1.38 + i * 0.14) * R;
        const a0 = rot * (i % 2 === 0 ? 1.2 : -0.9) + i * 0.95;
        ctx.save();
        ctx.globalAlpha = 0.45 + pulse * 0.4;
        ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : '#d8b4fe';
        ctx.lineWidth = (1.3 + (i % 3) * 0.7) * (R / 180);
        ctx.shadowColor = '#f3e8ff';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.ellipse(0, 0, rr, rr * squash, 0, a0, a0 + 0.9);
        ctx.stroke();
        ctx.restore();
      }

      for (const sp of ringSpecks) {
        const ang = sp.angle + rot * sp.speed * 4.8;
        const rx = sp.radiusFrac * R;
        const ry = rx * squash;
        const px = Math.cos(ang) * rx;
        const py = Math.sin(ang) * ry;
        if ((back && py >= 0) || (!back && py < 0)) continue;
        ctx.fillStyle = sp.bright ? `rgba(255,255,255,${Math.min(1, sp.alpha + pulse * 0.35)})` : `rgba(216,180,254,${sp.alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, sp.size * (R / 210), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawPlanet(cx, cy, R, tilt, spin, pulse) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);

      const halo = ctx.createRadialGradient(0, 0, R * 0.85, 0, 0, R * (1.45 + pulse * 0.18));
      halo.addColorStop(0, `rgba(192, 132, 252, ${0.52 + pulse * 0.28})`);
      halo.addColorStop(0.45, `rgba(124, 58, 237, ${0.24 + pulse * 0.16})`);
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = '#090314';
      ctx.fillRect(-R, -R, R * 2, R * 2);

      const step = Math.max(1, Math.round(R / 150));
      const shiftPx = ((spin % 1) + 1) % 1 * tw;
      const sliceW = tw * 0.48;
      for (let dy = -R; dy < R; dy += step) {
        const ny = dy / R;
        const chord = Math.sqrt(Math.max(0, 1 - ny * ny));
        const dw = chord * R * 2;
        if (dw < 1) continue;
        const sy = Math.min(th - 1, Math.max(0, ((ny + 1) * 0.5) * th));
        const sx = shiftPx;
        if (sx + sliceW <= tw) {
          ctx.drawImage(tex, sx, sy, sliceW, 1, -dw * 0.5, dy, dw, step + 0.5);
        } else {
          const w1 = tw - sx;
          const w2 = sliceW - w1;
          const dw1 = dw * (w1 / sliceW);
          ctx.drawImage(tex, sx, sy, w1, 1, -dw * 0.5, dy, dw1 + 0.5, step + 0.5);
          ctx.drawImage(tex, 0, sy, w2, 1, -dw * 0.5 + dw1, dy, dw - dw1 + 0.5, step + 0.5);
        }
      }

      const shade = ctx.createRadialGradient(-R * 0.35, -R * 0.35, R * 0.08, R * 0.16, R * 0.2, R * 1.15);
      shade.addColorStop(0, `rgba(243, 232, 255, ${0.28 + pulse * 0.16})`);
      shade.addColorStop(0.35, 'rgba(168, 85, 247, 0.08)');
      shade.addColorStop(0.74, 'rgba(6, 2, 16, 0.55)');
      shade.addColorStop(1, 'rgba(2, 1, 6, 0.92)');
      ctx.fillStyle = shade;
      ctx.fillRect(-R, -R, R * 2, R * 2);

      const rim = ctx.createRadialGradient(0, 0, R * 0.74, 0, 0, R);
      rim.addColorStop(0, 'rgba(0,0,0,0)');
      rim.addColorStop(0.84, 'rgba(192, 132, 252, 0.22)');
      rim.addColorStop(1, `rgba(243, 232, 255, ${0.7 + pulse * 0.25})`);
      ctx.fillStyle = rim;
      ctx.fillRect(-R, -R, R * 2, R * 2);

      ctx.restore();
      ctx.restore();
    }

    function drawMoons(cx, cy, R, t) {
      const moons = [
        [cx - R * 1.65, cy - R * 1.08 + Math.sin(t * 0.7) * 5, R * 0.12],
        [cx + R * 1.72, cy - R * 0.08 + Math.cos(t * 0.6) * 5, R * 0.095],
      ];
      for (const [mx, my, mr] of moons) {
        const g = ctx.createRadialGradient(mx - mr * 0.35, my - mr * 0.35, mr * 0.1, mx, my, mr);
        g.addColorStop(0, '#e9d5ff');
        g.addColorStop(0.45, '#6d28d9');
        g.addColorStop(1, '#090314');
        ctx.save();
        ctx.fillStyle = g;
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    function drawAsteroids(t, dt, cx, cy, R) {
      for (const a of asteroids) {
        if (!reduced) {
          a.x = (a.x + a.vx * dt + 1.08) % 1.08;
          a.y = (a.y + a.vy * dt + 1.08) % 1.08;
          a.rot += a.vrot * dt;
        }
        const px = (a.x - 0.04) * W;
        const py = (a.y - 0.04) * H;
        if (Math.hypot(px - cx, py - cy) < R * 0.8) continue;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a.rot);
        ctx.globalAlpha = 0.4 + a.depth * 0.4;
        ctx.beginPath();
        a.pts.forEach(([x, y], idx) => {
          const sx = x * a.size, sy = y * a.size;
          if (idx === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        ctx.fillStyle = '#1b0b38';
        ctx.fill();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
    }

    let last = performance.now();
    function frame(now) {
      if (destroyed) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now * 0.001;
      if (pulseEnergy > 0) pulseEnergy = Math.max(0, pulseEnergy - dt * 1.35);

      ctx.save();
      ctx.scale(dpr, dpr);

      const bg = ctx.createRadialGradient(W * 0.5, H * 0.48, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
      bg.addColorStop(0, '#160733');
      bg.addColorStop(0.42, '#070213');
      bg.addColorStop(1, '#020105');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      for (const s of stars) {
        const sx = ((s.x + (reduced ? 0 : t * s.drift * 0.1)) % 1 + 1) % 1 * W;
        const sy = s.y * H;
        ctx.globalAlpha = (0.45 + 0.55 * Math.sin(t * s.speed + s.phase)) * 0.9;
        ctx.fillStyle = s.tint;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const cx = W * 0.5;
      const isCompact = W < 1024;
      const cy = isCompact ? H * 0.34 : H * 0.47;
      const R = isCompact ? Math.min(W * 0.24, H * 0.17, 135) : Math.min(W * 0.145, H * 0.23, 195);
      const tilt = -0.34;
      const spin = reduced ? 0.15 : t * 0.036;
      const ringRot = reduced ? 0 : t * 0.32;

      drawPedestal(cx, cy, R, t, pulseEnergy);
      drawTopReticle(cx, cy, R, t, pulseEnergy);

      if (pulseEnergy > 0.01) {
        ctx.save();
        ctx.strokeStyle = `rgba(233, 213, 254, ${pulseEnergy * 0.55})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, R * (1.1 + (1 - pulseEnergy) * 1.8), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      drawRingsHalf(cx, cy, R, tilt, true, ringRot, pulseEnergy);
      drawPlanet(cx, cy, R, tilt, spin, pulseEnergy);
      drawRingsHalf(cx, cy, R, tilt, false, ringRot, pulseEnergy);
      drawMoons(cx, cy, R, t);

      for (const p of particles) {
        const ang = p.angle + (reduced ? 0 : t * p.speed);
        const px = cx + Math.cos(ang) * R * p.dist;
        const py = cy + Math.sin(ang) * R * p.dist * 0.42 + p.yOff * R;
        ctx.fillStyle = p.white ? `rgba(255,255,255,${p.alpha})` : `rgba(192,132,252,${p.alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      drawAsteroids(t, dt, cx, cy, R);

      ctx.restore();
      raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);
    return {
      pulse() { pulseEnergy = 1; },
      destroy() {
        destroyed = true;
        cancelAnimationFrame(raf);
        ro.disconnect();
      },
    };
  }

  window.SaturnLive = { mount };
})();

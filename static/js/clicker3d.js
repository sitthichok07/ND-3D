(() => {
  const HEX_MAP = [
    { keys: ["แดง", "red"], hex: 0xd91e18 },
    { keys: ["ดำ", "black"], hex: 0x111418 },
    { keys: ["ขาว", "white"], hex: 0xf8fafc },
    { keys: ["ชมพู", "pink"], hex: 0xec4899 },
    { keys: ["ฟ้า", "น้ำเงิน", "blue", "cyan"], hex: 0x0ea5e9 },
    { keys: ["ม่วง", "purple", "violet"], hex: 0x9333ea },
    { keys: ["เขียว", "green"], hex: 0x22c55e },
    { keys: ["เหลือง", "yellow"], hex: 0xeab308 },
    { keys: ["ส้ม", "orange"], hex: 0xf97316 },
  ];

  function makeThreeColor(name) {
    const raw = String(name || "").toLowerCase();
    let hex = 0xf97316;
    for (const item of HEX_MAP) {
      if (item.keys.some((k) => raw.includes(k))) {
        hex = item.hex;
        break;
      }
    }
    return new THREE.Color(hex).convertSRGBToLinear();
  }

  // Curated 3D-printable emoji icons in 0..24 SVG viewBox (shared with storefront.js)
  const N3D_EMOJIS = [
    { ch: "♥", label: "หัวใจทึบ", cat: "heart", d: ["M12 21l-1.4-1.3C5.4 15 2 12 2 8.3 2 5.3 4.4 3 7.4 3c1.7 0 3.4.8 4.6 2.1C13.2 3.8 14.9 3 16.6 3 19.6 3 22 5.3 22 8.3c0 3.7-3.4 6.7-8.6 11.4L12 21z"] },
    { ch: "♡", label: "หัวใจโปร่ง", cat: "heart", d: ["M12 21l-1.4-1.3C5.4 15 2 12 2 8.3 2 5.3 4.4 3 7.4 3c1.7 0 3.4.8 4.6 2.1C13.2 3.8 14.9 3 16.6 3 19.6 3 22 5.3 22 8.3c0 3.7-3.4 6.7-8.6 11.4L12 21z"], holes: ["M12 18l-1-.9C6.8 13.4 4.4 11.1 4.4 8.3c0-1.7 1.3-3 3-3 1.3 0 2.6.7 3.3 1.8L12 8.8l1.3-1.7c.7-1.1 2-1.8 3.3-1.8 1.7 0 3 1.3 3 3 0 2.8-2.4 5.1-6.6 8.8L12 18z"] },
    { ch: "❣", label: "หัวใจพิกเซล", cat: "heart", d: ["M4 5h4v2h2v2h4V7h2V5h4v2h2v5h-2v3h-2v2h-2v2h-2v2h-4v-2H8v-2H6v-2H4v-3H2V7h2V5z"] },
    { ch: "★", label: "ดาว", cat: "sky", d: ["M12 2l2.9 6.2L22 9.2l-5 4.8 1.2 6.9L12 17.7l-6.2 3.2L7 14 2 9.2l7.1-1L12 2z"] },
    { ch: "✦", label: "ประกายดาว", cat: "sky", d: ["M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2z"] },
    { ch: "☾", label: "พระจันทร์", cat: "sky", d: ["M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"] },
    { ch: "☁", label: "ก้อนเมฆ", cat: "sky", d: ["M6.5 19h11a4.5 4.5 0 0 0 .9-8.9A5.5 5.5 0 0 0 7.7 8.4 4.5 4.5 0 0 0 6.5 19z"] },
    { ch: "☀", label: "พระอาทิตย์", cat: "sky", d: ["M12 1l2.2 4.3L19 4l-.8 4.8L22 12l-3.8 3.2.8 4.8-4.8-1.3L12 23l-2.2-4.3L5 20l.8-4.8L2 12l3.8-3.2L5 4l4.8 1.3L12 1z"], holes: ["M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"] },
    { ch: "⚡", label: "สายฟ้า", cat: "sky", d: ["M13 2L4 14h7l-1 8 9-12h-7l1-8z"] },
    { ch: "✿", label: "ดอกไม้", cat: "flower", d: ["M12 2c2 0 3.3 1.7 3 3.5 1.8-.3 3.5 1 3.5 3 0 1.5-1 2.7-2.3 3.2 1.3.5 2.3 1.7 2.3 3.2 0 2-1.7 3.3-3.5 3 .3 1.8-1 3.5-3 3.5s-3.3-1.7-3-3.5c-1.8.3-3.5-1-3.5-3 0-1.5 1-2.7 2.3-3.2C6.5 11.2 5.5 10 5.5 8.5c0-2 1.7-3.3 3.5-3-.3-1.8 1-3.5 3-3.5z"], holes: ["M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"] },
    { ch: "🍀", label: "โคลเวอร์", cat: "flower", d: ["M12 12C9 9 6 9 6 6.5S8 3 10.5 3c1.5 0 2.5 1.2 1.5 3.5C11 4.2 12 3 13.5 3 16 3 18 4.5 18 6.5S15 9 12 12zm0 0c3-3 3-6 5.5-6S21 8 21 10.5c0 1.5-1.2 2.5-3.5 1.5 2.3-1 3.5 0 3.5 1.5 0 2.5-1.5 4.5-3.5 4.5S15 15 12 12zm0 0c-3 3-3 6-5.5 6S3 16 3 13.5C3 12 4.2 11 6.5 12 4.2 13 3 12 3 10.5 3 8 4.5 6 6.5 6S9 9 12 12zm-1 0h2v9h-2v-9z"] },
    { ch: "🎀", label: "โบว์", cat: "flower", d: ["M12 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zM3 7c0 3 2.5 5 6.5 5C6 12 3 14 3 17V7zm18 0v10c0-3-3-5-6.5-5 4 0 6.5-2 6.5-5zm-11 6.5L7 20h2.5l2.5-4.5 2.5 4.5H17l-3-6.5h-4z"] },
    { ch: "🎄", label: "ต้นคริสต์มาส", cat: "flower", d: ["M12 2l5 6h-3l4 5h-3l4 6H5l4-6H6l4-5H7l5-6zm-2 17h4v3h-4v-3z"] },
    { ch: "🦋", label: "ผีเสื้อ", cat: "animal", d: ["M12 6c-1 0-1.5 1-1.5 2.5v7c0 1.5.5 2.5 1.5 2.5s1.5-1 1.5-2.5v-7C13.5 7 13 6 12 6zM4 5c-1.5 0-2 2-1.5 4.5C3 11.5 5 12.5 9.5 12 5 12.5 3.5 14 4 16.5 4.5 18.5 6.5 19 8.5 17c1.5-1.5 2-3.5 2-5V9c0-2-3.5-4-6.5-4zm16 0c-3 0-6.5 2-6.5 4v3c0 1.5.5 3.5 2 5 2 2 4 1.5 4.5-.5.5-2.5-1-4-5.5-4.5 4.5.5 6.5-.5 7-2.5C22 7 21.5 5 20 5z"] },
    { ch: "🐾", label: "อุ้งเท้า", cat: "animal", d: ["M12 11c-2.8 0-5 2.2-5 5 0 2 1.5 3.5 3.5 3.5 1 0 1.5-.3 1.5-.3s.5.3 1.5.3c2 0 3.5-1.5 3.5-3.5 0-2.8-2.2-5-5-5zM5.5 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm13 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 4.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"] },
    { ch: "🐱", label: "แมว", cat: "animal", d: ["M4 4l4.5 3.2A9 9 0 0 1 15.5 7.2L20 4v7.5c0 4.8-3.6 8.5-8 8.5s-8-3.7-8-8.5V4z"], holes: ["M8.5 12a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm7 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z", "M11 15.5h2l-1 1.5-1-1.5z"] },
    { ch: "🐻", label: "หมี", cat: "animal", d: ["M6.5 4A3.5 3.5 0 0 0 3 7.5c0 1.1.5 2.1 1.3 2.7A8 8 0 0 0 12 20a8 8 0 0 0 7.7-9.8c.8-.6 1.3-1.6 1.3-2.7A3.5 3.5 0 0 0 17.5 4c-1.2 0-2.3.6-2.9 1.6A8 8 0 0 0 9.4 5.6C8.8 4.6 7.7 4 6.5 4z"], holes: ["M9 11a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zm6 0a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2z", "M12 13.5c-1.7 0-3 1-3 2.2s1.3 2.3 3 2.3 3-1 3-2.3-1.3-2.2-3-2.2z"] },
    { ch: "🐰", label: "กระต่าย", cat: "animal", d: ["M8.5 2C7 2 6 4 6 7c0 2 .6 3.7 1.4 4.7A6.5 6.5 0 0 0 5.5 16c0 3.3 2.9 6 6.5 6s6.5-2.7 6.5-6c0-1.7-.7-3.2-1.9-4.3.8-1 1.4-2.7 1.4-4.7 0-3-1-5-2.5-5S13 4 13 7c0 1 .2 2 .4 2.8a7 7 0 0 0-2.8 0C10.8 9 11 8 11 7c0-3-1-5-2.5-5z"], holes: ["M9.5 14.5a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zm5 0a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2z"] },
    { ch: "🍓", label: "สตรอว์เบอร์รี", cat: "food", d: ["M12 3l2 2.5 3-.5-1 2.5c2.2 1.2 3.5 3.6 3 6.5-.8 4-4 7-7 7s-6.2-3-7-7c-.5-2.9.8-5.3 3-6.5L7 5l3 .5L12 3z"], holes: ["M9.5 11.5a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8zm5 0a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8zm-2.5 3.5a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8z"] },
    { ch: "🍒", label: "เชอร์รี", cat: "food", d: ["M7 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm10 0a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm-5-9c-2 2-4 5.5-4.5 9h1.8c.5-2.8 2-5.4 3.5-7 1.2 1.6 2.5 4.2 3 7h1.8C17 9.5 15 6 13 4l1-1.5h-3L12 4z"] },
    { ch: "🍦", label: "ไอศกรีม", cat: "food", d: ["M12 2a5 5 0 0 0-5 5c0 .7.1 1.4.4 2H7a3 3 0 0 0 0 6h10a3 3 0 0 0 0-6h-.4c.3-.6.4-1.3.4-2a5 5 0 0 0-5-5zM8 16l4 6 4-6H8z"] },
    { ch: "☕", label: "กาแฟ", cat: "food", d: ["M4 8h12v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8zm12 2h2a2.5 2.5 0 0 1 0 5h-2v-5zM3 21h14v1.5H3V21z"] },
    { ch: "☺", label: "หน้ายิ้ม", cat: "fun", d: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z"], holes: ["M8.5 8.5a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zm7 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z", "M7.5 14c1 2.2 2.7 3.2 4.5 3.2s3.5-1 4.5-3.2h-2c-.7 1.1-1.5 1.6-2.5 1.6s-1.8-.5-2.5-1.6h-2z"] },
    { ch: "👑", label: "มงกุฎ", cat: "fun", d: ["M2 17L4 6l5 5 3-6 3 6 5-5 2 11H2zm1 2h18v2.5H3V19z"] },
    { ch: "⚽", label: "ฟุตบอล", cat: "fun", d: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z"], holes: ["M12 7.5l4.2 3-1.6 4.8H9.4L7.8 10.5L12 7.5z"] },
    { ch: "🎵", label: "ดนตรี", cat: "fun", d: ["M9 17.5a3 3 0 1 1-2-2.8V5l12-2v12.5a3 3 0 1 1-2-2.8V6.3l-8 1.3v9.9z"] },
    { ch: "📷", label: "กล้อง", cat: "fun", d: ["M4 7h3l2-2.5h6L17 7h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"], holes: ["M12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"] },
    { ch: "👻", label: "ผีน้อย", cat: "fun", d: ["M12 2a7 7 0 0 0-7 7v12l2.5-2 2.2 2 2.3-2 2.3 2 2.2-2L19 21V9a7 7 0 0 0-7-7z"], holes: ["M9.5 9.5a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm5 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"] },
  ];
  window.N3D_EMOJIS = N3D_EMOJIS;
  const EMOJI_MAP = new Map(N3D_EMOJIS.map((e) => [e.ch, e]));

  // Minimal SVG path parser (0..24 viewBox -> Three.js Y-up Shapes)
  function parseSvgSubpaths(d) {
    const tokens = String(d || "").match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || [];
    const paths = [];
    let cur = null;
    let cx = 0, cy = 0, sx = 0, sy = 0, cmd = "";
    let i = 0;
    const num = () => parseFloat(tokens[i++]);
    const Y = (y) => 24 - y;
    const startNew = (x, y) => {
      cur = new THREE.Path();
      cur.moveTo(x, Y(y));
      paths.push(cur);
      cx = sx = x;
      cy = sy = y;
    };

    while (i < tokens.length) {
      if (/^[a-zA-Z]$/.test(tokens[i])) {
        cmd = tokens[i++];
        if (cmd === "z" || cmd === "Z") {
          if (cur) { cur.closePath(); cx = sx; cy = sy; }
          continue;
        }
      }
      if (cmd === "M" || cmd === "m") {
        const nx = (cmd === "m" ? cx : 0) + num();
        const ny = (cmd === "m" ? cy : 0) + num();
        startNew(nx, ny);
        cmd = cmd === "m" ? "l" : "L";
      } else if (cmd === "L" || cmd === "l") {
        cx = (cmd === "l" ? cx : 0) + num();
        cy = (cmd === "l" ? cy : 0) + num();
        if (cur) cur.lineTo(cx, Y(cy));
      } else if (cmd === "H" || cmd === "h") {
        cx = (cmd === "h" ? cx : 0) + num();
        if (cur) cur.lineTo(cx, Y(cy));
      } else if (cmd === "V" || cmd === "v") {
        cy = (cmd === "v" ? cy : 0) + num();
        if (cur) cur.lineTo(cx, Y(cy));
      } else if (cmd === "C" || cmd === "c") {
        const rel = cmd === "c";
        const x1 = (rel ? cx : 0) + num(), y1 = (rel ? cy : 0) + num();
        const x2 = (rel ? cx : 0) + num(), y2 = (rel ? cy : 0) + num();
        cx = (rel ? cx : 0) + num(); cy = (rel ? cy : 0) + num();
        if (cur) cur.bezierCurveTo(x1, Y(y1), x2, Y(y2), cx, Y(cy));
      } else if (cmd === "Q" || cmd === "q") {
        const rel = cmd === "q";
        const x1 = (rel ? cx : 0) + num(), y1 = (rel ? cy : 0) + num();
        cx = (rel ? cx : 0) + num(); cy = (rel ? cy : 0) + num();
        if (cur) cur.quadraticCurveTo(x1, Y(y1), cx, Y(cy));
      } else if (cmd === "A" || cmd === "a") {
        const rel = cmd === "a";
        let rx = Math.abs(num()), ry = Math.abs(num());
        const phi = (num() * Math.PI) / 180;
        const fA = num() ? 1 : 0, fS = num() ? 1 : 0;
        const nx = (rel ? cx : 0) + num(), ny = (rel ? cy : 0) + num();
        if (cur && rx > 0 && ry > 0 && (nx !== cx || ny !== cy)) {
          const cosP = Math.cos(phi), sinP = Math.sin(phi);
          const dx2 = (cx - nx) / 2, dy2 = (cy - ny) / 2;
          const x1p = cosP * dx2 + sinP * dy2;
          const y1p = -sinP * dx2 + cosP * dy2;
          const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
          if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
          const rx2 = rx * rx, ry2 = ry * ry, x1p2 = x1p * x1p, y1p2 = y1p * y1p;
          const den = rx2 * y1p2 + ry2 * x1p2 || 1e-9;
          const rad = Math.sqrt(Math.max(0, rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2) / den);
          const sign = fA === fS ? -1 : 1;
          const cxp = sign * rad * ((rx * y1p) / ry);
          const cyp = sign * rad * (-(ry * x1p) / rx);
          const acx = cosP * cxp - sinP * cyp + (cx + nx) / 2;
          const acy = sinP * cxp + cosP * cyp + (cy + ny) / 2;
          const ux = (x1p - cxp) / rx, uy = (y1p - cyp) / ry;
          const vx = (-x1p - cxp) / rx, vy = (-y1p - cyp) / ry;
          const t1 = Math.atan2(uy, ux);
          let dt = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
          if (!fS && dt > 0) dt -= 2 * Math.PI;
          if (fS && dt < 0) dt += 2 * Math.PI;
          const steps = Math.max(8, Math.ceil(Math.abs(dt) / (Math.PI / 12)));
          for (let k = 1; k <= steps; k++) {
            const ang = t1 + (dt * k) / steps;
            const px = acx + cosP * rx * Math.cos(ang) - sinP * ry * Math.sin(ang);
            const py = acy + sinP * rx * Math.cos(ang) + cosP * ry * Math.sin(ang);
            cur.lineTo(px, Y(py));
          }
        } else if (cur) {
          cur.lineTo(nx, Y(ny));
        }
        cx = nx; cy = ny;
      } else {
        i++;
      }
    }
    return paths;
  }

  function buildEmojiGeometry(emojiDef) {
    const shapes = [];
    for (const dStr of emojiDef.d) {
      for (const p of parseSvgSubpaths(dStr)) {
        const sh = new THREE.Shape(p.getPoints(16));
        shapes.push(sh);
      }
    }
    if (emojiDef.holes && shapes.length) {
      for (const hStr of emojiDef.holes) {
        for (const hp of parseSvgSubpaths(hStr)) {
          shapes[0].holes.push(new THREE.Path(hp.getPoints(16)));
        }
      }
    }
    const geo = new THREE.ExtrudeGeometry(shapes, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const w = bb.max.x - bb.min.x || 1;
    const h = bb.max.y - bb.min.y || 1;
    const scale = 0.46 / Math.max(w, h);
    const cx = (bb.max.x + bb.min.x) / 2;
    const cy = (bb.max.y + bb.min.y) / 2;
    geo.translate(-cx, -cy, -bb.min.z);
    geo.scale(scale, scale, 1);
    return geo;
  }

  function makeRoundedSquareShape(w, h, r) {
    const shape = new THREE.Shape();
    const x = -w / 2;
    const y = -h / 2;
    const rad = Math.min(r, w / 2, h / 2);
    shape.moveTo(x + rad, y);
    shape.lineTo(x + w - rad, y);
    shape.quadraticCurveTo(x + w, y, x + w, y + rad);
    shape.lineTo(x + w, y + h - rad);
    shape.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    shape.lineTo(x + rad, y + h);
    shape.quadraticCurveTo(x, y + h, x, y + h - rad);
    shape.lineTo(x, y + rad);
    shape.quadraticCurveTo(x, y, x + rad, y);
    return shape;
  }

  function makeRoundedHolePath(w, h, r) {
    const path = new THREE.Path();
    const x = -w / 2;
    const y = -h / 2;
    const rad = Math.min(r, w / 2, h / 2);
    // Clockwise hole inside CCW shape
    path.moveTo(x + rad, y);
    path.quadraticCurveTo(x, y, x, y + rad);
    path.lineTo(x, y + h - rad);
    path.quadraticCurveTo(x, y + h, x + rad, y + h);
    path.lineTo(x + w - rad, y + h);
    path.quadraticCurveTo(x + w, y + h, x + w, y + h - rad);
    path.lineTo(x + w, y + rad);
    path.quadraticCurveTo(x + w, y, x + w - rad, y);
    path.closePath();
    return path;
  }

  function makeScallopedSquarePts(halfSize, radius, totalBumps, bumpAmp) {
    const s = makeRoundedSquareShape(halfSize * 2, halfSize * 2, radius);
    const spaced = s.getSpacedPoints(totalBumps * 8);
    // Drop duplicate closing point
    spaced.pop();
    const n = spaced.length;
    const out = [];
    for (let i = 0; i < n; i++) {
      const prev = spaced[(i - 1 + n) % n];
      const next = spaced[(i + 1) % n];
      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const len = Math.hypot(tx, ty) || 1;
      const nx = ty / len;
      const ny = -tx / len;
      const phase = (i / n) * totalBumps * Math.PI;
      const offset = bumpAmp * Math.abs(Math.sin(phase));
      out.push(new THREE.Vector2(spaced[i].x + nx * offset, spaced[i].y + ny * offset));
    }
    return out;
  }

  function makeScallopedBaseShape(halfSize, radius, totalBumps, bumpAmp, holeSize) {
    const pts = makeScallopedSquarePts(halfSize, radius, totalBumps, bumpAmp);
    const shape = new THREE.Shape(pts);
    shape.closePath();
    if (holeSize > 0) {
      shape.holes.push(makeRoundedHolePath(holeSize, holeSize, 0.12));
    }
    return shape;
  }

  function disposeObject3D(root) {
    root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }

  class Clicker3DController {
    constructor() {
      this.container = null;
      this.scene = null;
      this.camera = null;
      this.renderer = null;
      this.controls = null;
      this.rootGroup = null;
      this.font = null;
      this.rafId = null;
      this.keyAnimItems = [];
      this.raycaster = new THREE.Raycaster();
      this.pointerDownPos = null;
      this._audioCtx = null;
      this.lastConfig = null;
      this.lastLayoutKey = "";
      this.modelSize = new THREE.Vector3(3.5, 3.8, 1.0);
      this.modelCenterZ = 0.28;
      this.onKeyClick = null;
      this._resizeObserver = null;
    }

    mount(containerEl, initialConfig, onKeyClick) {
      this.dispose();
      this.container = containerEl;
      this.onKeyClick = onKeyClick;
      this.lastConfig = initialConfig;

      const width = containerEl.clientWidth || 560;
      const height = containerEl.clientHeight || 420;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xf5f7fa);

      this.camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
      this.camera.position.set(0, 0, 7.2);

      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true,
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(width, height);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;

      containerEl.innerHTML = "";
      containerEl.appendChild(this.renderer.domElement);

      // Studio lighting setup (balanced so dark & vivid PLA colors stay rich)
      const hemi = new THREE.HemisphereLight(0xffffff, 0xd5deeb, 0.62);
      this.scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xffffff, 0.68);
      keyLight.position.set(4.5, 6.5, 8.5);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      this.scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xeef6ff, 0.25);
      fillLight.position.set(-6, -3, 5);
      this.scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xffffff, 0.2);
      rimLight.position.set(0, 5, -6);
      this.scene.add(rimLight);

      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.minDistance = 2.5;
      this.controls.maxDistance = 32;
      this.controls.enablePan = false;

      this.rootGroup = new THREE.Group();
      this.scene.add(this.rootGroup);

      // Pointer tap raycast (distinguish click from drag)
      const dom = this.renderer.domElement;
      dom.style.cursor = "grab";
      dom.addEventListener("pointerdown", (e) => {
        this.pointerDownPos = { x: e.clientX, y: e.clientY };
        dom.style.cursor = "grabbing";
      });
      dom.addEventListener("pointerup", (e) => {
        dom.style.cursor = "grab";
        if (!this.pointerDownPos) return;
        const dist = Math.hypot(
          e.clientX - this.pointerDownPos.x,
          e.clientY - this.pointerDownPos.y
        );
        this.pointerDownPos = null;
        if (dist < 6) {
          this._handleTap(e);
        }
      });

      this._resizeObserver = new ResizeObserver(() => this._handleResize());
      this._resizeObserver.observe(containerEl);

      if (this.font) {
        this.update(initialConfig);
      } else {
        const loader = new THREE.FontLoader();
        loader.load("/static/vendor/helvetiker_bold.typeface.json", (loadedFont) => {
          this.font = loadedFont;
          if (this.lastConfig && this.rootGroup) {
            this.update(this.lastConfig);
          }
        });
      }

      const animate = () => {
        this.rafId = requestAnimationFrame(animate);
        const now = performance.now();
        for (const item of this.keyAnimItems) {
          let targetZ = item.restZ;
          if (item.pressedUntil > now) {
            targetZ = item.restZ - 0.16;
          }
          item.group.position.z += (targetZ - item.group.position.z) * 0.28;
        }
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
      };
      animate();
    }

    _handleResize() {
      if (!this.container || !this.renderer || !this.camera) return;
      const w = this.container.clientWidth || 560;
      const h = this.container.clientHeight || 420;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    }

    _handleTap(event) {
      if (!this.renderer || !this.camera) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(mouse, this.camera);
      const targets = this.keyAnimItems.map((k) => k.group);
      const hits = this.raycaster.intersectObjects(targets, true);
      if (!hits.length) return;

      let obj = hits[0].object;
      while (obj && obj.userData.keyIndex === undefined) {
        obj = obj.parent;
      }
      if (!obj) return;
      const idx = obj.userData.keyIndex;
      const entry = this.keyAnimItems.find((k) => k.index === idx);
      if (entry) {
        entry.pressedUntil = performance.now() + 170;
        this._playBlueSwitchClick();
      }
      if (typeof this.onKeyClick === "function") {
        this.onKeyClick(idx);
      }
    }

    _playBlueSwitchClick() {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!this._audioCtx) this._audioCtx = new AudioCtx();
        const ctx = this._audioCtx;
        if (ctx.state === "suspended") ctx.resume();

        const now = ctx.currentTime;
        // 1) Crisp click-jacket snap (noise burst + high transient)
        const bufSize = Math.floor(ctx.sampleRate * 0.016);
        const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.28));
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(3400, now);
        bp.Q.setValueAtTime(2.0, now);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.45, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
        noise.connect(bp).connect(nGain).connect(ctx.destination);
        noise.start(now);

        // 2) Tactile click + bottom-out thock
        const osc = ctx.createOscillator();
        const oGain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(2200, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.022);
        oGain.gain.setValueAtTime(0.28, now);
        oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
        osc.connect(oGain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.028);

        // 3) Subtle upstroke return tick
        const upTime = now + 0.095;
        const upOsc = ctx.createOscillator();
        const upGain = ctx.createGain();
        upOsc.type = "sine";
        upOsc.frequency.setValueAtTime(1650, upTime);
        upOsc.frequency.exponentialRampToValueAtTime(600, upTime + 0.014);
        upGain.gain.setValueAtTime(0.11, upTime);
        upGain.gain.exponentialRampToValueAtTime(0.001, upTime + 0.016);
        upOsc.connect(upGain).connect(ctx.destination);
        upOsc.start(upTime);
        upOsc.stop(upTime + 0.018);
      } catch (_) {}
    }

    resetCamera(config = this.lastConfig) {
      if (!this.camera || !this.controls) return;
      const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
      const aspect = this.camera.aspect || 1.35;
      const halfTan = Math.tan(vFovRad / 2);
      const fitHeightDist = (this.modelSize.y / 2) / halfTan;
      const fitWidthDist = (this.modelSize.x / 2) / (halfTan * aspect);
      const dist = Math.max(4.6, Math.max(fitHeightDist, fitWidthDist) * 1.24 + this.modelSize.z * 0.5);

      this.camera.position.set(0, 0, dist);
      this.controls.target.set(0, 0, this.modelCenterZ || 0.28);
      this.controls.update();
    }

    capturePng() {
      if (!this.renderer || !this.scene || !this.camera) return null;
      this.renderer.render(this.scene, this.camera);
      return this.renderer.domElement.toDataURL("image/png");
    }

    update(config) {
      this.lastConfig = config;
      if (!this.rootGroup || !this.font) return;

      disposeObject3D(this.rootGroup);
      this.rootGroup.clear();
      this.keyAnimItems = [];

      const letters = Array.from(String(config.letters || ""))
        .filter((c) => /[a-zA-Z]/.test(c) || EMOJI_MAP.has(c))
        .map((c) => (/[a-zA-Z]/.test(c) ? c.toUpperCase() : c));
      if (!letters.length) return;

      const n = letters.length;
      const isSingle = config.style === "single_base";
      const exploded = Boolean(config.exploded);
      const addStrap = Boolean(config.addStrap);
      const keySpecs = config.keySpecs || [];

      const modelGroup = new THREE.Group();
      this.rootGroup.add(modelGroup);

      if (isSingle) {
        const step = 1.08;
        const baseW = (n - 1) * step + 1.28;
        const baseH = 1.28;
        const baseMat = new THREE.MeshStandardMaterial({
          color: makeThreeColor(config.singleBaseColor),
          roughness: 0.52,
          metalness: 0.03,
        });

        const baseShape = makeRoundedSquareShape(baseW, baseH, 0.22);
        baseShape.holes.push(makeRoundedHolePath(baseW - 0.2, baseH - 0.2, 0.15));
        const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
          depth: 0.56,
          bevelEnabled: true,
          bevelThickness: 0.045,
          bevelSize: 0.035,
          bevelSegments: 3,
        });
        const baseMesh = new THREE.Mesh(baseGeo, baseMat);
        baseMesh.castShadow = true;
        baseMesh.receiveShadow = true;
        modelGroup.add(baseMesh);

        // Inner dark housing floor
        const floorGeo = new THREE.ExtrudeGeometry(
          makeRoundedSquareShape(baseW - 0.16, baseH - 0.16, 0.14),
          { depth: 0.22, bevelEnabled: false }
        );
        const floorMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(0x1e293b).convertSRGBToLinear(),
          roughness: 0.72,
        });
        const floorMesh = new THREE.Mesh(floorGeo, floorMat);
        floorMesh.position.z = 0.02;
        modelGroup.add(floorMesh);

        // Left keyring eyelet tab
        const tabMesh = this._buildEyeletTab(baseMat);
        tabMesh.rotation.z = Math.PI / 2;
        tabMesh.position.set(-baseW / 2 - 0.1, 0, 0.08);
        modelGroup.add(tabMesh);

        for (let i = 0; i < n; i++) {
          const xPos = (i - (n - 1) / 2) * step;
          const spec = keySpecs[i] || { letter: letters[i], letter_color: "ดำ", cap_color: "ขาว", base_color: "แดง" };
          const keyObj = this._buildKeycapAndLetter(spec, i, exploded, config.activeSlot === i && config.colorTab === "custom");
          keyObj.group.position.x = xPos;
          keyObj.group.position.y = 0;
          modelGroup.add(keyObj.group);
          this.keyAnimItems.push(keyObj);
        }

        if (addStrap) {
          const strapObj = this._buildLanyardMesh(config.strapColor || "ดำ", true);
          strapObj.position.set(0, -1.35, 0.15);
          modelGroup.add(strapObj);
        }
      } else {
        // Style 1: Vertical scalloped bases linked together
        const step = 1.18;
        for (let i = 0; i < n; i++) {
          const yPos = ((n - 1) / 2 - i) * step;
          const spec = keySpecs[i] || { letter: letters[i], letter_color: "ดำ", cap_color: "ขาว", base_color: "แดง" };
          const baseMat = new THREE.MeshStandardMaterial({
            color: makeThreeColor(spec.base_color),
            roughness: 0.52,
            metalness: 0.03,
          });

          const scallopedShape = makeScallopedBaseShape(0.54, 0.13, 28, 0.045, 0.92);
          const baseGeo = new THREE.ExtrudeGeometry(scallopedShape, {
            depth: 0.56,
            bevelEnabled: true,
            bevelThickness: 0.04,
            bevelSize: 0.025,
            bevelSegments: 2,
          });
          const baseMesh = new THREE.Mesh(baseGeo, baseMat);
          baseMesh.position.set(0, yPos, 0);
          baseMesh.castShadow = true;
          baseMesh.receiveShadow = true;
          modelGroup.add(baseMesh);

          const floorGeo = new THREE.ExtrudeGeometry(
            makeRoundedSquareShape(0.94, 0.94, 0.12),
            { depth: 0.22, bevelEnabled: false }
          );
          const floorMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(0x1e293b).convertSRGBToLinear(),
            roughness: 0.72,
          });
          const floorMesh = new THREE.Mesh(floorGeo, floorMat);
          floorMesh.position.set(0, yPos, 0.02);
          modelGroup.add(floorMesh);

          if (i === 0) {
            const tabMesh = this._buildEyeletTab(baseMat);
            tabMesh.position.set(0, yPos + 0.64, 0.1);
            modelGroup.add(tabMesh);
          }

          const keyObj = this._buildKeycapAndLetter(spec, i, exploded, config.activeSlot === i && config.colorTab === "custom");
          keyObj.group.position.x = 0;
          keyObj.group.position.y = yPos;
          modelGroup.add(keyObj.group);
          this.keyAnimItems.push(keyObj);
        }

        if (addStrap) {
          const strapObj = this._buildLanyardMesh(config.strapColor || "ดำ", false, Math.max(2.6, n * 0.95));
          strapObj.position.set(1.22, 0.05, 0.15);
          modelGroup.add(strapObj);
        }
      }

      // Auto-center entire assembly (base + eyelet + optional strap) at origin
      modelGroup.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(modelGroup);
      if (!box.isEmpty()) {
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        modelGroup.position.x -= center.x;
        modelGroup.position.y -= center.y;
        this.modelSize.copy(size);
        this.modelCenterZ = center.z;
      }

      const layoutKey = `${n}-${isSingle}-${addStrap}`;
      if (layoutKey !== this.lastLayoutKey) {
        this.lastLayoutKey = layoutKey;
        this.resetCamera(config);
      }
    }

    _buildEyeletTab(material) {
      const tabShape = makeRoundedSquareShape(0.32, 0.34, 0.15);
      tabShape.holes.push(makeRoundedHolePath(0.14, 0.14, 0.07));
      const geo = new THREE.ExtrudeGeometry(tabShape, {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.02,
        bevelSegments: 2,
      });
      const mesh = new THREE.Mesh(geo, material);
      mesh.castShadow = true;
      return mesh;
    }

    _buildKeycapAndLetter(spec, index, exploded, isHighlighted) {
      const group = new THREE.Group();
      group.userData.keyIndex = index;

      const capMat = new THREE.MeshStandardMaterial({
        color: makeThreeColor(spec.cap_color),
        roughness: 0.42,
        metalness: 0.02,
      });
      const capShape = makeRoundedSquareShape(0.76, 0.76, 0.14);
      const capGeo = new THREE.ExtrudeGeometry(capShape, {
        depth: 0.26,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.05,
        bevelSegments: 4,
      });
      const capMesh = new THREE.Mesh(capGeo, capMat);
      capMesh.castShadow = true;
      capMesh.receiveShadow = true;
      group.add(capMesh);

      if (isHighlighted) {
        const ringGeo = new THREE.EdgesGeometry(capGeo);
        const ringMat = new THREE.LineBasicMaterial({ color: 0x16a34a });
        const wire = new THREE.LineSegments(ringGeo, ringMat);
        wire.scale.set(1.03, 1.03, 1.03);
        group.add(wire);
      }

      // 3D Extruded Bold Letter or Emoji Icon
      const emojiDef = EMOJI_MAP.get(spec.letter);
      let letterGeo;
      if (emojiDef) {
        letterGeo = buildEmojiGeometry(emojiDef);
      } else {
        letterGeo = new THREE.TextGeometry(spec.letter, {
          font: this.font,
          size: 0.45,
          height: 0.08,
          curveSegments: 6,
          bevelEnabled: true,
          bevelThickness: 0.014,
          bevelSize: 0.01,
          bevelSegments: 2,
        });
        letterGeo.computeBoundingBox();
        const bb = letterGeo.boundingBox;
        const cx = (bb.max.x + bb.min.x) / 2;
        const cy = (bb.max.y + bb.min.y) / 2;
        letterGeo.translate(-cx, -cy, 0);
      }

      const letterMat = new THREE.MeshStandardMaterial({
        color: makeThreeColor(spec.letter_color),
        roughness: 0.42,
        metalness: 0.03,
      });
      const letterMesh = new THREE.Mesh(letterGeo, letterMat);
      letterMesh.position.z = 0.31;
      letterMesh.castShadow = true;
      group.add(letterMesh);

      const restZ = exploded ? 0.92 : 0.42;
      group.position.z = restZ;

      return {
        index,
        group,
        restZ,
        pressedUntil: 0,
      };
    }

    _buildLanyardMesh(strapColorName, horizontal = false, spanHeight = 3.0) {
      const grp = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: makeThreeColor(strapColorName),
        roughness: 0.68,
        metalness: 0.04,
      });

      const halfH = Math.min(2.1, Math.max(1.25, spanHeight * 0.45));
      const knotY = -halfH * 0.35;

      // Upper main loop
      const curvePts = [
        new THREE.Vector3(-0.08, knotY, 0),
        new THREE.Vector3(-0.26, halfH * 0.45, 0.02),
        new THREE.Vector3(-0.18, halfH, 0),
        new THREE.Vector3(0, halfH + 0.14, 0),
        new THREE.Vector3(0.18, halfH, 0),
        new THREE.Vector3(0.26, halfH * 0.45, -0.02),
        new THREE.Vector3(0.08, knotY, 0),
      ];
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const cordGeo = new THREE.TubeGeometry(curve, 44, 0.07, 10, false);
      const cordMesh = new THREE.Mesh(cordGeo, mat);
      cordMesh.castShadow = true;
      grp.add(cordMesh);

      // Wrapped knot coils
      for (let k = 0; k < 5; k++) {
        const torusGeo = new THREE.TorusGeometry(0.14, 0.055, 10, 22);
        const coil = new THREE.Mesh(torusGeo, mat);
        coil.position.set(0, knotY - 0.04 - k * 0.085, 0);
        coil.rotation.x = Math.PI / 2 - 0.12;
        coil.castShadow = true;
        grp.add(coil);
      }

      // Bottom small loop + metallic split ring
      const botY = knotY - 0.56;
      const smallLoopCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.06, knotY - 0.38, 0),
        new THREE.Vector3(-0.13, botY - 0.1, 0),
        new THREE.Vector3(0, botY - 0.24, 0),
        new THREE.Vector3(0.13, botY - 0.1, 0),
        new THREE.Vector3(0.06, knotY - 0.38, 0),
      ]);
      const smallGeo = new THREE.TubeGeometry(smallLoopCurve, 24, 0.052, 8, false);
      grp.add(new THREE.Mesh(smallGeo, mat));

      const ringMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(0x334155).convertSRGBToLinear(),
        roughness: 0.25,
        metalness: 0.85,
      });
      const ringGeo = new THREE.TorusGeometry(0.2, 0.028, 10, 28);
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.set(0, botY - 0.28, 0);
      ringMesh.castShadow = true;
      grp.add(ringMesh);

      if (horizontal) {
        grp.rotation.z = -Math.PI / 2;
      }
      return grp;
    }

    dispose() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this._resizeObserver) {
        this._resizeObserver.disconnect();
        this._resizeObserver = null;
      }
      if (this.rootGroup) {
        disposeObject3D(this.rootGroup);
      }
      if (this.controls) {
        this.controls.dispose();
        this.controls = null;
      }
      if (this.renderer) {
        this.renderer.dispose();
        this.renderer = null;
      }
      this.scene = null;
      this.camera = null;
      this.rootGroup = null;
      this.keyAnimItems = [];
      this.lastLayoutKey = "";
    }
  }

  window.N3DClicker3D = new Clicker3DController();
})();

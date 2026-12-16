/*
 * 오늘의 패턴 · 패턴 그리기
 * - 분석 결과(analyze의 출력)를 받아 1200×1200 한 장짜리 반복 타일을 그립니다.
 * - 타일의 가장자리는 서로 이어지도록 그려서, 옆에 붙여도 자연스럽게 반복됩니다.
 */
(function (global) {
  'use strict';

  const SIZE = 1200;
  const BG = '#F6EFE2';
  const WEAVE = '#8A6E4B';
  const QUARTER_TURN = ['drop', 'leaf'];
  const { PALETTES } = global.DiaryAnalyzer;

  // 같은 시드에서 같은 난수가 나오는 간단한 난수 생성기
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function dot(ctx, x, y, r, color) {
    if (color) ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 각 모티프 그리기 함수. (ctx, 크기 s, 주조색 c, 밝은 톤 alt)
  const DRAW = {
    drop(ctx, s) {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.55, -s * 0.25, s * 0.65, s * 0.45, 0, s * 0.55);
      ctx.bezierCurveTo(-s * 0.65, s * 0.45, -s * 0.55, -s * 0.25, 0, -s);
      ctx.fill();
    },
    wave(ctx, s) {
      ctx.lineWidth = s * 0.16;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.quadraticCurveTo(-s * 0.5, -s * 0.55, 0, 0);
      ctx.quadraticCurveTo(s * 0.5, s * 0.55, s, 0);
      ctx.stroke();
    },
    cloud(ctx, s) {
      dot(ctx, -s * 0.45, s * 0.1, s * 0.35);
      dot(ctx, 0, -s * 0.15, s * 0.5);
      dot(ctx, s * 0.45, s * 0.1, s * 0.35);
      ctx.fillRect(-s * 0.45, s * 0.1, s * 0.9, s * 0.35);
    },
    leaf(ctx, s, c, alt) {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.quadraticCurveTo(s * 0.85, 0, 0, s);
      ctx.quadraticCurveTo(-s * 0.85, 0, 0, -s);
      ctx.fill();
      ctx.strokeStyle = alt;
      ctx.lineWidth = s * 0.06;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.8);
      ctx.lineTo(0, s * 0.8);
      ctx.stroke();
    },
    flower(ctx, s, c, alt) {
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        dot(ctx, Math.cos(a) * s * 0.5, Math.sin(a) * s * 0.5, s * 0.36, c);
      }
      dot(ctx, 0, 0, s * 0.22, alt);
    },
    star(ctx, s) {
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 ? s * 0.45 : s;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    },
    sun(ctx, s, c) {
      dot(ctx, 0, 0, s * 0.42);
      ctx.strokeStyle = c;
      ctx.lineWidth = s * 0.13;
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.6);
        ctx.lineTo(Math.cos(a) * s * 0.92, Math.sin(a) * s * 0.92);
        ctx.stroke();
      }
    },
    snow(ctx, s, c) {
      ctx.strokeStyle = c;
      ctx.lineWidth = s * 0.1;
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * s * 0.6;
        const py = Math.sin(a) * s * 0.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
        [-0.7, 0.7].forEach((d) => {
          ctx.moveTo(px, py);
          ctx.lineTo(px + Math.cos(a + d) * s * 0.3, py + Math.sin(a + d) * s * 0.3);
        });
        ctx.stroke();
      }
    },
    heart(ctx, s) {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.55);
      ctx.bezierCurveTo(-s * 1.1, -s * 0.1, -s * 0.6, -s * 1.0, 0, -s * 0.45);
      ctx.bezierCurveTo(s * 0.6, -s * 1.0, s * 1.1, -s * 0.1, 0, s * 0.55);
      ctx.fill();
    },
    mountain(ctx, s, c, alt) {
      ctx.fillStyle = alt;
      ctx.beginPath();
      ctx.moveTo(s * 0.25, -s * 0.7);
      ctx.lineTo(-s * 0.55, s * 0.6);
      ctx.lineTo(s * 1.05, s * 0.6);
      ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, -s * 0.95);
      ctx.lineTo(-s * 1.0, s * 0.6);
      ctx.lineTo(s * 0.6, s * 0.6);
      ctx.fill();
      ctx.fillStyle = BG;
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, -s * 0.95);
      ctx.lineTo(-s * 0.42, -s * 0.6);
      ctx.lineTo(0, -s * 0.6);
      ctx.fill();
    },
    dot(ctx, s, c) {
      dot(ctx, 0, 0, s * 0.45, c);
    },
    ring(ctx, s, c) {
      ctx.strokeStyle = c;
      ctx.lineWidth = s * 0.16;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.38, 0, Math.PI * 2);
      ctx.stroke();
    },
    dash(ctx, s, c) {
      ctx.strokeStyle = c;
      ctx.lineWidth = s * 0.22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.lineTo(s, 0);
      ctx.stroke();
    },
  };

  function drawMotif(ctx, type, s, color, alt) {
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    const fn = DRAW[type] || DRAW.dot;
    fn(ctx, s, color, alt);
  }

  // 원단 짜임 느낌: 아주 옅은 가로·세로 줄과 작은 점
  function drawWeave(ctx, rng) {
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = WEAVE;
    ctx.globalAlpha = 0.035;
    for (let y = 0; y < SIZE; y += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(SIZE, y + 0.5);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.025;
    for (let x = 0; x < SIZE; x += 6) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, SIZE);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = WEAVE;
    for (let i = 0; i < 900; i += 1) {
      dot(ctx, rng() * SIZE, rng() * SIZE, 0.6 + rng() * 1.2);
    }
    ctx.restore();
  }

  /**
   * 분석 결과로 한 장짜리 타일 캔버스를 만듭니다.
   * 화면 표시와 PNG 저장에 같은 캔버스를 씁니다.
   */
  function renderTile(analysis) {
    const rng = mulberry32(analysis.seed);
    const pal = PALETTES[analysis.paletteKey] || PALETTES.neutral;
    const sub = analysis.secondKey ? PALETTES[analysis.secondKey] : null;
    const light = pal[3];

    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, SIZE, SIZE);
    drawWeave(ctx, rng);

    const cols = analysis.cols;
    const rows = cols; // 짝수 칸이어야 반쯤 엇갈린 배열이 가장자리에서 자연스럽게 이어집니다.
    const cell = SIZE / cols;

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const offset = r % 2 === 1 ? cell / 2 : 0;
        const onMain = (c + r) % 2 === 0;
        // 하루의 원단은 하나의 무늬로 통일합니다. 칸마다 색 톤만 조금씩 바꿉니다.
        const type = analysis.mainMotif;
        const color = onMain
          ? pal[Math.floor(rng() * 3)]
          : (sub ? sub[0] : pal[1]);
        const s = cell * (0.24 + rng() * 0.05);
        const x = (c + 0.5) * cell + offset + (rng() - 0.5) * cell * 0.05;
        const y = (r + 0.5) * cell + (rng() - 0.5) * cell * 0.05;
        let rot = 0;
        if (QUARTER_TURN.includes(type)) rot = Math.floor(rng() * 4) * (Math.PI / 2);
        else if (type !== 'mountain' && type !== 'heart') rot = (rng() - 0.5) * 0.4;

        // 가장자리를 넘는 부분은 반대편에도 같이 그려서 타일이 끊기지 않게 합니다.
        for (const dx of [-SIZE, 0, SIZE]) {
          for (const dy of [-SIZE, 0, SIZE]) {
            ctx.save();
            ctx.translate(x + dx, y + dy);
            ctx.rotate(rot);
            drawMotif(ctx, type, s, color, light);
            ctx.restore();
          }
        }
      }
    }

    // 칸 모서리의 작은 점: 빈 틈을 메우는 보조 무늬
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = sub ? sub[2] : pal[2];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        for (const dx of [-SIZE, 0, SIZE]) {
          for (const dy of [-SIZE, 0, SIZE]) {
            dot(ctx, c * cell + dx, r * cell + dy, cell * 0.05);
          }
        }
      }
    }
    ctx.restore();

    return canvas;
  }

  function toPngBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG 변환에 실패했어요.'));
      }, 'image/png');
    });
  }

  global.PatternRenderer = { SIZE, renderTile, toPngBlob };
})(window);

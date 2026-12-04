/* export.js - compact, content-sized PNG reaction card renderer. */
(function (global) {
  "use strict";

  var brandImg = null;
  var activeEqLen = 0;
  (function preloadBrand() {
    if (typeof window === "undefined" || !window.BRAND_ICON_DATA) return;
    brandImg = new window.Image();
    brandImg.src = window.BRAND_ICON_DATA;
  })();

  function cvFont(size, weight) {
    return (weight || 600) + " " + size + 'px "Cambria","Georgia","Times New Roman",serif';
  }
  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function glow(ctx, x, y, r, color) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function tokenFont(kind, size) {
    return kind === "op"
      ? '400 ' + Math.round(size * 0.8) + 'px "Segoe UI","Microsoft YaHei",sans-serif'
      : cvFont(size);
  }
  function tokenWidth(ctx, tk, size) {
    if (!tk.segs && tk.t === "=") {
      ctx.font = tokenFont("op", size);
      return activeEqLen > 0 ? activeEqLen : ctx.measureText("=").width * 3;
    }
    if (tk.segs) {
      var w = 0;
      for (var i = 0; i < tk.segs.length; i++) {
        var s = tk.segs[i];
        ctx.font = s.small ? '600 ' + Math.round(size * 0.62) + 'px "Cambria","Georgia",serif' : cvFont(size);
        w += ctx.measureText(s.t).width;
      }
      return w;
    }
    ctx.font = tokenFont(tk.kind, size);
    return ctx.measureText(tk.t).width;
  }
  function drawToken(ctx, tk, x, y, size) {
    if (!tk.segs && tk.t === "=") {
      var len = activeEqLen > 0 ? activeEqLen : size * 1.4;
      var th = Math.max(2, Math.round(size * 0.09));
      var y1 = y - Math.round(size * 0.46);
      var y2 = y - Math.round(size * 0.24);
      ctx.fillStyle = "#8ba3b0";
      ctx.fillRect(x, y1 - th / 2, len, th);
      ctx.fillRect(x, y2 - th / 2, len, th);
      return;
    }
    if (tk.segs) {
      for (var i = 0; i < tk.segs.length; i++) {
        var s = tk.segs[i];
        ctx.font = s.small ? '600 ' + Math.round(size * 0.62) + 'px "Cambria","Georgia",serif' : cvFont(size);
        ctx.fillStyle = s.color || "#eaf5f8";
        ctx.fillText(s.t, x, s.small ? y + size * 0.16 : y);
        x += ctx.measureText(s.t).width;
      }
      return;
    }
    ctx.font = tokenFont(tk.kind, size);
    ctx.fillStyle = tk.kind === "op" ? "#8ba3b0" : (tk.color || "#eaf5f8");
    ctx.fillText(tk.t, x, y);
  }
  function measureTokenLines(ctx, tokens, maxW, size) {
    var gap = Math.round(size * 0.3);
    var widths = [];
    for (var i = 0; i < tokens.length; i++) widths.push(tokenWidth(ctx, tokens[i], size) + gap);
    if (widths.length) widths[widths.length - 1] -= gap;
    var lines = 1, lineW = 0, maxLineW = 0;
    for (var k = 0; k < widths.length; k++) {
      var w = widths[k];
      if (lineW && lineW + w - gap > maxW) {
        maxLineW = Math.max(maxLineW, lineW - gap);
        lines++;
        lineW = 0;
      }
      lineW += w;
    }
    maxLineW = Math.max(maxLineW, lineW - gap);
    return { lines: lines, width: maxLineW };
  }
  function drawTokens(ctx, tokens, cx, yTop, maxW, size) {
    var gap = Math.round(size * 0.3);
    var measured = [];
    for (var i = 0; i < tokens.length; i++) measured.push({ tk: tokens[i], w: tokenWidth(ctx, tokens[i], size) + gap });
    if (measured.length) measured[measured.length - 1].w -= gap;
    var lines = [], line = [], lineW = 0;
    for (var k = 0; k < measured.length; k++) {
      var m = measured[k];
      if (line.length && lineW + m.w - gap > maxW) { lines.push({ items: line, w: lineW - gap }); line = []; lineW = 0; }
      line.push(m);
      lineW += m.w;
    }
    if (line.length) lines.push({ items: line, w: lineW - gap });
    var lh = size * 1.5;
    var y = yTop;
    var eqPos = null;
    for (var li = 0; li < lines.length; li++) {
      var ln = lines[li];
      var x = cx - ln.w / 2;
      for (var ii = 0; ii < ln.items.length; ii++) {
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        if (!eqPos && ln.items[ii].tk.t === "=") {
          eqPos = { x: x + tokenWidth(ctx, ln.items[ii].tk, size) / 2, y: y };
        }
        drawToken(ctx, ln.items[ii].tk, x, y, size);
        x += ln.items[ii].w;
      }
      y += lh;
    }
    return { bottom: y, eqX: eqPos ? eqPos.x : null, eqY: eqPos ? eqPos.y : null };
  }
  function drawMetricPills(ctx, items, cx, y) {
    ctx.font = '400 11px "Microsoft YaHei","PingFang SC",sans-serif';
    var widths = items.map(function (t) { return ctx.measureText(t).width + 18; });
    var total = widths.reduce(function (a, b) { return a + b; }, 0) + Math.max(0, items.length - 1) * 6;
    var x = cx - total / 2;
    for (var i = 0; i < items.length; i++) {
      roundRectPath(ctx, x, y, widths[i], 24, 8);
      ctx.fillStyle = "rgba(255,255,255,0.04)"; ctx.fill();
      ctx.strokeStyle = "rgba(150,195,215,0.16)"; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = "#cfe0e8"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(items[i], x + widths[i] / 2, y + 13);
      x += widths[i] + 6;
    }
  }

  function render(opts) {
    var tokens = opts.tokens, metrics = opts.metrics;
    var isChem = opts.isChem, note = opts.note;
    var letterGroups = opts.letterGroups || (opts.letters ? [opts.letters] : []);
    var probe = document.createElement("canvas").getContext("2d");
    var eqSize = 22;
    function phraseWidth(size) {
      probe.font = '700 ' + size + 'px "Cambria","Georgia",serif';
      var w = 0;
      for (var g = 0; g < letterGroups.length; g++) {
        if (g) w += probe.measureText("+").width + Math.round(size * 0.32);
        for (var k = 0; k < letterGroups[g].length; k++) w += probe.measureText(letterGroups[g][k].ch).width;
      }
      return w;
    }
    var pw = phraseWidth(38);
    var leftW = Math.max(100, Math.min(240, Math.ceil(pw) + 20));
    probe.font = '400 11px "Microsoft YaHei","PingFang SC",sans-serif';
    var mw = 0;
    for (var m = 0; m < metrics.length; m++) mw += probe.measureText(metrics[m]).width + 18 + (m ? 6 : 0);
    probe.font = '400 10px "Microsoft YaHei",sans-serif';
    var noteW = probe.measureText(note).width;
    var condText = (opts.conditions || []).join(" · ");
    var condW = 0;
    if (condText) {
      probe.font = '400 9px "Microsoft YaHei",sans-serif';
      condW = probe.measureText(condText).width;
    }
    var totalEq = 0;
    for (;;) {
      probe.font = tokenFont("op", eqSize);
      var eqGlyphW = probe.measureText("=").width;
      activeEqLen = Math.max(eqGlyphW * 3, condW + 14);
      totalEq = measureTokenLines(probe, tokens, 99999, eqSize).width;
      if (totalEq > 600 && eqSize > 15) { eqSize -= 1; continue; }
      break;
    }
    var rightW = Math.max(250, Math.min(600, Math.ceil(Math.max(totalEq, mw, noteW))));
    var eqInfo = measureTokenLines(probe, tokens, rightW, eqSize);
    var lineH = Math.round(eqSize * 1.5);
    var eqTop = condText ? 96 : 80;
    var eqBottom = eqTop + (eqInfo.lines - 1) * lineH;
    var mY = eqBottom + 20;
    var noteY = mY + 24 + 8;
    var H = Math.max(178, noteY + 26);
    var W = Math.max(520, 16 + leftW + 16 + rightW + 16);
    var S = 2;
    var cv = document.createElement("canvas");
    cv.width = W * S; cv.height = H * S;
    var ctx = cv.getContext("2d");
    ctx.scale(S, S);
    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#0a1219"); bg.addColorStop(0.55, "#070c13"); bg.addColorStop(1, "#05080d");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    glow(ctx, 120, -70, 250, "rgba(61,227,168,0.16)");
    glow(ctx, W - 90, 110, 250, "rgba(119,176,255,0.13)");
    ctx.strokeStyle = "rgba(255,255,255,0.03)"; ctx.lineWidth = 1;
    for (var gx = 0; gx <= W; gx += 34) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    for (var gy = 0; gy <= H; gy += 34) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
    var iconS = 17, iconX = 16, iconY = 9;
    if (brandImg && brandImg.complete && brandImg.naturalWidth) {
      ctx.save();
      roundRectPath(ctx, iconX, iconY, iconS, iconS, 5);
      ctx.clip();
      ctx.drawImage(brandImg, iconX, iconY, iconS, iconS);
      ctx.restore();
      roundRectPath(ctx, iconX, iconY, iconS, iconS, 5);
      ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#eaf5f8"; ctx.font = '600 14px "Microsoft YaHei","PingFang SC",sans-serif';
    ctx.fillText("工业制万物", 39, 22);
    ctx.fillStyle = "#617986"; ctx.font = '400 8px "Microsoft YaHei",sans-serif';
    ctx.fillText("INDUSTRIAL EQUATION LAB", 40, 33);
    var badge = isChem ? "化工模式" : "元素模式";
    ctx.font = '600 9px "Microsoft YaHei",sans-serif';
    var bw = ctx.measureText(badge).width + 16;
    roundRectPath(ctx, W - 16 - bw, 11, bw, 20, 7);
    ctx.fillStyle = "rgba(61,227,168,0.12)"; ctx.fill();
    ctx.strokeStyle = "rgba(61,227,168,0.4)"; ctx.stroke();
    ctx.fillStyle = "#3de3a8"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(badge, W - 16 - bw / 2, 21);
    ctx.strokeStyle = "rgba(150,195,215,0.14)";
    ctx.beginPath(); ctx.moveTo(16, 46); ctx.lineTo(W - 16, 46); ctx.stroke();
    var divX = 16 + leftW + 8;
    ctx.beginPath(); ctx.moveTo(divX, 56); ctx.lineTo(divX, H - 18); ctx.stroke();
    var pSize = 36;
    var tw = phraseWidth(pSize);
    if (tw > leftW - 8) {
      pSize = Math.max(13, Math.floor(pSize * (leftW - 8) / tw));
      tw = phraseWidth(pSize);
    }
    var sx = 16 + (leftW - tw) / 2;
    var baseline = Math.round(H * 0.55);
    for (var gi = 0; gi < letterGroups.length; gi++) {
      if (gi) {
        ctx.font = '400 ' + Math.round(pSize * 0.62) + 'px "Segoe UI","Microsoft YaHei",sans-serif';
        ctx.fillStyle = "#8ba3b0";
        ctx.fillText("+", sx, baseline + 2);
        sx += ctx.measureText("+").width + Math.round(pSize * 0.32);
      }
      var group = letterGroups[gi];
      for (var li = 0; li < group.length; li++) {
        ctx.font = '700 ' + pSize + 'px "Cambria","Georgia",serif';
        ctx.fillStyle = group[li].color;
        ctx.shadowColor = group[li].color; ctx.shadowBlur = 12;
        ctx.fillText(group[li].ch, sx, baseline);
        ctx.shadowBlur = 0;
        sx += ctx.measureText(group[li].ch).width;
      }
    }
    ctx.fillStyle = "#617986"; ctx.font = '400 8px "Microsoft YaHei",sans-serif'; ctx.textAlign = "center";
    ctx.fillText("产 物", 16 + leftW / 2, baseline + Math.round(pSize * 0.5) + 10);
    var rx = divX + 8;
    var rightCx = (rx + W - 16) / 2;
    var rightW2 = W - 16 - rx;
    var eqDraw = drawTokens(ctx, tokens, rightCx, eqTop, rightW2, eqSize);
    if (condText) {
      var eqX = eqDraw && eqDraw.eqX != null ? eqDraw.eqX : rightCx;
      var eqY = eqDraw && eqDraw.eqY != null ? eqDraw.eqY : eqTop;
      ctx.textAlign = "center"; ctx.fillStyle = "#f0c977";
      ctx.font = '400 9px "Microsoft YaHei",sans-serif';
      ctx.fillText(condText, eqX, eqY - 12);
    }
    drawMetricPills(ctx, metrics, rightCx, mY);
    ctx.textAlign = "center"; ctx.fillStyle = "#8ba3b0"; ctx.font = '400 9px "Microsoft YaHei",sans-serif';
    ctx.fillText(note, rightCx, noteY);
    ctx.textAlign = "left"; ctx.fillStyle = "#617986"; ctx.font = '400 8px "Microsoft YaHei",sans-serif';
    ctx.fillText("github.com/sysGenuine/element-equations", 16, H - 8);
    ctx.textAlign = "right"; ctx.fillStyle = "#3de3a8";
    ctx.fillText("工业制万物 · 原子经济", W - 16, H - 8);
    return cv;
  }

  global.CardExporter = { render: render };
})(typeof window !== "undefined" ? window : globalThis);

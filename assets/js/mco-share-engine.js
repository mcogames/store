/*
 * MCO Universal SVG Share Engine
 * Version: 1.1.0
 * Converts Canvas-style drawing commands into native SVG elements, preserves image aspect ratios,
 * embeds the highest-resolution available source, then rasterizes at the requested output resolution.
 */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const XLINK_NS = 'http://www.w3.org/1999/xlink';
  const embeddedImageHrefs = new WeakMap();
  let idCounter = 0;

  const svgEl = (name) => document.createElementNS(SVG_NS, name);
  const safeNumber = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const escapeXml = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
  })[ch]);

  function splitColorAlpha(color) {
    const value = String(color || '#000000').trim();
    const rgba = value.match(/^rgba\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)$/i);
    if (rgba) return { color: `rgb(${rgba[1]},${rgba[2]},${rgba[3]})`, opacity: Math.max(0, Math.min(1, Number(rgba[4]))) };
    const hsla = value.match(/^#([0-9a-f]{8})$/i);
    if (hsla) return { color: `#${hsla[1].slice(0, 6)}`, opacity: parseInt(hsla[1].slice(6), 16) / 255 };
    return { color: value, opacity: 1 };
  }

  class McoSvgGradient {
    constructor(context, type, coordinates) {
      this.context = context;
      this.id = `mco-gradient-${++idCounter}`;
      this.node = svgEl(type === 'radial' ? 'radialGradient' : 'linearGradient');
      this.node.setAttribute('id', this.id);
      this.node.setAttribute('gradientUnits', 'userSpaceOnUse');
      Object.entries(coordinates).forEach(([key, value]) => this.node.setAttribute(key, String(value)));
      context.defs.appendChild(this.node);
    }
    addColorStop(offset, color) {
      const parsed = splitColorAlpha(color);
      const stop = svgEl('stop');
      stop.setAttribute('offset', String(Math.max(0, Math.min(1, safeNumber(offset)))));
      stop.setAttribute('stop-color', parsed.color);
      if (parsed.opacity < 1) stop.setAttribute('stop-opacity', String(parsed.opacity));
      this.node.appendChild(stop);
    }
    toString() { return `url(#${this.id})`; }
  }

  class McoSvgContext {
    constructor(width, height) {
      this.width = Math.max(1, Math.round(width));
      this.height = Math.max(1, Math.round(height));
      this.svg = svgEl('svg');
      this.svg.setAttribute('xmlns', SVG_NS);
      this.svg.setAttribute('xmlns:xlink', XLINK_NS);
      this.svg.setAttribute('version', '1.1');
      this.svg.setAttribute('width', String(this.width));
      this.svg.setAttribute('height', String(this.height));
      this.svg.setAttribute('viewBox', `0 0 ${this.width} ${this.height}`);
      this.svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      this.defs = svgEl('defs');
      this.svg.appendChild(this.defs);
      this.rootGroup = svgEl('g');
      this.svg.appendChild(this.rootGroup);
      this.currentGroup = this.rootGroup;
      this.groupStack = [];
      this.stateStack = [];
      this.pathData = '';
      this.hasCurrentPoint = false;
      this.measureCanvas = document.createElement('canvas');
      this.measureContext = this.measureCanvas.getContext('2d');
      this.state = {
        fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1,
        lineCap: 'butt', lineJoin: 'miter', globalAlpha: 1,
        font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic',
        shadowColor: 'rgba(0,0,0,0)', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0,
        filter: 'none', globalCompositeOperation: 'source-over', lineDash: null
      };
    }

    get canvas() { return this; }
    get fillStyle() { return this.state.fillStyle; }
    set fillStyle(value) { this.state.fillStyle = value; }
    get strokeStyle() { return this.state.strokeStyle; }
    set strokeStyle(value) { this.state.strokeStyle = value; }
    get lineWidth() { return this.state.lineWidth; }
    set lineWidth(value) { this.state.lineWidth = safeNumber(value, 1); }
    get lineCap() { return this.state.lineCap; }
    set lineCap(value) { this.state.lineCap = value; }
    get lineJoin() { return this.state.lineJoin; }
    set lineJoin(value) { this.state.lineJoin = value; }
    get globalAlpha() { return this.state.globalAlpha; }
    set globalAlpha(value) { this.state.globalAlpha = Math.max(0, Math.min(1, safeNumber(value, 1))); }
    get font() { return this.state.font; }
    set font(value) { this.state.font = String(value || '10px sans-serif'); }
    get textAlign() { return this.state.textAlign; }
    set textAlign(value) { this.state.textAlign = value || 'start'; }
    get textBaseline() { return this.state.textBaseline; }
    set textBaseline(value) { this.state.textBaseline = value || 'alphabetic'; }
    get shadowColor() { return this.state.shadowColor; }
    set shadowColor(value) { this.state.shadowColor = value || 'rgba(0,0,0,0)'; }
    get shadowBlur() { return this.state.shadowBlur; }
    set shadowBlur(value) { this.state.shadowBlur = Math.max(0, safeNumber(value)); }
    get shadowOffsetX() { return this.state.shadowOffsetX; }
    set shadowOffsetX(value) { this.state.shadowOffsetX = safeNumber(value); }
    get shadowOffsetY() { return this.state.shadowOffsetY; }
    set shadowOffsetY(value) { this.state.shadowOffsetY = safeNumber(value); }
    get filter() { return this.state.filter; }
    set filter(value) { this.state.filter = value || 'none'; }
    get globalCompositeOperation() { return this.state.globalCompositeOperation; }
    set globalCompositeOperation(value) { this.state.globalCompositeOperation = value || 'source-over'; }

    save() {
      this.stateStack.push({ ...this.state, lineDash: this.state.lineDash ? [...this.state.lineDash] : null });
      this.groupStack.push(this.currentGroup);
      const group = svgEl('g');
      this.currentGroup.appendChild(group);
      this.currentGroup = group;
    }
    restore() {
      if (this.stateStack.length) this.state = this.stateStack.pop();
      if (this.groupStack.length) this.currentGroup = this.groupStack.pop();
    }
    _nestedTransform(value) {
      const group = svgEl('g');
      group.setAttribute('transform', value);
      this.currentGroup.appendChild(group);
      this.currentGroup = group;
    }
    translate(x, y) { this._nestedTransform(`translate(${safeNumber(x)} ${safeNumber(y)})`); }
    scale(x, y = x) { this._nestedTransform(`scale(${safeNumber(x, 1)} ${safeNumber(y, 1)})`); }
    rotate(angle) { this._nestedTransform(`rotate(${safeNumber(angle) * 180 / Math.PI})`); }
    transform(a, b, c, d, e, f) { this._nestedTransform(`matrix(${[a,b,c,d,e,f].map(v => safeNumber(v)).join(' ')})`); }
    setTransform(a, b, c, d, e, f) { this._nestedTransform(`matrix(${[a,b,c,d,e,f].map(v => safeNumber(v)).join(' ')})`); }

    beginPath() { this.pathData = ''; this.hasCurrentPoint = false; }
    moveTo(x, y) { this.pathData += `${this.pathData ? ' ' : ''}M ${safeNumber(x)} ${safeNumber(y)}`; this.hasCurrentPoint = true; }
    lineTo(x, y) {
      if (!this.hasCurrentPoint) return this.moveTo(x, y);
      this.pathData += ` L ${safeNumber(x)} ${safeNumber(y)}`;
    }
    quadraticCurveTo(cpx, cpy, x, y) {
      if (!this.hasCurrentPoint) this.moveTo(cpx, cpy);
      this.pathData += ` Q ${safeNumber(cpx)} ${safeNumber(cpy)} ${safeNumber(x)} ${safeNumber(y)}`;
    }
    bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y) {
      if (!this.hasCurrentPoint) this.moveTo(cp1x, cp1y);
      this.pathData += ` C ${safeNumber(cp1x)} ${safeNumber(cp1y)} ${safeNumber(cp2x)} ${safeNumber(cp2y)} ${safeNumber(x)} ${safeNumber(y)}`;
    }
    closePath() { if (this.pathData) this.pathData += ' Z'; }
    rect(x, y, width, height) {
      this.moveTo(x, y); this.lineTo(x + width, y); this.lineTo(x + width, y + height);
      this.lineTo(x, y + height); this.closePath();
    }
    roundRect(x, y, width, height, radius = 0) {
      const r = Math.max(0, Math.min(safeNumber(radius), Math.abs(width) / 2, Math.abs(height) / 2));
      this.moveTo(x + r, y);
      this.lineTo(x + width - r, y);
      this.quadraticCurveTo(x + width, y, x + width, y + r);
      this.lineTo(x + width, y + height - r);
      this.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
      this.lineTo(x + r, y + height);
      this.quadraticCurveTo(x, y + height, x, y + height - r);
      this.lineTo(x, y + r);
      this.quadraticCurveTo(x, y, x + r, y);
      this.closePath();
    }
    arc(x, y, radius, startAngle, endAngle, counterClockwise = false) {
      const r = Math.max(0, safeNumber(radius));
      if (!r) return;
      let start = safeNumber(startAngle), end = safeNumber(endAngle);
      const full = Math.abs(end - start) >= Math.PI * 2 - 1e-6;
      const sx = x + r * Math.cos(start), sy = y + r * Math.sin(start);
      if (!this.hasCurrentPoint) this.moveTo(sx, sy); else this.lineTo(sx, sy);
      if (full) {
        const mid = start + (counterClockwise ? -Math.PI : Math.PI);
        const mx = x + r * Math.cos(mid), my = y + r * Math.sin(mid);
        const sweep = counterClockwise ? 0 : 1;
        this.pathData += ` A ${r} ${r} 0 1 ${sweep} ${mx} ${my} A ${r} ${r} 0 1 ${sweep} ${sx} ${sy}`;
      } else {
        while (end < start && !counterClockwise) end += Math.PI * 2;
        while (end > start && counterClockwise) end -= Math.PI * 2;
        const ex = x + r * Math.cos(end), ey = y + r * Math.sin(end);
        const large = Math.abs(end - start) > Math.PI ? 1 : 0;
        this.pathData += ` A ${r} ${r} 0 ${large} ${counterClockwise ? 0 : 1} ${ex} ${ey}`;
      }
    }

    createLinearGradient(x1, y1, x2, y2) {
      return new McoSvgGradient(this, 'linear', { x1, y1, x2, y2 });
    }
    createRadialGradient(x0, y0, r0, x1, y1, r1) {
      return new McoSvgGradient(this, 'radial', { cx: x1, cy: y1, r: r1, fx: x0, fy: y0, fr: r0 });
    }

    _paint(value, fallback) {
      if (value instanceof McoSvgGradient) return value.toString();
      return splitColorAlpha(value || fallback).color;
    }
    _opacity(value) {
      if (value instanceof McoSvgGradient) return this.state.globalAlpha;
      return this.state.globalAlpha * splitColorAlpha(value).opacity;
    }
    _styleAttributes(node, kind) {
      const paint = kind === 'fill' ? this.state.fillStyle : this.state.strokeStyle;
      node.setAttribute(kind, this._paint(paint, kind === 'fill' ? '#000000' : 'none'));
      const alpha = this._opacity(paint);
      if (alpha < 1) node.setAttribute(`${kind}-opacity`, String(alpha));
      if (kind === 'stroke') {
        node.setAttribute('stroke-width', String(this.state.lineWidth));
        node.setAttribute('stroke-linecap', this.state.lineCap);
        node.setAttribute('stroke-linejoin', this.state.lineJoin);
        if (this.state.lineDash?.length) node.setAttribute('stroke-dasharray', this.state.lineDash.join(' '));
      }
      this._applyEffects(node);
    }
    _applyEffects(node) {
      const filters = [];
      if (this.state.filter && this.state.filter !== 'none') filters.push(this.state.filter);
      if (this.state.shadowBlur > 0 && this.state.shadowColor && !/rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)/i.test(this.state.shadowColor)) {
        const color = String(this.state.shadowColor);
        filters.push(`drop-shadow(${this.state.shadowOffsetX}px ${this.state.shadowOffsetY}px ${this.state.shadowBlur}px ${color})`);
      }
      if (filters.length) node.setAttribute('style', `filter:${filters.join(' ')};`);
      if (this.state.globalCompositeOperation && this.state.globalCompositeOperation !== 'source-over') {
        const style = node.getAttribute('style') || '';
        node.setAttribute('style', `${style}mix-blend-mode:${this.state.globalCompositeOperation};`);
      }
    }
    _addPath(kind) {
      if (!this.pathData) return;
      const path = svgEl('path');
      path.setAttribute('d', this.pathData);
      if (kind === 'fill') {
        this._styleAttributes(path, 'fill');
        path.setAttribute('stroke', 'none');
      } else {
        path.setAttribute('fill', 'none');
        this._styleAttributes(path, 'stroke');
      }
      this.currentGroup.appendChild(path);
    }
    fill() { this._addPath('fill'); }
    stroke() { this._addPath('stroke'); }
    fillRect(x, y, width, height) {
      const rect = svgEl('rect');
      rect.setAttribute('x', String(x)); rect.setAttribute('y', String(y));
      rect.setAttribute('width', String(width)); rect.setAttribute('height', String(height));
      this._styleAttributes(rect, 'fill'); rect.setAttribute('stroke', 'none');
      this.currentGroup.appendChild(rect);
    }
    strokeRect(x, y, width, height) {
      const rect = svgEl('rect');
      rect.setAttribute('x', String(x)); rect.setAttribute('y', String(y));
      rect.setAttribute('width', String(width)); rect.setAttribute('height', String(height));
      rect.setAttribute('fill', 'none'); this._styleAttributes(rect, 'stroke');
      this.currentGroup.appendChild(rect);
    }
    clearRect(x, y, width, height) {
      const rect = svgEl('rect');
      rect.setAttribute('x', String(x)); rect.setAttribute('y', String(y));
      rect.setAttribute('width', String(width)); rect.setAttribute('height', String(height));
      rect.setAttribute('fill', '#ffffff'); this.currentGroup.appendChild(rect);
    }
    clip() {
      if (!this.pathData) return;
      const id = `mco-clip-${++idCounter}`;
      const clipPath = svgEl('clipPath');
      clipPath.setAttribute('id', id);
      clipPath.setAttribute('clipPathUnits', 'userSpaceOnUse');
      const path = svgEl('path'); path.setAttribute('d', this.pathData);
      path.setAttribute('clip-rule', 'nonzero'); clipPath.appendChild(path);
      this.defs.appendChild(clipPath);
      const group = svgEl('g'); group.setAttribute('clip-path', `url(#${id})`);
      this.currentGroup.appendChild(group); this.currentGroup = group;
    }

    _fontParts() {
      const raw = this.state.font || '10px sans-serif';
      const match = raw.match(/^(?:(italic|oblique|normal)\s+)?(?:(\d{3}|bold|bolder|lighter)\s+)?([\d.]+)px\s+(.+)$/i);
      if (!match) return { style: 'normal', weight: 'normal', size: 10, family: 'Arial, sans-serif' };
      return { style: match[1] || 'normal', weight: match[2] || 'normal', size: Number(match[3]) || 10, family: match[4] || 'Arial, sans-serif' };
    }
    measureText(text) {
      if (!this.measureContext) return { width: String(text ?? '').length * 8 };
      this.measureContext.font = this.state.font;
      return this.measureContext.measureText(String(text ?? ''));
    }
    _dominantBaseline() {
      return ({ alphabetic: 'alphabetic', top: 'text-before-edge', hanging: 'hanging', middle: 'central', bottom: 'text-after-edge' })[this.state.textBaseline] || 'alphabetic';
    }
    _textAnchor() {
      return ({ left: 'start', start: 'start', center: 'middle', right: 'end', end: 'end' })[this.state.textAlign] || 'start';
    }
    _addText(text, x, y, maxWidth, kind) {
      const font = this._fontParts();
      const node = svgEl('text');
      node.setAttribute('x', String(x)); node.setAttribute('y', String(y));
      node.setAttribute('font-family', font.family);
      node.setAttribute('font-size', String(font.size));
      node.setAttribute('font-weight', String(font.weight));
      node.setAttribute('font-style', font.style);
      node.setAttribute('text-anchor', this._textAnchor());
      node.setAttribute('dominant-baseline', this._dominantBaseline());
      if (kind === 'fill') {
        this._styleAttributes(node, 'fill'); node.setAttribute('stroke', 'none');
      } else {
        node.setAttribute('fill', 'none'); this._styleAttributes(node, 'stroke');
      }
      const width = Number(maxWidth);
      if (Number.isFinite(width) && width > 0) {
        const measured = this.measureText(text).width;
        if (measured > width) {
          node.setAttribute('textLength', String(width));
          node.setAttribute('lengthAdjust', 'spacingAndGlyphs');
        }
      }
      node.textContent = String(text ?? '');
      this.currentGroup.appendChild(node);
    }
    fillText(text, x, y, maxWidth) { this._addText(text, x, y, maxWidth, 'fill'); }
    strokeText(text, x, y, maxWidth) { this._addText(text, x, y, maxWidth, 'stroke'); }

    _imageHref(image) {
      if (!image) throw new Error('Imagem ausente no SVG share engine.');
      if (typeof image === 'string') return image;
      if (embeddedImageHrefs.has(image)) return embeddedImageHrefs.get(image);
      if (typeof image.toDataURL === 'function') {
        try { return image.toDataURL('image/png'); } catch (_) {}
      }
      const raw = image.currentSrc || image.src || image.getAttribute?.('src') || '';
      if (!raw) throw new Error('Não foi possível identificar a origem de uma imagem da arte.');
      try { return new URL(raw, global.location.href).href; } catch (_) { return raw; }
    }
    _drawImageWithFit(image, fit, args) {
      const href = this._imageHref(image);
      const iw = image.naturalWidth || image.videoWidth || image.width || 1;
      const ih = image.naturalHeight || image.videoHeight || image.height || 1;
      let dx, dy, dw, dh, sx = 0, sy = 0, sw = iw, sh = ih;
      if (args.length === 2) { [dx, dy] = args; dw = iw; dh = ih; }
      else if (args.length === 4) { [dx, dy, dw, dh] = args; }
      else if (args.length === 8) { [sx, sy, sw, sh, dx, dy, dw, dh] = args; }
      else throw new Error(`drawImage recebeu ${args.length + 1} argumentos; esperado 3, 5 ou 9.`);

      const opacity = this.state.globalAlpha;
      const effects = [];
      if (this.state.filter && this.state.filter !== 'none') effects.push(this.state.filter);
      if (this.state.shadowBlur > 0) effects.push(`drop-shadow(${this.state.shadowOffsetX}px ${this.state.shadowOffsetY}px ${this.state.shadowBlur}px ${this.state.shadowColor})`);
      const style = effects.length ? `filter:${effects.join(' ')};` : '';
      const preserve = fit === 'stretch' ? 'none' : fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet';

      if (args.length === 8) {
        // Mantém a região de origem solicitada e, se as proporções divergirem,
        // recorta proporcionalmente em vez de deformar a imagem.
        const nested = svgEl('svg');
        nested.setAttribute('x', String(dx)); nested.setAttribute('y', String(dy));
        nested.setAttribute('width', String(dw)); nested.setAttribute('height', String(dh));
        nested.setAttribute('viewBox', `${sx} ${sy} ${sw} ${sh}`);
        nested.setAttribute('preserveAspectRatio', preserve);
        nested.setAttribute('overflow', 'hidden');
        if (opacity < 1) nested.setAttribute('opacity', String(opacity));
        if (style) nested.setAttribute('style', style);
        const img = svgEl('image');
        img.setAttribute('x', '0'); img.setAttribute('y', '0');
        img.setAttribute('width', String(iw)); img.setAttribute('height', String(ih));
        img.setAttribute('preserveAspectRatio', fit === 'stretch' ? 'none' : 'xMidYMid meet');
        img.setAttribute('href', href); img.setAttributeNS(XLINK_NS, 'xlink:href', href);
        nested.appendChild(img); this.currentGroup.appendChild(nested);
      } else {
        const img = svgEl('image');
        img.setAttribute('x', String(dx)); img.setAttribute('y', String(dy));
        img.setAttribute('width', String(dw)); img.setAttribute('height', String(dh));
        img.setAttribute('preserveAspectRatio', preserve);
        img.setAttribute('href', href); img.setAttributeNS(XLINK_NS, 'xlink:href', href);
        if (opacity < 1) img.setAttribute('opacity', String(opacity));
        if (style) img.setAttribute('style', style);
        this.currentGroup.appendChild(img);
      }
    }
    // Comportamento padrão: mostra a imagem inteira sem alterar sua proporção.
    drawImage(image, ...args) { return this._drawImageWithFit(image, 'contain', args); }
    // Use somente para texturas/faixas cujo desenho exige preencher toda a caixa.
    drawImageStretch(image, ...args) { return this._drawImageWithFit(image, 'stretch', args); }
    // Preenche toda a caixa preservando proporção, recortando apenas o excedente.
    drawImageCover(image, ...args) { return this._drawImageWithFit(image, 'cover', args); }
    setLineDash(values) { this.state.lineDash = Array.isArray(values) ? [...values] : null; }
    getSvg() { return this.svg; }
    serialize() {
      const serialized = new XMLSerializer().serializeToString(this.svg);
      return serialized.startsWith('<?xml') ? serialized : `<?xml version="1.0" encoding="UTF-8"?>\n${serialized}`;
    }
  }

  async function blobToDataUrl(blob) {
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Falha ao converter imagem para data URL.'));
      reader.readAsDataURL(blob);
    });
  }

  async function embedImages(images, resolver) {
    const list = [...new Set((images || []).filter(Boolean))];
    await Promise.all(list.map(async (image) => {
      if (typeof image === 'string') return;
      if (embeddedImageHrefs.has(image)) return;
      const raw = image.currentSrc || image.src || image.getAttribute?.('src') || '';
      if (!raw) return;
      if (/^data:/i.test(raw)) { embeddedImageHrefs.set(image, raw); return; }
      if (typeof image.toDataURL === 'function') {
        try { embeddedImageHrefs.set(image, image.toDataURL('image/png')); return; } catch (_) {}
      }
      let absolute = raw;
      try { absolute = new URL(raw, global.location.href).href; } catch (_) {}
      try {
        const response = await fetch(absolute, { mode: 'cors', credentials: new URL(absolute).origin === global.location.origin ? 'same-origin' : 'omit', cache: 'force-cache' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const blob = await response.blob();
        if (!blob.type.startsWith('image/')) throw new Error('Resposta não é uma imagem.');
        embeddedImageHrefs.set(image, await blobToDataUrl(blob));
        return;
      } catch (_) {}
      if (typeof resolver === 'function') {
        try {
          const safe = await resolver(absolute);
          if (safe && /^data:/i.test(String(safe))) { embeddedImageHrefs.set(image, String(safe)); return; }
        } catch (_) {}
      }
      // Same-origin URL remains safe when fetched as an image from the SVG blob.
      try {
        const url = new URL(absolute);
        if (url.origin === global.location.origin) { embeddedImageHrefs.set(image, absolute); return; }
      } catch (_) {}
      throw new Error('Uma imagem externa não pôde ser incorporada à arte vetorial. Verifique o acesso/CORS da capa ou do banner.');
    }));
    return list.length;
  }

  async function renderToCanvas(svgSource, width = 2160, height = 2160) {
    const outputWidth = Math.max(1, Math.round(width));
    const outputHeight = Math.max(1, Math.round(height));
    if (document.fonts?.ready) {
      try { await document.fonts.ready; } catch (_) {}
    }
    const blob = new Blob([svgSource], { type: 'image/svg+xml;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.decoding = 'async';
      image.src = objectUrl;
      if (typeof image.decode === 'function') await image.decode();
      else await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; });
      const canvas = document.createElement('canvas');
      canvas.width = outputWidth; canvas.height = outputHeight;
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('Não foi possível criar o PNG da arte vetorial.');
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.fillStyle = '#05070d';
      context.fillRect(0, 0, outputWidth, outputHeight);
      context.drawImage(image, 0, 0, outputWidth, outputHeight);
      canvas.__mcoSvgSource = svgSource;
      canvas.__mcoExport = { format: 'svg-to-png', width: outputWidth, height: outputHeight, engine: 'MCO Universal SVG Share Engine 1.1.0' };
      return canvas;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  function scalePosterMeta(meta, factor) {
    if (!meta || !Number.isFinite(factor) || factor === 1) return meta;
    const boxKeys = new Set(['cover','platformBadge','categoryBadge','comboBadge','blackFridayTagBox','statusBadge','header','title','oldPrice','priceCard','summary','countdownBadge','footer','cta','price','options']);
    const scaleBox = (box) => {
      if (!box || typeof box !== 'object') return box;
      const result = { ...box };
      ['x','y','w','h','r'].forEach(key => { if (Number.isFinite(Number(result[key]))) result[key] = Number(result[key]) * factor; });
      return result;
    };
    const out = { ...meta };
    boxKeys.forEach(key => { if (out[key]) out[key] = Array.isArray(out[key]) ? out[key].map(scaleBox) : scaleBox(out[key]); });
    if (Array.isArray(out.optionCards)) out.optionCards = out.optionCards.map(scaleBox);
    out.coordinateScale = factor;
    return out;
  }

  function createSurface(width, height) {
    const context = new McoSvgContext(width, height);
    return {
      width: context.width,
      height: context.height,
      ctx: context,
      getSvg: () => context.getSvg(),
      serialize: () => context.serialize(),
      renderToCanvas: (outputWidth = 2160, outputHeight = 2160) => renderToCanvas(context.serialize(), outputWidth, outputHeight)
    };
  }

  const api = {
    version: '1.1.0',
    output: { width: 2160, height: 2160, mimeType: 'image/png' },
    createSurface,
    waitForFonts: () => document.fonts?.ready || Promise.resolve(),
    embedImages,
    renderToCanvas,
    scalePosterMeta,
    getSvgSource: (canvas) => canvas?.__mcoSvgSource || null,
    downloadSVG(canvas, filename = 'mco-share.svg') {
      const source = canvas?.__mcoSvgSource;
      if (!source) throw new Error('Esta arte ainda não possui SVG associado.');
      const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url; link.download = filename; link.style.display = 'none';
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
  };

  global.MCOShareEngine = api;
})(window);

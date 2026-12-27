'use strict';

/**
 * Renderizado de capas de mundo: polvo marino, fondos con paralaje y máscara de iluminación (optimizado 0.5x + Zero-GC).
 */

import { clamp, lerp } from './utils.js';

let _fxSpritesReady = false;
let _coneClearSprite = null;
let _coneGlowSprite = null;
let _coneCoreSprite = null;
let _coneRaySprite = null;
let _radialCutSprite = null;
let _radialFlareSprite = null;

let _lightMaskCanvas = null;
let _lightMaskCtx = null;
let _beamMaskCanvas = null;
let _beamMaskCtx = null;
let _maskBufW = 0;
let _maskBufH = 0;

// Buffer plano reutilizable para sombras proyectadas sin asignaciones por frame (máx 64 oclusores x 12 floats)
const MAX_SHADOW_OCCLUDERS = 64;
const _shadowData = new Float32Array(MAX_SHADOW_OCCLUDERS * 12);
let _shadowCount = 0;

function asegurarBuffersLuz(bufW, bufH) {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return false;
    if (!_lightMaskCanvas) {
        const a = crearFxCanvas(bufW, bufH);
        const b = crearFxCanvas(bufW, bufH);
        if (!a || !b) return false;
        _lightMaskCanvas = a.canvas;
        _lightMaskCtx = a.ctx;
        _beamMaskCanvas = b.canvas;
        _beamMaskCtx = b.ctx;
        _maskBufW = bufW;
        _maskBufH = bufH;
    } else if (_maskBufW !== bufW || _maskBufH !== bufH) {
        _lightMaskCanvas.width = bufW;
        _lightMaskCanvas.height = bufH;
        _beamMaskCanvas.width = bufW;
        _beamMaskCanvas.height = bufH;
        _maskBufW = bufW;
        _maskBufH = bufH;
    }
    return true;
}

function crearFxCanvas(w, h) {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
    const c = document.createElement('canvas');
    if (!c || typeof c.getContext !== 'function') return null;
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g || typeof g.fillRect !== 'function') return null;
    return { canvas: c, ctx: g };
}

function crearConoVolumetrico(w, h, stops, verticalSpan = 1.0, startHalfPx = 0) {
    const aux = crearFxCanvas(w, h);
    if (!aux) return null;
    const { canvas, ctx: gCtx } = aux;
    const cy = h * 0.5;
    const halfSpan = cy * verticalSpan;
    const maxEdge = Math.max(halfSpan, startHalfPx, 1);

    if (typeof gCtx.createRadialGradient === 'function') {
        const g = gCtx.createRadialGradient(0, cy, 0, 0, cy, w);
        for (let i = 0; i < stops.length; i++) {
            g.addColorStop(stops[i][0], stops[i][1]);
        }
        gCtx.fillStyle = g;
    } else {
        gCtx.fillStyle = stops[0][1];
    }

    gCtx.beginPath();
    gCtx.moveTo(0, cy - startHalfPx);
    gCtx.lineTo(w, cy - halfSpan);
    gCtx.lineTo(w, cy + halfSpan);
    if (startHalfPx > 0) gCtx.lineTo(0, cy + startHalfPx);
    gCtx.closePath();
    gCtx.fill();

    // Suavizar los bordes superior e inferior del cono para evitar líneas duras
    if (typeof gCtx.createLinearGradient === 'function') {
        gCtx.save();
        gCtx.globalCompositeOperation = 'destination-in';
        const vg = gCtx.createLinearGradient(0, cy - maxEdge, 0, cy + maxEdge);
        vg.addColorStop(0.00, 'rgba(255,255,255,0)');
        vg.addColorStop(0.20, 'rgba(255,255,255,0.68)');
        vg.addColorStop(0.50, 'rgba(255,255,255,1)');
        vg.addColorStop(0.80, 'rgba(255,255,255,0.68)');
        vg.addColorStop(1.00, 'rgba(255,255,255,0)');
        gCtx.fillStyle = vg;
        gCtx.fillRect(0, 0, w, h);
        gCtx.restore();
    }
    return canvas;
}

function asegurarSpritesLuz() {
    if (_fxSpritesReady) return;
    _fxSpritesReady = true;

    _coneClearSprite = crearConoVolumetrico(256, 128, [
        [0.00, 'rgba(255,255,255,1.0)'],
        [0.45, 'rgba(255,255,255,0.62)'],
        [0.80, 'rgba(255,255,255,0.18)'],
        [1.00, 'rgba(255,255,255,0.0)']
    ], 1.0);

    _coneGlowSprite = crearConoVolumetrico(256, 128, [
        [0.00, 'rgba(180,225,255,0.22)'],
        [0.45, 'rgba(180,225,255,0.10)'],
        [0.82, 'rgba(180,225,255,0.03)'],
        [1.00, 'rgba(180,225,255,0.0)']
    ], 1.0);

    _coneCoreSprite = crearConoVolumetrico(256, 128, [
        [0.00, 'rgba(255,250,218,0.18)'],
        [0.35, 'rgba(218,244,255,0.075)'],
        [0.75, 'rgba(195,235,255,0.015)'],
        [1.00, 'rgba(195,235,255,0.0)']
    ], 0.56);

    _coneRaySprite = crearConoVolumetrico(256, 20, [
        [0.00, 'rgba(215,240,255,0.14)'],
        [0.40, 'rgba(200,234,255,0.085)'],
        [0.78, 'rgba(185,228,255,0.028)'],
        [1.00, 'rgba(185,228,255,0.0)']
    ], 0.52, 1.5);

    const cutAux = crearFxCanvas(128, 128);
    if (cutAux) {
        const { canvas, ctx: cCtx } = cutAux;
        if (typeof cCtx.createRadialGradient === 'function') {
            const g = cCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            cCtx.fillStyle = g;
        } else {
            cCtx.fillStyle = 'rgba(255,255,255,0.8)';
        }
        cCtx.fillRect(0, 0, 128, 128);
        _radialCutSprite = canvas;
    }

    const flareAux = crearFxCanvas(64, 64);
    if (flareAux) {
        const { canvas, ctx: fCtx } = flareAux;
        if (typeof fCtx.createRadialGradient === 'function') {
            const g = fCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
            g.addColorStop(0, 'rgba(255, 255, 230, 0.42)');
            g.addColorStop(0.35, 'rgba(255, 255, 230, 0.12)');
            g.addColorStop(1, 'rgba(255, 255, 230, 0)');
            fCtx.fillStyle = g;
        } else {
            fCtx.fillStyle = 'rgba(255,255,230,0.25)';
        }
        fCtx.fillRect(0, 0, 64, 64);
        _radialFlareSprite = canvas;
    }
}

export function warmupWorldRenderer() {
    asegurarSpritesLuz();
}

export function iniciarPolvoMarino(particulasPolvoMarino, W, H) {
    if (!Array.isArray(particulasPolvoMarino)) return;
    particulasPolvoMarino.length = 0;
    for (let i = 0; i < 150; i++) {
        particulasPolvoMarino.push({
            x: Math.random() * W,
            y: Math.random() * H,
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() * 20) + 5,
            r: Math.random() * 2 + 1,
            alpha: Math.random() * 0.4 + 0.1
        });
    }
}

export function actualizarPolvoMarino(particulasPolvoMarino, W, H, dt, velocidadActual = 120) {
    if (!Array.isArray(particulasPolvoMarino)) return;
    for (let i = 0; i < particulasPolvoMarino.length; i++) {
        const p = particulasPolvoMarino[i];
        p.x += (p.vx - velocidadActual * 0.5) * dt;
        p.y += p.vy * dt;

        if (p.x < 0) p.x = W;
        if (p.x > W) p.x = 0;
        if (p.y < 0) p.y = H;
        if (p.y > H) p.y = 0;
    }
}

export function dibujarPolvoMarino() {
    // La lógica de renderizado está integrada en dibujarMascaraLuz para efecto volumétrico.
}

function dibujarCapaParallax(bgCtx, img, imgW, imgH, offsetX, offsetY, isLevel5, W, H) {
    bgCtx.imageSmoothingEnabled = false;
    const ratio = imgW / imgH;
    const alturaDibujo = Math.ceil(H);
    const anchoDibujo = Math.ceil(alturaDibujo * ratio);

    let subOffset = offsetX % anchoDibujo;
    if (subOffset < 0) subOffset += anchoDibujo;
    const startX = -Math.floor(subOffset);

    if (!isLevel5) {
        for (let x = startX; x < W; x += anchoDibujo) {
            bgCtx.drawImage(img, x, Math.floor(H - alturaDibujo), anchoDibujo, alturaDibujo);
        }
        return;
    }

    const tileH = alturaDibujo;
    const baseWorldIndex = Math.floor(offsetY / tileH);
    const subY = offsetY % tileH;

    for (let x = startX; x < W; x += anchoDibujo) {
        for (let i = -1; i <= 2; i++) {
            const tileWorldIndex = baseWorldIndex - i;
            const isNormal = Math.abs(tileWorldIndex % 2) === 0;
            const tileY = Math.floor(H - tileH) + subY - (i * tileH);

            bgCtx.save();
            if (!isNormal) {
                bgCtx.translate(0, tileY + tileH);
                bgCtx.scale(1, -1);
                bgCtx.drawImage(img, x, 0, anchoDibujo, tileH);
            } else {
                bgCtx.drawImage(img, x, tileY, anchoDibujo, tileH);
            }
            bgCtx.restore();
        }
    }
}

export function dibujarFondoParallax(ctxData) {
    const {
        estadoJuego,
        bgCtx,
        W,
        H,
        bgImg,
        bgListo,
        bgAncho,
        bgAlto,
        fgImg,
        fgListo,
        fgAncho,
        fgAlto,
        bgOffset,
        fgOffset,
        bgOffsetY,
        fgOffsetY
    } = ctxData;

    if (!estadoJuego || !bgCtx) return;

    const factor = estadoJuego.dayNightFactor || 0;
    const r = Math.round(26 + (6 - 26) * factor);
    const g = Math.round(75 + (19 - 75) * factor);
    const b = Math.round(110 + (31 - 110) * factor);

    bgCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    bgCtx.fillRect(0, 0, W, H);

    const isLevel5 = estadoJuego.nivel === 5;

    if (bgListo && bgAncho > 0) {
        dibujarCapaParallax(bgCtx, bgImg, bgAncho, bgAlto, bgOffset, bgOffsetY, isLevel5, W, H);
    }
    if (fgListo && fgAncho > 0) {
        dibujarCapaParallax(bgCtx, fgImg, fgAncho, fgAlto, fgOffset, fgOffsetY, isLevel5, W, H);
    }
}

function registrarOclusorSombra(sx, sy, er, ax, ay, ux, uy, vx, vy, L, tanTheta) {
    if (_shadowCount >= MAX_SHADOW_OCCLUDERS) return;
    const dx = sx - ax;
    const dy = sy - ay;
    const dot = dx * ux + dy * uy;
    const perpBeam = Math.abs(dx * vx + dy * vy);
    const sr = clamp(er * 0.42, 7, 54);
    if (dot <= 18 || dot > L * 0.92) return;
    if (perpBeam > dot * tanTheta + sr * 0.95) return;

    const dist = Math.hypot(dx, dy);
    if (dist <= sr + 6) return;
    const rux = dx / dist;
    const ruy = dy / dist;
    const pxN = -ruy;
    const pyN = rux;

    // Empieza ligeramente detrás de la criatura para no oscurecer su silueta
    const cx = sx + rux * (sr * 0.55);
    const cy = sy + ruy * (sr * 0.55);
    const e1x = cx + pxN * (sr * 0.88);
    const e1y = cy + pyN * (sr * 0.88);
    const e2x = cx - pxN * (sr * 0.88);
    const e2y = cy - pyN * (sr * 0.88);

    const farLen = L * 1.05;
    const p1dx = e1x - ax, p1dy = e1y - ay;
    const p1d = Math.hypot(p1dx, p1dy) || 1;
    const p2dx = e2x - ax, p2dy = e2y - ay;
    const p2d = Math.hypot(p2dx, p2dy) || 1;

    const penSr = sr * 1.55;
    const pe1x = cx + pxN * penSr, pe1y = cy + pyN * penSr;
    const pe2x = cx - pxN * penSr, pe2y = cy - pyN * penSr;
    const pp1dx = pe1x - ax, pp1dy = pe1y - ay;
    const pp1d = Math.hypot(pp1dx, pp1dy) || 1;
    const pp2dx = pe2x - ax, pp2dy = pe2y - ay;
    const pp2d = Math.hypot(pp2dx, pp2dy) || 1;

    const base = _shadowCount * 12;
    _shadowData[base + 0] = e1x;
    _shadowData[base + 1] = e1y;
    _shadowData[base + 2] = ax + (p1dx / p1d) * farLen;
    _shadowData[base + 3] = ay + (p1dy / p1d) * farLen;
    _shadowData[base + 4] = ax + (p2dx / p2d) * farLen;
    _shadowData[base + 5] = ay + (p2dy / p2d) * farLen;
    _shadowData[base + 6] = e2x;
    _shadowData[base + 7] = e2y;
    _shadowData[base + 8] = ax + (pp1dx / pp1d) * farLen;
    _shadowData[base + 9] = ay + (pp1dy / pp1d) * farLen;
    _shadowData[base + 10] = ax + (pp2dx / pp2d) * farLen;
    _shadowData[base + 11] = ay + (pp2dy / pp2d) * farLen;
    _shadowCount++;
}

function pintarSombrasConDesvanecido(targetCtx, ax, ay, endx, endy) {
    if (_shadowCount <= 0) return;
    targetCtx.save();

    // Penumbra suave que se disuelve en el agua antes de llegar al borde del cono
    if (typeof targetCtx.createLinearGradient === 'function') {
        const pg = targetCtx.createLinearGradient(ax, ay, endx, endy);
        pg.addColorStop(0.00, 'rgba(0,0,0,0.40)');
        pg.addColorStop(0.60, 'rgba(0,0,0,0.22)');
        pg.addColorStop(0.95, 'rgba(0,0,0,0.0)');
        targetCtx.fillStyle = pg;
    } else {
        targetCtx.fillStyle = 'rgba(0,0,0,0.35)';
    }
    targetCtx.beginPath();
    for (let i = 0; i < _shadowCount; i++) {
        const b = i * 12;
        targetCtx.moveTo(_shadowData[b + 0], _shadowData[b + 1]);
        targetCtx.lineTo(_shadowData[b + 8], _shadowData[b + 9]);
        targetCtx.lineTo(_shadowData[b + 10], _shadowData[b + 11]);
        targetCtx.lineTo(_shadowData[b + 6], _shadowData[b + 7]);
        targetCtx.closePath();
    }
    targetCtx.fill();

    // Núcleo de sombra proporcional que también se difumina al alejarse
    if (typeof targetCtx.createLinearGradient === 'function') {
        const ug = targetCtx.createLinearGradient(ax, ay, endx, endy);
        ug.addColorStop(0.00, 'rgba(0,0,0,0.75)');
        ug.addColorStop(0.55, 'rgba(0,0,0,0.42)');
        ug.addColorStop(0.95, 'rgba(0,0,0,0.0)');
        targetCtx.fillStyle = ug;
    } else {
        targetCtx.fillStyle = 'rgba(0,0,0,0.65)';
    }
    targetCtx.beginPath();
    for (let i = 0; i < _shadowCount; i++) {
        const b = i * 12;
        targetCtx.moveTo(_shadowData[b + 0], _shadowData[b + 1]);
        targetCtx.lineTo(_shadowData[b + 2], _shadowData[b + 3]);
        targetCtx.lineTo(_shadowData[b + 4], _shadowData[b + 5]);
        targetCtx.lineTo(_shadowData[b + 6], _shadowData[b + 7]);
        targetCtx.closePath();
    }
    targetCtx.fill();
    targetCtx.restore();
}

function dibujarMotasEnCono(targetCtx, particulasPolvoMarino, ax, ay, ux, uy, vx, vy, L, tanTheta) {
    if (!Array.isArray(particulasPolvoMarino) || particulasPolvoMarino.length === 0) return;
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'lighter';
    targetCtx.fillStyle = '#ddf2ff';
    for (let i = 0; i < particulasPolvoMarino.length; i++) {
        const p = particulasPolvoMarino[i];
        const dx = p.x - ax;
        const dy = p.y - ay;
        const dot = dx * ux + dy * uy;
        if (dot <= 0 || dot > L) continue;
        const perp = Math.abs(dx * vx + dy * vy);
        const coneHalfAtDot = dot * tanTheta;
        if (perp > coneHalfAtDot) continue;
        const edgeFade = 1 - clamp((perp / (coneHalfAtDot || 1)) - 0.55, 0, 0.45) / 0.45;
        const distFade = 1 - (dot / L);
        targetCtx.globalAlpha = (p.opacidad || p.alpha || 0.3) * 0.9 * edgeFade * distFade;
        targetCtx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    targetCtx.restore();
}

function dibujarRecorteCono(targetCtx, ax, ay, ang, L, half, flicker, powerDrawAlpha, mode) {
    targetCtx.save();
    targetCtx.translate(ax, ay);
    targetCtx.rotate(ang);
    targetCtx.globalCompositeOperation = mode;
    targetCtx.globalAlpha = powerDrawAlpha;
    if (_coneClearSprite) targetCtx.drawImage(_coneClearSprite, 0, -half, L, half * 2);
    const cutR = 54 * flicker;
    if (_radialCutSprite) targetCtx.drawImage(_radialCutSprite, -cutR, -cutR, cutR * 2, cutR * 2);
    targetCtx.restore();
}

function dibujarHazVolumetrico(targetCtx, ax, ay, ang, ux, uy, vx, vy, L, theta, half, flicker, time, powerDrawAlpha, particulasPolvoMarino, tanTheta) {
    targetCtx.save();
    targetCtx.translate(ax, ay);
    targetCtx.rotate(ang);
    targetCtx.globalCompositeOperation = 'lighter';
    targetCtx.globalAlpha = powerDrawAlpha;

    if (_coneGlowSprite) targetCtx.drawImage(_coneGlowSprite, 0, -half, L, half * 2);
    if (_coneCoreSprite) targetCtx.drawImage(_coneCoreSprite, 0, -half * 0.62, L * 0.88, half * 1.24);

    // Rayos horizontales oscilantes dentro del cono, difuminados en bordes y punta
    if (_coneRaySprite) {
        const raySpread = theta * 1.66;
        const halfSpread = raySpread * 0.5;
        const rayLen = L * 0.94;
        let prevRayAng = 0;
        for (let i = 0; i < 5; i++) {
            const rayAng = (Math.sin(time * 0.5 + i * 2) * 0.5 + 0.5) * raySpread - halfSpread;
            targetCtx.rotate(rayAng - prevRayAng);
            prevRayAng = rayAng;
            targetCtx.drawImage(_coneRaySprite, 0, -5, rayLen, 10);
        }
    }

    const flareRadius = 26 * flicker;
    if (_radialFlareSprite) targetCtx.drawImage(_radialFlareSprite, -flareRadius, -flareRadius, flareRadius * 2, flareRadius * 2);
    targetCtx.restore();

    dibujarMotasEnCono(targetCtx, particulasPolvoMarino, ax, ay, ux, uy, vx, vy, L, tanTheta);
}

export function dibujarMascaraLuz(ctxData) {
    const {
        estadoJuego,
        fx,
        jugador,
        animales,
        escombros,
        W,
        H,
        spriteAlto,
        robotEscala,
        particulasPolvoMarino,
        fxScale = 0.5
    } = ctxData;

    if (!estadoJuego || !fx) return;
    fx.clearRect(0, 0, W, H);

    const CYCLE_DURATION = 180;
    const cyclePhase = (estadoJuego.tiempoTranscurrido % CYCLE_DURATION) / CYCLE_DURATION * Math.PI * 2;
    const cycleFactor = (Math.sin(cyclePhase - Math.PI / 2) + 1) / 2;

    const MAX_DARKNESS = 0.72;
    const oscuridadObjetivo = estadoJuego.darknessOverride !== undefined
        ? estadoJuego.darknessOverride
        : cycleFactor;

    const alpha = lerp(0.14, MAX_DARKNESS, clamp(oscuridadObjetivo, 0, 1));
    estadoJuego.dayNightFactor = cycleFactor;

    if (alpha <= 0.001) return;

    asegurarSpritesLuz();

    fx.save();
    if (fxScale !== 1) fx.scale(fxScale, fxScale);

    fx.globalCompositeOperation = 'source-over';
    fx.fillStyle = '#000814';
    fx.globalAlpha = alpha;
    fx.fillRect(0, 0, W, H);
    fx.globalAlpha = 1;

    if (estadoJuego.luzVisible && jugador && estadoJuego.enEjecucion) {
        const isLevel5 = estadoJuego.nivel === 5;
        const camX = (estadoJuego.levelFlags && estadoJuego.levelFlags.scrollBackground !== false) ? Math.round(estadoJuego.cameraX || 0) : 0;
        const camY = (estadoJuego.levelFlags && estadoJuego.levelFlags.scrollBackground !== false) ? Math.round(estadoJuego.cameraY || 0) : 0;
        const px = jugador.x - camX;
        const py = jugador.y - camY;

        const anguloBase = isLevel5 ? -Math.PI / 2 : (jugador.direccion === -1 ? Math.PI : 0);
        const ang = anguloBase + (isLevel5 ? jugador.inclinacion : jugador.inclinacion * jugador.direccion);

        const ux = Math.cos(ang), uy = Math.sin(ang);
        const vx = -Math.sin(ang), vy = Math.cos(ang);
        const ax = Math.round(px + ux * (spriteAlto * robotEscala * 0.5 - 11));
        const ay = Math.round(py + uy * (spriteAlto * robotEscala * 0.5 - 11));

        const time = estadoJuego.tiempoTranscurrido;
        const flicker = 1.0 + Math.sin(time * 20) * 0.02;

        let powerDrawAlpha = 1.0;
        if (estadoJuego.laserActivo || estadoJuego.shieldActivo) {
            powerDrawAlpha = 0.75 + Math.sin(time * 70) * 0.25;
        }

        const L = (isLevel5 ? Math.min(H * 0.68, 590) : Math.min(W * 0.68, 590)) * flicker;
        const theta = (Math.PI / 9) * (1.0 + Math.sin(time * 2) * 0.04);
        const tanTheta = Math.tan(theta);
        const half = tanTheta * L;
        const endx = ax + ux * L, endy = ay + uy * L;

        _shadowCount = 0;
        if (Array.isArray(animales)) {
            for (let i = 0; i < animales.length; i++) {
                const a = animales[i];
                if (!a || a.capturado) continue;
                const offsetFlotante = Math.sin(time * 1.25 + (a.semillaFase || 0)) * 5.0;
                const er = a.r || Math.min(a.w || 40, a.h || 40) * 0.45;
                registrarOclusorSombra(a.x - camX, a.y + offsetFlotante - camY, er, ax, ay, ux, uy, vx, vy, L, tanTheta);
            }
        }
        if (Array.isArray(escombros)) {
            for (let i = 0; i < escombros.length; i++) {
                const e = escombros[i];
                if (!e) continue;
                const er = e.r || (e.tamano ? e.tamano * 0.5 : 24);
                registrarOclusorSombra(e.x - camX, e.y - camY, er, ax, ay, ux, uy, vx, vy, L, tanTheta);
            }
        }
        if (estadoJuego.jefe && estadoJuego.jefe.hp > 0) {
            const j = estadoJuego.jefe;
            registrarOclusorSombra(j.x - camX, j.y - camY, j.r || (j.h ? j.h * 0.45 : 90), ax, ay, ux, uy, vx, vy, L, tanTheta);
        }

        const bufW = Math.max(1, Math.round(W * fxScale));
        const bufH = Math.max(1, Math.round(H * fxScale));
        const usaBuffers = _shadowCount > 0 && asegurarBuffersLuz(bufW, bufH);

        if (usaBuffers) {
            // 1A. Cono de claridad suave con sombras que dejan intacta solo la oscuridad ambiente natural
            _lightMaskCtx.setTransform(1, 0, 0, 1, 0, 0);
            _lightMaskCtx.clearRect(0, 0, bufW, bufH);
            _lightMaskCtx.scale(fxScale, fxScale);
            dibujarRecorteCono(_lightMaskCtx, ax, ay, ang, L, half, flicker, powerDrawAlpha, 'source-over');

            _lightMaskCtx.globalCompositeOperation = 'destination-out';
            pintarSombrasConDesvanecido(_lightMaskCtx, ax, ay, endx, endy);

            fx.save();
            fx.setTransform(1, 0, 0, 1, 0, 0);
            fx.globalCompositeOperation = 'destination-out';
            fx.drawImage(_lightMaskCanvas, 0, 0);
            fx.restore();

            // 1B. Haz volumétrico, rayos animados y polvo marino difuminados suavemente detrás de cada oclusor
            _beamMaskCtx.setTransform(1, 0, 0, 1, 0, 0);
            _beamMaskCtx.clearRect(0, 0, bufW, bufH);
            _beamMaskCtx.scale(fxScale, fxScale);
            dibujarHazVolumetrico(_beamMaskCtx, ax, ay, ang, ux, uy, vx, vy, L, theta, half, flicker, time, powerDrawAlpha, particulasPolvoMarino, tanTheta);

            _beamMaskCtx.globalCompositeOperation = 'destination-out';
            pintarSombrasConDesvanecido(_beamMaskCtx, ax, ay, endx, endy);

            fx.save();
            fx.setTransform(1, 0, 0, 1, 0, 0);
            fx.globalCompositeOperation = 'lighter';
            fx.drawImage(_beamMaskCanvas, 0, 0);
            fx.restore();
        } else {
            dibujarRecorteCono(fx, ax, ay, ang, L, half, flicker, powerDrawAlpha, 'destination-out');
            dibujarHazVolumetrico(fx, ax, ay, ang, ux, uy, vx, vy, L, theta, half, flicker, time, powerDrawAlpha, particulasPolvoMarino, tanTheta);
        }
    }

    fx.restore();
}

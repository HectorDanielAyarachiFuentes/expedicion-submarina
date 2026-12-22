'use strict';

/**
 * Renderizado de capas de mundo: polvo marino, fondos con paralaje y máscara de iluminación (optimizado 0.5x + Zero-GC).
 */

import { clamp, lerp } from './utils.js';

let _fxSpritesReady = false;
let _coneClearSprite = null;
let _coneGlowSprite = null;
let _radialCutSprite = null;
let _radialFlareSprite = null;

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

function asegurarSpritesLuz() {
    if (_fxSpritesReady) return;
    _fxSpritesReady = true;

    const clearAux = crearFxCanvas(256, 128);
    if (clearAux) {
        const { canvas, ctx: gCtx } = clearAux;
        if (typeof gCtx.createLinearGradient === 'function') {
            const g = gCtx.createLinearGradient(0, 64, 256, 64);
            g.addColorStop(0.00, 'rgba(255,255,255,1.0)');
            g.addColorStop(0.45, 'rgba(255,255,255,0.5)');
            g.addColorStop(1.00, 'rgba(255,255,255,0.0)');
            gCtx.fillStyle = g;
        } else {
            gCtx.fillStyle = 'rgba(255,255,255,0.5)';
        }
        gCtx.beginPath();
        gCtx.moveTo(0, 64);
        gCtx.lineTo(256, 0);
        gCtx.lineTo(256, 128);
        gCtx.closePath();
        gCtx.fill();
        _coneClearSprite = canvas;
    }

    const glowAux = crearFxCanvas(256, 128);
    if (glowAux) {
        const { canvas, ctx: gCtx } = glowAux;
        if (typeof gCtx.createLinearGradient === 'function') {
            const g = gCtx.createLinearGradient(0, 64, 256, 64);
            g.addColorStop(0.00, 'rgba(200,220,255,0.16)');
            g.addColorStop(0.60, 'rgba(200,220,255,0.06)');
            g.addColorStop(1.00, 'rgba(200,220,255,0.00)');
            gCtx.fillStyle = g;
        } else {
            gCtx.fillStyle = 'rgba(200,220,255,0.10)';
        }
        gCtx.beginPath();
        gCtx.moveTo(0, 64);
        gCtx.lineTo(256, 0);
        gCtx.lineTo(256, 128);
        gCtx.closePath();
        gCtx.fill();
        _coneGlowSprite = canvas;
    }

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

export function dibujarMascaraLuz(ctxData) {
    const {
        estadoJuego,
        fx,
        jugador,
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

    const MAX_DARKNESS = 0.65;
    const oscuridadObjetivo = estadoJuego.darknessOverride !== undefined
        ? estadoJuego.darknessOverride
        : cycleFactor;

    const alpha = lerp(0, MAX_DARKNESS, clamp(oscuridadObjetivo, 0, 1));
    estadoJuego.dayNightFactor = cycleFactor;

    if (alpha <= 0.001) return;

    asegurarSpritesLuz();

    fx.save();
    if (fxScale !== 1) fx.scale(fxScale, fxScale);

    fx.globalCompositeOperation = 'source-over';
    fx.fillStyle = '#000000';
    fx.globalAlpha = alpha;
    fx.fillRect(0, 0, W, H);
    fx.globalAlpha = 1;

    if (estadoJuego.luzVisible && jugador && estadoJuego.enEjecucion) {
        const isLevel5 = estadoJuego.nivel === 5;
        const px = jugador.x - Math.round(estadoJuego.cameraX);
        const py = jugador.y - Math.round(estadoJuego.cameraY);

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

        const L = (isLevel5 ? Math.min(H * 0.65, 560) : Math.min(W * 0.65, 560)) * flicker;
        const theta = (Math.PI / 9) * (1.0 + Math.sin(time * 2) * 0.05);
        const half = Math.tan(theta) * L;
        const endx = ax + ux * L, endy = ay + uy * L;
        const pTopX = endx + vx * half, pTopY = endy + vy * half;
        const pBotX = endx - vx * half, pBotY = endy - vy * half;

        // 1. Recorte de oscuridad y halo volumétrico usando sprites cacheados rotados
        fx.save();
        fx.translate(ax, ay);
        fx.rotate(ang);
        fx.globalAlpha = powerDrawAlpha;

        fx.globalCompositeOperation = 'destination-out';
        if (_coneClearSprite) fx.drawImage(_coneClearSprite, 0, -half, L, half * 2);
        const cutR = 54 * flicker;
        if (_radialCutSprite) fx.drawImage(_radialCutSprite, -cutR, -cutR, cutR * 2, cutR * 2);

        fx.globalCompositeOperation = 'lighter';
        if (_coneGlowSprite) fx.drawImage(_coneGlowSprite, 0, -half, L, half * 2);
        const flareRadius = 25 * flicker;
        if (_radialFlareSprite) fx.drawImage(_radialFlareSprite, -flareRadius, -flareRadius, flareRadius * 2, flareRadius * 2);

        fx.strokeStyle = 'rgba(200, 220, 255, 0.055)';
        fx.beginPath();
        for (let i = 0; i < 5; i++) {
            const rayAngleOffset = (Math.sin(time * 0.5 + i * 2) * 0.5 + 0.5) * (theta * 2) - theta;
            const rayL = L * 0.92;
            fx.moveTo(0, 0);
            fx.lineTo(Math.cos(rayAngleOffset) * rayL, Math.sin(rayAngleOffset) * rayL);
        }
        fx.lineWidth = 2;
        fx.stroke();
        fx.restore();

        // 2. Polvo marino iluminado dentro del cono sin crear strings RGBA por partícula
        if (Array.isArray(particulasPolvoMarino) && particulasPolvoMarino.length > 0) {
            fx.save();
            fx.globalCompositeOperation = 'lighter';
            fx.beginPath();
            fx.moveTo(ax, ay);
            fx.lineTo(pTopX, pTopY);
            fx.lineTo(pBotX, pBotY);
            fx.closePath();
            fx.clip();

            fx.fillStyle = '#cfe9ff';
            const minConeX = Math.min(ax, pTopX, pBotX) - 6;
            const maxConeX = Math.max(ax, pTopX, pBotX) + 6;
            const minConeY = Math.min(ay, pTopY, pBotY) - 6;
            const maxConeY = Math.max(ay, pTopY, pBotY) + 6;

            for (let i = 0; i < particulasPolvoMarino.length; i++) {
                const p = particulasPolvoMarino[i];
                if (p.x < minConeX || p.x > maxConeX || p.y < minConeY || p.y > maxConeY) continue;
                fx.globalAlpha = (p.opacidad || p.alpha || 0.3) * 0.75;
                fx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
            }
            fx.restore();
        }
    }

    fx.restore();
}

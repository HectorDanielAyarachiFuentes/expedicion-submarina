'use strict';

/**
 * Renderizado de capas de mundo: polvo marino, fondos con paralaje y máscara de iluminación.
 */

import { clamp, lerp } from './utils.js';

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
    for (const p of particulasPolvoMarino) {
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
        particulasPolvoMarino
    } = ctxData;

    if (!estadoJuego || !fx) return;
    fx.clearRect(0, 0, W, H);
    const isLevel5 = estadoJuego.nivel === 5;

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

    fx.globalCompositeOperation = 'source-over';
    fx.fillStyle = 'rgba(0,0,0,' + alpha.toFixed(3) + ')';
    fx.fillRect(0, 0, W, H);

    if (estadoJuego.luzVisible && jugador && estadoJuego.enEjecucion) {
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
        const endx = ax + ux * L, endy = ay + uy * L;
        const half = Math.tan(theta) * L;
        const pTopX = endx + vx * half, pTopY = endy + vy * half;
        const pBotX = endx - vx * half, pBotY = endy - vy * half;

        const conePath = new Path2D();
        conePath.moveTo(ax, ay);
        conePath.lineTo(pTopX, pTopY);
        conePath.lineTo(pBotX, pBotY);
        conePath.closePath();

        fx.globalCompositeOperation = 'destination-out';
        const g = fx.createLinearGradient(ax, ay, endx, endy);
        g.addColorStop(0.00, `rgba(255,255,255,${1.0 * powerDrawAlpha})`);
        g.addColorStop(0.45, `rgba(255,255,255,${0.5 * powerDrawAlpha})`);
        g.addColorStop(1.00, 'rgba(255,255,255,0.0)');
        fx.fillStyle = g;
        fx.fill(conePath);

        const rg = fx.createRadialGradient(ax, ay, 0, ax, ay, 54 * flicker);
        rg.addColorStop(0, `rgba(255,255,255,${1.0 * powerDrawAlpha})`);
        rg.addColorStop(1, 'rgba(255,255,255,0.0)');
        fx.fillStyle = rg;
        fx.beginPath();
        fx.arc(ax, ay, 54 * flicker, 0, Math.PI * 2);
        fx.fill();

        fx.globalCompositeOperation = 'lighter';

        const gGlow = fx.createLinearGradient(ax, ay, endx, endy);
        gGlow.addColorStop(0.00, `rgba(200,220,255,${0.15 * powerDrawAlpha})`);
        gGlow.addColorStop(0.60, `rgba(200,220,255,${0.06 * powerDrawAlpha})`);
        gGlow.addColorStop(1.00, 'rgba(200,220,255,0.00)');
        fx.fillStyle = gGlow;
        fx.fill(conePath);

        const flareRadius = 25 * flicker;
        const flareGradient = fx.createRadialGradient(ax, ay, 0, ax, ay, flareRadius);
        flareGradient.addColorStop(0, `rgba(255, 255, 230, ${0.4 * powerDrawAlpha})`);
        flareGradient.addColorStop(0.3, `rgba(255, 255, 230, ${0.1 * powerDrawAlpha})`);
        flareGradient.addColorStop(1, 'rgba(255, 255, 230, 0)');
        fx.fillStyle = flareGradient;
        fx.beginPath();
        fx.arc(ax, ay, flareRadius, 0, Math.PI * 2);
        fx.fill();

        for (let i = 0; i < 5; i++) {
            const rayAngleOffset = (Math.sin(time * 0.5 + i * 2) * 0.5 + 0.5) * (theta * 2) - theta;
            const rayAngle = ang + rayAngleOffset;
            const rayL = L * (1.0 + Math.random() * 0.2);
            const rayW = 1 + Math.random() * 2;
            const rayEndX = ax + Math.cos(rayAngle) * rayL;
            const rayEndY = ay + Math.sin(rayAngle) * rayL;
            const rayGrad = fx.createLinearGradient(ax, ay, rayEndX, rayEndY);
            rayGrad.addColorStop(0, `rgba(200, 220, 255, ${(0.05 + Math.random() * 0.05) * powerDrawAlpha})`);
            rayGrad.addColorStop(1, 'rgba(200, 220, 255, 0)');
            fx.strokeStyle = rayGrad;
            fx.lineWidth = rayW;
            fx.beginPath();
            fx.moveTo(ax, ay);
            fx.lineTo(rayEndX, rayEndY);
            fx.stroke();
        }

        if (Array.isArray(particulasPolvoMarino)) {
            fx.save();
            fx.clip(conePath);
            for (const p of particulasPolvoMarino) {
                const particleAlpha = (p.opacidad || p.alpha || 0.3) * (0.5 + (p.profundidad || 0.5) * 0.5);
                fx.fillStyle = `rgba(207, 233, 255, ${particleAlpha})`;
                fx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
            }
            fx.restore();
        }

        fx.globalCompositeOperation = 'source-over';
    }
}

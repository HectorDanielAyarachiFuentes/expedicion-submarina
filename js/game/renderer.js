'use strict';

/**
 * Renderizado de entidades: submarino del jugador, criaturas, pilotos, casquillos y escombros.
 */

import { clamp } from './utils.js';
import * as Weapons from './armas/weapons.js';
import {
    whaleListo,
    orcaListo,
    sharkListo,
    criaturasListas,
    cFilas,
    cFrameAncho,
    cFrameAlto,
    mierdeiListo,
    mierdeiImg,
    sharkImg,
    whaleImg,
    babyWhaleListo,
    babyWhaleImg,
    orcaImg,
    criaturasImg,
    dibujarHector,
    BABYWHALE_SPRITE_DATA,
    ORCA_SPRITE_DATA,
    SHARK_SPRITE_DATA,
    WHALE_SPRITE_DATA,
    MIERDEI_SPRITE_DATA
} from './assets.js';
import {
    iniciarPolvoMarino,
    actualizarPolvoMarino,
    dibujarPolvoMarino,
    dibujarFondoParallax,
    dibujarMascaraLuz,
    warmupWorldRenderer
} from './worldRenderer.js';

export {
    iniciarPolvoMarino,
    actualizarPolvoMarino,
    dibujarPolvoMarino,
    dibujarFondoParallax,
    dibujarMascaraLuz,
    warmupWorldRenderer
};

let offscreenCanvas = null;
let offscreenCtx = null;

// Caches offscreen de efectos para evitar gradientes por frame
let _rendererGradCtx = null;
let _boostGlowGrad = null;
let _boostCoreGrad = null;
let _shieldGrad = null;
let _whaleDebrisGrad = null;

function asegurarGradientesRenderer(ctx) {
    if (_rendererGradCtx === ctx || !ctx || typeof ctx.createRadialGradient !== 'function') return;
    _rendererGradCtx = ctx;

    const bg = ctx.createRadialGradient(0, 0, 5, 0, 0, 80);
    bg.addColorStop(0, 'rgba(0, 255, 255, 0.8)');
    bg.addColorStop(0.3, 'rgba(0, 180, 255, 0.4)');
    bg.addColorStop(1, 'rgba(0, 50, 255, 0)');
    _boostGlowGrad = bg;

    const bc = ctx.createLinearGradient(0, 0, -65, 0);
    bc.addColorStop(0, '#ffffff');
    bc.addColorStop(0.7, '#a7f3d0');
    bc.addColorStop(1, 'rgba(255,255,255,0)');
    _boostCoreGrad = bc;

    const sg = ctx.createRadialGradient(0, 0, 38, 0, 0, 56);
    sg.addColorStop(0, 'rgba(173, 216, 230, 0.1)');
    sg.addColorStop(0.8, 'rgba(173, 216, 230, 0.8)');
    sg.addColorStop(1, 'rgba(220, 240, 255, 0.5)');
    _shieldGrad = sg;

    const wg = ctx.createRadialGradient(0, 0, 0, 0, 0, 40);
    wg.addColorStop(0, '#fee');
    wg.addColorStop(0.4, '#ab4e52');
    wg.addColorStop(1, '#6d2e37');
    _whaleDebrisGrad = wg;
}

export function warmupRenderer(ctx) {
    inicializarCanvasOffscreen();
    asegurarGradientesRenderer(ctx);
}

export function inicializarCanvasOffscreen() {
    if (!offscreenCanvas && typeof document !== 'undefined') {
        offscreenCanvas = document.createElement('canvas');
        offscreenCtx = offscreenCanvas.getContext('2d');
    }
}

export function dibujarSpriteConTinte(ctx, img, sx, sy, sWidth, sHeight, dx, dy, dWidth, dHeight, tintColor) {
    if (!offscreenCanvas) inicializarCanvasOffscreen();
    if (!offscreenCtx || !offscreenCanvas) {
        if (ctx) ctx.drawImage(img, sx, sy, sWidth, sHeight, dx, dy, dWidth, dHeight);
        return;
    }
    if (offscreenCanvas.width < sWidth || offscreenCanvas.height < sHeight) {
        offscreenCanvas.width = sWidth;
        offscreenCanvas.height = sHeight;
    }
    offscreenCtx.clearRect(0, 0, sWidth, sHeight);
    offscreenCtx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, sWidth, sHeight);
    offscreenCtx.globalCompositeOperation = 'source-atop';
    offscreenCtx.fillStyle = tintColor;
    offscreenCtx.fillRect(0, 0, sWidth, sHeight);
    offscreenCtx.globalCompositeOperation = 'source-over';
    if (ctx) ctx.drawImage(offscreenCanvas, 0, 0, sWidth, sHeight, dx, dy, dWidth, dHeight);
}

export function dibujarPiloto(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotacion);
    ctx.scale(p.escala, p.escala);

    ctx.fillStyle = '#ffccaa';
    ctx.beginPath();
    ctx.arc(0, -6, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(2, -6, 1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff8800';
    ctx.beginPath();
    ctx.roundRect(-4, -1, 8, 10, 2);
    ctx.fill();

    const legAngle = Math.sin(p.rotacion * 2) * 0.4;
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-2, 9);
    ctx.lineTo(-2 + Math.sin(legAngle) * 6, 15);
    ctx.moveTo(2, 9);
    ctx.lineTo(2 - Math.sin(legAngle) * 6, 15);
    ctx.stroke();

    const armAngle = Math.cos(p.rotacion * 2) * 0.6;
    ctx.beginPath();
    ctx.moveTo(-4, 1);
    ctx.lineTo(-7, 5 + Math.sin(armAngle) * 4);
    ctx.moveTo(4, 1);
    ctx.lineTo(7, 5 - Math.sin(armAngle) * 4);
    ctx.stroke();

    ctx.restore();
}

export function dibujarCasquillos(ctx, particulasCasquillos) {
    if (!ctx || !Array.isArray(particulasCasquillos)) return;
    ctx.save();
    for (const c of particulasCasquillos) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rotacion);

        const alpha = Math.min(1, c.vida / (c.vidaMax * 0.5));
        ctx.globalAlpha = alpha;

        ctx.fillStyle = c.color;
        ctx.strokeStyle = '#a17b3a';
        ctx.lineWidth = 1;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h);

        ctx.fillStyle = '#3b2e1e';
        ctx.beginPath();
        ctx.arc(c.w / 2 - 1, 0, c.h / 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    ctx.restore();
}

function dibujarBarraSalud(ctx, x, y, width, height, ratio, fillColor) {
    ctx.fillStyle = '#555';
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = fillColor;
    ctx.fillRect(x, y, width * ratio, height);
}

function dibujarSpriteAnimado(ctx, img, spriteData, a, barW, barH, barY, barColor, tintColor, flashAlpha = 0) {
    if (barW > 0 && a.hp < a.maxHp) {
        dibujarBarraSalud(ctx, -barW / 2, barY, barW, barH, a.hp / a.maxHp, barColor);
    }
    const frameData = spriteData.frames[a.frame];
    if (!frameData) return;

    const { x: sx, y: sy, w: sWidth, h: sHeight } = frameData.rect;
    const dHeight = a.w / (sWidth / sHeight);
    ctx.imageSmoothingEnabled = false;
    const facing = a.dirVisual !== undefined ? a.dirVisual : (a.vx > 0 ? 1 : -1);
    if (facing > 0) ctx.scale(-1, 1);
    if (a.pitchVisual) ctx.rotate(a.pitchVisual);
    if (a.swimScaleX !== undefined && a.swimScaleX !== 1) {
        ctx.scale(a.swimScaleX, a.swimScaleY !== undefined ? a.swimScaleY : 1);
    }
    const dx = Math.round(-a.w / 2);
    const dy = Math.round(-dHeight / 2);

    if (tintColor) {
        dibujarSpriteConTinte(ctx, img, sx, sy, sWidth, sHeight, dx, dy, a.w, dHeight, tintColor);
    } else {
        ctx.drawImage(img, sx, sy, sWidth, sHeight, dx, dy, a.w, dHeight);
    }

    if (flashAlpha > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = flashAlpha;
        ctx.drawImage(img, sx, sy, sWidth, sHeight, dx, dy, a.w, dHeight);
        ctx.restore();
    }
}

function calcularIluminacionFoco(ex, ey, er, ax, ay, ux, uy, beamL, cosCone) {
    const dx = ex - ax;
    const dy = ey - ay;
    const dot = dx * ux + dy * uy;
    if (dot <= 0 || dot > beamL + er) return 0;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return 1;
    const cosAng = dot / dist;
    const angularAllowance = cosCone - Math.min(0.14, er / Math.max(80, dist));
    if (cosAng < angularAllowance) return 0;
    const angFactor = clamp((cosAng - angularAllowance) / 0.10, 0, 1);
    const distFactor = clamp(1 - (dot / (beamL + er)), 0, 1);
    return angFactor * distFactor;
}

const TINTES_CRIATURA = {
    aggressive: 'rgba(0, 100, 255, 0.4)',
    rojo: 'rgba(255, 50, 50, 0.5)',
    disparador: 'rgba(0, 255, 200, 0.4)',
    dorado: 'rgba(255, 220, 100, 0.5)'
};

/**
 * Renderiza todas las criaturas marinas con frustum culling e iluminación del foco (Zero-GC).
 */
export function dibujarAnimales(ctx, ctxData) {
    const { animales, estadoJuego, jugador, W, H, spriteAlto = 264, robotEscala = 0.70 } = ctxData;
    if (!ctx || !Array.isArray(animales) || !estadoJuego) return;

    const focoActivo = Boolean(estadoJuego.luzVisible && estadoJuego.enEjecucion && jugador);
    let ax = 0, ay = 0, ux = 1, uy = 0, beamL = 0, cosCone = 0.94;
    if (focoActivo) {
        const isLevel5 = estadoJuego.nivel === 5;
        const anguloBase = isLevel5 ? -Math.PI / 2 : (jugador.direccion === -1 ? Math.PI : 0);
        const ang = anguloBase + (isLevel5 ? jugador.inclinacion : jugador.inclinacion * jugador.direccion);
        ux = Math.cos(ang);
        uy = Math.sin(ang);
        ax = jugador.x + ux * (spriteAlto * robotEscala * 0.5 - 11);
        ay = jugador.y + uy * (spriteAlto * robotEscala * 0.5 - 11);
        beamL = isLevel5 ? Math.min(H * 0.68, 590) : Math.min(W * 0.68, 590);
        cosCone = 0.935;
    }

    const margin = 300;
    for (let i = 0; i < animales.length; i++) {
        const a = animales[i];
        if (
            a.x + margin < estadoJuego.cameraX ||
            a.x - margin > estadoJuego.cameraX + W ||
            a.y + margin < estadoJuego.cameraY ||
            a.y - margin > estadoJuego.cameraY + H
        ) {
            continue;
        }

        const offsetFlotante = Math.sin(estadoJuego.tiempoTranscurrido * 1.25 + a.semillaFase) * 5.0;
        const cy = a.y + offsetFlotante;
        const hitLuz = focoActivo ? calcularIluminacionFoco(a.x, cy, a.r || 30, ax, ay, ux, uy, beamL, cosCone) : 0;
        const lightFlash = hitLuz * 0.28;
        ctx.save();

        if (a.tipo === 'baby_whale') {
            ctx.translate(a.x, cy);
            if (babyWhaleListo && BABYWHALE_SPRITE_DATA) {
                const tint = (a.hp < a.maxHp && (a.hp / a.maxHp) < 0.5) ? 'rgba(255, 70, 50, 0.38)' : null;
                dibujarSpriteAnimado(ctx, babyWhaleImg, BABYWHALE_SPRITE_DATA, a, 60, 5, -a.h / 2.5 - 15, '#ff5c5c', tint, lightFlash);
            }
        } else if (a.tipo === 'orca') {
            ctx.translate(a.x, cy);
            if (orcaListo && ORCA_SPRITE_DATA) {
                const tint = (a.isHunting || a.hp < a.maxHp) ? 'rgba(255, 75, 50, 0.3)' : null;
                dibujarSpriteAnimado(ctx, orcaImg, ORCA_SPRITE_DATA, a, 80, 6, -a.h / 2 - 15, '#ff5c5c', tint, lightFlash);
            }
        } else if (a.tipo === 'whale') {
            const windup = a.tailWindupTimer > 0;
            const tremorX = windup ? (Math.random() - 0.5) * 6 : 0;
            const tremorY = windup ? (Math.random() - 0.5) * 6 : 0;
            ctx.translate(a.x + tremorX, cy + tremorY);
            if (whaleListo && WHALE_SPRITE_DATA) {
                const tint = a.isEnraged ? 'rgba(255, 45, 35, 0.45)' : null;
                const flash = Math.max(windup ? 0.38 : 0, lightFlash);
                const barColor = a.isEnraged ? '#ff2222' : '#ff5c5c';
                dibujarSpriteAnimado(ctx, whaleImg, WHALE_SPRITE_DATA, a, 100, 8, -a.h / 2 - 20, barColor, tint, flash);
            }
        } else if (a.tipo === 'shark') {
            const telegrafia = a.sharkState === 'telegrafia';
            const tremorX = telegrafia ? (Math.random() - 0.5) * 5 : 0;
            const tremorY = telegrafia ? (Math.random() - 0.5) * 5 : 0;
            ctx.translate(a.x + tremorX, cy + tremorY);
            if (sharkListo && SHARK_SPRITE_DATA) {
                const tint = telegrafia ? 'rgba(255, 160, 40, 0.35)' : null;
                const flash = Math.max(telegrafia ? 0.42 : (a.sharkState === 'embestida' ? 0.22 : 0), lightFlash);
                dibujarSpriteAnimado(ctx, sharkImg, SHARK_SPRITE_DATA, a, 70, 5, -a.h / 2 - 15, '#ff5c5c', tint, flash);
            }
        } else if (a.tipo === 'mierdei') {
            ctx.translate(a.x, cy);
            if (mierdeiListo && MIERDEI_SPRITE_DATA) {
                dibujarSpriteAnimado(ctx, mierdeiImg, MIERDEI_SPRITE_DATA, a, 0, 0, 0, null, null, lightFlash);
            }
        } else {
            const tint = TINTES_CRIATURA[a.tipo] || null;
            if (a.tipo === 'disparador' && a.hp < a.maxHp) {
                const hpRatio = a.hp / a.maxHp;
                const barColor = hpRatio > 0.5 ? '#5cff5c' : (hpRatio > 0.2 ? '#ffc95c' : '#ff5c5c');
                dibujarBarraSalud(ctx, a.x - 30, cy - a.h / 2 - 15, 60, 5, hpRatio, barColor);
            }
            if (criaturasListas && cFilas > 0) {
                const sx = (a.frame % 2) * cFrameAncho;
                const sy = (a.fila % cFilas) * cFrameAlto;
                ctx.translate(a.x, cy);
                const facing = a.dirVisual !== undefined ? a.dirVisual : (a.vx > 0 ? 1 : -1);
                if (facing > 0) ctx.scale(-1, 1);
                if (a.pitchVisual) ctx.rotate(a.pitchVisual);
                if (a.swimScaleX !== undefined && a.swimScaleX !== 1) {
                    ctx.scale(a.swimScaleX, a.swimScaleY !== undefined ? a.swimScaleY : 1);
                }
                ctx.imageSmoothingEnabled = false;
                const dx = Math.round(-a.w / 2);
                const dy = Math.round(-a.h / 2);
                if (tint) {
                    dibujarSpriteConTinte(ctx, criaturasImg, sx, sy, cFrameAncho, cFrameAlto, dx, dy, a.w, a.h, tint);
                } else {
                    ctx.drawImage(criaturasImg, sx, sy, cFrameAncho, cFrameAlto, dx, dy, a.w, a.h);
                }
                if (lightFlash > 0.02) {
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.globalAlpha = lightFlash;
                    ctx.drawImage(criaturasImg, sx, sy, cFrameAncho, cFrameAlto, dx, dy, a.w, a.h);
                    ctx.restore();
                }
            } else {
                ctx.fillStyle = a.tipo === 'aggressive' ? '#ff5e5e' : '#ffd95e';
                ctx.beginPath();
                ctx.arc(a.x, cy, a.r, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }
}

/**
 * Renderiza al submarino del jugador, hélice, armas y escudo.
 */
export function dibujarJugadorSubmarino(ctx, ctxData) {
    const {
        jugador,
        estadoJuego,
        W,
        H,
        propellerReady,
        propellerImg,
        propellerCurrentSpeed,
        propellerRotation,
        spriteAncho,
        spriteAlto,
        robotEscala,
        dt = 1 / 60
    } = ctxData;

    if (!ctx || !jugador || !estadoJuego || !estadoJuego.enEjecucion) return;

    const isLevel5 = estadoJuego.nivel === 5;
    const bobbingY = Math.sin(estadoJuego.tiempoTranscurrido * 2.5) * 3;
    const px = jugador.x;
    const py = jugador.y + bobbingY;

    const baseAngle = isLevel5 ? -Math.PI / 2 : (jugador.direccion === -1 ? Math.PI : 0);
    const anguloFinal = baseAngle + (isLevel5 ? jugador.inclinacion : jugador.inclinacion * jugador.direccion);

    ctx.save();
    ctx.translate(px, py);
    if (isLevel5) {
        ctx.rotate(anguloFinal);
    } else {
        ctx.scale(jugador.direccion, 1);
        ctx.rotate(jugador.inclinacion * jugador.direccion);
    }

    if (propellerReady && propellerImg) {
        ctx.save();
        ctx.translate(-spriteAncho * robotEscala / 2 - 10, 0);
        const propSize = 40;

        ctx.save();
        ctx.fillStyle = '#4a555c';
        ctx.fillRect(0, -3, 20, 6);
        ctx.fillStyle = '#2d333b';
        ctx.fillRect(0, 1, 20, 2);
        ctx.fillStyle = '#6a737d';
        ctx.fillRect(14, -5, 8, 10);
        ctx.restore();

        ctx.imageSmoothingEnabled = false;
        if (propellerCurrentSpeed > 35) {
            ctx.globalAlpha = 0.35;
            ctx.save(); ctx.rotate(propellerRotation - 0.2); ctx.drawImage(propellerImg, -propSize / 2, -propSize / 2, propSize, propSize); ctx.restore();
            ctx.save(); ctx.rotate(propellerRotation + 0.2); ctx.drawImage(propellerImg, -propSize / 2, -propSize / 2, propSize, propSize); ctx.restore();
        }

        ctx.globalAlpha = 1.0;
        ctx.rotate(propellerRotation);
        ctx.drawImage(propellerImg, -propSize / 2, -propSize / 2, propSize, propSize);
        ctx.restore();
    }

    if (!estadoJuego.juegoPausadoPorDesconexion && !estadoJuego.juegoPausadoPorConexionMando) {
        jugador.timerFrame += dt;
        while (jugador.timerFrame >= 0.05) {
            jugador.frame = jugador.frame + 1;
            jugador.timerFrame -= 0.05;
        }
    }
    dibujarHector(ctx, 0, 0, robotEscala, jugador.frame);

    ctx.save();
    const lightDist = spriteAlto * robotEscala * 0.5 - 11;
    ctx.translate(lightDist - 5, 0);
    ctx.fillStyle = '#4a555c';
    ctx.fillRect(-4, -6, 6, 12);
    ctx.fillStyle = '#2d333b';
    ctx.fillRect(-4, 0, 6, 6);
    ctx.fillStyle = '#ffb300';
    ctx.beginPath();
    ctx.moveTo(2, -8); ctx.lineTo(8, -5); ctx.lineTo(8, 5); ctx.lineTo(2, 8); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#cc8c00';
    ctx.beginPath();
    ctx.moveTo(2, 2); ctx.lineTo(8, 2); ctx.lineTo(8, 5); ctx.lineTo(2, 8); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = estadoJuego.luzVisible ? '#e0f7fa' : '#334455';
    ctx.beginPath();
    ctx.ellipse(8, 0, 2.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (estadoJuego.luzVisible) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(9, -1, 1.5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    if (estadoJuego.boostActivo) {
        asegurarGradientesRenderer(ctx);
        ctx.save();
        ctx.translate(-spriteAncho * robotEscala / 2 - 25, 0);

        const boostIntensity = estadoJuego.boostEnergia / estadoJuego.boostMaxEnergia;
        const time = estadoJuego.tiempoTranscurrido;
        const flicker = (Math.sin(time * 60) + Math.cos(time * 45)) * 0.15;
        const mainLength = (60 + boostIntensity * 50) * (1.0 + flicker);
        const mainWidth = (22 + boostIntensity * 12) * (1.0 + flicker * 0.5);

        ctx.fillStyle = _boostGlowGrad || 'rgba(0, 220, 255, 0.35)';
        ctx.beginPath();
        ctx.arc(0, 0, mainLength * 0.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#00e5ff';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-mainLength, -mainWidth / 2);
        ctx.lineTo(-mainLength * 1.2, 0);
        ctx.lineTo(-mainLength, mainWidth / 2);
        ctx.closePath();
        ctx.fill();

        const coreLength = mainLength * 0.6;
        const coreWidth = mainWidth * 0.4;
        ctx.fillStyle = _boostCoreGrad || '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-coreLength, -coreWidth / 2);
        ctx.lineTo(-coreLength, coreWidth / 2);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    }

    ctx.restore();

    Weapons.drawWeapons({ ctx, estadoJuego, jugador, px, py, W, H });

    if (estadoJuego.shieldActivo || estadoJuego.shieldHitTimer > 0) {
        asegurarGradientesRenderer(ctx);
        ctx.save();
        ctx.translate(px, py);

        const shieldRadius = spriteAncho * robotEscala * 0.65;
        const time = estadoJuego.tiempoTranscurrido;
        let baseAlpha = 0;

        if (estadoJuego.shieldActivo) {
            baseAlpha = 0.2 + (estadoJuego.shieldEnergia / estadoJuego.shieldMaxEnergia) * 0.4;
        }

        if (estadoJuego.shieldHitTimer > 0) {
            const hitProgress = estadoJuego.shieldHitTimer / 0.4;
            baseAlpha = Math.max(baseAlpha, hitProgress * 0.9);
            const rippleRadius = (1 - hitProgress) * shieldRadius * 1.5;
            ctx.strokeStyle = `rgba(173, 216, 230, ${hitProgress})`;
            ctx.lineWidth = 3 * hitProgress;
            ctx.beginPath();
            ctx.arc(0, 0, shieldRadius + rippleRadius * 0.2, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.globalAlpha = baseAlpha;
        ctx.fillStyle = _shieldGrad || 'rgba(173, 216, 230, 0.5)';
        ctx.beginPath();
        ctx.arc(0, 0, shieldRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(200, 230, 255, 0.7)';
        ctx.globalAlpha = baseAlpha * 0.7;
        ctx.lineWidth = 1.5;
        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2 + time * 0.5;
            ctx.moveTo(Math.cos(angle) * shieldRadius, Math.sin(angle) * shieldRadius);
            ctx.lineTo(Math.cos(angle + Math.PI / 6) * shieldRadius * 0.9, Math.sin(angle + Math.PI / 6) * shieldRadius * 0.9);
        }
        ctx.stroke();
        ctx.restore();
    }
}

/**
 * Renderiza escombros de ballena, pilotos, restos de naufragio y trozos humanos.
 */
export function dibujarEscombrosMundo(ctx, ctxData) {
    const { whaleDebris, pilotos, trozosHumanos, escombrosSubmarino } = ctxData;
    if (!ctx) return;
    asegurarGradientesRenderer(ctx);

    for (let i = 0; i < whaleDebris.length; i++) {
        const d = whaleDebris[i];
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rotacion);
        ctx.scale(0.8, 0.8);
        ctx.globalAlpha = clamp(d.vida / d.vidaMax, 0, 1);

        ctx.fillStyle = _whaleDebrisGrad || '#ab4e52';
        ctx.strokeStyle = '#5c1f27';
        ctx.lineWidth = 4;
        ctx.fill(d.path);
        ctx.stroke(d.path);
        ctx.restore();
    }

    for (const p of pilotos) {
        dibujarPiloto(ctx, p);
    }

    for (const d of trozosHumanos) {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rotacion);
        ctx.scale(d.escala, d.escala);
        ctx.globalAlpha = clamp(d.vida / d.vidaMax, 0, 1);
        ctx.fillStyle = d.color;
        ctx.strokeStyle = '#3b0000';
        ctx.lineWidth = 3;
        ctx.fill(d.path);
        ctx.stroke(d.path);
        ctx.restore();
    }

    for (const d of escombrosSubmarino) {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rotacion);
        ctx.scale(d.escala, d.escala);
        ctx.globalAlpha = clamp(d.vida / d.vidaMax, 0, 1);

        const info = d.pathInfo;
        if (info.isGlass) {
            ctx.fillStyle = 'rgba(150, 220, 255, 0.3)';
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.lineWidth = 1.5;
            ctx.fill(info.path);
            ctx.stroke(info.path);
        } else {
            ctx.fillStyle = '#050505';
            ctx.translate(3, 4);
            ctx.fill(info.path);
            ctx.translate(-3, -4);

            ctx.fillStyle = d.color;
            ctx.strokeStyle = '#151515';
            ctx.lineWidth = 2.5;
            ctx.fill(info.path);
            ctx.stroke(info.path);

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
            ctx.lineWidth = 1;
            ctx.stroke(info.path);

            if (info.detail) {
                ctx.strokeStyle = '#000';
                ctx.fillStyle = 'rgba(0,0,0,0.6)';
                ctx.lineWidth = 1.5;
                ctx.fill(info.detail);
                ctx.stroke(info.detail);
            }
            if (info.cables) {
                ctx.strokeStyle = '#c75b39';
                ctx.lineWidth = 2;
                ctx.stroke(info.path);
            }
            if (info.isEngine) {
                ctx.fillStyle = 'rgba(0,0,0,0.5)';
                ctx.fill(info.path);
            }
        }

        if (d.tieneSangre && !info.isGlass) {
            ctx.fillStyle = 'rgba(139, 0, 0, 0.85)';
            ctx.beginPath();
            ctx.arc(2, 2, 6, 0, Math.PI * 2);
            ctx.arc(-4, 0, 4, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}

let _hudOverlayDirty = false;
let _damageGrad = null;
let _damageGradW = 0;
let _damageGradH = 0;

function dibujarMarcadorPeligro(hudCtx, sx, sy, angle, color, pulse) {
    hudCtx.save();
    hudCtx.translate(sx, sy);
    hudCtx.rotate(angle);
    hudCtx.globalAlpha = pulse;
    hudCtx.fillStyle = color;
    hudCtx.strokeStyle = '#07111f';
    hudCtx.lineWidth = 2;
    hudCtx.beginPath();
    hudCtx.moveTo(11, 0);
    hudCtx.lineTo(-7, -8);
    hudCtx.lineTo(-3, 0);
    hudCtx.lineTo(-7, 8);
    hudCtx.closePath();
    hudCtx.fill();
    hudCtx.stroke();
    hudCtx.restore();
}

/**
 * Renderiza indicadores de peligro fuera de pantalla y destello de daño en hudCanvas (Zero-GC).
 */
export function dibujarAlertasYFeedback(hudCtx, ctxData) {
    if (!hudCtx || !ctxData) return;
    const { estadoJuego, animales, W, H } = ctxData;

    if (!estadoJuego || !estadoJuego.enEjecucion) {
        if (_hudOverlayDirty) {
            hudCtx.clearRect(0, 0, W, H);
            _hudOverlayDirty = false;
        }
        return;
    }

    const hayDamage = estadoJuego.damageFlash > 0.01;
    const usaCamera = estadoJuego.levelFlags && estadoJuego.levelFlags.scrollBackground !== false;
    const camX = usaCamera ? (estadoJuego.cameraX || 0) : 0;
    const camY = usaCamera ? (estadoJuego.cameraY || 0) : 0;
    const margin = 24;
    const pulse = 0.65 + 0.35 * Math.sin(estadoJuego.tiempoTranscurrido * 14);

    if (_hudOverlayDirty) {
        hudCtx.clearRect(0, 0, W, H);
        _hudOverlayDirty = false;
    }

    if (hayDamage) {
        _hudOverlayDirty = true;
        if (!_damageGrad || _damageGradW !== W || _damageGradH !== H) {
            const outerR = Math.hypot(W, H) * 0.52;
            const innerR = outerR * 0.45;
            _damageGrad = hudCtx.createRadialGradient(W * 0.5, H * 0.5, innerR, W * 0.5, H * 0.5, outerR);
            _damageGrad.addColorStop(0, 'rgba(255, 35, 55, 0)');
            _damageGrad.addColorStop(1, 'rgba(255, 35, 55, 0.52)');
            _damageGradW = W;
            _damageGradH = H;
        }
        hudCtx.save();
        hudCtx.globalAlpha = clamp(estadoJuego.damageFlash * 2.2, 0, 1);
        hudCtx.fillStyle = _damageGrad;
        hudCtx.fillRect(0, 0, W, H);
        hudCtx.restore();
    }

    if (Array.isArray(animales)) {
        for (let i = 0; i < animales.length; i++) {
            const a = animales[i];
            if (!a) continue;
            const esTiburonPeligro = a.tipo === 'shark' && (a.sharkState === 'telegrafia' || a.sharkState === 'embestida');
            const esOrcaPeligro = a.tipo === 'orca' && a.faseCerco === 'embestida_cerco';
            if (!esTiburonPeligro && !esOrcaPeligro) continue;

            const rx = a.x - camX;
            const ry = a.y - camY;
            if (rx >= -10 && rx <= W + 10 && ry >= -10 && ry <= H + 10) continue;
            if (rx < -720 || rx > W + 720) continue;

            const sx = clamp(rx, margin, W - margin);
            const sy = clamp(ry, margin + 45, H - margin);
            const ang = Math.atan2(ry - sy, rx - sx);
            const col = a.sharkState === 'embestida' ? '#ff3b5c' : '#ffaa33';
            dibujarMarcadorPeligro(hudCtx, sx, sy, ang, col, pulse);
            _hudOverlayDirty = true;
        }
    }

    const jefe = estadoJuego.jefe;
    if (jefe && jefe.hp > 0) {
        const jx = jefe.x - camX;
        const jy = jefe.y - camY;
        if (jx < -20 || jx > W + 20 || jy < -20 || jy > H + 20) {
            const sx = clamp(jx, margin, W - margin);
            const sy = clamp(jy, margin + 45, H - margin);
            const ang = Math.atan2(jy - sy, jx - sx);
            dibujarMarcadorPeligro(hudCtx, sx, sy, ang, '#ff4dff', pulse);
            _hudOverlayDirty = true;
        }
    }
}

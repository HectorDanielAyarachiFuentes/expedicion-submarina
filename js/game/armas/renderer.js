'use strict';

import { WEAPON_CONFIG, getCannonTransform, getGatlingMountTransform } from './config.js';
import {
    proyectiles,
    torpedos,
    minas,
    muzzleFlashes,
    thrusterPattern,
    thrusterPatternReady,
    thrusterPatternOffsetX,
    thrusterPatternHeight,
    harpoonImg,
    harpoonReady,
    torpedoImg,
    torpedoReady
} from './state.js';

// Caches offscreen de efectos para evitar shadowBlur y create*Gradient por frame (60+ FPS)
let _spritesInitialized = false;
let _hatchGradCache = null;
let _hatchGradCtx = null;
let _muzzleFlashSprite = null;
let _laserGlowStrip = null;
let _laserCoreStrip = null;
let _laserFlareSprite = null;
let _mineBodySprite = null;
let _mineBeaconSprite = null;
const _bulletSpriteCache = Object.create(null);

function crearCanvasAuxiliar(w, h) {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
    const c = document.createElement('canvas');
    if (!c || typeof c.getContext !== 'function') return null;
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g || typeof g.fillRect !== 'function') return null;
    return { canvas: c, ctx: g };
}

function asegurarSpritesArmas() {
    if (_spritesInitialized) return;
    _spritesInitialized = true;

    // 1. Sprite cacheado de fogonazo radial
    const flashAux = crearCanvasAuxiliar(64, 64);
    if (flashAux) {
        const { canvas, ctx: fCtx } = flashAux;
        if (typeof fCtx.createRadialGradient === 'function') {
            const grad = fCtx.createRadialGradient(32, 32, 0, 32, 32, 30);
            grad.addColorStop(0, 'rgba(255, 255, 220, 1)');
            grad.addColorStop(0.35, 'rgba(255, 220, 180, 0.85)');
            grad.addColorStop(1, 'rgba(255, 180, 100, 0)');
            fCtx.fillStyle = grad;
        } else {
            fCtx.fillStyle = 'rgba(255, 230, 170, 0.9)';
        }
        fCtx.beginPath();
        fCtx.moveTo(32, 2);
        fCtx.lineTo(41, 32);
        fCtx.lineTo(32, 62);
        fCtx.lineTo(23, 32);
        fCtx.closePath();
        fCtx.fill();
        _muzzleFlashSprite = canvas;
    }

    // 2. Franjas precalculadas para el láser
    const glowAux = crearCanvasAuxiliar(4, 64);
    if (glowAux) {
        const { canvas, ctx: lCtx } = glowAux;
        if (typeof lCtx.createLinearGradient === 'function') {
            const g = lCtx.createLinearGradient(0, 0, 0, 64);
            g.addColorStop(0, 'rgba(0, 229, 255, 0)');
            g.addColorStop(0.5, 'rgba(0, 229, 255, 0.5)');
            g.addColorStop(1, 'rgba(0, 229, 255, 0)');
            lCtx.fillStyle = g;
        } else {
            lCtx.fillStyle = 'rgba(0, 229, 255, 0.35)';
        }
        lCtx.fillRect(0, 0, 4, 64);
        _laserGlowStrip = canvas;
    }

    const coreAux = crearCanvasAuxiliar(4, 32);
    if (coreAux) {
        const { canvas, ctx: cCtx } = coreAux;
        if (typeof cCtx.createLinearGradient === 'function') {
            const g = cCtx.createLinearGradient(0, 0, 0, 32);
            g.addColorStop(0, 'rgba(224, 247, 250, 0)');
            g.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
            g.addColorStop(1, 'rgba(224, 247, 250, 0)');
            cCtx.fillStyle = g;
        } else {
            cCtx.fillStyle = '#ffffff';
        }
        cCtx.fillRect(0, 0, 4, 32);
        _laserCoreStrip = canvas;
    }

    const flareAux = crearCanvasAuxiliar(64, 64);
    if (flareAux) {
        const { canvas, ctx: flCtx } = flareAux;
        if (typeof flCtx.createRadialGradient === 'function') {
            const g = flCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
            g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
            g.addColorStop(0.35, 'rgba(125, 211, 252, 0.75)');
            g.addColorStop(1, 'rgba(0, 229, 255, 0)');
            flCtx.fillStyle = g;
        } else {
            flCtx.fillStyle = 'rgba(125, 211, 252, 0.8)';
        }
        flCtx.fillRect(0, 0, 64, 64);
        _laserFlareSprite = canvas;
    }

    // 3. Sprite cacheado de mina de proximidad y baliza
    const mineAux = crearCanvasAuxiliar(64, 64);
    if (mineAux) {
        const { canvas, ctx: mCtx } = mineAux;
        const cx = 32, cy = 32, r = 16;
        mCtx.strokeStyle = '#333';
        mCtx.lineWidth = 4;
        for (let i = 0; i < 8; i++) {
            const angulo = (i / 8) * Math.PI * 2;
            mCtx.beginPath();
            mCtx.moveTo(cx, cy);
            mCtx.lineTo(cx + Math.cos(angulo) * r * 1.6, cy + Math.sin(angulo) * r * 1.6);
            mCtx.stroke();
        }
        if (typeof mCtx.createRadialGradient === 'function') {
            const grad = mCtx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 0, cx, cy, r * 1.5);
            grad.addColorStop(0, '#777');
            grad.addColorStop(0.5, '#555');
            grad.addColorStop(1, '#2a2a2a');
            mCtx.fillStyle = grad;
        } else {
            mCtx.fillStyle = '#555';
        }
        mCtx.strokeStyle = '#111';
        mCtx.lineWidth = 2.5;
        mCtx.beginPath();
        mCtx.arc(cx, cy, r, 0, Math.PI * 2);
        mCtx.fill();
        mCtx.stroke();
        _mineBodySprite = canvas;
    }

    const beaconAux = crearCanvasAuxiliar(48, 48);
    if (beaconAux) {
        const { canvas, ctx: bCtx } = beaconAux;
        if (typeof bCtx.createRadialGradient === 'function') {
            const g = bCtx.createRadialGradient(24, 24, 0, 24, 24, 22);
            g.addColorStop(0, 'rgba(255, 110, 110, 0.9)');
            g.addColorStop(1, 'rgba(255, 0, 0, 0)');
            bCtx.fillStyle = g;
            bCtx.beginPath();
            bCtx.arc(24, 24, 22, 0, Math.PI * 2);
            bCtx.fill();
        }
        bCtx.fillStyle = '#ff4444';
        bCtx.beginPath();
        bCtx.arc(24, 24, 8, 0, Math.PI * 2);
        bCtx.fill();
        _mineBeaconSprite = canvas;
    }
}

function getBulletSprite(color) {
    const key = color || '#ffdd77';
    if (_bulletSpriteCache[key] !== undefined) return _bulletSpriteCache[key];

    const aux = crearCanvasAuxiliar(72, 24);
    if (!aux) {
        _bulletSpriteCache[key] = null;
        return null;
    }

    const { canvas, ctx: bCtx } = aux;
    // Halo pre-renderizado una sola vez (cero shadowBlur en el game loop)
    bCtx.save();
    bCtx.shadowColor = key;
    bCtx.shadowBlur = 8;
    bCtx.fillStyle = 'rgba(255, 235, 205, 0.55)';
    bCtx.fillRect(8, 9, 44, 6);
    bCtx.fillStyle = key;
    bCtx.fillRect(34, 9, 20, 6);
    bCtx.fillStyle = '#ffffff';
    bCtx.fillRect(48, 9, 10, 6);
    bCtx.restore();

    _bulletSpriteCache[key] = canvas;
    return canvas;
}

/**
 * Precalienta todos los sprites offscreen y gradientes de armas para evitar tirones en el primer disparo.
 */
export function warmupWeaponRenderer(ctx) {
    asegurarSpritesArmas();
    getBulletSprite('#ffdd77');
    getBulletSprite('#ffb733');
    getBulletSprite('#ffffff');

    if (ctx && typeof ctx.createLinearGradient === 'function' && (!_hatchGradCache || _hatchGradCtx !== ctx)) {
        const g = ctx.createLinearGradient(0, -18, 0, 18);
        g.addColorStop(0, '#555');
        g.addColorStop(0.5, '#3d3d3d');
        g.addColorStop(1, '#2a2a2a');
        _hatchGradCache = g;
        _hatchGradCtx = ctx;
    }

    if (ctx && typeof ctx.drawImage === 'function') {
        ctx.save();
        ctx.globalAlpha = 0.001;
        const sprites = [
            _muzzleFlashSprite, _laserGlowStrip, _laserCoreStrip,
            _laserFlareSprite, _mineBodySprite, _mineBeaconSprite,
            _bulletSpriteCache['#ffdd77'], _bulletSpriteCache['#ffb733']
        ];
        for (let i = 0; i < sprites.length; i++) {
            if (sprites[i]) ctx.drawImage(sprites[i], -10, -10, 1, 1);
        }
        ctx.restore();
    }
}

function drawGatling(ctx, px, py, jugador, estadoJuego) {
    if (estadoJuego.armaActual !== 'gatling' && !estadoJuego.gatlingState.isRetracting) return;

    const gatlingState = estadoJuego.gatlingState;
    const deployProgress = gatlingState.deployProgress;
    const mount = getGatlingMountTransform(px, py, jugador, estadoJuego);

    ctx.save();
    ctx.translate(mount.x, mount.y);
    ctx.rotate(mount.angle);

    const hatchWidth = 50;
    const hatchHeight = 18;
    const openAngle = Math.PI / 2.2;

    if (!_hatchGradCache || _hatchGradCtx !== ctx) {
        const g = ctx.createLinearGradient(0, -hatchHeight, 0, hatchHeight);
        g.addColorStop(0, '#555');
        g.addColorStop(0.5, '#3d3d3d');
        g.addColorStop(1, '#2a2a2a');
        _hatchGradCache = g;
        _hatchGradCtx = ctx;
    }

    ctx.fillStyle = _hatchGradCache;
    ctx.strokeStyle = '#2a2a2a';
    ctx.lineWidth = 2;

    ctx.save(); ctx.rotate(-openAngle * deployProgress); ctx.beginPath(); ctx.rect(-hatchWidth / 2, -hatchHeight, hatchWidth, hatchHeight); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.rotate(openAngle * deployProgress); ctx.beginPath(); ctx.rect(-hatchWidth / 2, 0, hatchWidth, hatchHeight); ctx.fill(); ctx.stroke(); ctx.restore();

    if (deployProgress > 0) {
        const gunDeployOffset = 20 * deployProgress;
        ctx.translate(0, gunDeployOffset);

        let rotation = 0;
        if (gatlingState.isSpinning) {
            const spinProgress = 1 - (gatlingState.spinTimer / WEAPON_CONFIG.gatling.spinUpTime);
            rotation = spinProgress * spinProgress * 40 * estadoJuego.tiempoTranscurrido;
        } else if (gatlingState.isFiring) {
            rotation = 40 * estadoJuego.tiempoTranscurrido;
        }

        const numBarrels = 6;
        const barrelLength = 35;
        const barrelDist = 7;
        ctx.fillStyle = '#4a4a4a';
        for (let i = 0; i < numBarrels; i++) {
            const angle = (i / numBarrels) * Math.PI * 2 + rotation;
            const barrelX = Math.cos(angle) * barrelDist;
            const barrelY = Math.sin(angle) * barrelDist;
            ctx.fillRect(barrelX, barrelY - 2.5, barrelLength, 5);
        }
    }
    ctx.restore();
}

function drawMuzzleFlashes(ctx) {
    if (muzzleFlashes.length === 0) return;
    asegurarSpritesArmas();

    for (let i = 0; i < muzzleFlashes.length; i++) {
        const flash = muzzleFlashes[i];
        const alpha = flash.vida / flash.vidaMax;
        if (alpha <= 0) continue;
        const size = flash.size * alpha;

        ctx.save();
        ctx.translate(flash.x, flash.y);
        ctx.rotate(flash.angle + Math.random() * 0.5 - 0.25);

        if (_muzzleFlashSprite) {
            ctx.globalAlpha = alpha;
            ctx.drawImage(_muzzleFlashSprite, -size, -size, size * 2, size * 2);
        } else {
            ctx.fillStyle = `rgba(255, 235, 190, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(0, -size);
            ctx.lineTo(size * 0.3, 0);
            ctx.lineTo(0, size);
            ctx.lineTo(-size * 0.3, 0);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }
}

function drawLaser(ctx, px, py, jugador, estadoJuego, W) {
    if (!estadoJuego.laserActivo) return;
    asegurarSpritesArmas();

    const cannon = getCannonTransform(px, py, jugador, estadoJuego);
    const energyRatio = estadoJuego.laserEnergia / estadoJuego.laserMaxEnergia;
    const time = estadoJuego.tiempoTranscurrido;
    const beamWidth = (20 + Math.sin(time * 60) * 3) * energyRatio;
    const length = W * 1.5;

    ctx.save();
    ctx.translate(cannon.x, cannon.y);
    ctx.rotate(cannon.angle);

    const glowWidth = beamWidth * 2.5;
    if (_laserGlowStrip) {
        ctx.globalAlpha = energyRatio * 0.85;
        ctx.drawImage(_laserGlowStrip, 0, -glowWidth / 2, length, glowWidth);
    } else {
        ctx.fillStyle = `rgba(0, 229, 255, ${energyRatio * 0.25})`;
        ctx.fillRect(0, -glowWidth / 2, length, glowWidth);
    }

    if (thrusterPatternReady && thrusterPattern && beamWidth > 0 && thrusterPatternHeight > 0) {
        const patScaleY = beamWidth / thrusterPatternHeight;
        ctx.save();
        ctx.translate(thrusterPatternOffsetX, -beamWidth / 2);
        ctx.scale(1, patScaleY);
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = thrusterPattern;
        ctx.globalAlpha = 0.85 * energyRatio;
        ctx.fillRect(-thrusterPatternOffsetX, 0, length, thrusterPatternHeight);
        ctx.restore();
    }

    const coreWidth = beamWidth * 0.25;
    if (_laserCoreStrip) {
        ctx.globalAlpha = energyRatio;
        ctx.drawImage(_laserCoreStrip, 0, -coreWidth / 2, length, coreWidth);
    } else {
        ctx.fillStyle = `rgba(255, 255, 255, ${energyRatio})`;
        ctx.fillRect(0, -coreWidth / 2, length, coreWidth);
    }

    ctx.globalCompositeOperation = 'lighter';
    const flareRadius = beamWidth * 0.8;
    if (_laserFlareSprite) {
        ctx.globalAlpha = energyRatio;
        ctx.drawImage(_laserFlareSprite, -flareRadius, -flareRadius, flareRadius * 2, flareRadius * 2);
    }

    ctx.fillStyle = '#e0f7fa';
    for (let i = 0; i < 10; i++) {
        if (Math.random() > energyRatio) continue;
        const pX = Math.random() * length;
        const pY = (Math.random() - 0.5) * beamWidth;
        const pSize = Math.random() * 2 + 1;
        ctx.globalAlpha = Math.random() * 0.8;
        ctx.fillRect(pX - pSize, pY - pSize, pSize * 2, pSize * 2);
    }
    ctx.restore();
}

function drawHarpoon(ctx, px, py, jugador, estadoJuego) {
    if (!jugador.garra) return;

    const cannon = getCannonTransform(px, py, jugador, estadoJuego);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cannon.x, cannon.y);
    ctx.lineTo(jugador.garra.x, jugador.garra.y);
    ctx.strokeStyle = '#0d1b26';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(jugador.garra.x, jugador.garra.y);
    ctx.rotate(Math.atan2(jugador.garra.dy, jugador.garra.dx));
    if (harpoonReady && harpoonImg) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(harpoonImg, -4, -12, 40, 24);
    } else {
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#0d1b26';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(20, 0);
        ctx.lineTo(10, -8);
        ctx.lineTo(10, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }
    ctx.restore();
}

function drawTorpedoes(ctx) {
    for (let i = 0; i < torpedos.length; i++) {
        const t = torpedos[i];
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.angle);
        if (torpedoReady && torpedoImg) {
            const drawW = t.w * 1.6;
            const drawH = t.h * 2.4;
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(torpedoImg, -drawW / 2, -drawH / 2, drawW, drawH);
        } else {
            ctx.fillStyle = '#ffcc00';
            ctx.beginPath();
            ctx.moveTo(-t.w / 2, -t.h / 2);
            ctx.lineTo(t.w / 2 - t.h, -t.h / 2);
            ctx.arc(t.w / 2 - t.h, 0, t.h / 2, -Math.PI / 2, Math.PI / 2);
            ctx.lineTo(-t.w / 2, t.h / 2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 200, 100, 0.7)';
            ctx.beginPath();
            ctx.arc(-t.w / 2, 0, t.h / 1.5, -Math.PI / 2, Math.PI / 2);
            ctx.fill();
        }
        ctx.restore();
    }
}

function drawProjectiles(ctx) {
    for (let i = 0; i < proyectiles.length; i++) {
        const p = proyectiles[i];
        if (p.isMenuEffect) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            ctx.restore();
            continue;
        }

        const alpha = p.vida / (p.vidaMax || 1.0);
        if (alpha <= 0) continue;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.globalAlpha = alpha;

        const bulletSprite = getBulletSprite(p.color);
        if (bulletSprite) {
            const drawLen = Math.max(28, p.w * 4.5);
            const drawH = Math.max(12, p.h * 3.5);
            ctx.drawImage(bulletSprite, -drawLen * 0.8, -drawH * 0.5, drawLen, drawH);
        } else {
            const tailLength = p.w * 3.5;
            ctx.fillStyle = p.color || '#ffdd77';
            ctx.fillRect(-tailLength, -p.h / 2, tailLength, p.h);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, -p.h / 2, p.w * 0.5, p.h);
        }
        ctx.restore();
    }
}

function drawMines(ctx, estadoJuego) {
    if (minas.length === 0) return;
    asegurarSpritesArmas();

    const pulso = 1 + Math.sin(estadoJuego.tiempoTranscurrido * 10) * 0.15;
    const luzActiva = Math.floor(estadoJuego.tiempoTranscurrido * 3) % 2 === 0;
    const rot = estadoJuego.tiempoTranscurrido * 0.2;

    for (let i = 0; i < minas.length; i++) {
        const m = minas[i];
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.scale(pulso, pulso);

        if (_mineBodySprite) {
            ctx.save();
            ctx.rotate(rot);
            const drawSize = m.r * 4;
            ctx.drawImage(_mineBodySprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
            ctx.restore();
        } else {
            ctx.fillStyle = '#555';
            ctx.beginPath();
            ctx.arc(0, 0, m.r, 0, Math.PI * 2);
            ctx.fill();
        }

        if (luzActiva) {
            if (_mineBeaconSprite) {
                const beaconSize = m.r * 2.4;
                ctx.drawImage(_mineBeaconSprite, -beaconSize / 2, -beaconSize / 2, beaconSize, beaconSize);
            } else {
                ctx.fillStyle = '#ff4444';
                ctx.beginPath();
                ctx.arc(0, 0, m.r * 0.35, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }
}

/**
 * Renderiza las armas activas, proyectiles, láser, garfio, torpedos y minas del jugador.
 */
export function drawWeapons(dCtx) {
    const { ctx, estadoJuego, jugador, px, py, W } = dCtx;
    drawGatling(ctx, px, py, jugador, estadoJuego);
    drawMuzzleFlashes(ctx);
    drawLaser(ctx, px, py, jugador, estadoJuego, W);
    drawHarpoon(ctx, px, py, jugador, estadoJuego);
    drawTorpedoes(ctx);
    drawProjectiles(ctx);
    drawMines(ctx, estadoJuego);
}

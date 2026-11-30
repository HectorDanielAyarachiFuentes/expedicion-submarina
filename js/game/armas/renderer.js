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

    const hatchGrad = ctx.createLinearGradient(0, -hatchHeight, 0, hatchHeight);
    hatchGrad.addColorStop(0, '#555');
    hatchGrad.addColorStop(0.5, '#3d3d3d');
    hatchGrad.addColorStop(1, '#2a2a2a');

    ctx.fillStyle = hatchGrad;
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
        for (let i = 0; i < numBarrels; i++) {
            const angle = (i / numBarrels) * Math.PI * 2 + rotation;
            const barrelX = Math.cos(angle) * barrelDist;
            const barrelY = Math.sin(angle) * barrelDist;
            ctx.fillStyle = '#4a4a4a';
            ctx.fillRect(barrelX, barrelY - 2.5, barrelLength, 5);
        }
    }
    ctx.restore();
}

function drawMuzzleFlashes(ctx) {
    for (const flash of muzzleFlashes) {
        ctx.save();
        ctx.translate(flash.x, flash.y);
        ctx.rotate(flash.angle + Math.random() * 0.5 - 0.25);

        const alpha = flash.vida / flash.vidaMax;
        const size = flash.size * alpha;

        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
        grad.addColorStop(0, `rgba(255, 255, 220, ${alpha})`);
        grad.addColorStop(0.3, `rgba(255, 220, 180, ${alpha * 0.8})`);
        grad.addColorStop(1, 'rgba(255, 180, 100, 0)');
        ctx.fillStyle = grad;

        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.lineTo(size * 0.3, 0);
        ctx.lineTo(0, size);
        ctx.lineTo(-size * 0.3, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
}

function drawLaser(ctx, px, py, jugador, estadoJuego, W) {
    if (!estadoJuego.laserActivo) return;

    const cannon = getCannonTransform(px, py, jugador, estadoJuego);
    const energyRatio = estadoJuego.laserEnergia / estadoJuego.laserMaxEnergia;
    const time = estadoJuego.tiempoTranscurrido;
    const beamWidth = (20 + Math.sin(time * 60) * 3) * energyRatio;
    const length = W * 1.5;

    ctx.save();
    ctx.translate(cannon.x, cannon.y);
    ctx.rotate(cannon.angle);

    const glowWidth = beamWidth * 2.5;
    const glowGrad = ctx.createLinearGradient(0, -glowWidth / 2, 0, glowWidth / 2);
    glowGrad.addColorStop(0, 'rgba(0, 229, 255, 0)');
    glowGrad.addColorStop(0.5, `rgba(0, 229, 255, ${energyRatio * 0.42})`);
    glowGrad.addColorStop(1, 'rgba(0, 229, 255, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, -glowWidth / 2, length, glowWidth);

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
    const coreGrad = ctx.createLinearGradient(0, -coreWidth / 2, 0, coreWidth / 2);
    coreGrad.addColorStop(0, 'rgba(224, 247, 250, 0)');
    coreGrad.addColorStop(0.5, `rgba(255, 255, 255, ${energyRatio})`);
    coreGrad.addColorStop(1, 'rgba(224, 247, 250, 0)');
    ctx.fillStyle = coreGrad;
    ctx.fillRect(0, -coreWidth / 2, length, coreWidth);

    ctx.globalCompositeOperation = 'lighter';
    const flareRadius = beamWidth * 0.8;
    const flareGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, flareRadius);
    flareGrad.addColorStop(0, `rgba(255, 255, 255, ${energyRatio * 0.95})`);
    flareGrad.addColorStop(0.35, `rgba(125, 211, 252, ${energyRatio * 0.75})`);
    flareGrad.addColorStop(1, 'rgba(0, 229, 255, 0)');
    ctx.fillStyle = flareGrad;
    ctx.beginPath();
    ctx.arc(0, 0, flareRadius, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 10; i++) {
        if (Math.random() > energyRatio) continue;
        const pX = Math.random() * length;
        const pY = (Math.random() - 0.5) * beamWidth;
        const pSize = Math.random() * 2 + 1;
        ctx.fillStyle = `rgba(224, 247, 250, ${Math.random() * 0.8})`;
        ctx.beginPath();
        ctx.arc(pX, pY, pSize, 0, Math.PI * 2);
        ctx.fill();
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
    for (const t of torpedos) {
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.angle);
        if (torpedoReady && torpedoImg) {
            const drawW = t.w * 1.6;
            const drawH = t.h * 2.4;
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(torpedoImg, -drawW / 2, -drawH / 2, drawW, drawH);
        } else {
            const grad = ctx.createLinearGradient(-t.w / 2, 0, t.w / 2, 0);
            grad.addColorStop(0, '#ffdd99');
            grad.addColorStop(0.5, '#ffcc00');
            grad.addColorStop(1, '#ffaa00');
            ctx.fillStyle = grad;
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
    for (const p of proyectiles) {
        if (p.isMenuEffect) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            ctx.restore();
            continue;
        }

        ctx.save();
        const tailLength = p.w * 3.5;
        const angle = Math.atan2(p.vy, p.vx);
        const alpha = p.vida / (p.vidaMax || 1.0);

        ctx.translate(p.x, p.y);
        ctx.rotate(angle);

        ctx.shadowColor = `rgba(255, 221, 119, ${alpha * 0.8})`;
        ctx.shadowBlur = 12;

        ctx.fillStyle = `rgba(255, 235, 205, ${alpha * 0.6})`;
        ctx.fillRect(-tailLength, -p.h / 2, tailLength, p.h);

        ctx.fillStyle = `rgba(255, 221, 119, ${alpha * 0.9})`;
        ctx.fillRect(-p.w, -p.h / 2, p.w, p.h);

        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.fillRect(0, -p.h / 2, p.w * 0.5, p.h);
        ctx.restore();
    }
}

function drawMines(ctx, estadoJuego) {
    for (const m of minas) {
        ctx.save();
        ctx.translate(m.x, m.y);
        const pulso = 1 + Math.sin(estadoJuego.tiempoTranscurrido * 10) * 0.15;
        ctx.scale(pulso, pulso);
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 3;
        for (let i = 0; i < 8; i++) {
            const angulo = (i / 8) * Math.PI * 2 + estadoJuego.tiempoTranscurrido * 0.2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(angulo) * m.r * 1.6, Math.sin(angulo) * m.r * 1.6);
            ctx.stroke();
        }
        const grad = ctx.createRadialGradient(-m.r * 0.3, -m.r * 0.3, 0, 0, 0, m.r * 1.5);
        grad.addColorStop(0, '#777');
        grad.addColorStop(0.5, '#555');
        grad.addColorStop(1, '#2a2a2a');
        ctx.fillStyle = grad;
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const luzActiva = Math.floor(estadoJuego.tiempoTranscurrido * 3) % 2 === 0;
        if (luzActiva) {
            const glowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, m.r * 0.6);
            glowGrad.addColorStop(0, 'rgba(255, 100, 100, 0.8)');
            glowGrad.addColorStop(1, 'rgba(255, 0, 0, 0)');
            ctx.fillStyle = glowGrad;
            ctx.beginPath(); ctx.arc(0, 0, m.r * 0.6, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ff4444';
            ctx.beginPath(); ctx.arc(0, 0, m.r * 0.3, 0, Math.PI * 2); ctx.fill();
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

'use strict';

/**
 * Renderizado y utilidades geométricas del Jefe Mierdei (Nivel 7).
 */

let laserPattern = null;
let laserPatternReady = false;
let laserPatternWidth = 256;
let laserPatternHeight = 64;

export function cargarPatronLaserMierdei(cargarImagen, ctx) {
    laserPatternReady = false;
    cargarImagen('js/svg/laser_boss.svg', (img) => {
        if (!img) {
            console.error("No se pudo cargar el patrón de láser SVG desde el archivo.");
            return;
        }
        const patternCanvas = document.createElement('canvas');
        const patW = img.width || 256;
        const patH = img.height || 64;
        patternCanvas.width = patW;
        patternCanvas.height = patH;
        const patternCtx = patternCanvas.getContext('2d');
        if (!patternCtx) return;
        patternCtx.drawImage(img, 0, 0, patW, patH);
        laserPattern = ctx.createPattern(patternCanvas, 'repeat-x');
        laserPatternWidth = patW;
        laserPatternHeight = patH;
        laserPatternReady = true;
    });
}

export function distanciaPuntoARecta(px, py, x1, y1, x2, y2) {
    const numerador = Math.abs((y2 - y1) * px - (x2 - x1) * py + x2 * y1 - y2 * x1);
    const denominador = Math.sqrt((y2 - y1) ** 2 + (x2 - x1) ** 2);
    return denominador === 0 ? Infinity : numerador / denominador;
}

export function estaEntrePuntos(px, py, x1, y1, x2, y2) {
    const dotProduct = (px - x1) * (x2 - x1) + (py - y1) * (y2 - y1);
    const lengthSquared = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    return dotProduct >= 0 && dotProduct <= lengthSquared;
}

export function dibujarJefeMierdei(ctx, jefe, patternOffsetY, mierdeiImg, MIERDEI_SPRITE_DATA) {
    ctx.save();
    let flashOverlayAlpha = 0;
    if (jefe.estado === 'muriendo') {
        const dyingProgress = 1 - (jefe.timerMuerte / 4.0);
        ctx.globalAlpha = Math.max(0, 1 - dyingProgress);
        flashOverlayAlpha = Math.min(0.85, 0.25 + dyingProgress * 0.6);
    } else if (jefe.timerGolpe > 0) {
        flashOverlayAlpha = 0.7;
    }

    const shakeX = jefe.shake ? (Math.random() - 0.5) * jefe.shake : 0;
    const shakeY = jefe.shake ? (Math.random() - 0.5) * jefe.shake : 0;
    ctx.translate(jefe.x + shakeX, jefe.y + shakeY);
    if (jefe.direccion > 0) ctx.scale(-1, 1);

    if (MIERDEI_SPRITE_DATA) {
        const frameData = MIERDEI_SPRITE_DATA.frames[jefe.frame];
        if (frameData) {
            const { x: sx, y: sy, w: sWidth, h: sHeight } = frameData.rect;
            const dHeight = jefe.w / (sWidth / sHeight);
            ctx.drawImage(mierdeiImg, sx, sy, sWidth, sHeight, -jefe.w / 2, -dHeight / 2, jefe.w, dHeight);
            if (flashOverlayAlpha > 0) {
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = flashOverlayAlpha;
                ctx.drawImage(mierdeiImg, sx, sy, sWidth, sHeight, -jefe.w / 2, -dHeight / 2, jefe.w, dHeight);
            }
        }
    }
    ctx.restore();

    for (const bomba of jefe.bombas) {
        if (!MIERDEI_SPRITE_DATA) continue;
        const frameData = MIERDEI_SPRITE_DATA.frames[bomba.frame];
        if (!frameData) continue;

        ctx.save();
        ctx.translate(bomba.x, bomba.y);
        ctx.rotate(bomba.rotacion);
        const { x: sx, y: sy, w: sWidth, h: sHeight } = frameData.rect;
        const dHeight = bomba.w / (sWidth / sHeight);
        ctx.drawImage(mierdeiImg, sx, sy, sWidth, sHeight, -bomba.w / 2, -dHeight / 2, bomba.w, dHeight);
        ctx.restore();
    }

    for (const laser of jefe.lasers) {
        let targetX, targetY, beamWidth;
        if (laser.tipo === 'sweep') {
            targetX = laser.x + Math.cos(laser.currentAngle) * laser.length;
            targetY = laser.y + Math.sin(laser.currentAngle) * laser.length;
            beamWidth = laser.width;
        } else {
            targetX = laser.targetX;
            targetY = laser.targetY;
            beamWidth = 60;
        }

        const intensity = Math.min(1, laser.timer / laser.duration);
        beamWidth *= intensity;

        const dx = targetX - laser.x;
        const dy = targetY - laser.y;
        const angle = Math.atan2(dy, dx);
        const length = Math.hypot(dx, dy);

        ctx.save();
        ctx.translate(laser.x, laser.y);
        ctx.rotate(angle);

        const coreWidth = 12 * intensity;
        const coreGrad = ctx.createLinearGradient(0, -coreWidth, 0, coreWidth);
        coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        coreGrad.addColorStop(0.5, `rgba(255, 255, 255, ${intensity * 0.9})`);
        coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = coreGrad;
        ctx.fillRect(0, -coreWidth, length, coreWidth * 2);

        if (laserPatternReady && laserPattern && beamWidth > 0 && laserPatternHeight > 0) {
            const scrollX = patternOffsetY % laserPatternWidth;
            const patScaleY = beamWidth / laserPatternHeight;
            ctx.save();
            ctx.translate(scrollX, -beamWidth / 2);
            ctx.scale(1, patScaleY);
            ctx.fillStyle = laserPattern;
            ctx.globalAlpha = 0.9 * intensity;
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillRect(-scrollX, 0, length, laserPatternHeight);
            ctx.restore();
        } else {
            ctx.fillStyle = `rgba(255, 50, 50, ${0.4 * intensity})`;
            ctx.fillRect(0, -beamWidth / 2, length, beamWidth);
        }
        ctx.restore();

        if (intensity > 0.5) {
            ctx.fillStyle = '#ffffff';
            ctx.font = '16px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.save();
            ctx.translate((laser.x + targetX) / 2, (laser.y + targetY) / 2);
            ctx.rotate(dx < 0 ? angle + Math.PI : angle);
            ctx.fillText('RAYO AJUSTADOR', 0, 0);
            ctx.restore();
        }
    }
}

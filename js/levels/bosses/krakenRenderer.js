'use strict';

/**
 * Renderizado del Kraken (Nivel 3): cuerpo 3D, tentáculos curvos, ojos reactivos y ataques de barrido.
 */

function dibujarTentaculoDetallado(ctx, enraged, anguloBase, largo, fase, tiempo) {
    const speedMult = enraged ? 4 : 2;
    const ampMult = enraged ? 1.5 : 1.0;

    const a = anguloBase + Math.sin(tiempo * speedMult + fase) * 0.3 * ampMult;
    const midX = Math.cos(a) * largo * 0.5;
    const midY = Math.sin(a) * largo * 0.5;
    const endX = Math.cos(a + Math.sin(tiempo * (speedMult * 0.8) + fase) * 0.5) * largo;
    const endY = Math.sin(a + Math.sin(tiempo * (speedMult * 0.8) + fase) * 0.5) * largo;

    ctx.strokeStyle = enraged ? '#7f1d1d' : '#4a0e78';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();

    ctx.strokeStyle = enraged ? '#b91c1c' : '#7c3aed';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();

    ctx.fillStyle = enraged ? '#fca5a5' : '#e9d5ff';
    for (let i = 0.2; i < 0.9; i += 0.15) {
        const mt = 1 - i;
        const tx = 2 * mt * i * midX + i * i * endX;
        const ty = 2 * mt * i * midY + i * i * endY;
        ctx.beginPath();
        ctx.arc(tx, ty, (1 - i) * 6 + 2, 0, Math.PI * 2);
        ctx.fill();
    }
}

function dibujarOjoKraken(ctx, jefe, jugador, x, y, tam, breath, time, clamp, muriendo) {
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = muriendo ? '#ff4400' : (jefe.enraged ? '#fef3c7' : '#fff');
    ctx.beginPath();
    ctx.arc(0, 0, tam, 0, Math.PI * 2);
    ctx.fill();

    if (!muriendo) {
        ctx.strokeStyle = 'rgba(0,0,0,0.2)';
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    ctx.fillStyle = muriendo ? '#ff0000' : (jefe.enraged ? '#dc2626' : '#2563eb');
    let mirarX = 0;
    let mirarY = 0;
    if (muriendo) {
        const pupilaAng = time * 8 * (x < 0 ? 1 : -1);
        mirarX = Math.cos(pupilaAng) * tam * 0.3;
        mirarY = Math.sin(pupilaAng) * tam * 0.3;
    } else if (jugador) {
        const worldEyeX = jefe.x + (x * breath);
        const worldEyeY = jefe.y + (y * breath);
        mirarX = clamp((jugador.x - worldEyeX) * 0.2, -tam * 0.4, tam * 0.4);
        mirarY = clamp((jugador.y - worldEyeY) * 0.2, -tam * 0.4, tam * 0.4);
    }

    ctx.beginPath();
    ctx.arc(mirarX, mirarY, tam * 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#000';
    ctx.beginPath();
    if (!muriendo && jefe.enraged) {
        ctx.ellipse(mirarX, mirarY, 3, tam * 0.45, 0, 0, Math.PI * 2);
    } else {
        ctx.arc(mirarX, mirarY, tam * 0.25, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(mirarX - 5, mirarY - 5, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function dibujarCuerpoKraken(ctx, jefe, jugador, time, clamp, muriendo) {
    if (muriendo) {
        const progreso = 1 - (jefe.timerMuerte / 2.5);
        for (let idx = 0; idx < jefe.tentaculos.length; idx++) {
            const t = jefe.tentaculos[idx];
            const angulo = t.angulo + progreso * Math.PI * (idx % 2 === 0 ? 1 : -1);
            const largo = t.largo * (1 + progreso * 1.5);
            dibujarTentaculoDetallado(ctx, jefe.enraged, angulo, largo, t.fase, time);
        }
    } else {
        for (let idx = 0; idx < jefe.tentaculos.length; idx++) {
            const t = jefe.tentaculos[idx];
            dibujarTentaculoDetallado(ctx, jefe.enraged, t.angulo, t.largo, t.fase, time);
        }
    }

    const breath = muriendo ? 1.0 : 1 + Math.sin(time * 2) * 0.03;
    ctx.save();
    ctx.scale(breath, breath);

    const gradBody = ctx.createRadialGradient(-20, -20, 10, 0, 0, jefe.w / 2);
    if (muriendo) {
        gradBody.addColorStop(0, '#ff8c00');
        gradBody.addColorStop(0.4, '#dc2626');
        gradBody.addColorStop(1, '#1a0000');
    } else if (jefe.enraged) {
        gradBody.addColorStop(0, '#ef4444');
        gradBody.addColorStop(0.5, '#b91c1c');
        gradBody.addColorStop(1, '#450a0a');
    } else {
        gradBody.addColorStop(0, '#a78bfa');
        gradBody.addColorStop(0.5, '#7c3aed');
        gradBody.addColorStop(1, '#4c1d95');
    }

    ctx.fillStyle = gradBody;
    ctx.beginPath();
    ctx.ellipse(0, 0, jefe.w / 2, jefe.h / 2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    for (let k = 0; k < 5; k++) {
        ctx.beginPath();
        ctx.arc(Math.cos(k * 2.5) * 40, Math.sin(k * 3.0) * 80, 8 + k, 0, Math.PI * 2);
        ctx.fill();
    }

    if (!muriendo && jefe.estado === 'attacking_spiral') {
        const pulse = Math.sin(time * 15) * 0.5 + 0.5;
        ctx.fillStyle = `rgba(255, 100, 100, ${pulse * 0.6})`;
        ctx.beginPath();
        ctx.arc(0, 0, 60, 0, Math.PI * 2);
        ctx.fill();
    }

    dibujarOjoKraken(ctx, jefe, jugador, -40, -50, 28, breath, time, clamp, muriendo);
    dibujarOjoKraken(ctx, jefe, jugador, 40, -50, 28, breath, time, clamp, muriendo);

    ctx.restore();
}

function dibujarAtaqueSmash(ctx, jefe, W, time) {
    if (jefe.estado !== 'attacking_smash' || !jefe.datosAtaque) return;

    if (jefe.datosAtaque.carga > 0) {
        const y = jefe.datosAtaque.y;
        const chargeRatio = 1 - (jefe.datosAtaque.carga / 1.2);
        const intensity = 0.5 + chargeRatio * 0.5;
        const shake = 2 * intensity;

        ctx.save();
        const glowWidth = 30 + Math.sin(time * 20) * 10;
        ctx.fillStyle = jefe.enraged
            ? `rgba(255, 50, 50, ${intensity * 0.4})`
            : `rgba(200, 50, 255, ${intensity * 0.3})`;
        ctx.fillRect(0, y - glowWidth / 2, W, glowWidth);

        const coreWidth = (4 + chargeRatio * 6) + Math.random() * 2;
        const offsetCore = (Math.random() - 0.5) * shake;
        ctx.fillStyle = jefe.enraged ? 'rgba(255, 0, 0, 0.35)' : 'rgba(208, 0, 255, 0.35)';
        ctx.fillRect(0, y - coreWidth * 1.4 + offsetCore, W, coreWidth * 2.8);
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, y - coreWidth / 2 + offsetCore, W, coreWidth);

        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x < W; x += 15) {
            ctx.lineTo(x, y + (Math.random() - 0.5) * 30 * intensity);
        }
        ctx.strokeStyle = jefe.enraged ? 'rgba(255, 60, 60, 0.35)' : 'rgba(208, 0, 255, 0.35)';
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.strokeStyle = jefe.enraged ? '#ff9999' : '#e0b0ff';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = jefe.enraged ? '#ffcc00' : '#88ffff';
        for (let i = 0; i < 10; i++) {
            const px = (time * 800 + i * 150) % W;
            const py = y + Math.sin(px * 0.05 + time * 10) * 40;
            ctx.globalAlpha = Math.max(0, 1 - Math.abs(py - y) / 40);
            ctx.beginPath();
            ctx.arc(px, py, Math.random() * 3 + 1, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
        return;
    }

    const tentaculoX = W - jefe.datosAtaque.progreso * (W + 200);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tentaculoX + 400, jefe.datosAtaque.y - 45);
    const midX = tentaculoX + 200;
    ctx.quadraticCurveTo(midX, jefe.datosAtaque.y - 10, tentaculoX, jefe.datosAtaque.y);
    ctx.quadraticCurveTo(midX, jefe.datosAtaque.y + 10, tentaculoX + 400, jefe.datosAtaque.y + 45);
    ctx.strokeStyle = jefe.enraged ? 'rgba(255, 0, 0, 0.25)' : 'rgba(136, 19, 55, 0.3)';
    ctx.lineWidth = 22;
    ctx.stroke();
    ctx.fillStyle = jefe.enraged ? '#991b1b' : '#be123c';
    ctx.strokeStyle = jefe.enraged ? '#7f1d1d' : '#881337';
    ctx.lineWidth = 10;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

/**
 * Dibuja al Kraken completo junto con su secuencia de muerte y sus ataques de pantalla.
 */
export function dibujarKraken(ctx, jefe, jugador, W, time, clamp) {
    if (!ctx || !jefe) return;
    ctx.save();

    if (jefe.muriendo) {
        const progreso = 1 - (jefe.timerMuerte / 2.5);
        const alpha = progreso < 0.5 ? 1.0 : 1.0 - ((progreso - 0.5) * 2);
        ctx.globalAlpha = Math.max(0, alpha);

        const escala = 1 + Math.sin(progreso * Math.PI) * 0.3;
        ctx.translate(jefe.x + (jefe.shakeX || 0), jefe.y + (jefe.shakeY || 0));
        ctx.scale(escala, escala);

        dibujarCuerpoKraken(ctx, jefe, jugador, time, clamp, true);

        const flickerFreq = 10 + progreso * 30;
        if (Math.sin(time * flickerFreq) > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.max(0, alpha * 0.65);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.ellipse(0, 0, jefe.w / 2, jefe.h / 2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        ctx.restore();
        return;
    }

    if (jefe.enraged) {
        ctx.translate((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
    }

    ctx.save();
    ctx.translate(jefe.x, jefe.y);
    dibujarCuerpoKraken(ctx, jefe, jugador, time, clamp, false);
    if (jefe.timerGolpe > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.ellipse(0, 0, jefe.w / 2, jefe.h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    dibujarAtaqueSmash(ctx, jefe, W, time);
    ctx.restore();
}

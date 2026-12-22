'use strict';

// =================================================================================
//  SISTEMA DE RADAR Y SONAR SUBMARINO (CACHÉ OFFSCREEN + DIRTY RECT)
// =================================================================================

import { clamp } from './utils.js';

export const SONAR_SWEEP_SPEED = 2.0;
export const SONAR_RADIUS = 65;
export const SONAR_WORLD_RADIUS = 2800;
export const PADDING = 20;

const SONAR_WORLD_RADIUS_SQ = SONAR_WORLD_RADIUS * SONAR_WORLD_RADIUS;
const CACHE_PAD = 8;
const CACHE_SIZE = (SONAR_RADIUS + CACHE_PAD) * 2;
const CACHE_CENTER = CACHE_SIZE / 2;

let _sonarCachesReady = false;
let _sonarBaseCanvas = null;
let _sonarSweepCanvas = null;
let _octagonLocalPath = null;
let _sonarHasDrawn = false;
let _prevCenterX = 0;
let _prevCenterY = 0;

function asegurarCachesSonar() {
    if (_sonarCachesReady) return;
    _sonarCachesReady = true;

    if (typeof Path2D !== 'undefined') {
        const path = new Path2D();
        const sides = 8;
        for (let i = 0; i < sides; i++) {
            const angle = (i / sides) * Math.PI * 2 - Math.PI / sides;
            const x = SONAR_RADIUS * Math.cos(angle);
            const y = SONAR_RADIUS * Math.sin(angle);
            if (i === 0) path.moveTo(x, y);
            else path.lineTo(x, y);
        }
        path.closePath();
        _octagonLocalPath = path;
    }

    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return;

    // 1. Fondo estático del sonar + retícula + borde exterior
    const base = document.createElement('canvas');
    if (base && typeof base.getContext === 'function') {
        base.width = CACHE_SIZE;
        base.height = CACHE_SIZE;
        const bCtx = base.getContext('2d');
        if (bCtx && typeof bCtx.fillRect === 'function') {
            bCtx.save();
            bCtx.translate(CACHE_CENTER, CACHE_CENTER);
            if (_octagonLocalPath) {
                bCtx.save();
                bCtx.clip(_octagonLocalPath);
                if (typeof bCtx.createLinearGradient === 'function') {
                    const bgGrad = bCtx.createLinearGradient(-SONAR_RADIUS, -SONAR_RADIUS, SONAR_RADIUS, SONAR_RADIUS);
                    bgGrad.addColorStop(0, 'rgba(0, 59, 142, 0.7)');
                    bgGrad.addColorStop(1, 'rgba(6, 19, 31, 0.5)');
                    bCtx.fillStyle = bgGrad;
                } else {
                    bCtx.fillStyle = 'rgba(0, 40, 90, 0.65)';
                }
                bCtx.fill(_octagonLocalPath);

                bCtx.strokeStyle = 'rgba(126, 203, 255, 0.2)';
                bCtx.lineWidth = 1;
                if (typeof bCtx.setLineDash === 'function') bCtx.setLineDash([2, 4]);
                for (let i = 1; i <= 3; i++) {
                    const radius = SONAR_RADIUS * (i / 3);
                    bCtx.beginPath();
                    for (let j = 0; j < 8; j++) {
                        const angle = (j / 8) * Math.PI * 2 - Math.PI / 8;
                        const x = radius * Math.cos(angle);
                        const y = radius * Math.sin(angle);
                        if (j === 0) bCtx.moveTo(x, y);
                        else bCtx.lineTo(x, y);
                    }
                    bCtx.closePath();
                    bCtx.stroke();
                }
                if (typeof bCtx.setLineDash === 'function') bCtx.setLineDash([]);

                bCtx.lineWidth = 0.5;
                for (let i = 0; i < 8; i++) {
                    const angle = (i / 8) * Math.PI * 2 - Math.PI / 8;
                    bCtx.beginPath();
                    bCtx.moveTo(0, 0);
                    bCtx.lineTo(Math.cos(angle) * SONAR_RADIUS, Math.sin(angle) * SONAR_RADIUS);
                    bCtx.stroke();
                }

                bCtx.fillStyle = '#87CEEB';
                bCtx.fillRect(-6, -1.5, 12, 3);
                bCtx.fillRect(-1.5, -6, 3, 12);
                bCtx.restore();

                bCtx.strokeStyle = 'rgba(126, 203, 255, 0.6)';
                bCtx.lineWidth = 2;
                bCtx.stroke(_octagonLocalPath);

                bCtx.strokeStyle = '#ffdd77';
                bCtx.lineWidth = 4;
                bCtx.beginPath();
                const a1 = -Math.PI / 8;
                const a2 = Math.PI / 8;
                bCtx.moveTo(SONAR_RADIUS * Math.cos(a1), SONAR_RADIUS * Math.sin(a1));
                bCtx.lineTo(SONAR_RADIUS * Math.cos(a2), SONAR_RADIUS * Math.sin(a2));
                bCtx.stroke();
            }
            bCtx.restore();
            _sonarBaseCanvas = base;
        }
    }

    // 2. Haz giratorio del sonar pre-renderizado
    const sweep = document.createElement('canvas');
    if (sweep && typeof sweep.getContext === 'function') {
        sweep.width = CACHE_SIZE;
        sweep.height = CACHE_SIZE;
        const sCtx = sweep.getContext('2d');
        if (sCtx && typeof sCtx.fillRect === 'function') {
            sCtx.save();
            sCtx.translate(CACHE_CENTER, CACHE_CENTER);
            if (typeof sCtx.createRadialGradient === 'function') {
                const grad = sCtx.createRadialGradient(0, 0, 0, 0, 0, SONAR_RADIUS);
                grad.addColorStop(0, 'rgba(120, 255, 170, 0.3)');
                grad.addColorStop(0.8, 'rgba(100, 255, 150, 0.05)');
                grad.addColorStop(1, 'rgba(100, 255, 150, 0)');
                sCtx.fillStyle = grad;
            } else {
                sCtx.fillStyle = 'rgba(100, 255, 150, 0.15)';
            }
            sCtx.beginPath();
            sCtx.moveTo(0, 0);
            sCtx.arc(0, 0, SONAR_RADIUS, -Math.PI / 2, 0);
            sCtx.closePath();
            sCtx.fill();

            sCtx.strokeStyle = 'rgba(170, 255, 200, 0.9)';
            sCtx.lineWidth = 2;
            sCtx.beginPath();
            sCtx.moveTo(0, 0);
            sCtx.lineTo(SONAR_RADIUS, 0);
            sCtx.stroke();
            sCtx.restore();
            _sonarSweepCanvas = sweep;
        }
    }
}

export function warmupSonar() {
    asegurarCachesSonar();
}

/**
 * Precalcula y recopila los pings en el rango del sonar acústico.
 */
export function actualizarSonarPings({ estadoJuego, jugador, animales, escombros, Weapons, proyectilesEnemigos }) {
    if (!estadoJuego) return;

    estadoJuego.sonarPings = [];
    estadoJuego.sonarPings.push({ tipo: 'jugador' });

    if (Array.isArray(animales) && jugador) {
        for (let i = 0; i < animales.length; i++) {
            const a = animales[i];
            const dx = a.x - jugador.x;
            const dy = a.y - jugador.y;
            if (dx * dx + dy * dy < SONAR_WORLD_RADIUS_SQ) {
                const isHostile = a.hp !== undefined || a.tipo === 'shark' || a.tipo === 'mega_whale' || a.tipo === 'mierdei' || a.tipo === 'orca';
                const isBoss = a.tipo === 'mega_whale' || (estadoJuego.jefe && a === estadoJuego.jefe);
                estadoJuego.sonarPings.push({ tipo: 'animal', dx, dy, isHostile, isBoss });
            }
        }
    }

    if (estadoJuego.jefe && jugador && (!animales || !animales.includes(estadoJuego.jefe))) {
        const dx = estadoJuego.jefe.x - jugador.x;
        const dy = estadoJuego.jefe.y - jugador.y;
        if (dx * dx + dy * dy < SONAR_WORLD_RADIUS_SQ) {
            estadoJuego.sonarPings.push({ tipo: 'animal', dx, dy, isHostile: true, isBoss: true });
        }
    }

    if (Weapons && jugador) {
        const grupos = [
            { lista: Weapons.proyectiles || [], tipo: 'proyectil_jugador' },
            { lista: Weapons.torpedos || [], tipo: 'torpedo_jugador' },
            { lista: proyectilesEnemigos || [], tipo: 'proyectil_enemigo' },
            { lista: Weapons.minas || [], tipo: 'mina' }
        ];
        for (let gIdx = 0; gIdx < grupos.length; gIdx++) {
            const grupo = grupos[gIdx];
            for (let j = 0; j < grupo.lista.length; j++) {
                const item = grupo.lista[j];
                const dx = item.x - jugador.x;
                const dy = item.y - jugador.y;
                if (dx * dx + dy * dy < SONAR_WORLD_RADIUS_SQ) {
                    const pingData = { tipo: grupo.tipo, dx, dy };
                    if (item.vx !== undefined) pingData.angle = Math.atan2(item.vy, item.vx);
                    else if (item.angle !== undefined) pingData.angle = item.angle;
                    estadoJuego.sonarPings.push(pingData);
                }
            }
        }
    }

    if (Array.isArray(escombros) && jugador) {
        for (let i = 0; i < escombros.length; i++) {
            const e = escombros[i];
            const dx = e.x - jugador.x;
            const dy = e.y - jugador.y;
            if (dx * dx + dy * dy < SONAR_WORLD_RADIUS_SQ) {
                estadoJuego.sonarPings.push({ tipo: 'escombro', dx, dy, tamano: (e.tamano || e.size) });
            }
        }
    }
}

/**
 * Renderiza el radar reutilizando caches offscreen y limpiando solo su área sucia.
 */
export function dibujarSonar({ sonarCtx, estadoJuego, jugador, animales, escombros, Weapons, proyectilesEnemigos, W, H }) {
    if (!sonarCtx || !estadoJuego || !estadoJuego.enEjecucion || !estadoJuego.sonarActivo) {
        if (sonarCtx && _sonarHasDrawn) {
            sonarCtx.clearRect(_prevCenterX - CACHE_CENTER - 2, _prevCenterY - CACHE_CENTER - 2, CACHE_SIZE + 4, CACHE_SIZE + 4);
            _sonarHasDrawn = false;
        }
        return;
    }

    asegurarCachesSonar();

    const centerX = W - SONAR_RADIUS - PADDING;
    const centerY = H - SONAR_RADIUS - PADDING;
    const time = estadoJuego.tiempoTranscurrido;
    const scaleToSonar = SONAR_RADIUS / SONAR_WORLD_RADIUS;

    if (_sonarHasDrawn && (_prevCenterX !== centerX || _prevCenterY !== centerY)) {
        sonarCtx.clearRect(_prevCenterX - CACHE_CENTER - 2, _prevCenterY - CACHE_CENTER - 2, CACHE_SIZE + 4, CACHE_SIZE + 4);
    }
    sonarCtx.clearRect(centerX - CACHE_CENTER - 2, centerY - CACHE_CENTER - 2, CACHE_SIZE + 4, CACHE_SIZE + 4);
    _prevCenterX = centerX;
    _prevCenterY = centerY;
    _sonarHasDrawn = true;

    if (_sonarBaseCanvas) {
        sonarCtx.drawImage(_sonarBaseCanvas, centerX - CACHE_CENTER, centerY - CACHE_CENTER);
    }

    sonarCtx.save();
    sonarCtx.translate(centerX, centerY);
    if (_octagonLocalPath) sonarCtx.clip(_octagonLocalPath);

    const sweepAngle = (time * SONAR_SWEEP_SPEED) % (Math.PI * 2);
    if (_sonarSweepCanvas) {
        sonarCtx.save();
        sonarCtx.rotate(sweepAngle);
        sonarCtx.drawImage(_sonarSweepCanvas, -CACHE_CENTER, -CACHE_CENTER);
        sonarCtx.restore();
    }

    // Ecos de animales
    if (Array.isArray(animales) && jugador) {
        for (let i = 0; i < animales.length; i++) {
            const a = animales[i];
            const dx = a.x - jugador.x;
            const dy = a.y - jugador.y;
            if (dx * dx + dy * dy >= SONAR_WORLD_RADIUS_SQ) continue;

            const pingX = dx * scaleToSonar;
            const pingY = dy * scaleToSonar;
            const isHostile = a.hp !== undefined || a.tipo === 'shark' || a.tipo === 'mega_whale' || a.tipo === 'mierdei' || a.tipo === 'orca';
            const isBoss = a.tipo === 'mega_whale' || (estadoJuego.jefe && a === estadoJuego.jefe);
            const pulse = 1.0 + Math.sin(time * 5 + pingX) * 0.2;
            const pingSize = (isBoss ? 6 : (isHostile ? 4 : 3)) * pulse;

            sonarCtx.fillStyle = isHostile ? 'rgba(255, 80, 80, 0.9)' : 'rgba(100, 255, 150, 0.9)';
            if (isHostile) {
                sonarCtx.save();
                sonarCtx.translate(pingX, pingY);
                sonarCtx.rotate(Math.PI / 4);
                sonarCtx.fillRect(-pingSize / 2, -pingSize / 2, pingSize, pingSize);
                sonarCtx.restore();
            } else {
                sonarCtx.beginPath();
                sonarCtx.arc(pingX, pingY, pingSize / 2, 0, Math.PI * 2);
                sonarCtx.fill();
            }
        }
    }

    if (estadoJuego.jefe && jugador) {
        const dx = estadoJuego.jefe.x - jugador.x;
        const dy = estadoJuego.jefe.y - jugador.y;
        if (dx * dx + dy * dy < SONAR_WORLD_RADIUS_SQ) {
            const pingX = dx * scaleToSonar;
            const pingY = dy * scaleToSonar;
            sonarCtx.strokeStyle = 'rgba(255, 80, 80, 0.9)';
            sonarCtx.lineWidth = 2;
            const size = 16 * (1.0 + Math.sin(time * 3) * 0.1);
            sonarCtx.strokeRect(pingX - size / 2, pingY - size / 2, size, size);
        }
    }

    if (Weapons && jugador) {
        if (Array.isArray(Weapons.proyectiles)) {
            sonarCtx.fillStyle = 'rgba(200, 220, 255, 0.9)';
            for (let i = 0; i < Weapons.proyectiles.length; i++) {
                const p = Weapons.proyectiles[i];
                const dx = p.x - jugador.x;
                const dy = p.y - jugador.y;
                if (dx * dx + dy * dy < SONAR_WORLD_RADIUS_SQ) {
                    sonarCtx.fillRect(dx * scaleToSonar - 1.5, dy * scaleToSonar - 1.5, 3, 3);
                }
            }
        }

        if (Array.isArray(Weapons.torpedos)) {
            sonarCtx.fillStyle = 'rgba(170, 230, 255, 1.0)';
            for (let i = 0; i < Weapons.torpedos.length; i++) {
                const t = Weapons.torpedos[i];
                const dx = t.x - jugador.x;
                const dy = t.y - jugador.y;
                if (dx * dx + dy * dy < SONAR_WORLD_RADIUS_SQ) {
                    sonarCtx.save();
                    sonarCtx.translate(dx * scaleToSonar, dy * scaleToSonar);
                    sonarCtx.rotate(t.angle || 0);
                    sonarCtx.fillRect(-3, -1.5, 6, 3);
                    sonarCtx.restore();
                }
            }
        }

        if (Array.isArray(Weapons.minas) && Math.floor(time * 3) % 2 !== 0) {
            sonarCtx.fillStyle = 'rgba(255, 180, 50, 0.9)';
            for (let i = 0; i < Weapons.minas.length; i++) {
                const m = Weapons.minas[i];
                const dx = m.x - jugador.x;
                const dy = m.y - jugador.y;
                if (dx * dx + dy * dy < SONAR_WORLD_RADIUS_SQ) {
                    sonarCtx.fillRect(dx * scaleToSonar - 2, dy * scaleToSonar - 2, 4, 4);
                }
            }
        }
    }

    if (Array.isArray(proyectilesEnemigos) && jugador) {
        sonarCtx.fillStyle = 'rgba(255, 150, 150, 0.9)';
        for (let i = 0; i < proyectilesEnemigos.length; i++) {
            const p = proyectilesEnemigos[i];
            const dx = p.x - jugador.x;
            const dy = p.y - jugador.y;
            if (dx * dx + dy * dy < SONAR_WORLD_RADIUS_SQ) {
                sonarCtx.fillRect(dx * scaleToSonar - 1.5, dy * scaleToSonar - 1.5, 3, 3);
            }
        }
    }

    if (estadoJuego.laserActivo && jugador) {
        const isLevel5 = estadoJuego.nivel === 5;
        const baseAngle = isLevel5 ? -Math.PI / 2 : (jugador.direccion === -1 ? Math.PI : 0);
        const laserAngle = baseAngle + (isLevel5 ? jugador.inclinacion : jugador.inclinacion * jugador.direccion);
        const pulse = 0.8 + Math.sin(time * 40) * 0.2;
        sonarCtx.strokeStyle = `rgba(0, 229, 255, ${pulse})`;
        sonarCtx.lineWidth = 3;
        sonarCtx.beginPath();
        sonarCtx.moveTo(0, 0);
        sonarCtx.lineTo(Math.cos(laserAngle) * SONAR_RADIUS, Math.sin(laserAngle) * SONAR_RADIUS);
        sonarCtx.stroke();
    }

    if (Array.isArray(escombros) && jugador) {
        sonarCtx.fillStyle = 'rgba(160, 140, 120, 0.7)';
        for (let i = 0; i < escombros.length; i++) {
            const e = escombros[i];
            const dx = e.x - jugador.x;
            const dy = e.y - jugador.y;
            if (dx * dx + dy * dy < SONAR_WORLD_RADIUS_SQ) {
                const size = clamp((e.tamano || e.size || 20) / 20, 2, 5);
                sonarCtx.fillRect(dx * scaleToSonar - size / 2, dy * scaleToSonar - size / 2, size, size);
            }
        }
    }

    if (estadoJuego.jefe && estadoJuego.jefe.lasers && jugador) {
        const pulse = 0.7 + Math.sin(time * 20) * 0.3;
        sonarCtx.strokeStyle = `rgba(255, 120, 120, ${pulse})`;
        sonarCtx.lineWidth = 1.5;
        const lasers = estadoJuego.jefe.lasers;
        for (let i = 0; i < lasers.length; i++) {
            const laser = lasers[i];
            const dx1 = laser.x - jugador.x;
            const dy1 = laser.y - jugador.y;
            if (dx1 * dx1 + dy1 * dy1 >= SONAR_WORLD_RADIUS_SQ) continue;

            const startPingX = dx1 * scaleToSonar;
            const startPingY = dy1 * scaleToSonar;
            let endPingX, endPingY;
            if (laser.tipo === 'sweep') {
                const endWorldX = laser.x + Math.cos(laser.currentAngle) * laser.length;
                const endWorldY = laser.y + Math.sin(laser.currentAngle) * laser.length;
                endPingX = (endWorldX - jugador.x) * scaleToSonar;
                endPingY = (endWorldY - jugador.y) * scaleToSonar;
            } else {
                endPingX = (laser.targetX - jugador.x) * scaleToSonar;
                endPingY = (laser.targetY - jugador.y) * scaleToSonar;
            }
            sonarCtx.beginPath();
            sonarCtx.moveTo(startPingX, startPingY);
            sonarCtx.lineTo(endPingX, endPingY);
            sonarCtx.stroke();
        }
    }

    if (estadoJuego.nivel === 3 && estadoJuego.jefe && jugador) {
        const jefe = estadoJuego.jefe;
        if (Array.isArray(estadoJuego.proyectilesTinta)) {
            sonarCtx.fillStyle = 'rgba(50, 50, 50, 0.8)';
            for (let i = 0; i < estadoJuego.proyectilesTinta.length; i++) {
                const ink = estadoJuego.proyectilesTinta[i];
                const dx = ink.x - jugador.x;
                const dy = ink.y - jugador.y;
                if (dx * dx + dy * dy < SONAR_WORLD_RADIUS_SQ) {
                    sonarCtx.beginPath();
                    sonarCtx.arc(dx * scaleToSonar, dy * scaleToSonar, 4, 0, Math.PI * 2);
                    sonarCtx.fill();
                }
            }
        }
        if (jefe.estado === 'attacking_smash' && jefe.datosAtaque) {
            const ataque = jefe.datosAtaque;
            const pingY = (ataque.y - jugador.y) * scaleToSonar;
            if (ataque.carga > 0) {
                sonarCtx.strokeStyle = `rgba(255, 80, 80, ${0.5 + Math.sin(time * 15) * 0.5})`;
                sonarCtx.lineWidth = 3;
                sonarCtx.beginPath();
                sonarCtx.moveTo(-SONAR_RADIUS, pingY);
                sonarCtx.lineTo(SONAR_RADIUS, pingY);
                sonarCtx.stroke();
            } else {
                const tentacleWorldX = (W || 1200) - ataque.progreso * ((W || 1200) + 200);
                const pingX = (tentacleWorldX - jugador.x) * scaleToSonar;
                const pingSize = 12 * (1.0 + Math.sin(time * 10) * 0.2);
                sonarCtx.fillStyle = 'rgba(255, 60, 60, 0.9)';
                sonarCtx.save();
                sonarCtx.translate(pingX, pingY);
                sonarCtx.rotate(Math.PI / 4);
                sonarCtx.fillRect(-pingSize / 2, -pingSize / 2, pingSize, pingSize);
                sonarCtx.restore();
            }
        }
    }

    sonarCtx.restore();
}

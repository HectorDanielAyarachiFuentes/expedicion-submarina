'use strict';

/**
 * Comportamientos de IA específicos por tipo de criatura marina (Zero-GC y basados en dt).
 */

import { clamp, lerp } from '../utils.js';
import {
    calcularFuerzasCardumen,
    calcularFuerzaHuida,
    calcularFuerzaEvasionEntorno,
    alertarPecesCercanos,
    calcularAnguloFlanqueoTiburon,
    calcularPosicionCercoOrca,
    CARDUMEN_RADIO_HUIDA,
    CARDUMEN_VELOCIDAD_MAX,
    SHARK_RADIO_ACECHO
} from '../ai.js';
import { generarParticula } from '../particles.js';
import {
    SHARK_SPRITE_DATA,
    WHALE_SPRITE_DATA,
    MIERDEI_SPRITE_DATA,
    BABYWHALE_SPRITE_DATA,
    ORCA_SPRITE_DATA
} from '../assets.js';

const SHARK_ANIMATION_SPEED = 0.05;
const WHALE_ANIMATION_SPEED = 0.08;
const MIERDEI_ANIMATION_SPEED = 0.06;
const BABYWHALE_ANIMATION_SPEED = 0.07;
const ORCA_ANIMATION_SPEED = 0.06;

// Buffers reutilizables para cálculos internos sin asignaciones por frame
const _orcaInfoOut = { index: 0, total: 1 };
const _queryProbe = { x: 0, y: 0, w: 600, h: 600 };

function avanzarFrameSprite(a, dt, speed, spriteData, targetRate = 1.0) {
    a.animRateVisual = lerp(a.animRateVisual || targetRate, targetRate, Math.min(1, dt * 3.0));
    a.timerFrame += dt * a.animRateVisual;
    while (a.timerFrame >= speed) {
        a.timerFrame -= speed;
        if (spriteData) {
            a.frame = (a.frame + 1) % spriteData.frames.length;
        }
    }
}

/**
 * Actualiza orientación visual con histéresis, cabeceo fluido por inercia y flexión suave de nado.
 */
export function actualizarDinamicaVisualCriatura(
    a,
    dt,
    tiempo = 0,
    maxPitch = 0.28,
    swimFreq = 1.8,
    swimAmp = 0.016,
    scaleXTarget = 1,
    scaleYTarget = 1,
    pitchOverride = null
) {
    const vx = a.vx || 0;
    const vy = a.vy || 0;

    if (a.dirVisual === undefined) {
        a.dirVisual = vx > 15 ? 1 : -1;
    } else if (vx > 45) {
        a.dirVisual = 1;
    } else if (vx < -45) {
        a.dirVisual = -1;
    }

    const speed = Math.hypot(vx, vy);
    const phase = (a.semillaFase || 0) + tiempo * swimFreq;
    const wave = Math.sin(phase);
    const climb = speed > 18 ? clamp(Math.atan2(-vy, Math.abs(vx) + 80), -maxPitch, maxPitch) : 0;
    const targetPitch = pitchOverride !== null ? pitchOverride : (climb + wave * (swimAmp * 1.35));

    a.pitchVisual = lerp(a.pitchVisual || 0, targetPitch, Math.min(1, dt * 3.2));
    const stretch = wave * clamp(swimAmp + (speed / 950) * 0.012, swimAmp, 0.026);
    a.swimScaleX = lerp(a.swimScaleX || 1, scaleXTarget + stretch, Math.min(1, dt * 4.0));
    a.swimScaleY = lerp(a.swimScaleY || 1, scaleYTarget - stretch * 0.72, Math.min(1, dt * 4.0));
}

function rotarAnguloLimitado(actual, objetivo, maxDelta) {
    let diff = objetivo - actual;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (diff > maxDelta) return actual + maxDelta;
    if (diff < -maxDelta) return actual - maxDelta;
    return objetivo;
}

function obtenerCamaraX(estadoJuego) {
    return (estadoJuego && estadoJuego.levelFlags && estadoJuego.levelFlags.scrollBackground !== false)
        ? (estadoJuego.cameraX || 0)
        : 0;
}

function calcularIndiceManadaOrca(a, animales) {
    let index = 0;
    let total = 0;
    for (let i = 0; i < animales.length; i++) {
        const otro = animales[i];
        if (otro && otro.tipo === 'orca' && otro.packId === a.packId) {
            if (otro === a) index = total;
            total++;
        }
    }
    _orcaInfoOut.index = index;
    _orcaInfoOut.total = total > 0 ? total : 1;
    return _orcaInfoOut;
}

function dispararFuriaBallenasContraOrca(orca, animales, sightRadius) {
    const aggroSq = sightRadius * sightRadius;
    for (let i = 0; i < animales.length; i++) {
        const otra = animales[i];
        if (!otra || otra.tipo !== 'whale') continue;
        const dx = orca.x - otra.x;
        const dy = orca.y - otra.y;
        if (dx * dx + dy * dy < aggroSq) {
            if (!otra.isEnraged) {
                otra.isEnraged = true;
                otra.vx *= 2.0;
            }
            otra.revengeTarget = orca;
        }
    }
}

/**
 * Criatura artillera: dispara con puntería predictiva y mantiene distancia óptima.
 */
export function actualizarDisparador(a, dt, ctxData) {
    const { jugador, estadoJuego, W, H, S, proyectilesEnemigos, minas, playerVx = 0, playerVy = 0 } = ctxData;

    if (a.baseVx === undefined) a.baseVx = a.vx;
    const dx = jugador.x - a.x;
    const dy = jugador.y - a.y;
    const dist = Math.hypot(dx, dy);

    let targetVx = a.baseVx;
    if (dist < 260 && jugador.x < a.x) {
        // Kiting táctico: frena o retrocede suavemente si el submarino se acerca demasiado
        targetVx = Math.abs(a.baseVx) * 0.65;
    }

    const evEnv = calcularFuerzaEvasionEntorno(a, jugador, minas, estadoJuego, true);
    const stepVy = Math.sin(estadoJuego.tiempoTranscurrido * 1.0 + a.semillaFase) * 46 + evEnv.fy * 0.5;
    a.vx = lerp(a.vx, targetVx + evEnv.fx * 0.35, dt * 2.5);
    a.vy = lerp(a.vy || 0, stepVy, dt * 2.8);
    a.x += a.vx * dt;
    a.y = clamp(a.y + a.vy * dt, 45, H - 45);

    const camX = obtenerCamaraX(estadoJuego);
    a.shootCooldown -= dt;
    if (a.shootCooldown <= 0 && jugador.x < a.x + 80 && a.x < camX + W + 40) {
        const velocidadProyectil = 460;
        const tiempoVuelo = Math.min(0.85, dist / velocidadProyectil);
        const targetX = jugador.x + playerVx * tiempoVuelo * 0.75;
        const targetY = clamp(jugador.y + playerVy * tiempoVuelo * 0.75, 45, H - 45);
        const angulo = Math.atan2(targetY - a.y, targetX - a.x);

        proyectilesEnemigos.push({
            x: a.x, y: a.y,
            vx: Math.cos(angulo) * velocidadProyectil,
            vy: Math.sin(angulo) * velocidadProyectil,
            r: 8, color: '#9dffb0', vida: 4.0
        });
        S.reproducir('disparo_enemigo');
        a.shootCooldown = 1.9 + Math.random() * 1.3;
    }

    const dispSpeed = Math.hypot(a.vx, a.vy);
    const dispMult = clamp(0.75 + dispSpeed / 360, 0.75, 1.3);
    actualizarDinamicaVisualCriatura(a, dt, estadoJuego.tiempoTranscurrido, 0.22, 1.8, 0.015);
    a.timerFrame += dt * dispMult;
    while (a.timerFrame >= 0.22) { a.timerFrame -= 0.22; a.frame ^= 1; }
}

/**
 * Cría de ballena: curiosa cerca de la madre y se oculta detrás de ella al huir.
 */
export function actualizarCriaBallena(a, dt, ctxData) {
    const { animales, jugador, estadoJuego, H, S, minas } = ctxData;
    const FLEE_RADIUS = 250;
    const CURIOSITY_RADIUS = 420;
    const playerDist = Math.hypot(jugador.x - a.x, jugador.y - a.y);
    const motherNearby = Boolean(a.mother && animales.includes(a.mother));
    const distToMother = motherNearby ? Math.hypot(a.x - a.mother.x, a.y - a.mother.y) : Infinity;

    if (!a.estadoCria) a.estadoCria = 'normal';
    if (!a.curiosidadTimer) a.curiosidadTimer = 0;
    if (!a.juegoTimer) a.juegoTimer = 5 + Math.random() * 10;

    a.juegoTimer -= dt;
    if (a.curiosidadTimer > 0) a.curiosidadTimer -= dt;
    if (a.fleeTimer > 0) a.fleeTimer -= dt;
    else a.isFleeing = false;

    if (playerDist < FLEE_RADIUS && !a.isFleeing) {
        a.isFleeing = true;
        a.fleeTimer = 2.5;
        a.estadoCria = 'huyendo';
        if (motherNearby && !a.mother.isProtecting) {
            a.mother.isProtecting = true;
            a.mother.protectedBaby = a;
            S.reproducir('whale_song1');
        }
    } else if (a.estadoCria === 'huyendo' && !a.isFleeing) {
        a.estadoCria = 'normal';
    } else if (a.estadoCria === 'normal' && motherNearby && distToMother < 300) {
        const curiosoPorLuz = estadoJuego.luzVisible ? 0.005 : 0.002;
        if (playerDist < CURIOSITY_RADIUS && playerDist > FLEE_RADIUS && Math.random() < curiosoPorLuz) {
            a.estadoCria = 'curiosa';
            a.curiosidadTimer = 1.5 + Math.random();
        }
        if (a.juegoTimer <= 0 && Math.random() < 0.3) {
            a.estadoCria = 'juguetona';
            a.juegoTimer = 3 + Math.random() * 2;
        }
    } else if (a.estadoCria === 'curiosa' && a.curiosidadTimer <= 0) {
        a.estadoCria = 'normal';
    } else if (a.estadoCria === 'juguetona' && a.juegoTimer <= 2) {
        a.estadoCria = 'normal';
    }

    let targetX, targetY, speed;
    switch (a.estadoCria) {
        case 'huyendo':
            if (motherNearby) {
                const dxM = a.mother.x - jugador.x;
                const dyM = a.mother.y - jugador.y;
                const dM = Math.hypot(dxM, dyM) || 1;
                targetX = a.mother.x + (dxM / dM) * 135;
                targetY = a.mother.y + (dyM / dM) * 115;
            } else {
                targetX = a.x + 120;
                targetY = a.y;
            }
            speed = 2.8;
            break;
        case 'curiosa':
            targetX = a.x + (jugador.x - a.x) * 0.12;
            targetY = a.y + (jugador.y - a.y) * 0.12;
            speed = 1.0;
            break;
        case 'juguetona':
            if (motherNearby) {
                const angle = estadoJuego.tiempoTranscurrido * 2 + a.semillaFase;
                targetX = a.mother.x + Math.cos(angle) * 100;
                targetY = a.mother.y + Math.sin(angle) * 80;
            } else {
                targetX = a.x;
                targetY = a.y;
            }
            speed = 1.5;
            break;
        default:
            if (motherNearby) {
                targetX = a.mother.x + 150;
                targetY = a.mother.y;
            } else {
                a.x += a.vx * dt;
                targetX = a.x;
                targetY = a.y;
            }
            speed = 0.8;
            break;
    }

    const evEnv = calcularFuerzaEvasionEntorno(a, jugador, minas, estadoJuego, true);
    const prevBX = a.x;
    const prevBY = a.y;
    a.x = lerp(a.x, targetX + evEnv.fx * 0.25, dt * (speed * 0.85));
    a.y = clamp(
        lerp(a.y, targetY + evEnv.fy * 0.25, dt * (speed * 0.85)) + Math.sin(estadoJuego.tiempoTranscurrido * 1.6 + a.semillaFase) * 34 * dt,
        50,
        H - 50
    );
    if (dt > 0.0001) {
        a.vx = lerp(a.vx || 0, (a.x - prevBX) / dt, Math.min(1, dt * 4.5));
        a.vy = lerp(a.vy || 0, (a.y - prevBY) / dt, Math.min(1, dt * 4.5));
    }

    const animMultCria = a.estadoCria === 'huyendo' ? 1.35
        : (a.estadoCria === 'juguetona' ? 1.15 : (a.estadoCria === 'curiosa' ? 0.98 : 0.78));
    actualizarDinamicaVisualCriatura(a, dt, estadoJuego.tiempoTranscurrido, 0.20, 1.6, 0.013);
    avanzarFrameSprite(a, dt, BABYWHALE_ANIMATION_SPEED, BABYWHALE_SPRITE_DATA, animMultCria);
}

function buscarPresaOrca(orca, animales, spatialGrid, sightRadius) {
    let bestBaby = null;
    let minBabyDistSq = sightRadius * sightRadius;
    let bestFish = null;
    let minFishDistSq = minBabyDistSq;

    let lista = animales;
    if (spatialGrid && typeof spatialGrid.retrieve === 'function') {
        _queryProbe.x = orca.x;
        _queryProbe.y = orca.y;
        _queryProbe.w = sightRadius * 2;
        _queryProbe.h = sightRadius * 2;
        lista = spatialGrid.retrieve(_queryProbe);
    }

    for (let i = 0; i < lista.length; i++) {
        const other = lista[i];
        if (!other || other.hp <= 0) continue;
        const dx = orca.x - other.x;
        const dy = orca.y - other.y;
        const dSq = dx * dx + dy * dy;

        if (other.tipo === 'baby_whale' && dSq < minBabyDistSq) {
            minBabyDistSq = dSq;
            bestBaby = other;
        } else if ((other.tipo === 'normal' || other.tipo === 'rojo' || other.tipo === 'dorado') && dSq < minFishDistSq) {
            minFishDistSq = dSq;
            bestFish = other;
        }
    }

    return bestBaby || bestFish;
}

/**
 * Orca en manada: ejecuta cerco coordinado dinámico (aproximando -> embestida_cerco).
 */
export function actualizarOrca(a, dt, ctxData) {
    const { animales, jugador, estadoJuego, W, H, S, generarGotasSangre, velocidadActual, spatialGrid, minas } = ctxData;
    a.huntCooldown -= dt;
    a.attackTimer -= dt;

    if (!a.posicionCerco) a.posicionCerco = { x: a.x, y: a.y };
    if (!a.faseCerco) a.faseCerco = 'patrulla';
    if (a.cercoTimer === undefined) a.cercoTimer = 0;

    const camX = obtenerCamaraX(estadoJuego);
    const tienePresaViva = Boolean(a.isHuntingAnimal && a.targetAnimal && a.targetAnimal.hp > 0 && animales.includes(a.targetAnimal));
    const objetivo = tienePresaViva ? a.targetAnimal : (a.isHunting ? jugador : null);

    if (!objetivo) {
        a.isHuntingAnimal = false;
        a.targetAnimal = null;
        a.isHunting = false;
        a.faseCerco = 'patrulla';

        const baseSpeed = -(velocidadActual() + 70) * (a.isPackLeader ? 1.08 : 0.98);
        const evEnv = calcularFuerzaEvasionEntorno(a, jugador, minas, estadoJuego, true);
        a.vx = lerp(a.vx, baseSpeed + evEnv.fx * 0.35, dt * 2.2);
        a.vy = lerp(a.vy || 0, Math.sin(estadoJuego.tiempoTranscurrido * 1.0 + a.semillaFase) * 34 + evEnv.fy * 0.35, dt * 2.2);

        if (a.huntCooldown <= 0) {
            const sightRadius = W * 0.85;
            const bestTarget = buscarPresaOrca(a, animales, spatialGrid, sightRadius);
            const distPlayer = Math.hypot(jugador.x - a.x, jugador.y - a.y);

            if (bestTarget || (jugador.x < a.x + W * 0.25 && a.x < camX + W + 100 && distPlayer < sightRadius)) {
                const cazaAnimal = Boolean(bestTarget);
                a.huntCooldown = cazaAnimal ? (7.5 + Math.random() * 3.5) : (5.0 + Math.random() * 2.5);

                if (a.isPackLeader) {
                    let miembros = 0;
                    for (let i = 0; i < animales.length; i++) {
                        const mate = animales[i];
                        if (!mate || mate.tipo !== 'orca' || mate.packId !== a.packId) continue;
                        mate.isHuntingAnimal = cazaAnimal;
                        mate.targetAnimal = cazaAnimal ? bestTarget : null;
                        mate.isHunting = !cazaAnimal;
                        mate.faseCerco = 'aproximando';
                        mate.cercoTimer = 0;
                        mate.packOrder = miembros++;
                    }
                } else {
                    a.isHuntingAnimal = cazaAnimal;
                    a.targetAnimal = cazaAnimal ? bestTarget : null;
                    a.isHunting = !cazaAnimal;
                    a.faseCerco = 'aproximando';
                    a.cercoTimer = 0;
                    a.packOrder = 0;
                }
            }
        }
    } else {
        a.cercoTimer += dt;
        const info = calcularIndiceManadaOrca(a, animales);
        const radioCerco = a.isHuntingAnimal ? 190 : 250;

        if (a.faseCerco === 'aproximando') {
            calcularPosicionCercoOrca(
                a, objetivo, info.index, info.total, estadoJuego.tiempoTranscurrido, radioCerco, a.posicionCerco
            );
            const dxC = a.posicionCerco.x - a.x;
            const dyC = a.posicionCerco.y - a.y;
            const distC = Math.hypot(dxC, dyC) || 1;
            const speedCerco = 430;
            const evEnv = calcularFuerzaEvasionEntorno(a, jugador, minas, estadoJuego, true);
            a.vx = lerp(a.vx, (dxC / distC) * speedCerco + evEnv.fx * 0.25, dt * 2.8);
            a.vy = lerp(a.vy, (dyC / distC) * speedCerco + evEnv.fy * 0.25, dt * 2.8);

            const turnoEspera = 0.35 + (a.packOrder || info.index) * 0.28;
            if ((distC < 85 && a.cercoTimer >= turnoEspera) || a.cercoTimer >= 2.2) {
                a.faseCerco = 'embestida_cerco';
                a.cercoTimer = 0;
            }
        } else {
            const dxO = objetivo.x - a.x;
            const dyO = objetivo.y - a.y;
            const distO = Math.hypot(dxO, dyO) || 1;
            const speedAttack = a.isHuntingAnimal ? 590 : 520;
            a.vx = lerp(a.vx, (dxO / distO) * speedAttack, dt * 2.8);
            a.vy = lerp(a.vy, (dyO / distO) * speedAttack, dt * 2.8);

            if (a.isHuntingAnimal && distO < a.r + objetivo.r * 0.85 && a.attackTimer <= 0) {
                const damage = a.isPackLeader ? 35 : 25;
                objetivo.hp -= damage;
                a.attackTimer = 0.75;
                generarGotasSangre(objetivo.x, objetivo.y);
                S.reproducir('boss_hit');

                if (objetivo.tipo === 'baby_whale' || objetivo.tipo === 'normal' || objetivo.tipo === 'rojo') {
                    dispararFuriaBallenasContraOrca(a, animales, W * 0.7);
                }
                a.faseCerco = 'aproximando';
                a.cercoTimer = 0;
            } else if (a.cercoTimer >= 1.8) {
                a.isHunting = false;
                a.isHuntingAnimal = false;
                a.targetAnimal = null;
                a.faseCerco = 'patrulla';
                a.huntCooldown = 3.5 + Math.random() * 2;
            }
        }

        if (a.x < camX - a.w * 1.5 || a.x > camX + W + a.w * 1.5 || a.y < -a.h || a.y > H + a.h) {
            a.isHunting = false;
            a.isHuntingAnimal = false;
            a.targetAnimal = null;
            a.faseCerco = 'patrulla';
        }
    }

    a.x += a.vx * dt;
    a.y = clamp(a.y + a.vy * dt, 40, H - 40);
    const orcaMult = a.faseCerco === 'embestida_cerco' ? 1.40
        : (a.faseCerco === 'aproximando' ? 1.15 : clamp(0.75 + Math.hypot(a.vx, a.vy) / 360, 0.75, 1.15));
    actualizarDinamicaVisualCriatura(a, dt, estadoJuego.tiempoTranscurrido, 0.30, 1.9, 0.015);
    avanzarFrameSprite(a, dt, ORCA_ANIMATION_SPEED, ORCA_SPRITE_DATA, orcaMult);
}

function buscarObjetivoTiburon(a, animales, jugador, estadoJuego, spatialGrid, W) {
    const camX = obtenerCamaraX(estadoJuego);
    const radioJugador = SHARK_RADIO_ACECHO * (estadoJuego.luzVisible ? 1.25 : 1.0);
    const distJugadorSq = (jugador.x - a.x) * (jugador.x - a.x) + (jugador.y - a.y) * (jugador.y - a.y);

    if (distJugadorSq < radioJugador * radioJugador && a.x < camX + W + 40) {
        return { esJugador: true, blanco: jugador };
    }

    let lista = animales;
    const radioPresa = 340;
    if (spatialGrid && typeof spatialGrid.retrieve === 'function') {
        _queryProbe.x = a.x;
        _queryProbe.y = a.y;
        _queryProbe.w = radioPresa * 2;
        _queryProbe.h = radioPresa * 2;
        lista = spatialGrid.retrieve(_queryProbe);
    }

    let mejorPresa = null;
    let minSq = radioPresa * radioPresa;
    for (let i = 0; i < lista.length; i++) {
        const otro = lista[i];
        if (!otro || otro.hp <= 0) continue;
        if (otro.tipo !== 'normal' && otro.tipo !== 'rojo' && otro.tipo !== 'baby_whale') continue;
        const dx = otro.x - a.x;
        const dy = otro.y - a.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < minSq) {
            minSq = dSq;
            mejorPresa = otro;
        }
    }

    return mejorPresa ? { esJugador: false, blanco: mejorPresa } : null;
}

/**
 * Tiburón cazador: FSM de patrulla -> acecho lateral -> telegrafía -> embestida controlada -> recuperación.
 */
export function actualizarTiburon(a, dt, ctxData) {
    const {
        animales, jugador, estadoJuego, W, H, S,
        particulasBurbujas, generarBurbujasEmbestidaTiburom,
        generarGotasSangre, velocidadActual, spatialGrid, minas
    } = ctxData;

    if (!a.sharkState) a.sharkState = 'patrulla';
    if (a.sharkTimer === undefined) a.sharkTimer = 0;
    if (a.flankIndex === undefined) a.flankIndex = 0;

    const camX = obtenerCamaraX(estadoJuego);
    const targetVivo = a.sharkTarget && a.sharkTarget.hp > 0 && animales.includes(a.sharkTarget);
    const blancoActual = a.sharkTarget ? (targetVivo ? a.sharkTarget : null) : jugador;

    if (a.sharkState === 'patrulla') {
        a.isHunting = false;
        const cruceroVx = -(velocidadActual() + 60) * 0.9;
        const evEnv = calcularFuerzaEvasionEntorno(a, jugador, minas, estadoJuego, true);
        a.vx = lerp(a.vx, cruceroVx + evEnv.fx * 0.35, dt * 2.0);
        a.vy = lerp(a.vy, Math.sin(estadoJuego.tiempoTranscurrido * 0.9 + a.semillaFase) * 32 + evEnv.fy * 0.35, dt * 2.0);
        a.x += a.vx * dt;
        a.y = clamp(a.y + a.vy * dt, 40, H - 40);

        if (Math.random() < 0.1) {
            generarParticula(particulasBurbujas, {
                x: a.x + a.w / 2,
                y: a.y + (Math.random() - 0.5) * (a.h * 0.1),
                vx: 30 + Math.random() * 30,
                vy: (Math.random() - 0.5) * 25 - 10,
                r: Math.random() * 2.0 + 1.0,
                vida: 0.9 + Math.random() * 0.7,
                color: ''
            });
        }

        a.huntCooldown -= dt;
        if (a.huntCooldown <= 0) {
            const hallazgo = buscarObjetivoTiburon(a, animales, jugador, estadoJuego, spatialGrid, W);
            if (hallazgo) {
                a.sharkState = 'acecho';
                a.sharkTimer = 0.75 + Math.random() * 0.45;
                a.sharkTarget = hallazgo.esJugador ? null : hallazgo.blanco;
                a.isPackLeader = true;
                a.flankIndex = 0;
                a.huntCooldown = 4.5 + Math.random() * 2.5;

                // Llamar hasta 2 tiburones cercanos para flanquear en pinza
                const packSq = (W * 0.6) * (W * 0.6);
                let followerIndex = 1;
                for (let i = 0; i < animales.length && followerIndex <= 2; i++) {
                    const other = animales[i];
                    if (!other || other === a || other.tipo !== 'shark' || other.sharkState !== 'patrulla') continue;
                    const dxS = a.x - other.x;
                    const dyS = a.y - other.y;
                    if (dxS * dxS + dyS * dyS < packSq) {
                        other.sharkState = 'acecho';
                        other.sharkTimer = 0.9 + followerIndex * 0.2;
                        other.sharkTarget = a.sharkTarget;
                        other.isPackLeader = false;
                        other.flankIndex = followerIndex++;
                        other.huntCooldown = 4.0 + Math.random() * 2.0;
                    }
                }
            }
        }
    } else if (a.sharkState === 'acecho') {
        a.isHunting = false;
        if (!blancoActual) {
            a.sharkState = 'recuperacion';
            a.sharkTimer = 0.4;
        } else {
            a.sharkTimer -= dt;
            const angDirecto = Math.atan2(blancoActual.y - a.y, blancoActual.x - a.x);
            const angFlanqueo = a.isPackLeader
                ? angDirecto + Math.sin(estadoJuego.tiempoTranscurrido * 1.6 + a.semillaFase) * 0.28
                : calcularAnguloFlanqueoTiburon(a.flankIndex, angDirecto);
            const evEnv = calcularFuerzaEvasionEntorno(a, jugador, minas, estadoJuego, true);
            a.vx = lerp(a.vx, Math.cos(angFlanqueo) * 290 + evEnv.fx * 0.25, dt * 2.6);
            a.vy = lerp(a.vy, Math.sin(angFlanqueo) * 290 + evEnv.fy * 0.25, dt * 2.6);
            a.x += a.vx * dt;
            a.y = clamp(a.y + a.vy * dt, 40, H - 40);

            if (a.sharkTimer <= 0) {
                a.sharkState = 'telegrafia';
                a.sharkTimer = 0.35;
                a.chargeAngle = Math.atan2(blancoActual.y - a.y, blancoActual.x - a.x);
            }
        }
    } else if (a.sharkState === 'telegrafia') {
        a.isHunting = true;
        a.sharkTimer -= dt;
        if (blancoActual) {
            a.chargeAngle = Math.atan2(blancoActual.y - a.y, blancoActual.x - a.x);
        }
        // Frena suavemente manteniendo la orientación hacia la presa antes de lanzarse
        a.vx = Math.cos(a.chargeAngle) * 45;
        a.vy = Math.sin(a.chargeAngle) * 45;
        a.x += a.vx * dt;
        a.y += a.vy * dt;

        if (a.sharkTimer <= 0) {
            a.sharkState = 'embestida';
            a.sharkTimer = 1.35;
            S.reproducir('choque_ligero');
        }
    } else if (a.sharkState === 'embestida') {
        a.isHunting = true;
        a.sharkTimer -= dt;

        // Corrección suave de rumbo solo al inicio de la embestida para ser justo y esquivable
        if (blancoActual && a.sharkTimer > 0.90) {
            const angObj = Math.atan2(blancoActual.y - a.y, blancoActual.x - a.x);
            a.chargeAngle = rotarAnguloLimitado(a.chargeAngle, angObj, 1.35 * dt);
        }

        const speedCharge = a.isPackLeader ? 540 : 500;
        a.vx = lerp(a.vx, Math.cos(a.chargeAngle) * speedCharge, dt * 6.5);
        a.vy = lerp(a.vy, Math.sin(a.chargeAngle) * speedCharge, dt * 6.5);
        a.x += a.vx * dt;
        a.y = clamp(a.y + a.vy * dt, 35, H - 35);
        generarBurbujasEmbestidaTiburom(a.x, a.y);

        if (a.sharkTarget && blancoActual) {
            const dxM = blancoActual.x - a.x;
            const dyM = blancoActual.y - a.y;
            if (dxM * dxM + dyM * dyM < (a.r + blancoActual.r * 0.8) * (a.r + blancoActual.r * 0.8)) {
                blancoActual.hp -= 35;
                generarGotasSangre(blancoActual.x, blancoActual.y);
                S.reproducir('boss_hit');
                if (blancoActual.tipo === 'baby_whale') dispararFuriaBallenasContraOrca(a, animales, W * 0.7);
                a.sharkState = 'recuperacion';
                a.sharkTimer = 0.75;
            }
        }

        if (
            a.sharkTimer <= 0 ||
            a.x < camX - a.w ||
            a.x > camX + W + a.w ||
            a.y <= 36 ||
            a.y >= H - 36
        ) {
            a.sharkState = 'recuperacion';
            a.sharkTimer = 0.65;
        }
    } else {
        a.isHunting = false;
        a.isPackLeader = false;
        a.sharkTarget = null;
        a.sharkTimer -= dt;
        const cruceroVx = -(velocidadActual() + 60) * 0.9;
        a.vx = lerp(a.vx, cruceroVx, dt * 3.5);
        a.vy = lerp(a.vy, 0, dt * 4.0);
        a.x += a.vx * dt;
        a.y = clamp(a.y + a.vy * dt, 40, H - 40);

        if (a.sharkTimer <= 0) {
            a.sharkState = 'patrulla';
            a.huntCooldown = 3.2 + Math.random() * 2.3;
        }
    }

    const sharkMult = a.sharkState === 'embestida' ? 1.45
        : (a.sharkState === 'acecho' ? 1.12 : (a.sharkState === 'telegrafia' ? 0.65 : 0.80));
    let sharkPitchOverride = null;
    let sharkScaleX = 1;
    let sharkScaleY = 1;
    if (a.sharkState === 'telegrafia') {
        const cosA = Math.cos(a.chargeAngle);
        if (Math.abs(cosA) > 0.12) a.dirVisual = cosA >= 0 ? 1 : -1;
        sharkPitchOverride = clamp(Math.atan2(-Math.sin(a.chargeAngle), Math.abs(cosA) + 0.18), -0.36, 0.36);
        sharkScaleX = 0.96;
        sharkScaleY = 1.04;
    } else if (a.sharkState === 'embestida') {
        sharkScaleX = 1.04;
        sharkScaleY = 0.96;
    }
    actualizarDinamicaVisualCriatura(
        a, dt, estadoJuego.tiempoTranscurrido, 0.32, 2.0, 0.015, sharkScaleX, sharkScaleY, sharkPitchOverride
    );
    avanzarFrameSprite(a, dt, SHARK_ANIMATION_SPEED, SHARK_SPRITE_DATA, sharkMult);
}

/**
 * Ballena madre: protección activa entre amenaza y crías, coletazo telegrafiado y furia.
 */
export function actualizarBallena(a, dt, ctxData) {
    const {
        animales, jugador, estadoJuego, H, S,
        particulasBurbujas, generarChorroDeAgua, generarGotasSangre, perderJuego, minas
    } = ctxData;

    if (!a.isEnraged && a.hp > 0 && a.hp <= a.maxHp * 0.35) {
        a.isEnraged = true;
        a.vx *= 2.2;
        S.reproducir('boss_hit');
        generarGotasSangre(a.x, a.y);
    }

    const PROTECTION_RADIUS = 420;
    let closestThreatenedBaby = null;
    let minThreatDist = PROTECTION_RADIUS;
    let amenazaParaBebe = jugador;

    for (let i = 0; i < animales.length; i++) {
        const other = animales[i];
        if (!other || other.tipo !== 'baby_whale' || other.mother !== a) continue;

        const distPlayer = Math.hypot(jugador.x - other.x, jugador.y - other.y);
        if (distPlayer < minThreatDist) {
            minThreatDist = distPlayer;
            closestThreatenedBaby = other;
            amenazaParaBebe = jugador;
        }

        for (let j = 0; j < animales.length; j++) {
            const pred = animales[j];
            if (!pred || (pred.tipo !== 'orca' && pred.tipo !== 'shark')) continue;
            const dPred = Math.hypot(pred.x - other.x, pred.y - other.y);
            if (dPred < minThreatDist) {
                minThreatDist = dPred;
                closestThreatenedBaby = other;
                amenazaParaBebe = pred;
            }
        }
    }
    a.isProtecting = Boolean(closestThreatenedBaby);
    a.protectedBaby = closestThreatenedBaby;

    a.spoutCooldown -= dt;
    if (a.spoutCooldown <= 0 && !a.isTailSwiping && !(a.tailWindupTimer > 0)) {
        const dirY = a.y > H / 2 ? -1 : 1;
        generarChorroDeAgua(a.x - a.w * 0.2, a.y, dirY);
        a.spoutCooldown = 3.5 + Math.random() * 2.5;
    }

    if (a.songCooldown > 0) {
        a.songCooldown -= dt;
    } else {
        S.playRandomWhaleSong();
        a.songCooldown = 5.0 + Math.random() * 5.0;
    }

    if (a.tailWindupTimer === undefined) a.tailWindupTimer = 0;

    a.tailSwipeCooldown -= dt;
    if (a.tailSwipeCooldown <= 0 && !a.isTailSwiping && a.tailWindupTimer <= 0 && jugador.x > a.x && Math.hypot(jugador.x - a.x, jugador.y - a.y) < 320) {
        a.tailWindupTimer = 0.42;
        a.tailSwipeCooldown = 5.5 + Math.random() * 3.5;
    }

    if (a.tailWindupTimer > 0) {
        a.tailWindupTimer -= dt;
        if (a.tailWindupTimer <= 0) {
            a.tailWindupTimer = 0;
            a.isTailSwiping = true;
            a.tailSwipeProgress = 0;
        }
    } else if (a.isTailSwiping) {
        a.tailSwipeProgress += dt * 4;
        const tailX = a.x + a.w / 2;
        if (Math.hypot(jugador.x - tailX, jugador.y - a.y) < jugador.r + 60) {
            if (estadoJuego.vidas > 0) {
                estadoJuego.vidas--;
                estadoJuego.animVida = 0.6;
                S.reproducir('choque');
            }
            if (estadoJuego.vidas <= 0) perderJuego();
            a.isTailSwiping = false;
        }
        if (a.tailSwipeProgress >= 1) a.isTailSwiping = false;
    } else if (a.revengeTarget) {
        const target = a.revengeTarget;
        const angle = Math.atan2(target.y - a.y, target.x - a.x);
        a.vx = lerp(a.vx, Math.cos(angle) * 520, dt * 3.5);
        a.vy = lerp(a.vy, Math.sin(angle) * 520, dt * 3.5);

        if (a.collisionCooldown <= 0 && Math.hypot(a.x - target.x, a.y - target.y) < a.r + target.r * 0.8) {
            target.hp -= 40;
            a.collisionCooldown = 1.0;
            S.reproducir('choque');
            generarGotasSangre(target.x, target.y, 20);
            if (target.hp <= 0) {
                a.revengeTarget = null;
                a.isEnraged = false;
            }
        }
    } else if (a.isProtecting && a.protectedBaby) {
        const baby = a.protectedBaby;
        const dxToThreat = amenazaParaBebe.x - baby.x;
        const dyToThreat = amenazaParaBebe.y - baby.y;
        const distToThreat = Math.hypot(dxToThreat, dyToThreat) || 1;
        const targetX = baby.x + (dxToThreat / distToThreat) * 125;
        const targetY = baby.y + (dyToThreat / distToThreat) * 125;
        const angleToTarget = Math.atan2(targetY - a.y, targetX - a.x);

        a.vx = lerp(a.vx, Math.cos(angleToTarget) * 450, dt * 3.0);
        a.vy = lerp(a.vy, Math.sin(angleToTarget) * 450, dt * 3.0);

        if (a.tailSwipeCooldown <= 0 && Math.hypot(jugador.x - a.x, jugador.y - a.y) < 210) {
            a.tailWindupTimer = 0.35;
            a.tailSwipeCooldown = 4.0 + Math.random() * 3.0;
        }
    } else {
        if (a.isPatrolling && ((a.x < a.patrolMinX && a.vx < 0) || (a.x > a.patrolMaxX && a.vx > 0))) {
            a.vx *= -1;
        }
        const evEnv = calcularFuerzaEvasionEntorno(a, jugador, minas, estadoJuego, true);
        a.vy = lerp(a.vy || 0, Math.sin(estadoJuego.tiempoTranscurrido * 0.45 + a.semillaFase) * 20 + evEnv.fy * 0.2, dt * 1.8);
    }

    if (a.collisionCooldown > 0) a.collisionCooldown -= dt;
    if (a.revengeTarget && (!animales.includes(a.revengeTarget) || a.revengeTarget.hp <= 0)) {
        a.revengeTarget = null;
        a.isEnraged = false;
    }

    if (!a.isTailSwiping && a.tailWindupTimer <= 0) {
        a.x += a.vx * dt;
        a.y = clamp(a.y + a.vy * dt, 70, H - 70);
    }

    if (Math.random() < 0.25) {
        generarParticula(particulasBurbujas, {
            x: a.x + a.w / 2.5,
            y: a.y + (Math.random() - 0.5) * (a.h * 0.3),
            vx: 20 + Math.random() * 30,
            vy: (Math.random() - 0.5) * 20 - 15,
            r: Math.random() * 2.5 + 1,
            vida: 1.2 + Math.random() * 1.0,
            color: ''
        });
    }

    const whaleMult = a.isEnraged ? 1.35 : (a.isProtecting ? 1.15 : (a.tailWindupTimer > 0 ? 1.2 : 0.75));
    let whalePitchOverride = null;
    let whaleScaleX = 1;
    let whaleScaleY = 1;
    if (a.tailWindupTimer > 0) {
        whalePitchOverride = -0.12;
        whaleScaleX = 0.97;
        whaleScaleY = 1.03;
    } else if (a.isTailSwiping) {
        whalePitchOverride = Math.sin(a.tailSwipeProgress * Math.PI) * 0.26;
        whaleScaleX = 1.03;
        whaleScaleY = 0.97;
    }
    actualizarDinamicaVisualCriatura(
        a, dt, estadoJuego.tiempoTranscurrido, 0.16, 1.3, 0.012, whaleScaleX, whaleScaleY, whalePitchOverride
    );
    avanzarFrameSprite(a, dt, WHALE_ANIMATION_SPEED, WHALE_SPRITE_DATA, whaleMult);
}

/**
 * Mierdei común: nado errático en enjambre con pequeños acelerones horizontales.
 */
export function actualizarMierdei(a, dt, ctxData) {
    const jugador = ctxData && ctxData.jugador;
    const estadoJuego = ctxData && ctxData.estadoJuego;
    const H = (ctxData && ctxData.H) || 768;
    const minas = ctxData && ctxData.minas;

    if (a.baseVx === undefined) a.baseVx = a.vx;
    if (a.dashTimer === undefined) a.dashTimer = 1.2 + Math.random() * 1.5;

    a.dashTimer -= dt;
    const tiempo = estadoJuego ? estadoJuego.tiempoTranscurrido : 0;
    const evEnv = calcularFuerzaEvasionEntorno(a, jugador, minas, estadoJuego, true);

    let speedMult = 1.0;
    let vyOsc = Math.sin(tiempo * 2.2 + a.semillaFase) * 72;
    if (jugador && Math.abs(jugador.y - a.y) < 110 && a.x > jugador.x && a.dashTimer <= 0) {
        speedMult = 1.40;
        vyOsc = lerp(0, jugador.y - a.y, 1.1);
        if (a.dashTimer < -0.55) {
            a.dashTimer = 1.6 + Math.random() * 1.4;
        }
    }

    a.vx = lerp(a.vx, a.baseVx * speedMult + evEnv.fx * 0.25, dt * 2.8);
    a.vy = lerp(a.vy || 0, vyOsc + evEnv.fy * 0.4, dt * 3.2);
    a.x += a.vx * dt;
    a.y = clamp(a.y + a.vy * dt, 45, H - 45);
    const mierdeiMult = speedMult > 1 ? 1.30 : 0.88;
    actualizarDinamicaVisualCriatura(a, dt, tiempo, 0.22, 2.2, 0.016);
    avanzarFrameSprite(a, dt, MIERDEI_ANIMATION_SPEED, MIERDEI_SPRITE_DATA, mierdeiMult);
}

/**
 * Esbirros agresivos ('aggressive'): rompen cardumen y hostigan al submarino como pirañas.
 */
function actualizarPezAgresivo(a, dt, ctxData) {
    const { animales, jugador, estadoJuego, H, particulasBurbujas, spatialGrid, minas } = ctxData;
    if (a.vy === undefined) a.vy = 0;

    const fuerzasGrupo = calcularFuerzasCardumen(a, animales, spatialGrid);
    const evMinas = calcularFuerzaEvasionEntorno(a, jugador, minas, estadoJuego, true);

    const rangoAgro = estadoJuego && estadoJuego.luzVisible ? 660 : 520;
    const dx = jugador.x - a.x;
    const dy = jugador.y - a.y;
    const distSq = dx * dx + dy * dy;

    let vxFinal = a.vx + fuerzasGrupo.fx * dt * 0.5 + evMinas.fx * dt;
    let vyFinal = a.vy + fuerzasGrupo.fy * dt * 0.5 + evMinas.fy * dt;

    if (distSq < rangoAgro * rangoAgro && distSq > 1) {
        a.agroActivo = true;
        const dist = Math.sqrt(distSq);
        const zig = Math.sin(estadoJuego.tiempoTranscurrido * 3.0 + a.semillaFase) * 68;
        const nx = dx / dist;
        const ny = dy / dist;
        vxFinal = lerp(vxFinal, nx * 260 - ny * zig, dt * 2.8);
        vyFinal = lerp(vyFinal, ny * 260 + nx * zig, dt * 2.8);
    } else {
        a.agroActivo = false;
        vyFinal = lerp(vyFinal, Math.sin(estadoJuego.tiempoTranscurrido * 1.5 + a.semillaFase) * 38, Math.min(1, dt * 2.4));
    }

    const vel = Math.hypot(vxFinal, vyFinal);
    const maxAgro = 270;
    if (vel > maxAgro) {
        const f = maxAgro / vel;
        vxFinal *= f;
        vyFinal *= f;
    }

    a.vx = lerp(a.vx, vxFinal, dt * 2.6);
    a.vy = lerp(a.vy, vyFinal, dt * 2.6);
    a.x += a.vx * dt;
    a.y = clamp(a.y + a.vy * dt, 50, H - 50);

    if (Math.random() < 0.2) {
        generarParticula(particulasBurbujas, {
            x: a.x + a.w / 2,
            y: a.y,
            vx: 25 + Math.random() * 20,
            vy: (Math.random() - 0.5) * 20 - 10,
            r: Math.random() * 1.5 + 0.6,
            vida: 0.7 + Math.random() * 0.6,
            color: ''
        });
    }

    const agroSpeed = Math.hypot(a.vx, a.vy);
    const agroMult = clamp(0.80 + agroSpeed / 320, 0.80, 1.45);
    actualizarDinamicaVisualCriatura(a, dt, estadoJuego.tiempoTranscurrido, 0.25, 2.3, 0.018);
    a.timerFrame += dt * agroMult;
    while (a.timerFrame >= 0.2) { a.timerFrame -= 0.2; a.frame ^= 1; }
}

/**
 * Cardúmenes inteligentes (normal, rojo, dorado) + enrutamiento para peces agresivos.
 */
export function actualizarCardumen(a, dt, ctxData) {
    if (a.tipo === 'aggressive') {
        actualizarPezAgresivo(a, dt, ctxData);
        return;
    }

    const {
        animales, jugador, estadoJuego, W, H,
        particulasBurbujas, velocidadActual, spatialGrid, minas,
        playerVx = 0, playerVy = 0
    } = ctxData;
    if (a.vy === undefined) a.vy = 0;

    if (a.alertaTimer !== undefined && a.alertaTimer > 0) {
        a.alertaTimer -= dt;
        if (a.alertaTimer <= 0) a.alertado = false;
    }

    const fuerzasCardumen = calcularFuerzasCardumen(a, animales, spatialGrid);
    const fuerzasHuida = calcularFuerzaHuida(a, jugador, animales, estadoJuego, spatialGrid);
    const fuerzasEntorno = calcularFuerzaEvasionEntorno(a, jugador, minas, estadoJuego, false);

    const factorLuz = (estadoJuego && estadoJuego.luzVisible) ? 1.35 : 1.0;
    const radioAlertaJugador = CARDUMEN_RADIO_HUIDA * 0.5 * factorLuz;
    const distJugador = jugador ? Math.hypot(a.x - jugador.x, a.y - jugador.y) : Infinity;

    if (distJugador < radioAlertaJugador && !a.yaAlerto) {
        alertarPecesCercanos(a, animales, spatialGrid);
        a.yaAlerto = true;
    }
    if (distJugador > CARDUMEN_RADIO_HUIDA * factorLuz) {
        a.yaAlerto = false;
    }

    let vxFinal = a.vx;
    let vyFinal = a.vy;
    const hayAmenaza = (fuerzasHuida.fx * fuerzasHuida.fx + fuerzasHuida.fy * fuerzasHuida.fy) > 2500 ||
        (fuerzasEntorno.fx * fuerzasEntorno.fx + fuerzasEntorno.fy * fuerzasEntorno.fy) > 2500;

    if (hayAmenaza || a.alertado) {
        vxFinal += (fuerzasHuida.fx + fuerzasEntorno.fx + fuerzasCardumen.fx * 0.3) * dt;
        vyFinal += (fuerzasHuida.fy + fuerzasEntorno.fy + fuerzasCardumen.fy * 0.3) * dt;

        // Kiting táctico del pez dorado: esquiva perpendicular al movimiento del submarino
        if (a.tipo === 'dorado' && distJugador < 350 && (playerVx !== 0 || playerVy !== 0)) {
            const pSpeed = Math.hypot(playerVx, playerVy) || 1;
            const perpX = -playerVy / pSpeed;
            const perpY = playerVx / pSpeed;
            const side = ((a.x - jugador.x) * perpX + (a.y - jugador.y) * perpY) >= 0 ? 1 : -1;
            vxFinal += perpX * side * 260 * dt;
            vyFinal += perpY * side * 260 * dt;
        }
    } else {
        switch (a.patronMovimiento) {
            case 'sinusoidal':
                vyFinal = lerp(vyFinal, Math.sin(estadoJuego.tiempoTranscurrido * 1.6 + a.semillaFase) * 52, Math.min(1, dt * 2.5));
                break;
            case 'pausa_acelera':
                if (a.estadoMovimiento === 'moviendo' && a.x < W * 0.85) {
                    a.estadoMovimiento = 'pausado';
                    a.timerMovimiento = 0.5 + Math.random() * 0.8;
                } else if (a.estadoMovimiento === 'pausado') {
                    a.timerMovimiento -= dt;
                    vxFinal = 0;
                    if (a.timerMovimiento <= 0) {
                        a.estadoMovimiento = 'acelerando';
                        const angulo = Math.atan2(jugador.y - a.y, jugador.x - a.x);
                        vxFinal = Math.cos(angulo) * velocidadActual() * 1.25;
                        vyFinal = Math.sin(angulo) * velocidadActual() * 1.25;
                    }
                }
                break;
            default:
                vyFinal = lerp(vyFinal, Math.sin(estadoJuego.tiempoTranscurrido * 1.3 + a.semillaFase) * 36, Math.min(1, dt * 2.5));
                break;
        }
        vxFinal += (fuerzasCardumen.fx + fuerzasEntorno.fx) * dt;
        vyFinal += (fuerzasCardumen.fy + fuerzasEntorno.fy) * dt;
    }

    const multEspecieMax = a.tipo === 'dorado' ? 1.95 : (a.tipo === 'rojo' ? 1.75 : 1.60);
    const maxSpeed = CARDUMEN_VELOCIDAD_MAX * multEspecieMax;
    const velocidadActualPez = Math.hypot(vxFinal, vyFinal);
    if (velocidadActualPez > maxSpeed) {
        const factor = maxSpeed / velocidadActualPez;
        vxFinal *= factor;
        vyFinal *= factor;
    }

    const agilidad = a.tipo === 'dorado' ? 3.1 : (a.tipo === 'rojo' ? 2.6 : 2.0);
    a.vx = lerp(a.vx, vxFinal, dt * agilidad);
    a.vy = lerp(a.vy, vyFinal, dt * agilidad);
    a.x += a.vx * dt;
    a.y = clamp(a.y + a.vy * dt, 50, H - 50);

    if (Math.random() < 0.15) {
        generarParticula(particulasBurbujas, {
            x: a.x + a.w / 2,
            y: a.y,
            vx: 20 + Math.random() * 20,
            vy: (Math.random() - 0.5) * 20 - 15,
            r: Math.random() * 1.5 + 0.5,
            vida: 0.8 + Math.random() * 0.7,
            color: ''
        });
    }

    const cardumenSpeed = Math.hypot(a.vx, a.vy);
    const cardumenMult = clamp(0.70 + cardumenSpeed / 300, 0.70, 1.45);
    actualizarDinamicaVisualCriatura(a, dt, estadoJuego.tiempoTranscurrido, 0.22, 1.9, 0.018);
    a.timerFrame += dt * cardumenMult;
    while (a.timerFrame >= 0.22) { a.timerFrame -= 0.22; a.frame ^= 1; }
}

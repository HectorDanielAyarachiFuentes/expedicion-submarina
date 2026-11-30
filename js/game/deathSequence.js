'use strict';

/**
 * Secuencia cinematográfica de derrota: explosión del submarino, eyección de pilotos y depredadores.
 */

import { lerp } from './utils.js';
import { S } from './audio.js';
import * as Weapons from './armas/weapons.js';
import {
    particulasBurbujas,
    particulasExplosion,
    particulasCasquillos,
    whaleDebris,
    pilotos,
    trozosHumanos,
    escombrosSubmarino,
    generarParticula,
    generarExplosion,
    generarTrozosHumanos,
    generarEscombrosSubmarino
} from './particles.js';
import {
    SHARK_SPRITE_DATA,
    ORCA_SPRITE_DATA,
    orcaListo
} from './assets.js';

const SHARK_ANIMATION_SPEED = 0.05;
const ORCA_ANIMATION_SPEED = 0.06;

export function iniciarAnimacionMuerte(ctxData) {
    const { estadoJuego, jugador, animales, W, H } = ctxData;
    estadoJuego.enEjecucion = false;
    estadoJuego.deathAnimTimer = 8.0;
    estadoJuego.velocidadJuego = 0.2;
    estadoJuego.slowMoDeathDuration = 2.5;

    S.detener('music');
    S.detener('laser_beam');
    S.detener('boost');
    S.detener('gatling_fire');
    S.reproducir('explosion_grande');

    animales.length = 0;
    pilotos.length = 0;
    trozosHumanos.length = 0;
    escombrosSubmarino.length = 0;
    particulasCasquillos.length = 0;
    Weapons.initWeapons();

    generarExplosion(jugador.x, jugador.y, '#ffcc33', 250);
    generarEscombrosSubmarino(jugador.x, jugador.y);
    for (let i = 0; i < 5; i++) {
        setTimeout(() => generarExplosion(
            jugador.x + (Math.random() - 0.5) * 150,
            jugador.y + (Math.random() - 0.5) * 150,
            '#ff8833', 100
        ), i * 100);
    }

    for (let i = 0; i < 3; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 200 + Math.random() * 200;
        pilotos.push({
            x: jugador.x, y: jugador.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            r: 8, vida: 999, targetBy: null,
            rotacion: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 6
        });
    }

    estadoJuego.deathSceneType = Math.floor(Math.random() * 3);
    if (estadoJuego.deathSceneType === 1 && !orcaListo) {
        estadoJuego.deathSceneType = 0;
    }

    if (estadoJuego.deathSceneType === 0) {
        const numSharks = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < numSharks; i++) {
            const x = (i % 2 === 0) ? (estadoJuego.cameraX - 200) : (estadoJuego.cameraX + W + 200);
            animales.push({
                x, y: Math.random() * H,
                vx: (x > W / 2 ? -1 : 1) * 400, vy: 0,
                r: 50, w: 128, h: 128,
                capturado: false, frame: 0, timerFrame: 0,
                semillaFase: Math.random() * Math.PI * 2,
                tipo: 'shark', isPilotHunter: true, targetPilot: null
            });
        }
    } else if (estadoJuego.deathSceneType === 1) {
        const numOrcas = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < numOrcas; i++) {
            const x = (i % 2 === 0) ? (estadoJuego.cameraX - 300) : (estadoJuego.cameraX + W + 300);
            animales.push({
                x, y: Math.random() * H,
                vx: (x > W / 2 ? -1 : 1) * 500, vy: 0,
                r: 60, w: 160, h: 160,
                capturado: false, frame: 0, timerFrame: 0,
                semillaFase: Math.random() * Math.PI * 2,
                tipo: 'orca', isPilotHunter: true, targetPilot: null
            });
        }
    }
}

function actualizarCazadoresMuerte(animales, dt) {
    for (const a of animales) {
        if ((a.tipo === 'shark' || a.tipo === 'orca') && a.isPilotHunter) {
            if (!a.targetPilot || pilotos.indexOf(a.targetPilot) === -1) {
                let closestPilot = null;
                let minDis = Infinity;
                for (const p of pilotos) {
                    if (!p.targetBy) {
                        const dis = Math.hypot(p.x - a.x, p.y - a.y);
                        if (dis < minDis) { minDis = dis; closestPilot = p; }
                    }
                }
                if (closestPilot) { a.targetPilot = closestPilot; closestPilot.targetBy = a; }
            }

            if (a.targetPilot) {
                const target = a.targetPilot;
                const angle = Math.atan2(target.y - a.y, target.x - a.x);
                const speed = a.tipo === 'orca' ? 850 : 700;
                a.vx = lerp(a.vx, Math.cos(angle) * speed, dt * 5);
                a.vy = lerp(a.vy, Math.sin(angle) * speed, dt * 5);
                if (Math.hypot(target.x - a.x, target.y - a.y) < a.r * 0.7) {
                    generarTrozosHumanos(target.x, target.y);
                    const pilotIndex = pilotos.indexOf(target);
                    if (pilotIndex > -1) pilotos.splice(pilotIndex, 1);
                    a.targetPilot = null;
                }
            } else {
                a.vx = lerp(a.vx, Math.sign(a.vx) * 400, dt);
                a.vy = lerp(a.vy, 0, dt);
            }
        }

        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.timerFrame += dt;

        if (a.tipo === 'shark') {
            if (a.timerFrame >= SHARK_ANIMATION_SPEED) {
                a.timerFrame -= SHARK_ANIMATION_SPEED;
                if (SHARK_SPRITE_DATA) a.frame = (a.frame + 1) % SHARK_SPRITE_DATA.frames.length;
            }
        } else if (a.tipo === 'orca') {
            if (a.timerFrame >= ORCA_ANIMATION_SPEED) {
                a.timerFrame -= ORCA_ANIMATION_SPEED;
                if (ORCA_SPRITE_DATA) a.frame = (a.frame + 1) % ORCA_SPRITE_DATA.frames.length;
            }
            if (a.isPilotHunter && Math.random() < 0.2) {
                generarParticula(particulasBurbujas, {
                    x: a.x - Math.sign(a.vx) * 40,
                    y: a.y + (Math.random() - 0.5) * 20,
                    vx: a.vx * 0.2,
                    vy: (Math.random() - 0.5) * 20,
                    r: Math.random() * 2 + 1,
                    vida: 0.5 + Math.random() * 0.5,
                    color: ''
                });
            }
        }
    }
}

export function actualizarAnimacionMuerte(dt, originalDt, ctxData) {
    const {
        estadoJuego,
        animales,
        H,
        mostrarPantallaGameOver,
        actualizarParticulas,
        actualizarPolvoMarino
    } = ctxData;

    if (estadoJuego.slowMoDeathDuration > 0) {
        estadoJuego.slowMoDeathDuration -= originalDt;
    } else {
        estadoJuego.velocidadJuego = lerp(estadoJuego.velocidadJuego, 1.0, originalDt * 2.5);
    }

    estadoJuego.deathAnimTimer -= dt;
    if (estadoJuego.deathAnimTimer <= 0) {
        mostrarPantallaGameOver();
        return;
    }

    for (const p of pilotos) {
        p.vy += 60 * dt;
        p.vx *= 0.98;
        p.vy *= 0.98;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotacion += p.vRot * dt;

        if (estadoJuego.deathSceneType === 2 && Math.random() < 0.15) {
            generarParticula(particulasBurbujas, {
                x: p.x + (Math.random() - 0.5) * 5,
                y: p.y - 5,
                vx: (Math.random() - 0.5) * 10,
                vy: -30 - Math.random() * 20,
                r: Math.random() * 2 + 1,
                vida: 1 + Math.random(),
                color: ''
            });
        }
    }

    for (let i = trozosHumanos.length - 1; i >= 0; i--) {
        const d = trozosHumanos[i];
        d.vy += 250 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.rotacion += d.vRot * dt;
        d.vida -= dt;
        if (d.vida <= 0 || d.y > H + 50) trozosHumanos.splice(i, 1);
    }

    for (let i = escombrosSubmarino.length - 1; i >= 0; i--) {
        const d = escombrosSubmarino[i];
        d.vy += 220 * dt;
        d.vx *= 0.99;
        d.vy *= 0.99;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.rotacion += d.vRot * dt;
        d.vida -= dt;

        if (d.tieneSangre && d.vida > 0 && Math.random() < 0.15 * estadoJuego.velocidadJuego) {
            generarParticula(particulasExplosion, {
                x: d.x + (Math.random() - 0.5) * 10,
                y: d.y + (Math.random() - 0.5) * 10,
                vx: d.vx * 0.2,
                vy: d.vy * 0.3 - 20,
                r: 1 + Math.random() * 2.5,
                vida: 0.5 + Math.random(),
                color: '#8b0000'
            });
        }

        if (d.vida <= 0 || d.y > H + 100) escombrosSubmarino.splice(i, 1);
    }

    for (let i = whaleDebris.length - 1; i >= 0; i--) {
        const d = whaleDebris[i];
        d.vy += 250 * dt;
        d.vx *= 0.99;
        d.vy *= 0.99;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.rotacion += d.vRot * dt;
        d.vida -= dt;

        if (Math.random() < 0.4) {
            generarParticula(particulasExplosion, {
                x: d.x, y: d.y,
                vx: (Math.random() - 0.5) * 20,
                vy: (Math.random() - 0.5) * 20,
                r: 1 + Math.random() * 2,
                vida: 0.5 + Math.random() * 0.5,
                color: '#8b0000'
            });
        }

        if (d.vida <= 0 || d.y > H + 50) whaleDebris.splice(i, 1);
    }

    actualizarCazadoresMuerte(animales, dt);
    actualizarParticulas(dt);
    actualizarPolvoMarino(dt);
}

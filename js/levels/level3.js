'use strict';

// =================================================================================
//  NIVEL 3: LA GUARIDA DEL KRAKEN (IA, ATAQUES Y COLISIONES)
// =================================================================================

import {
    estadoJuego, jugador, W, H, carriles, ctx, generarAnimal, S, clamp, infligirDanoJugador,
    NUM_CARRILES, generarExplosion, generarNubeDeTinta
} from '../game/game.js';
import { proyectiles, torpedos, segmentIntersectsAABB } from '../game/armas/weapons.js';
import { dibujarKraken } from './bosses/krakenRenderer.js';

export function init() {
    estadoJuego.jefe = {
        x: W - 150,
        y: H / 2,
        w: 200,
        h: 300,
        hp: 150,
        maxHp: 150,
        estado: 'idle',
        enraged: false,
        timerAtaque: 3,
        timerGolpe: 0,
        tentaculos: []
    };

    for (let i = 0; i < 6; i++) {
        estadoJuego.jefe.tentaculos.push({
            angulo: (i / 5 - 0.5) * Math.PI * 0.8,
            largo: 150 + Math.random() * 50,
            fase: Math.random() * Math.PI * 2
        });
    }

    estadoJuego.levelFlags.scrollBackground = false;
    const bossHealthContainer = document.getElementById('bossHealthContainer');
    if (bossHealthContainer) bossHealthContainer.style.display = 'block';
    console.log("Nivel 3: La Guarida del Kraken iniciado.");
}

export function update(dt) {
    if (!estadoJuego.jefe) return;
    const jefe = estadoJuego.jefe;

    if (jefe.muriendo) {
        jefe.timerMuerte -= dt;
        jefe.timerExplosion = (jefe.timerExplosion || 0) - dt;
        jefe.shakeX = (Math.random() - 0.5) * 30 * (1 + (2.5 - jefe.timerMuerte));
        jefe.shakeY = (Math.random() - 0.5) * 30 * (1 + (2.5 - jefe.timerMuerte));

        if (jefe.timerExplosion <= 0) {
            const progreso = 1 - (jefe.timerMuerte / 2.5);
            jefe.timerExplosion = Math.max(0.04, 0.25 - progreso * 0.21);
            const colores = ['#ff4500', '#ff8c00', '#ffd700', '#ff0000', '#ffffff', '#ff69b4'];
            generarExplosion(
                jefe.x + (Math.random() - 0.5) * jefe.w * 0.8,
                jefe.y + (Math.random() - 0.5) * jefe.h * 0.8,
                colores[Math.floor(Math.random() * colores.length)],
                40 + Math.random() * 80 * progreso
            );
            S.reproducir('boss_hit');
        }

        if (jefe.timerMuerte <= 0) _finalizarMuerteJefe(jefe);
        return;
    }

    jefe.timerGolpe = Math.max(0, jefe.timerGolpe - dt);
    if (jefe.laserHitTimer > 0) jefe.laserHitTimer -= dt;

    if (jefe.hp <= 0) {
        matarJefe(jefe);
        return;
    }

    const ondulacionBase = Math.sin(estadoJuego.tiempoTranscurrido * (jefe.enraged ? 1.5 : 0.5));
    jefe.y = H / 2 + ondulacionBase * 50;
    jefe.timerAtaque -= dt;

    if (!jefe.enraged && jefe.hp <= jefe.maxHp * 0.5) {
        jefe.enraged = true;
        S.reproducir('boss_hit');
        generarExplosion(jefe.x, jefe.y, '#ff0000', 100);
        jefe.timerAtaque = 1;
    }

    if (jefe.timerAtaque <= 0) {
        const r = Math.random();
        jefe.estado = 'idle';
        if (jefe.enraged) {
            if (r < 0.3) iniciarAtaqueTripleSmash(jefe);
            else if (r < 0.6) iniciarAtaqueLluviaTinta(jefe);
            else if (r < 0.8) iniciarAtaqueEspiral(jefe);
            else iniciarAtaqueEsbirros(jefe, 4);
        } else {
            if (r < 0.45) iniciarAtaqueSmash(jefe);
            else if (r < 0.75) iniciarAtaqueTinta(jefe);
            else iniciarAtaqueEsbirros(jefe, 2);
        }
    }

    if (jefe.estado === 'attacking_smash' && jefe.datosAtaque) {
        procesarAtaqueSmash(jefe, dt);
    } else if (jefe.estado === 'attacking_ink_rain') {
        jefe.estado = 'idle';
        jefe.timerAtaque = jefe.enraged ? 1.5 : 2.5;
    } else if (jefe.estado === 'attacking_spiral') {
        procesarAtaqueEspiral(jefe, dt);
    }

    for (let i = estadoJuego.proyectilesTinta.length - 1; i >= 0; i--) {
        const ink = estadoJuego.proyectilesTinta[i];
        if (ink.vx === undefined) ink.vx = -400;
        ink.x += ink.vx * dt;
        ink.y += (ink.vy || 0) * dt;

        if (Math.hypot(jugador.x - ink.x, jugador.y - ink.y) < jugador.r + ink.r) {
            infligirDanoJugador(1);
            generarNubeDeTinta(ink.x, ink.y, 60);
            estadoJuego.proyectilesTinta.splice(i, 1);
            continue;
        }
        if (ink.x < -100 || ink.y < -100 || ink.y > H + 100) {
            estadoJuego.proyectilesTinta.splice(i, 1);
        }
    }

    chequearColisionesProyectiles(jefe);
}

function matarJefe(jefe) {
    if (!estadoJuego.jefe || jefe.muriendo) return;
    jefe.hp = 0;
    jefe.muriendo = true;
    jefe.timerMuerte = 2.5;
    jefe.timerExplosion = 0;
    jefe.shakeX = 0;
    jefe.shakeY = 0;

    estadoJuego.puntuacion += 5000;
    estadoJuego.proyectilesTinta.length = 0;

    const bossHealthContainer = document.getElementById('bossHealthContainer');
    if (bossHealthContainer) bossHealthContainer.style.display = 'none';

    generarExplosion(jefe.x, jefe.y, '#ffffff', 200);
    S.reproducir('boss_hit');
}

function _finalizarMuerteJefe(jefe) {
    generarExplosion(jefe.x, jefe.y, '#ffffff', 500);
    const colores = ['#ff4500', '#ff8c00', '#ffd700', '#8a2be2', '#ff00ff', '#ffffff'];
    for (let i = 0; i < 20; i++) {
        const angulo = (i / 20) * Math.PI * 2;
        const dist = 80 + Math.random() * 180;
        generarExplosion(
            jefe.x + Math.cos(angulo) * dist,
            jefe.y + Math.sin(angulo) * dist,
            colores[i % colores.length],
            80 + Math.random() * 120
        );
    }

    estadoJuego.jefe = null;
    setTimeout(() => { estadoJuego.valorObjetivoNivel = 1; }, 800);
}

function iniciarAtaqueSmash(jefe) {
    jefe.estado = 'attacking_smash';
    const carrilObjetivo = Math.floor(Math.random() * NUM_CARRILES);
    jefe.datosAtaque = {
        carril: carrilObjetivo, carga: 1.2, y: carriles[carrilObjetivo], progreso: 0,
        jugadorGolpeado: false, tiempoEnRayo: 0, proximoDañoRayo: 0.4, smashCount: 1
    };
    jefe.timerAtaque = 3;
}

function iniciarAtaqueTripleSmash(jefe) {
    jefe.estado = 'attacking_smash';
    const carrilObjetivo = Math.floor(Math.random() * NUM_CARRILES);
    jefe.datosAtaque = {
        carril: carrilObjetivo, carga: 0.6, y: carriles[carrilObjetivo], progreso: 0,
        jugadorGolpeado: false, tiempoEnRayo: 0, proximoDañoRayo: 0.2,
        smashCount: 3, currentSmash: 0
    };
    jefe.timerAtaque = 4;
}

function iniciarAtaqueTinta(jefe) {
    jefe.estado = 'idle';
    estadoJuego.proyectilesTinta.push({ x: jefe.x - jefe.w / 2, y: jefe.y, vx: -400, r: 20 });
    jefe.timerAtaque = 3.5;
}

function iniciarAtaqueLluviaTinta(jefe) {
    jefe.estado = 'attacking_ink_rain';
    const numBolitas = 7;
    for (let i = 0; i < numBolitas; i++) {
        const angle = ((i / (numBolitas - 1)) - 0.5) * Math.PI / 2;
        estadoJuego.proyectilesTinta.push({
            x: jefe.x - jefe.w / 3,
            y: jefe.y,
            vx: -Math.cos(angle) * 450,
            vy: Math.sin(angle) * 450,
            r: 15
        });
    }
}

function iniciarAtaqueEspiral(jefe) {
    jefe.estado = 'attacking_spiral';
    jefe.datosAtaque = { duration: 3.0, timerDisparo: 0, angle: 0 };
    jefe.timerAtaque = 5;
}

function iniciarAtaqueEsbirros(jefe, cantidad) {
    jefe.estado = 'attacking_minion';
    for (let i = 0; i < cantidad; i++) {
        setTimeout(() => generarAnimal(true), i * 300);
    }
    jefe.timerAtaque = jefe.enraged ? 3 : 5;
}

function procesarAtaqueSmash(jefe, dt) {
    if (jefe.datosAtaque.carga > 0) {
        jefe.datosAtaque.carga -= dt;
        const rayoY = jefe.datosAtaque.y;
        if (jugador.y + jugador.r > rayoY - 25 && jugador.y - jugador.r < rayoY + 25) {
            jefe.datosAtaque.tiempoEnRayo += dt;
            if (jefe.datosAtaque.tiempoEnRayo >= jefe.datosAtaque.proximoDañoRayo) {
                infligirDanoJugador(1);
                jefe.datosAtaque.proximoDañoRayo += 0.2;
            }
        }
        return;
    }

    jefe.datosAtaque.progreso += dt * (jefe.enraged ? 12 : 8);
    const tentaculoX = W - jefe.datosAtaque.progreso * W;
    if (!jefe.datosAtaque.jugadorGolpeado && Math.hypot(jugador.x - tentaculoX, jugador.y - jefe.datosAtaque.y) < jugador.r + 40) {
        jefe.datosAtaque.jugadorGolpeado = true;
        infligirDanoJugador(1);
        S.reproducir('choque');
    }

    if (jefe.datosAtaque.progreso >= 1.2) {
        if (jefe.datosAtaque.smashCount > 1) {
            jefe.datosAtaque.smashCount--;
            const carrilObjetivo = Math.floor(Math.random() * NUM_CARRILES);
            jefe.datosAtaque.carril = carrilObjetivo;
            jefe.datosAtaque.y = carriles[carrilObjetivo];
            jefe.datosAtaque.carga = 0.4;
            jefe.datosAtaque.progreso = 0;
            jefe.datosAtaque.jugadorGolpeado = false;
        } else {
            jefe.estado = 'idle';
            jefe.datosAtaque = null;
            jefe.timerAtaque = jefe.enraged ? 1.0 : (2 + Math.random() * 2);
        }
    }
}

function procesarAtaqueEspiral(jefe, dt) {
    jefe.datosAtaque.duration -= dt;
    jefe.datosAtaque.timerDisparo -= dt;
    jefe.datosAtaque.angle += dt * 3;

    if (jefe.datosAtaque.timerDisparo <= 0) {
        const speed = 300;
        for (let k = 0; k < 2; k++) {
            const a = jefe.datosAtaque.angle + k * Math.PI;
            estadoJuego.proyectilesTinta.push({
                x: jefe.x, y: jefe.y,
                vx: Math.cos(a) * speed,
                vy: Math.sin(a) * speed,
                r: 12
            });
        }
        jefe.datosAtaque.timerDisparo = 0.15;
    }

    if (jefe.datosAtaque.duration <= 0) {
        jefe.estado = 'idle';
        jefe.timerAtaque = 2;
    }
}

function chequearColisionesProyectiles(jefe) {
    const minX = jefe.x - jefe.w / 4;
    const minY = jefe.y - jefe.h / 2;
    const maxX = minX + jefe.w / 2;
    const maxY = minY + jefe.h;
    for (let i = torpedos.length - 1; i >= 0; i--) {
        const t = torpedos[i];
        const x1 = t.prevX !== undefined ? t.prevX : t.x;
        const y1 = t.prevY !== undefined ? t.prevY : t.y;
        if (segmentIntersectsAABB(x1, y1, t.x, t.y, minX, minY, maxX, maxY)) {
            recibirDano(jefe, t, 10);
            torpedos.splice(i, 1);
        }
    }
    for (let i = proyectiles.length - 1; i >= 0; i--) {
        const p = proyectiles[i];
        const x1 = p.prevX !== undefined ? p.prevX : p.x;
        const y1 = p.prevY !== undefined ? p.prevY : p.y;
        if (segmentIntersectsAABB(x1, y1, p.x, p.y, minX, minY, maxX, maxY)) {
            recibirDano(jefe, p, 1);
            proyectiles.splice(i, 1);
        }
    }
}

function recibirDano(jefe, proyectil, cantidad) {
    if (!estadoJuego.jefe || estadoJuego.jefe.hp <= 0) return;
    generarExplosion(proyectil.x, proyectil.y, proyectil.color || '#ff8833', 30);
    jefe.hp -= cantidad;
    jefe.timerGolpe = 0.15;
    S.reproducir('boss_hit');
    if (jefe.hp <= 0) matarJefe(jefe);
}

export function draw() {
    if (!estadoJuego.jefe) return;
    dibujarKraken(ctx, estadoJuego.jefe, jugador, W, estadoJuego.tiempoTranscurrido, clamp);
}

export function getEstadoMision() { return null; }
export function onAnimalCazado() {}
export function onFallo() {}

'use strict';

/**
 * Efectos visuales decorativos para el menú principal y la pantalla de información/créditos.
 */

import { lerp } from './utils.js';
import { S } from './audio.js';
import { actualizarDinamicaVisualCriatura } from './creatures/behaviors.js';
import * as Weapons from './armas/weapons.js';
import {
    particulasBurbujas,
    generarParticula,
    generarBurbujaPropulsion,
    generarRafagaBurbujasDisparo
} from './particles.js';
import {
    robotListo,
    spriteAncho,
    spriteAlto,
    robotEscala,
    HECTOR_FRAME_KEYS,
    dibujarHector,
    sharkListo,
    whaleListo,
    orcaListo,
    SHARK_SPRITE_DATA,
    WHALE_SPRITE_DATA,
    BABYWHALE_SPRITE_DATA,
    ORCA_SPRITE_DATA
} from './assets.js';

const SHARK_ANIMATION_SPEED = 0.05;
const WHALE_ANIMATION_SPEED = 0.08;
const BABYWHALE_ANIMATION_SPEED = 0.07;
const ORCA_ANIMATION_SPEED = 0.06;

function avanzarFrame(a, dt, speed, spriteData) {
    a.timerFrame += dt;
    if (a.timerFrame >= speed) {
        a.timerFrame -= speed;
        if (spriteData) a.frame = (a.frame + 1) % spriteData.frames.length;
    }
}

export function actualizarCriaturasMenu(dt, ctxData) {
    const { estadoJuego, animales, H, modoSuperposicion, iniciando, generarAnimal } = ctxData;
    if (!estadoJuego) return;

    const t = estadoJuego.tiempoTranscurrido;
    for (let i = animales.length - 1; i >= 0; i--) {
        const a = animales[i];
        if (a.isChaser) continue;

        a.vy = lerp(a.vy || 0, Math.sin(t * 1.05 + a.semillaFase) * 24, Math.min(1, dt * 2.5));
        a.x += a.vx * dt;
        a.y += a.vy * dt;

        if (a.tipo === 'whale') {
            actualizarDinamicaVisualCriatura(a, dt, t, 0.14, 1.3, 0.012);
            avanzarFrame(a, dt * 0.85, WHALE_ANIMATION_SPEED, WHALE_SPRITE_DATA);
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
        } else if (a.tipo === 'baby_whale') {
            actualizarDinamicaVisualCriatura(a, dt, t, 0.18, 1.6, 0.013);
            avanzarFrame(a, dt * 0.9, BABYWHALE_ANIMATION_SPEED, BABYWHALE_SPRITE_DATA);
            if (Math.random() < 0.2) {
                generarParticula(particulasBurbujas, {
                    x: a.x + a.w / 2.2,
                    y: a.y + (Math.random() - 0.5) * (a.h * 0.25),
                    vx: 15 + Math.random() * 25,
                    vy: (Math.random() - 0.5) * 15 - 10,
                    r: Math.random() * 1.8 + 0.8,
                    vida: 1.0 + Math.random() * 0.8,
                    color: ''
                });
            }
        } else if (a.tipo === 'orca') {
            actualizarDinamicaVisualCriatura(a, dt, t, 0.22, 1.8, 0.014);
            avanzarFrame(a, dt * 0.9, ORCA_ANIMATION_SPEED, ORCA_SPRITE_DATA);
            if (Math.random() < 0.25) {
                generarParticula(particulasBurbujas, {
                    x: a.x + a.w / 2,
                    y: a.y + (Math.random() - 0.5) * (a.h * 0.15),
                    vx: 35 + Math.random() * 35,
                    vy: (Math.random() - 0.5) * 25 - 10,
                    r: Math.random() * 2.2 + 1.2,
                    vida: 1.0 + Math.random() * 0.8,
                    color: ''
                });
            }
        } else if (a.tipo === 'shark') {
            actualizarDinamicaVisualCriatura(a, dt, t, 0.24, 1.9, 0.014);
            avanzarFrame(a, dt * 0.9, SHARK_ANIMATION_SPEED, SHARK_SPRITE_DATA);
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
        } else {
            actualizarDinamicaVisualCriatura(a, dt, t, 0.20, 1.9, 0.017);
            a.timerFrame += dt;
            if (a.timerFrame >= 0.22) { a.timerFrame -= 0.22; a.frame ^= 1; }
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
        }

        if (a.x < -a.w) {
            animales.splice(i, 1);
            const MAX_CRIATURAS_MENU = 8;
            if (modoSuperposicion === 'menu' && !iniciando && animales.length < MAX_CRIATURAS_MENU) {
                const tiposMenu = ['normal'];
                if (sharkListo) tiposMenu.push('shark');
                if (whaleListo) tiposMenu.push('whale');
                if (orcaListo) tiposMenu.push('orca');
                const tipoAleatorio = tiposMenu[Math.floor(Math.random() * tiposMenu.length)];
                generarAnimal(false, tipoAleatorio, { y: Math.random() * H });
            }
        }
    }
}

export function actualizarAnimacionMenu(dt, ctxData) {
    const { menuFlyBy, estadoJuego, animales, W, H } = ctxData;
    if (!menuFlyBy) return;

    if (!menuFlyBy.active) {
        if (!robotListo || !sharkListo) return;
        menuFlyBy.cooldown -= dt;
        if (menuFlyBy.cooldown > 0) return;

        menuFlyBy.active = true;
        const currentCamX = estadoJuego ? estadoJuego.cameraX : 0;
        const currentCamY = estadoJuego ? estadoJuego.cameraY : 0;
        const desdeIzquierda = Math.random() > 0.5;
        menuFlyBy.vx = (desdeIzquierda ? 1 : -1) * (900 + Math.random() * 500);
        menuFlyBy.x = desdeIzquierda ? currentCamX - 200 : currentCamX + W + 200;
        menuFlyBy.y = currentCamY + H * 0.2 + Math.random() * H * 0.6;
        menuFlyBy.rotation = (Math.random() - 0.5) * 0.25;
        S.reproducir('torpedo');

        menuFlyBy.chasingSharks = [];
        menuFlyBy.fireCooldown = 0.1;
        menuFlyBy.chaserType = (orcaListo && Math.random() < 0.3) ? 'orca' : 'shark';

        if ((menuFlyBy.chaserType === 'shark' && sharkListo) || (menuFlyBy.chaserType === 'orca' && orcaListo)) {
            const numChasers = 2 + Math.floor(Math.random() * 2);
            for (let i = 0; i < numChasers; i++) {
                const chX = menuFlyBy.x - (Math.sign(menuFlyBy.vx) * (150 + i * 80 + Math.random() * 50));
                const chY = menuFlyBy.y + (Math.random() - 0.5) * 200;
                const chaser = {
                    x: chX, y: chY,
                    vx: menuFlyBy.vx * (0.85 + Math.random() * 0.1),
                    vy: 0,
                    r: menuFlyBy.chaserType === 'orca' ? 60 : 50,
                    w: menuFlyBy.chaserType === 'orca' ? 160 : 128,
                    h: menuFlyBy.chaserType === 'orca' ? 160 : 128,
                    capturado: false, frame: 0, timerFrame: 0,
                    semillaFase: Math.random() * Math.PI * 2,
                    tipo: menuFlyBy.chaserType,
                    isChaser: true
                };
                animales.push(chaser);
                menuFlyBy.chasingSharks.push(chaser);
            }
        }
        return;
    }

    menuFlyBy.x += menuFlyBy.vx * dt;
    if (Math.random() < 0.8) {
        generarBurbujaPropulsion(menuFlyBy.x - (40 * Math.sign(menuFlyBy.vx)), menuFlyBy.y, false);
    }

    menuFlyBy.fireCooldown -= dt;
    if (menuFlyBy.fireCooldown <= 0) {
        menuFlyBy.fireCooldown = 0.4 + Math.random() * 0.5;
        const fireDirection = -Math.sign(menuFlyBy.vx);
        const px = menuFlyBy.x + (fireDirection * 50);
        const py = menuFlyBy.y;

        S.reproducir('shotgun');
        generarRafagaBurbujasDisparo(px, py, false);

        for (let i = 0; i < 8; i++) {
            const angle = (fireDirection > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.8;
            const speed = 800 + Math.random() * 400;
            Weapons.proyectiles.push({
                x: px, y: py,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                w: 8, h: 3, color: '#ffb733',
                vida: 0.5 + Math.random() * 0.3,
                isMenuEffect: true
            });
        }
    }

    const tMenu = estadoJuego ? estadoJuego.tiempoTranscurrido : 0;
    for (const shark of menuFlyBy.chasingSharks) {
        const prevY = shark.y;
        shark.x += shark.vx * dt;
        shark.y = lerp(shark.y, menuFlyBy.y, dt * 1.4);
        if (dt > 0.0001) shark.vy = lerp(shark.vy || 0, (shark.y - prevY) / dt, Math.min(1, dt * 4.0));
        actualizarDinamicaVisualCriatura(shark, dt, tMenu, 0.26, 2.2, 0.016);
        const animSpeed = shark.tipo === 'orca' ? ORCA_ANIMATION_SPEED : SHARK_ANIMATION_SPEED;
        const spriteData = shark.tipo === 'orca' ? ORCA_SPRITE_DATA : SHARK_SPRITE_DATA;
        avanzarFrame(shark, dt * 1.25, animSpeed, spriteData);

        if (shark.tipo === 'orca' && Math.random() < 0.2) {
            generarParticula(particulasBurbujas, {
                x: shark.x - Math.sign(shark.vx) * 20,
                y: shark.y + (Math.random() - 0.5) * 20,
                vx: shark.vx * 0.2,
                vy: (Math.random() - 0.5) * 20,
                r: Math.random() * 2 + 1,
                vida: 0.5 + Math.random() * 0.5,
                color: ''
            });
        }
    }

    for (const a of animales) {
        if (Math.hypot(a.x - menuFlyBy.x, a.y - menuFlyBy.y) < 250) {
            const angle = Math.atan2(a.y - menuFlyBy.y, a.x - menuFlyBy.x);
            a.x += Math.cos(angle) * 200 * dt;
            a.y += Math.sin(angle) * 200 * dt;
        }
    }

    const currentCamX = estadoJuego ? estadoJuego.cameraX : 0;
    if ((menuFlyBy.vx > 0 && menuFlyBy.x > currentCamX + W + 200) || (menuFlyBy.vx < 0 && menuFlyBy.x < currentCamX - 200)) {
        menuFlyBy.active = false;
        menuFlyBy.cooldown = 8.0 + Math.random() * 10;
        for (const shark of menuFlyBy.chasingSharks) {
            const idx = animales.indexOf(shark);
            if (idx > -1) animales.splice(idx, 1);
        }
        menuFlyBy.chasingSharks = [];
    }
}

export function dibujarAnimacionMenu(ctx, menuFlyBy, estadoJuego) {
    if (!menuFlyBy || !menuFlyBy.active || !robotListo || !ctx) return;

    ctx.save();
    ctx.translate(menuFlyBy.x, menuFlyBy.y);
    if (menuFlyBy.vx < 0) ctx.scale(-1, 1);
    ctx.rotate(menuFlyBy.rotation);

    const frame = Math.floor(estadoJuego.tiempoTranscurrido * 20) % (HECTOR_FRAME_KEYS.length || 1);
    dibujarHector(ctx, 0, 0, robotEscala, frame);
    ctx.restore();
}

export function renderizarSubmarinoBailarin(t, infoAnimCanvas, infoAnimCtx) {
    if (!infoAnimCtx || !infoAnimCanvas || !robotListo) return;
    const w = infoAnimCanvas.width;
    const h = infoAnimCanvas.height;
    infoAnimCtx.clearRect(0, 0, w, h);
    const tiempo = t / 1000;

    const maxW = w * 0.80;
    const maxH = h * 0.72;
    const escalaBase = Math.min(maxW / (spriteAncho || 253), maxH / (spriteAlto || 264));
    const escala = escalaBase * (1 + Math.sin(tiempo * 1.5) * 0.035);
    const posX = w * 0.52 + Math.sin(tiempo * 0.7) * 16;
    const posY = h * 0.52 + Math.cos(tiempo * 1.1) * 6;
    const rotacion = Math.sin(tiempo * 0.9) * 0.085;
    const popaX = posX - (spriteAncho || 253) * escala * 0.46 * Math.cos(rotacion);

    for (let i = 0; i < 7; i++) {
        const cicloBurbuja = (tiempo * (22 + i * 5) + i * 30) % (h + 20);
        const x = popaX + Math.sin(tiempo * 2.2 + i) * 12;
        const y = h - cicloBurbuja;
        const r = Math.max(1, (1 - y / h) * (3.2 + Math.sin(tiempo + i)));
        const opacidad = Math.max(0.1, (1 - y / h) * 0.7);

        infoAnimCtx.beginPath();
        infoAnimCtx.arc(x, y, r, 0, Math.PI * 2);
        infoAnimCtx.fillStyle = `rgba(207, 233, 255, ${opacidad})`;
        infoAnimCtx.fill();
    }

    infoAnimCtx.save();
    infoAnimCtx.translate(posX, posY);
    infoAnimCtx.rotate(rotacion);
    infoAnimCtx.scale(escala, escala);
    const frameCount = HECTOR_FRAME_KEYS.length || 1;
    const frame = Math.floor(tiempo * 20) % frameCount;
    dibujarHector(infoAnimCtx, 0, 0, 1.0, frame, false);
    infoAnimCtx.restore();
}

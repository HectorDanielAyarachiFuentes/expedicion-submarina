'use strict';

/**
 * Orquestador del sistema balístico del jugador: disparo, física y colisiones.
 */

import {
    WEAPON_ORDER,
    WEAPON_CONFIG,
    getCannonTransform,
    getGatlingMountTransform,
    getEjectionPortTransform,
    getSubmarineMountTransform
} from './config.js';
import {
    proyectiles,
    torpedos,
    minas,
    muzzleFlashes,
    thrusterPattern,
    thrusterPatternReady,
    thrusterPatternOffsetX,
    loadWeaponAssets,
    initWeapons,
    advanceThrusterPattern
} from './state.js';
import { drawWeapons } from './renderer.js';

export {
    WEAPON_ORDER,
    WEAPON_CONFIG,
    proyectiles,
    torpedos,
    minas,
    muzzleFlashes,
    thrusterPattern,
    thrusterPatternReady,
    thrusterPatternOffsetX,
    loadWeaponAssets,
    initWeapons,
    drawWeapons
};

const CAPTURABLE_TYPES = ['normal', 'rojo', 'dorado', 'mierdei'];
const SPARK_COLORS = ['#ffffff', '#ffdd77', '#ffb733'];

function generarImpactoBala(x, y, impactAngle, ctx) {
    const { generarParticula, particulasExplosion } = ctx;
    const numChispas = 8 + Math.floor(Math.random() * 5);
    const dispersion = Math.PI / 2;

    for (let i = 0; i < numChispas; i++) {
        const anguloSalida = impactAngle + Math.PI + (Math.random() - 0.5) * dispersion;
        const velocidad = 200 + Math.random() * 250;
        const vida = 0.2 + Math.random() * 0.3;
        const radio = 1 + Math.random() * 2;
        generarParticula(particulasExplosion, {
            x, y,
            vx: Math.cos(anguloSalida) * velocidad,
            vy: Math.sin(anguloSalida) * velocidad,
            r: radio,
            vida,
            color: SPARK_COLORS[Math.floor(Math.random() * 3)]
        });
    }
}

function dispararGarfio(ctx) {
    const { jugador, estadoJuego, S, W, generarRafagaBurbujasDisparo, triggerVibration } = ctx;
    if (!jugador || jugador.garra || !estadoJuego || estadoJuego.bloqueoEntrada > 0) return;

    const cannon = getCannonTransform(jugador.x, jugador.y, jugador, estadoJuego);
    generarRafagaBurbujasDisparo(cannon.x, cannon.y, estadoJuego.nivel === 5);

    jugador.garra = {
        x: cannon.x,
        y: cannon.y,
        dx: Math.cos(cannon.angle),
        dy: Math.sin(cannon.angle),
        velocidad: WEAPON_CONFIG.garra.velocidad,
        fase: 'ida',
        golpeado: null,
        alcance: W * WEAPON_CONFIG.garra.alcance,
        recorrido: 0
    };
    S.reproducir('arpon');
    triggerVibration(120, 0.1, 0.6);
}

function dispararShotgun(ctx) {
    const { estadoJuego, jugador, S, generarRafagaBurbujasDisparo, generarCasquillo, triggerVibration } = ctx;
    if (!estadoJuego || estadoJuego.enfriamientoArma > 0) return;

    const cannon = getCannonTransform(jugador.x, jugador.y, jugador, estadoJuego);
    generarRafagaBurbujasDisparo(cannon.x, cannon.y, estadoJuego.nivel === 5);

    if (generarCasquillo) {
        const port = getEjectionPortTransform(jugador.x, jugador.y, jugador, estadoJuego);
        generarCasquillo(port.x, port.y, estadoJuego.nivel === 5);
    }

    const config = WEAPON_CONFIG.escopeta;
    for (let i = 0; i < config.balas; i++) {
        const angulo = cannon.angle + (Math.random() - 0.5) * config.dispersion;
        const velocidad = config.velocidadProyectil.min + Math.random() * (config.velocidadProyectil.max - config.velocidadProyectil.min);
        const vida = config.vidaProyectil.min + Math.random() * (config.vidaProyectil.max - config.vidaProyectil.min);
        proyectiles.push({
            x: cannon.x, y: cannon.y,
            vx: Math.cos(angulo) * velocidad,
            vy: Math.sin(angulo) * velocidad,
            w: 8, h: 3, color: '#ffb733',
            vida, vidaMax: vida
        });
    }
    estadoJuego.enfriamientoArma = config.enfriamiento;
    S.reproducir('shotgun');
    triggerVibration(200, 0.8, 1.0);
    setTimeout(() => S.reproducir('reload'), 500);
}

function lanzarMina(ctx) {
    const { estadoJuego, jugador, S } = ctx;
    if (!estadoJuego || estadoJuego.enfriamientoArma > 0) return;
    const cannon = getCannonTransform(jugador.x, jugador.y, jugador, estadoJuego);
    minas.push({ x: cannon.x, y: cannon.y, r: 12, vida: 15 });
    estadoJuego.enfriamientoArma = WEAPON_CONFIG.mina.enfriamiento;
    S.reproducir('torpedo');
}

/**
 * Ejecuta el disparo del arma principal activa.
 */
export function disparar(ctx) {
    const { estadoJuego, jugador, Levels, S } = ctx;
    if (!estadoJuego) return;
    switch (estadoJuego.armaActual) {
        case 'garra':
            if (!jugador.garra) dispararGarfio(ctx);
            else if (jugador.garra.fase === 'ida') {
                jugador.garra.fase = 'retorno';
                Levels.onFallo();
            }
            break;
        case 'escopeta':
            dispararShotgun(ctx);
            break;
        case 'gatling': {
            const gatlingState = estadoJuego.gatlingState;
            if (gatlingState.isDeployed && !gatlingState.isSpinning && !gatlingState.isFiring && estadoJuego.enfriamientoArma <= 0) {
                gatlingState.isSpinning = true;
                gatlingState.spinTimer = WEAPON_CONFIG.gatling.spinUpTime;
                S.reproducir('gatling_spinup');
            }
            break;
        }
        case 'laser':
            break;
        case 'mina':
            lanzarMina(ctx);
            break;
    }
}

/**
 * Lanza un torpedo secundario desde la bahía inferior del submarino.
 */
export function lanzarTorpedo(ctx) {
    const { estadoJuego, jugador, S, generarCasquillo, triggerVibration } = ctx;
    if (!estadoJuego || !estadoJuego.enEjecucion || estadoJuego.enfriamientoTorpedo > 0) return;

    if (generarCasquillo) {
        const port = getEjectionPortTransform(jugador.x, jugador.y, jugador, estadoJuego);
        generarCasquillo(port.x, port.y, estadoJuego.nivel === 5);
    }

    const bay = getSubmarineMountTransform(jugador.x, jugador.y, jugador, estadoJuego, 0, 30);
    torpedos.push({ x: bay.x, y: bay.y, w: 20, h: 6, angle: bay.angle });
    estadoJuego.enfriamientoTorpedo = WEAPON_CONFIG.torpedo.enfriamiento;
    S.reproducir('torpedo');
    triggerVibration(180, 0.3, 0.9);
}

function laserHitsCircle(cx, cy, radius, x1, y1, x2, y2) {
    const toCX = cx - x1;
    const toCY = cy - y1;
    const laserDX = x2 - x1;
    const laserDY = y2 - y1;
    const laserLenSq = laserDX * laserDX + laserDY * laserDY;
    if (laserLenSq === 0) return false;
    const t = Math.max(0, Math.min(1, (toCX * laserDX + toCY * laserDY) / laserLenSq));
    const closestX = x1 + t * laserDX;
    const closestY = y1 + t * laserDY;
    const distSq = (cx - closestX) * (cx - closestX) + (cy - closestY) * (cy - closestY);
    return distSq < radius * radius;
}

function updateGarra(ctx) {
    const { dtAjustado, estadoJuego, jugador, animales, S, Levels, generarExplosion, generarTrozoBallena, puntosPorRescate, spatialGrid } = ctx;
    if (!jugador.garra) return;

    const g = jugador.garra;
    const spd = g.velocidad * dtAjustado;

    if (g.fase === 'ida') {
        g.x += g.dx * spd;
        g.y += g.dy * spd;
        g.recorrido += spd;

        if (estadoJuego.nivel !== 5) {
            const candidatos = spatialGrid
                ? spatialGrid.retrieve({ x: g.x, y: g.y, w: g.alcance * 0.1, h: g.alcance * 0.1 })
                : animales;

            for (const a of candidatos) {
                if (!g.golpeado && !a.capturado && Math.hypot(a.x - g.x, a.y - g.y) < a.r) {
                    if (!CAPTURABLE_TYPES.includes(a.tipo)) {
                        a.hp -= 15;
                        if (a.tipo === 'whale' || a.tipo === 'shark' || a.tipo === 'baby_whale' || a.tipo === 'orca') {
                            generarTrozoBallena(g.x, g.y, 5, 200);
                        } else {
                            generarExplosion(g.x, g.y, '#ff8833', 30);
                        }
                        S.reproducir('boss_hit');
                        if (a.hp <= 0) {
                            generarExplosion(a.x, a.y, '#aaffff', a.w);
                            Levels.onKill(a.tipo);
                            const idx = animales.indexOf(a);
                            if (idx !== -1) animales.splice(idx, 1);
                            estadoJuego.asesinatos++;
                            estadoJuego.puntuacion += 500;
                        }
                        g.golpeado = 'chunk';
                        g.fase = 'retorno';
                        break;
                    }
                    g.golpeado = a;
                    a.capturado = true;
                    g.fase = 'retorno';
                    break;
                }
            }
        }
        if (g.recorrido >= g.alcance) g.fase = 'retorno';
        return;
    }

    g.recorrido -= spd;
    g.x += (jugador.x - g.x) * 0.1;
    g.y += (jugador.y - g.y) * 0.1;
    if (g.golpeado && g.golpeado !== 'chunk') {
        g.golpeado.x = g.x;
        g.golpeado.y = g.y;
    }
    if (g.recorrido <= 0) {
        if (g.golpeado && g.golpeado !== 'chunk') {
            estadoJuego.rescatados++;
            estadoJuego.puntuacion += g.golpeado.tipo === 'mierdei' ? 1000 : puntosPorRescate();
            Levels.onAnimalCazado(g.golpeado.tipo);
            const idx = animales.indexOf(g.golpeado);
            if (idx !== -1) animales.splice(idx, 1);
        } else if (!g.golpeado) {
            Levels.onFallo();
        }
        jugador.garra = null;
    }
}

function updateLaserDamage(ctx) {
    const { estadoJuego, jugador, animales, W, S, Levels, generarExplosion, generarGotasSangre } = ctx;
    if (!estadoJuego.laserActivo) return;

    const cannon = getCannonTransform(jugador.x, jugador.y, jugador, estadoJuego);
    const laserLength = W * 1.5;
    const laserEndX = cannon.x + Math.cos(cannon.angle) * laserLength;
    const laserEndY = cannon.y + Math.sin(cannon.angle) * laserLength;

    for (let j = animales.length - 1; j >= 0; j--) {
        const a = animales[j];
        if (a.capturado) continue;
        const animalRadius = a.r || a.w / 2;

        if (laserHitsCircle(a.x, a.y, animalRadius, cannon.x, cannon.y, laserEndX, laserEndY)) {
            if (a.hp !== undefined) {
                if (!a.laserHitTimer || a.laserHitTimer <= 0) {
                    a.hp -= WEAPON_CONFIG.laser.danoPorTick;
                    a.laserHitTimer = WEAPON_CONFIG.laser.cooldownTick;
                    if (a.tipo === 'whale' || a.tipo === 'baby_whale') generarGotasSangre(a.x, a.y);
                    generarExplosion(a.x, a.y, '#ff5555', 5);
                }
                if (a.hp <= 0) {
                    generarExplosion(a.x, a.y, '#aaffff', a.w);
                    Levels.onKill(a.tipo);
                    animales.splice(j, 1);
                    estadoJuego.asesinatos++;
                    estadoJuego.puntuacion += 500;
                }
            } else {
                generarExplosion(a.x, a.y, '#ff5555', a.w);
                Levels.onKill(a.tipo);
                animales.splice(j, 1);
                estadoJuego.asesinatos++;
            }
        }
    }

    const jefe = estadoJuego.jefe;
    if (jefe && jefe.estado !== 'muriendo' && !jefe.muriendo && jefe.hp > 0) {
        const jefeRadius = Math.max(jefe.w, jefe.h) / 2;
        if (laserHitsCircle(jefe.x, jefe.y, jefeRadius, cannon.x, cannon.y, laserEndX, laserEndY)) {
            if (!jefe._laserTickTimer || jefe._laserTickTimer <= 0) {
                jefe.hp = Math.max(0, jefe.hp - WEAPON_CONFIG.laser.danoPorTick * 2);
                jefe._laserTickTimer = WEAPON_CONFIG.laser.cooldownTick;
                if (jefe.timerGolpe !== undefined) jefe.timerGolpe = 0.15;
                S.reproducir('boss_hit');
                generarExplosion(jefe.x, jefe.y, '#ff8833', 20);
                if (jefe.hp <= 0) {
                    jefe.hp = 0;
                    if (!jefe.tentaculos) {
                        jefe.estado = 'muriendo';
                        jefe.timerMuerte = 5.0;
                    }
                    generarExplosion(jefe.x, jefe.y, '#FFFFFF', 150);
                    S.reproducir('explosion_grande');
                }
            }
        }
    }
}

function updateGatling(ctx) {
    const { dtAjustado, estadoJuego, jugador, S, teclas, generarParticula, particulasBurbujas, generarCasquillo, triggerVibration } = ctx;
    const gatlingState = estadoJuego.gatlingState;
    const gatlingConfig = WEAPON_CONFIG.gatling;

    if (gatlingState.isDeploying) {
        gatlingState.deployProgress += dtAjustado / gatlingConfig.deployTime;
        if (gatlingState.deployProgress >= 1) {
            gatlingState.deployProgress = 1;
            gatlingState.isDeploying = false;
            gatlingState.isDeployed = true;
        }
    } else if (gatlingState.isRetracting) {
        gatlingState.deployProgress -= dtAjustado / gatlingConfig.deployTime;
        if (gatlingState.deployProgress <= 0) {
            gatlingState.deployProgress = 0;
            gatlingState.isRetracting = false;
            gatlingState.isDeployed = false;
        }
    }

    if (estadoJuego.armaActual === 'gatling' && gatlingState.isDeployed) {
        const firePressed = teclas && teclas[' '];

        if (!firePressed && (gatlingState.isSpinning || gatlingState.isFiring)) {
            S.detener('gatling_spinup');
            S.detener('gatling_fire');
            gatlingState.isSpinning = false;
            gatlingState.isFiring = false;
            if (gatlingState.fireTimer > 0) {
                estadoJuego.enfriamientoArma = gatlingConfig.enfriamiento / 2;
            }
        }

        if (gatlingState.isSpinning) {
            gatlingState.spinTimer -= dtAjustado;
            if (gatlingState.spinTimer <= 0) {
                gatlingState.isSpinning = false;
                gatlingState.isFiring = true;
                gatlingState.fireTimer = gatlingConfig.fireDuration;
                gatlingState.bulletTimer = 0;
                S.detener('gatling_spinup');
                S.bucle('gatling_fire');
            }
        }

        if (gatlingState.isFiring) {
            gatlingState.fireTimer -= dtAjustado;
            gatlingState.bulletTimer -= dtAjustado;

            if (gatlingState.bulletTimer <= 0) {
                gatlingState.bulletTimer += 1 / gatlingConfig.bulletsPerSecond;
                const mount = getGatlingMountTransform(jugador.x, jugador.y, jugador, estadoJuego);
                const gunDeployOffset = 30;
                const barrelLength = 35;

                const assemblyCenterX = mount.x - gunDeployOffset * Math.sin(mount.angle);
                const assemblyCenterY = mount.y + gunDeployOffset * Math.cos(mount.angle);
                const muzzleX = assemblyCenterX + barrelLength * Math.cos(mount.angle);
                const muzzleY = assemblyCenterY + barrelLength * Math.sin(mount.angle);
                const angulo = mount.angle + (Math.random() - 0.5) * gatlingConfig.dispersion;
                const velocidad = gatlingConfig.velocidadProyectil;

                muzzleFlashes.push({
                    x: muzzleX, y: muzzleY, angle: angulo,
                    size: 25 + Math.random() * 15,
                    vida: 0.08, vidaMax: 0.08
                });
                generarParticula(particulasBurbujas, {
                    x: muzzleX, y: muzzleY,
                    vx: Math.cos(angulo) * 150 + (Math.random() - 0.5) * 50,
                    vy: Math.sin(angulo) * 150 + (Math.random() - 0.5) * 50,
                    r: 8 + Math.random() * 10,
                    vida: 0.6,
                    color: 'rgba(100, 100, 100, 0.5)'
                });
                proyectiles.push({
                    x: muzzleX, y: muzzleY,
                    vx: Math.cos(angulo) * velocidad,
                    vy: Math.sin(angulo) * velocidad,
                    w: 14, h: 4, color: '#ffdd77',
                    vida: gatlingConfig.vidaProyectil,
                    vidaMax: gatlingConfig.vidaProyectil
                });

                if (generarCasquillo) {
                    const port = getEjectionPortTransform(jugador.x, jugador.y, jugador, estadoJuego);
                    generarCasquillo(port.x, port.y, estadoJuego.nivel === 5);
                }
                triggerVibration(30, 0.5, 0.1);
            }

            if (gatlingState.fireTimer <= 0) {
                gatlingState.isFiring = false;
                estadoJuego.enfriamientoArma = gatlingConfig.enfriamiento;
                S.detener('gatling_fire');
                S.reproducir('reload');
            }
        }
    } else if (gatlingState.isSpinning || gatlingState.isFiring) {
        gatlingState.isSpinning = false;
        gatlingState.isFiring = false;
        S.detener('gatling_spinup');
        S.detener('gatling_fire');
    }
}

function procesarImpactoAnimal(a, proyectil, ctx) {
    const { animales, estadoJuego, Levels, generarExplosion, generarTrozoBallena, generarGotasSangre } = ctx;
    if (a.hp !== undefined) {
        const damage = proyectil.isVertical !== undefined ? WEAPON_CONFIG.torpedo.dano : 1;
        a.hp -= damage;
        if (a.tipo === 'whale' || a.tipo === 'shark' || a.tipo === 'baby_whale') {
            generarTrozoBallena(proyectil.x, proyectil.y);
            generarGotasSangre(proyectil.x, proyectil.y);
        }
        generarImpactoBala(proyectil.x, proyectil.y, Math.atan2(proyectil.vy, proyectil.vx), ctx);
        if (a.hp <= 0) {
            generarExplosion(a.x, a.y, '#aaffff', a.w);
            Levels.onKill(a.tipo);
            const idx = animales.indexOf(a);
            if (idx !== -1) animales.splice(idx, 1);
            estadoJuego.asesinatos++;
            estadoJuego.puntuacion += 500;
        }
        return true;
    }

    generarExplosion(a.x, a.y, proyectil.color || '#ff8833', a.w);
    Levels.onKill(a.tipo);
    const idx = animales.indexOf(a);
    if (idx !== -1) animales.splice(idx, 1);
    estadoJuego.asesinatos++;
    return true;
}

function chequearColisionProyectil(proyectil, ctx) {
    const { estadoJuego, animales, S, generarExplosion, generarTrozoBallena, generarGotasSangre, spatialGrid } = ctx;

    if (estadoJuego.jefe && estadoJuego.jefe.estado !== 'muriendo' && estadoJuego.jefe.hp > 0) {
        const jefe = estadoJuego.jefe;
        const hitboxX = jefe.x - jefe.w / 2;
        const hitboxY = jefe.y - jefe.h / 2;
        if (proyectil.x > hitboxX && proyectil.x < hitboxX + jefe.w &&
            proyectil.y > hitboxY && proyectil.y < hitboxY + jefe.h) {
            const damage = proyectil.isVertical !== undefined ? WEAPON_CONFIG.torpedo.dano : 1;
            jefe.hp = Math.max(0, jefe.hp - damage);
            if (jefe.timerGolpe !== undefined) jefe.timerGolpe = 0.15;
            S.reproducir('boss_hit');
            generarTrozoBallena(proyectil.x, proyectil.y, 3, 100);
            generarGotasSangre(proyectil.x, proyectil.y);
            if (jefe.hp <= 0) {
                jefe.hp = 0;
                jefe.estado = 'muriendo';
                jefe.timerMuerte = 5.0;
                generarExplosion(jefe.x, jefe.y, '#FFFFFF', 150);
                S.reproducir('explosion_grande');
            }
            return true;
        }
    }

    if (spatialGrid) {
        const candidatos = spatialGrid.retrieve(proyectil);
        for (const a of candidatos) {
            if (estadoJuego.jefe && a === estadoJuego.jefe) continue;
            if (!a.capturado && proyectil.x < a.x + a.w / 2 && proyectil.x + (proyectil.w || 0) > a.x - a.w / 2 && proyectil.y < a.y + a.h / 2 && proyectil.y + (proyectil.h || 0) > a.y - a.h / 2) {
                return procesarImpactoAnimal(a, proyectil, ctx);
            }
        }
    } else {
        for (let j = animales.length - 1; j >= 0; j--) {
            const a = animales[j];
            if (!a.capturado && proyectil.x < a.x + a.w / 2 && proyectil.x + (proyectil.w || 0) > a.x - a.w / 2 && proyectil.y < a.y + a.h / 2 && proyectil.y + (proyectil.h || 0) > a.y - a.h / 2) {
                return procesarImpactoAnimal(a, proyectil, ctx);
            }
        }
    }
    return false;
}

function updateProjectilesAndTorpedoes(ctx) {
    const { dtAjustado, estadoJuego, W, H, generarParticula, particulasBurbujas } = ctx;

    for (let i = torpedos.length - 1; i >= 0; i--) {
        const t = torpedos[i];
        t.x += Math.cos(t.angle) * WEAPON_CONFIG.torpedo.velocidad * dtAjustado;
        t.y += Math.sin(t.angle) * WEAPON_CONFIG.torpedo.velocidad * dtAjustado;

        if (Math.random() < 0.9) {
            generarParticula(particulasBurbujas, {
                x: t.x - Math.cos(t.angle) * (t.w / 2),
                y: t.y - Math.sin(t.angle) * (t.w / 2),
                vx: (Math.random() - 0.5) * 30,
                vy: (Math.random() - 0.5) * 30 + 20,
                r: Math.random() * 2.5 + 1,
                vida: 0.8 + Math.random() * 0.8,
                color: ''
            });
        }

        const offscreenRight = estadoJuego.cameraX + W + t.w;
        const offscreenLeft = estadoJuego.cameraX - t.w;
        if (t.y < -t.h || t.x > offscreenRight || t.x < offscreenLeft) {
            torpedos.splice(i, 1);
            continue;
        }
        if (chequearColisionProyectil(t, ctx)) {
            torpedos.splice(i, 1);
        }
    }

    for (let i = proyectiles.length - 1; i >= 0; i--) {
        const p = proyectiles[i];
        p.x += p.vx * dtAjustado;
        p.y += p.vy * dtAjustado;
        p.vida -= dtAjustado;

        if (Math.random() < 0.4) {
            generarParticula(particulasBurbujas, {
                x: p.x, y: p.y,
                vx: p.vx * 0.05 + (Math.random() - 0.5) * 20,
                vy: p.vy * 0.05 - 20 - Math.random() * 20,
                r: Math.random() * 1.5 + 0.5,
                vida: 0.4 + Math.random() * 0.4,
                color: ''
            });
        }

        if (p.isMenuEffect) {
            if (p.vida <= 0) proyectiles.splice(i, 1);
            continue;
        }

        const offscreenRight = estadoJuego.cameraX + W + 20;
        const offscreenLeft = estadoJuego.cameraX - 20;
        if (p.vida <= 0 || p.x > offscreenRight || p.x < offscreenLeft || p.y < -20 || p.y > H + 20) {
            proyectiles.splice(i, 1);
            continue;
        }
        if (chequearColisionProyectil(p, ctx)) {
            proyectiles.splice(i, 1);
        }
    }
}

function updateMines(ctx) {
    const { dtAjustado, estadoJuego, jugador, animales, H, S, Levels, generarExplosion, generarParticula, particulasBurbujas, triggerVibration, spatialGrid } = ctx;

    for (let i = minas.length - 1; i >= 0; i--) {
        const m = minas[i];
        m.y += WEAPON_CONFIG.mina.velocidadCaida * dtAjustado;
        m.vida -= dtAjustado;

        if (m.vida <= 0 || m.y > H + m.r) {
            minas.splice(i, 1);
            continue;
        }

        const posiblesBlancos = spatialGrid
            ? spatialGrid.retrieve({ x: m.x, y: m.y, w: WEAPON_CONFIG.mina.radioProximidad * 2, h: WEAPON_CONFIG.mina.radioProximidad * 2 })
            : animales;

        let explotar = false;
        for (const a of posiblesBlancos) {
            if (Math.hypot(a.x - m.x, a.y - m.y) < WEAPON_CONFIG.mina.radioProximidad) {
                explotar = true;
                break;
            }
        }
        if (!explotar) continue;

        generarExplosion(m.x, m.y, '#ff9933', WEAPON_CONFIG.mina.radioExplosion / 2);
        S.reproducir('explosion_grande');

        const dist = Math.hypot(m.x - jugador.x, m.y - jugador.y);
        const vibrationRadius = WEAPON_CONFIG.mina.radioExplosion * 2.0;
        if (dist < vibrationRadius) {
            const intensity = 1.0 - (dist / vibrationRadius);
            triggerVibration(500, intensity, intensity);
        }

        const numBurbujas = 35 + Math.floor(Math.random() * 15);
        for (let k = 0; k < numBurbujas; k++) {
            const angulo = Math.random() * Math.PI * 2;
            const velocidad = 80 + Math.random() * 200;
            generarParticula(particulasBurbujas, {
                x: m.x, y: m.y,
                vx: Math.cos(angulo) * velocidad,
                vy: Math.sin(angulo) * velocidad - 60,
                r: 3 + Math.random() * 6,
                vida: 1.8 + Math.random() * 1.2,
                color: ''
            });
        }

        const victimas = spatialGrid
            ? spatialGrid.retrieve({ x: m.x, y: m.y, w: WEAPON_CONFIG.mina.radioExplosion * 2, h: WEAPON_CONFIG.mina.radioExplosion * 2 })
            : animales;

        for (const a of victimas) {
            if (Math.hypot(a.x - m.x, a.y - m.y) < WEAPON_CONFIG.mina.radioExplosion) {
                generarExplosion(a.x, a.y, '#ff8833', a.w);
                Levels.onKill(a.tipo);
                const idx = animales.indexOf(a);
                if (idx !== -1) animales.splice(idx, 1);
                estadoJuego.asesinatos++;
            }
        }
        minas.splice(i, 1);
    }
}

/**
 * Actualiza todas las armas activas, sus proyectiles y colisiones por frame.
 */
export function updateWeapons(ctx) {
    const { dtAjustado, estadoJuego } = ctx;
    if (estadoJuego.jefe && estadoJuego.jefe._laserTickTimer > 0) {
        estadoJuego.jefe._laserTickTimer -= dtAjustado;
    }

    updateGarra(ctx);
    updateLaserDamage(ctx);
    updateGatling(ctx);

    for (let i = muzzleFlashes.length - 1; i >= 0; i--) {
        muzzleFlashes[i].vida -= dtAjustado;
        if (muzzleFlashes[i].vida <= 0) muzzleFlashes.splice(i, 1);
    }

    updateProjectilesAndTorpedoes(ctx);
    updateMines(ctx);
    advanceThrusterPattern(dtAjustado);
}

'use strict';

/**
 * Comportamientos de IA específicos por tipo de criatura marina.
 */

import { clamp, lerp } from '../utils.js';
import {
    calcularFuerzasCardumen,
    calcularFuerzaHuida,
    alertarPecesCercanos,
    calcularAnguloFlanqueoTiburon,
    calcularPosicionCercoOrca,
    CARDUMEN_RADIO_HUIDA,
    CARDUMEN_VELOCIDAD_MAX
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

function avanzarFrameSprite(a, dt, speed, spriteData) {
    a.timerFrame += dt;
    if (a.timerFrame >= speed) {
        a.timerFrame -= speed;
        if (spriteData) {
            a.frame = (a.frame + 1) % spriteData.frames.length;
        }
    }
}

export function actualizarDisparador(a, dt, ctxData) {
    const { jugador, estadoJuego, S, proyectilesEnemigos } = ctxData;
    a.x += a.vx * dt;
    a.y += Math.sin(estadoJuego.tiempoTranscurrido * 1.2 + a.semillaFase) * 60 * dt;

    a.shootCooldown -= dt;
    if (a.shootCooldown <= 0 && jugador.x < a.x) {
        const angulo = Math.atan2(jugador.y - a.y, jugador.x - a.x);
        const velocidadProyectil = 450;
        proyectilesEnemigos.push({
            x: a.x, y: a.y,
            vx: Math.cos(angulo) * velocidadProyectil,
            vy: Math.sin(angulo) * velocidadProyectil,
            r: 8, color: '#9dffb0', vida: 4.0
        });
        S.reproducir('disparo_enemigo');
        a.shootCooldown = 2.0 + Math.random() * 1.5;
    }

    a.timerFrame += dt;
    if (a.timerFrame >= 0.2) { a.timerFrame -= 0.2; a.frame ^= 1; }
}

export function actualizarCriaBallena(a, dt, ctxData) {
    const { animales, jugador, estadoJuego, S } = ctxData;
    const FLEE_RADIUS = 250;
    const CURIOSITY_RADIUS = 400;
    const playerDist = Math.hypot(jugador.x - a.x, jugador.y - a.y);
    const motherNearby = a.mother && animales.includes(a.mother);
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
        if (playerDist < CURIOSITY_RADIUS && playerDist > FLEE_RADIUS && Math.random() < 0.002) {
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
            targetX = motherNearby ? a.mother.x + 250 : a.x + 100;
            targetY = motherNearby ? a.mother.y : a.y;
            speed = 2.5;
            break;
        case 'curiosa':
            targetX = a.x + (jugador.x - a.x) * 0.1;
            targetY = a.y + (jugador.y - a.y) * 0.1;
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

    a.x = lerp(a.x, targetX, dt * speed);
    a.y = lerp(a.y, targetY, dt * speed);
    a.y += Math.sin(estadoJuego.tiempoTranscurrido * 2.5 + a.semillaFase) * 50 * dt;

    avanzarFrameSprite(a, dt, BABYWHALE_ANIMATION_SPEED, BABYWHALE_SPRITE_DATA);
}

export function actualizarOrca(a, dt, ctxData) {
    const { animales, jugador, estadoJuego, W, H, S, generarGotasSangre, velocidadActual } = ctxData;
    a.huntCooldown -= dt;
    a.attackTimer -= dt;

    if (a.isHuntingAnimal && a.targetAnimal && animales.includes(a.targetAnimal) && a.targetAnimal.hp > 0) {
        const target = a.targetAnimal;
        const angle = Math.atan2(target.y - a.y, target.x - a.x);
        const speed = 800;
        a.vx = lerp(a.vx, Math.cos(angle) * speed, dt * 4.0);
        a.vy = lerp(a.vy, Math.sin(angle) * speed, dt * 4.0);

        if (Math.hypot(a.x - target.x, a.y - target.y) < a.r + target.r * 0.8 && a.attackTimer <= 0) {
            const damage = a.isPackLeader ? 35 : 25;
            target.hp -= damage;
            a.attackTimer = 0.8;
            generarGotasSangre(target.x, target.y);
            S.reproducir('boss_hit');

            const esPresaProtegida = target.tipo === 'baby_whale' || ['normal', 'rojo', 'aggressive'].includes(target.tipo);
            if (esPresaProtegida) {
                const AGGRO_RADIUS = W * 0.7;
                for (const otherAnimal of animales) {
                    if (otherAnimal.tipo === 'whale' && Math.hypot(a.x - otherAnimal.x, a.y - otherAnimal.y) < AGGRO_RADIUS) {
                        if (!otherAnimal.isEnraged) {
                            otherAnimal.isEnraged = true;
                            otherAnimal.vx *= 2.0;
                        }
                        otherAnimal.revengeTarget = a;
                    }
                }
            }
        }
    } else if (a.isHunting) {
        const angle = Math.atan2(jugador.y - a.y, jugador.x - a.x);
        a.vx = lerp(a.vx, Math.cos(angle) * 700, dt * 3.0);
        a.vy = lerp(a.vy, Math.sin(angle) * 700, dt * 3.0);
        if (a.x < -a.w || a.x > W + a.w || a.y < -a.h || a.y > H + a.h) {
            a.isHunting = false;
        }
    } else {
        a.isHuntingAnimal = false;
        a.targetAnimal = null;
        a.isHunting = false;
        a.vx = -(velocidadActual() + 80) * (a.isPackLeader ? 1.1 : 1.0);
        a.vy = Math.sin(estadoJuego.tiempoTranscurrido * 1.5 + a.semillaFase) * 50;

        if (a.huntCooldown <= 0) {
            let bestTarget = null;
            let minDistance = Infinity;
            const SIGHT_RADIUS = W * 0.8;

            for (const other of animales) {
                if (other.tipo === 'baby_whale' && other.hp > 0) {
                    const dist = Math.hypot(a.x - other.x, a.y - other.y);
                    if (dist < SIGHT_RADIUS && dist < minDistance) {
                        minDistance = dist;
                        bestTarget = other;
                    }
                }
            }
            if (!bestTarget) {
                minDistance = Infinity;
                for (const other of animales) {
                    if (['normal', 'rojo', 'aggressive'].includes(other.tipo)) {
                        const dist = Math.hypot(a.x - other.x, a.y - other.y);
                        if (dist < SIGHT_RADIUS && dist < minDistance) {
                            minDistance = dist;
                            bestTarget = other;
                        }
                    }
                }
            }

            if (bestTarget) {
                a.isHuntingAnimal = true;
                a.targetAnimal = bestTarget;
                a.huntCooldown = 8.0 + Math.random() * 4;

                if (a.isPackLeader) {
                    const manada = animales.filter(o => o.tipo === 'orca' && o.packId === a.packId);
                    manada.forEach((packMate, index) => {
                        if (packMate !== a) {
                            packMate.isHuntingAnimal = true;
                            packMate.targetAnimal = bestTarget;
                            packMate.posicionCerco = calcularPosicionCercoOrca(packMate, bestTarget, index, manada.length);
                            packMate.faseCerco = 'aproximando';
                        }
                    });
                    a.faseCerco = 'liderando';
                }
            } else if (jugador.x < a.x && a.x < W) {
                a.isHunting = true;
                a.huntCooldown = 4.0 + Math.random() * 2;
            }
        }
    }

    a.x += a.vx * dt;
    a.y += a.vy * dt;
    avanzarFrameSprite(a, dt, ORCA_ANIMATION_SPEED, ORCA_SPRITE_DATA);
}

export function actualizarTiburon(a, dt, ctxData) {
    const { animales, jugador, W, H, S, particulasBurbujas, generarBurbujasEmbestidaTiburom, velocidadActual } = ctxData;

    if (a.isHunting) {
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        generarBurbujasEmbestidaTiburom(a.x, a.y);
        if (a.x < -a.w || a.x > W + a.w || a.y < -a.h || a.y > H + a.h) {
            a.isHunting = false;
            a.isPackLeader = false;
            a.vx = -(velocidadActual() + 60) * 0.9;
            a.vy = 0;
        }
    } else {
        a.x += a.vx * dt;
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
        if (a.huntCooldown <= 0 && jugador.x < a.x && a.x < W) {
            a.isHunting = true;
            a.isPackLeader = true;
            const baseAngle = Math.atan2(jugador.y - a.y, jugador.x - a.x);
            a.vx = Math.cos(baseAngle) * 600;
            a.vy = Math.sin(baseAngle) * 600;
            a.huntCooldown = 5.0 + Math.random() * 3;
            S.reproducir('choque_ligero');

            const PACK_CALL_RADIUS = W * 0.6;
            let followerIndex = 0;
            for (const otherShark of animales) {
                if (otherShark !== a && otherShark.tipo === 'shark' && !otherShark.isHunting) {
                    if (Math.hypot(a.x - otherShark.x, a.y - otherShark.y) < PACK_CALL_RADIUS) {
                        otherShark.isHunting = true;
                        otherShark.isPackLeader = false;
                        const flanqueoAngle = calcularAnguloFlanqueoTiburon(followerIndex, baseAngle);
                        const followerSpeed = 550 + Math.random() * 100;
                        otherShark.vx = Math.cos(flanqueoAngle) * followerSpeed;
                        otherShark.vy = Math.sin(flanqueoAngle) * followerSpeed;
                        otherShark.huntCooldown = 3.0 + Math.random() * 2;
                        followerIndex++;
                    }
                }
            }
        }
    }

    avanzarFrameSprite(a, dt, SHARK_ANIMATION_SPEED, SHARK_SPRITE_DATA);
}

export function actualizarBallena(a, dt, ctxData) {
    const { animales, jugador, estadoJuego, H, S, particulasBurbujas, generarChorroDeAgua, generarGotasSangre, perderJuego } = ctxData;

    if (!a.isEnraged && a.hp > 0 && a.hp <= a.maxHp * 0.35) {
        a.isEnraged = true;
        a.vx *= 2.5;
        S.reproducir('boss_hit');
        generarGotasSangre(a.x, a.y);
    }

    const PROTECTION_RADIUS = 400;
    let closestThreatenedBaby = null;
    let minPlayerDist = PROTECTION_RADIUS;
    for (const other of animales) {
        if (other.tipo === 'baby_whale' && other.mother === a) {
            const dist = Math.hypot(jugador.x - other.x, jugador.y - other.y);
            if (dist < minPlayerDist) {
                minPlayerDist = dist;
                closestThreatenedBaby = other;
            }
        }
    }
    a.isProtecting = !!closestThreatenedBaby;
    a.protectedBaby = closestThreatenedBaby;

    a.spoutCooldown -= dt;
    if (a.spoutCooldown <= 0 && !a.isTailSwiping) {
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

    a.tailSwipeCooldown -= dt;
    if (a.tailSwipeCooldown <= 0 && !a.isTailSwiping && jugador.x > a.x) {
        a.isTailSwiping = true;
        a.tailSwipeProgress = 0;
        a.tailSwipeCooldown = 6.0 + Math.random() * 4.0;
    }

    if (a.isTailSwiping) {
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
        a.vx = lerp(a.vx, Math.cos(angle) * 500, dt * 3.5);
        a.vy = lerp(a.vy, Math.sin(angle) * 500, dt * 3.5);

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
        const dxToPlayer = jugador.x - baby.x;
        const dyToPlayer = jugador.y - baby.y;
        const distToPlayer = Math.hypot(dxToPlayer, dyToPlayer) || 1;
        const targetX = baby.x + (dxToPlayer / distToPlayer) * 120;
        const targetY = baby.y + (dyToPlayer / distToPlayer) * 120;
        const angleToTarget = Math.atan2(targetY - a.y, targetX - a.x);

        a.vx = lerp(a.vx, Math.cos(angleToTarget) * 450, dt * 3.0);
        a.vy = lerp(a.vy, Math.sin(angleToTarget) * 450, dt * 3.0);

        if (a.tailSwipeCooldown <= 0 && Math.hypot(jugador.x - a.x, jugador.y - a.y) < 200) {
            a.isTailSwiping = true;
            a.tailSwipeProgress = 0;
            a.tailSwipeCooldown = 4.0 + Math.random() * 3.0;
        }
    } else {
        if (a.isPatrolling && ((a.x < a.patrolMinX && a.vx < 0) || (a.x > a.patrolMaxX && a.vx > 0))) {
            a.vx *= -1;
        }
        a.vy = Math.sin(estadoJuego.tiempoTranscurrido * 0.5 + a.semillaFase) * 20;
    }

    if (a.collisionCooldown > 0) a.collisionCooldown -= dt;
    if (a.revengeTarget && (!animales.includes(a.revengeTarget) || a.revengeTarget.hp <= 0)) {
        a.revengeTarget = null;
        a.isEnraged = false;
    }

    if (!a.isTailSwiping) {
        a.x += a.vx * dt;
        a.y += a.vy * dt;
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

    avanzarFrameSprite(a, dt, WHALE_ANIMATION_SPEED, WHALE_SPRITE_DATA);
}

export function actualizarMierdei(a, dt) {
    a.x += a.vx * dt;
    avanzarFrameSprite(a, dt, MIERDEI_ANIMATION_SPEED, MIERDEI_SPRITE_DATA);
}

export function actualizarCardumen(a, dt, ctxData) {
    const { animales, jugador, estadoJuego, W, H, particulasBurbujas, velocidadActual } = ctxData;
    if (a.vy === undefined) a.vy = 0;

    if (a.alertaTimer !== undefined && a.alertaTimer > 0) {
        a.alertaTimer -= dt;
        if (a.alertaTimer <= 0) a.alertado = false;
    }

    const fuerzasCardumen = calcularFuerzasCardumen(a, animales);
    const fuerzasHuida = calcularFuerzaHuida(a, jugador, animales, estadoJuego);

    const distJugador = jugador ? Math.hypot(a.x - jugador.x, a.y - jugador.y) : Infinity;
    if (distJugador < CARDUMEN_RADIO_HUIDA * 0.5 && !a.yaAlerto) {
        alertarPecesCercanos(a, animales);
        a.yaAlerto = true;
    }
    if (distJugador > CARDUMEN_RADIO_HUIDA) {
        a.yaAlerto = false;
    }

    let vxFinal = a.vx;
    let vyFinal = a.vy;
    const hayAmenaza = Math.hypot(fuerzasHuida.fx, fuerzasHuida.fy) > 50;

    if (hayAmenaza || a.alertado) {
        vxFinal += fuerzasHuida.fx * dt + fuerzasCardumen.fx * dt * 0.3;
        vyFinal += fuerzasHuida.fy * dt + fuerzasCardumen.fy * dt * 0.3;
    } else {
        switch (a.patronMovimiento) {
            case 'sinusoidal':
                vyFinal = Math.sin(estadoJuego.tiempoTranscurrido * 3 + a.semillaFase) * 80;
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
                        vxFinal = Math.cos(angulo) * velocidadActual() * 1.5;
                        vyFinal = Math.sin(angulo) * velocidadActual() * 1.5;
                    }
                }
                break;
            default:
                vyFinal += Math.sin(estadoJuego.tiempoTranscurrido * 2 + a.semillaFase) * 30;
                break;
        }
        vxFinal += fuerzasCardumen.fx * dt;
        vyFinal += fuerzasCardumen.fy * dt;
    }

    const velocidadActualPez = Math.hypot(vxFinal, vyFinal);
    if (velocidadActualPez > CARDUMEN_VELOCIDAD_MAX * 2) {
        const factor = (CARDUMEN_VELOCIDAD_MAX * 2) / velocidadActualPez;
        vxFinal *= factor;
        vyFinal *= factor;
    }

    a.vx = lerp(a.vx, vxFinal, dt * 3);
    a.vy = lerp(a.vy, vyFinal, dt * 3);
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

    a.timerFrame += dt;
    if (a.timerFrame >= 0.2) { a.timerFrame -= 0.2; a.frame ^= 1; }
}

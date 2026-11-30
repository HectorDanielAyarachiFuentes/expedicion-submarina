'use strict';

// =================================================================================
//  NIVEL 7: LA FOSA DE MIERDEI (SUBNIVELES Y JEFE FINAL)
// =================================================================================

import {
    animales, W, H, estadoJuego, activarSlowMotion, agregarPuntos, ctx, jugador,
    perderJuego, S, clamp, generarExplosion, MIERDEI_SPRITE_DATA, generarAnimal,
    mierdeiImg, mierdeiListo, generarTrozoBallena, cargarImagen, dificultadBase
} from '../game/game.js';
import { proyectiles, torpedos, minas, segmentIntersectsCircle, WEAPON_CONFIG } from '../game/armas/weapons.js';
import {
    cargarPatronLaserMierdei,
    distanciaPuntoARecta,
    estaEntrePuntos,
    dibujarJefeMierdei
} from './bosses/mierdeiRenderer.js';

let levelState = {};
let patternOffsetY = 0;

const SUBNIVELES = [
    { nombre: 'SUBNIVEL 1: HORDA INICIAL', objetivo: 'Elimina 30 mierdei', meta: 30, tipo: 'kill', spawnInterval: 0.5 },
    { nombre: 'SUBNIVEL 2: OLEADA MASIVA', objetivo: 'Sobrevive 15 segundos a la horda', meta: 15, tipo: 'survive', tiempoLimite: 15, spawnInterval: 0.3 },
    { nombre: 'SUBNIVEL 3: JEFE FINAL', objetivo: 'Derrota al jefe Mierdei', meta: 0, tipo: 'boss', spawnInterval: 1.2 }
];

function spawnMierdei() {
    generarAnimal(false, 'mierdei');
}

function spawnMierdeiAgresivo() {
    const dif = typeof dificultadBase === 'function' ? dificultadBase() : 0;
    const velocidadBaseNivel7 = (260 + (520 - 260) * dif) * 1.2;
    generarAnimal(false, 'mierdei', { velocidad: velocidadBaseNivel7 + 120, ancho: 150 });
}

function spawnMierdeiBombardero(jefe) {
    const anchoDeseado = 80;
    const angulo = Math.atan2(jugador.y - jefe.y, jugador.x - jefe.x);
    const velocidadLanzamiento = 400 + Math.random() * 200;

    jefe.bombas.push({
        x: jefe.x,
        y: jefe.y,
        vx: Math.cos(angulo) * velocidadLanzamiento,
        vy: Math.sin(angulo) * velocidadLanzamiento,
        gravedad: 350,
        r: anchoDeseado / 2,
        w: anchoDeseado,
        h: anchoDeseado,
        tipo: 'mierdei_bomba',
        rotacion: 0,
        vRot: (Math.random() - 0.5) * 10,
        frame: 0,
        timerFrame: 0
    });
}

function dispararLaser(jefe, tipo = 'snipe') {
    jefe.estado = 'laser';
    if (tipo === 'sweep') {
        const startAngle = Math.atan2(jugador.y - jefe.y, jugador.x - jefe.x) - Math.PI / 6;
        jefe.lasers.push({
            tipo: 'sweep', x: jefe.x, y: jefe.y,
            startAngle, endAngle: startAngle + Math.PI / 3,
            currentAngle: startAngle, sweepDuration: 2.0,
            duration: 2.5, timer: 2.5, length: W * 1.2,
            width: 80, active: true, damageCooldown: 0
        });
        return;
    }

    jefe.lasers.push({
        tipo: 'snipe', x: jefe.x, y: jefe.y,
        targetX: clamp(jugador.x + (Math.random() - 0.5) * 400, 0, W),
        targetY: clamp(jugador.y + (Math.random() - 0.5) * 400, 0, H),
        duration: 1.5, timer: 1.5, active: true, damageCooldown: 0
    });
}

export function init() {
    console.log("Inicializando Nivel 7: La Fosa de Mierdei");
    const sub = SUBNIVELES[0];
    levelState = {
        subnivelActual: 0,
        progresoSubnivel: 0,
        tiempoDeJuego: 0,
        spawnTimer: sub.spawnInterval,
        tiempoRestante: sub.tiempoLimite || 0,
        jefe: {
            x: W - 200, y: H / 2, w: 300, h: 300,
            hp: 200, maxHp: 200,
            timerAtaque: 2, timerGolpe: 0, estado: 'idle',
            lasers: [], bombas: [], vx: 0, vy: 0,
            direccion: -1, frame: 0, timerFrame: 0,
            shake: 0, timerMuerte: 0
        }
    };

    cargarPatronLaserMierdei(cargarImagen, ctx);
    const bossHealthContainer = document.getElementById('bossHealthContainer');
    if (bossHealthContainer) bossHealthContainer.style.display = 'none';
    animales.length = 0;
}

function actualizarMuerteJefe(jefe, dt) {
    jefe.timerMuerte -= dt;
    jefe.shake = 15 + (4.0 - jefe.timerMuerte) * 8;

    if (Math.random() < 0.9) {
        const colores = ['#ff8833', '#dd4444', '#FFFFFF'];
        generarExplosion(
            jefe.x + (Math.random() - 0.5) * jefe.w,
            jefe.y + (Math.random() - 0.5) * jefe.h,
            colores[Math.floor(Math.random() * colores.length)], 60
        );
    }
    if (Math.random() < 0.25) {
        generarTrozoBallena(
            jefe.x + (Math.random() - 0.5) * jefe.w,
            jefe.y + (Math.random() - 0.5) * jefe.h
        );
    }

    if (jefe.timerMuerte <= 0) {
        for (let i = 0; i < 20; i++) {
            setTimeout(() => {
                generarExplosion(
                    jefe.x + (Math.random() - 0.5) * jefe.w * 1.8,
                    jefe.y + (Math.random() - 0.5) * jefe.h * 1.8,
                    '#FFFFFF', 150
                );
            }, i * 100);
        }
        S.reproducir('choque');
        agregarPuntos(5000);
        completarSubnivel();
        levelState.jefe = null;
    }
}

function actualizarBombasJefe(jefe, dt) {
    for (let i = jefe.bombas.length - 1; i >= 0; i--) {
        const bomba = jefe.bombas[i];
        bomba.vy += bomba.gravedad * dt;
        bomba.x += bomba.vx * dt;
        bomba.y += bomba.vy * dt;
        bomba.rotacion += bomba.vRot * dt;

        bomba.timerFrame += dt;
        if (bomba.timerFrame >= 0.06) {
            bomba.timerFrame -= 0.06;
            bomba.frame = (bomba.frame + 1) % MIERDEI_SPRITE_DATA.frames.length;
        }

        if (Math.hypot(jugador.x - bomba.x, jugador.y - bomba.y) < jugador.r + bomba.r) {
            if (estadoJuego.vidas > 0) {
                estadoJuego.vidas--;
                S.reproducir('choque');
                estadoJuego.animVida = 0.6;
                estadoJuego.animDaño = 0.3;
            }
            jefe.bombas.splice(i, 1);
            if (estadoJuego.vidas <= 0) {
                perderJuego();
                return false;
            }
            continue;
        }

        let bombaDestruida = false;
        for (let pIdx = proyectiles.length - 1; pIdx >= 0; pIdx--) {
            const p = proyectiles[pIdx];
            const px1 = p.prevX !== undefined ? p.prevX : p.x;
            const py1 = p.prevY !== undefined ? p.prevY : p.y;
            if (segmentIntersectsCircle(px1, py1, p.x, p.y, bomba.x, bomba.y, bomba.r + 6)) {
                generarExplosion(bomba.x, bomba.y, '#ffdd77', bomba.w);
                S.reproducir('boss_hit');
                proyectiles.splice(pIdx, 1);
                jefe.bombas.splice(i, 1);
                bombaDestruida = true;
                break;
            }
        }
        if (bombaDestruida) continue;

        for (let tIdx = torpedos.length - 1; tIdx >= 0; tIdx--) {
            const t = torpedos[tIdx];
            const tx1 = t.prevX !== undefined ? t.prevX : t.x;
            const ty1 = t.prevY !== undefined ? t.prevY : t.y;
            if (segmentIntersectsCircle(tx1, ty1, t.x, t.y, bomba.x, bomba.y, bomba.r + 10)) {
                generarExplosion(bomba.x, bomba.y, '#ff9933', bomba.w * 1.2);
                S.reproducir('explosion_simple');
                torpedos.splice(tIdx, 1);
                jefe.bombas.splice(i, 1);
                bombaDestruida = true;
                break;
            }
        }
        if (bombaDestruida) continue;

        for (let mIdx = minas.length - 1; mIdx >= 0; mIdx--) {
            const m = minas[mIdx];
            if (Math.hypot(bomba.x - m.x, bomba.y - m.y) < WEAPON_CONFIG.mina.radioProximidad + bomba.r) {
                generarExplosion(m.x, m.y, '#ff9933', WEAPON_CONFIG.mina.radioExplosion / 2);
                S.reproducir('explosion_grande');
                minas.splice(mIdx, 1);
                jefe.bombas.splice(i, 1);
                bombaDestruida = true;
                break;
            }
        }
        if (bombaDestruida) continue;

        if (bomba.y > H + bomba.h || bomba.x < -bomba.w || bomba.x > W + bomba.w) {
            jefe.bombas.splice(i, 1);
        }
    }
    return true;
}

function actualizarLasersJefe(jefe, dt) {
    for (let i = jefe.lasers.length - 1; i >= 0; i--) {
        const laser = jefe.lasers[i];
        laser.timer -= dt;
        if (laser.damageCooldown > 0) laser.damageCooldown -= dt;

        if (laser.active) {
            let jugadorEnRayo = false;
            if (laser.tipo === 'sweep') {
                const progress = 1 - (laser.timer / laser.duration);
                const sweepProgress = Math.min(1, progress / (laser.sweepDuration / laser.duration));
                laser.currentAngle = laser.startAngle + (laser.endAngle - laser.startAngle) * sweepProgress;

                const dx = jugador.x - laser.x;
                const dy = jugador.y - laser.y;
                const playerDist = Math.hypot(dx, dy);
                let angleDiff = Math.atan2(dy, dx) - laser.currentAngle;
                while (angleDiff <= -Math.PI) angleDiff += 2 * Math.PI;
                while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;

                if (playerDist < laser.length && Math.abs(angleDiff) < (laser.width / playerDist)) {
                    jugadorEnRayo = true;
                }
            } else {
                const distToRay = distanciaPuntoARecta(jugador.x, jugador.y, laser.x, laser.y, laser.targetX, laser.targetY);
                if (distToRay < 30 && estaEntrePuntos(jugador.x, jugador.y, laser.x, laser.y, laser.targetX, laser.targetY)) {
                    jugadorEnRayo = true;
                }
            }

            if (jugadorEnRayo) {
                if (estadoJuego.vidas > 0 && laser.damageCooldown <= 0) {
                    estadoJuego.vidas--;
                    S.reproducir('choque');
                    estadoJuego.animVida = 0.6;
                    estadoJuego.animDaño = 0.3;
                    laser.damageCooldown = 0.5;
                }
                if (estadoJuego.vidas <= 0) {
                    perderJuego();
                    return false;
                }
            }
        }

        if (laser.timer <= 0) jefe.lasers.splice(i, 1);
    }
    return true;
}

export function update(dt) {
    if (levelState.subnivelActual >= SUBNIVELES.length) return;

    patternOffsetY = (patternOffsetY + dt * 400) % 256;
    levelState.tiempoDeJuego += dt;
    const sub = SUBNIVELES[levelState.subnivelActual];

    levelState.spawnTimer -= dt;
    if (levelState.spawnTimer <= 0) {
        if (sub.tipo === 'boss' && Math.random() >= 0.7) spawnMierdeiAgresivo();
        else spawnMierdei();
        levelState.spawnTimer = sub.spawnInterval;
    }

    if (sub.tipo === 'survive') {
        levelState.tiempoRestante -= dt;
        if (levelState.tiempoRestante <= 0) {
            completarSubnivel();
            return;
        }
    }

    if (sub.tipo !== 'boss' || !levelState.jefe) return;
    const jefe = levelState.jefe;

    if (jefe.estado !== 'muriendo') {
        const hitbox = { x: jefe.x - jefe.w / 2, y: jefe.y - jefe.h / 2, w: jefe.w, h: jefe.h };
        for (let i = torpedos.length - 1; i >= 0; i--) {
            const t = torpedos[i];
            if (t.x > hitbox.x && t.x < hitbox.x + hitbox.w && t.y > hitbox.y && t.y < hitbox.y + hitbox.h) {
                recibirDanoJefe(t, 15);
                torpedos.splice(i, 1);
            }
        }
        for (let i = proyectiles.length - 1; i >= 0; i--) {
            const p = proyectiles[i];
            if (p.x > hitbox.x && p.x < hitbox.x + hitbox.w && p.y > hitbox.y && p.y < hitbox.y + hitbox.h) {
                recibirDanoJefe(p, 1);
                proyectiles.splice(i, 1);
            }
        }
    }

    if (jefe.estado === 'muriendo') {
        actualizarMuerteJefe(jefe, dt);
        return;
    }

    jefe.shake = 0;
    jefe.timerFrame += dt;
    if (jefe.timerFrame >= 0.06) {
        jefe.timerFrame -= 0.06;
        jefe.frame = (jefe.frame + 1) % MIERDEI_SPRITE_DATA.frames.length;
    }
    jefe.timerGolpe = Math.max(0, jefe.timerGolpe - dt);

    if (jefe.vx === 0) jefe.vx = -70;
    jefe.x += jefe.vx * dt;
    jefe.y = (H / 2) + Math.sin(levelState.tiempoDeJuego * 0.7) * (H * 0.35);

    if (jefe.x < W * 0.6 || jefe.x > W - jefe.w / 2) {
        jefe.vx = -jefe.vx;
        jefe.direccion = jefe.vx > 0 ? 1 : -1;
    }

    jefe.timerAtaque -= dt;
    if (jefe.timerAtaque <= 0) {
        const r = Math.random();
        if (r < 0.35) {
            jefe.estado = 'bombard';
            for (let i = 0; i < 5; i++) setTimeout(() => spawnMierdeiBombardero(jefe), i * 200);
            jefe.timerAtaque = 3.0;
        } else if (r < 0.65) {
            dispararLaser(jefe, 'sweep');
            jefe.timerAtaque = 4.0;
        } else if (r < 0.9) {
            dispararLaser(jefe, 'snipe');
            setTimeout(() => dispararLaser(jefe, 'snipe'), 200);
            setTimeout(() => dispararLaser(jefe, 'snipe'), 400);
            jefe.timerAtaque = 3.0;
        } else {
            spawnMierdeiAgresivo();
            spawnMierdei();
            spawnMierdei();
            jefe.timerAtaque = 2.5;
        }
    }

    if (!actualizarBombasJefe(jefe, dt)) return;
    if (!actualizarLasersJefe(jefe, dt)) return;

    if (jefe.estado === 'laser' && jefe.lasers.length === 0) {
        jefe.estado = 'idle';
    }
    if (jefe.hp <= 30 && jefe.hp > 0 && Math.random() < 0.01) {
        activarSlowMotion(2.0);
    }
}

function recibirDanoJefe(proyectil, cantidad) {
    const jefe = levelState.jefe;
    if (!jefe || jefe.estado === 'muriendo' || jefe.hp <= 0) return;
    generarExplosion(proyectil.x, proyectil.y, proyectil.color || '#ffdd77', 40);
    jefe.hp -= cantidad;
    jefe.timerGolpe = 0.15;
    S.reproducir('boss_hit');
    if (jefe.hp <= 0) {
        jefe.estado = 'muriendo';
        jefe.timerMuerte = 4.0;
        jefe.hp = 0;
        jefe.bombas = [];
        jefe.lasers = [];
    }
}

export function draw() {
    if (!ctx || !mierdeiListo || levelState.subnivelActual >= SUBNIVELES.length) return;
    const sub = SUBNIVELES[levelState.subnivelActual];
    if (sub.tipo !== 'boss' || !levelState.jefe) return;
    dibujarJefeMierdei(ctx, levelState.jefe, patternOffsetY, mierdeiImg, MIERDEI_SPRITE_DATA);
}

export function onAnimalCazado() {}

export function onKill(tipoAnimal) {
    if (levelState.subnivelActual >= SUBNIVELES.length) return;
    const sub = SUBNIVELES[levelState.subnivelActual];
    if (sub.tipo === 'kill' && tipoAnimal === 'mierdei') {
        levelState.progresoSubnivel++;
        if (levelState.progresoSubnivel >= sub.meta) completarSubnivel();
    }
}

function completarSubnivel() {
    levelState.subnivelActual++;
    if (levelState.subnivelActual >= SUBNIVELES.length) {
        if (estadoJuego) estadoJuego.valorObjetivoNivel = 1;
        const bossHealthContainer = document.getElementById('bossHealthContainer');
        if (bossHealthContainer) bossHealthContainer.style.display = 'none';
        return;
    }

    const nuevoSub = SUBNIVELES[levelState.subnivelActual];
    levelState.progresoSubnivel = 0;
    levelState.spawnTimer = nuevoSub.spawnInterval;
    levelState.tiempoRestante = nuevoSub.tiempoLimite || 0;

    const bossHealthContainer = document.getElementById('bossHealthContainer');
    if (nuevoSub.tipo === 'boss') {
        estadoJuego.levelFlags.scrollBackground = false;
        jugador.x -= estadoJuego.cameraX;
        estadoJuego.cameraX = 0;
        levelState.jefe.x = W - 200;
        levelState.jefe.y = H / 2;
        levelState.jefe.hp = 200;
        levelState.jefe.vx = 0;
        levelState.jefe.vy = 0;
        levelState.jefe.lasers = [];
        levelState.jefe.bombas = [];
        levelState.jefe.estado = 'idle';
        estadoJuego.jefe = levelState.jefe;
        if (bossHealthContainer) bossHealthContainer.style.display = 'block';
    } else if (bossHealthContainer) {
        bossHealthContainer.style.display = 'none';
    }
}

export function getEstadoMision() {
    if (levelState.subnivelActual >= SUBNIVELES.length) {
        return { texto: 'NIVEL 7 COMPLETADO', progreso: '¡Bonus terminado!' };
    }
    const sub = SUBNIVELES[levelState.subnivelActual];
    let progreso;
    if (sub.tipo === 'survive') progreso = `TIEMPO: ${Math.ceil(levelState.tiempoRestante)}`;
    else if (sub.tipo === 'boss') progreso = `JEFE: ${levelState.jefe.hp}/${levelState.jefe.maxHp} HP`;
    else progreso = `${levelState.progresoSubnivel} / ${sub.meta}`;
    return { texto: `${sub.nombre} - ${sub.objetivo}`, progreso };
}

'use strict';

// =================================================================================
//  SISTEMA DE CRIATURAS MARINAS E IA DE COMBATE (ORQUESTADOR)
// =================================================================================

import { generarTrozoBallena } from './particles.js';
import {
    actualizarDisparador,
    actualizarCriaBallena,
    actualizarOrca,
    actualizarTiburon,
    actualizarBallena,
    actualizarMierdei,
    actualizarCardumen
} from './creatures/behaviors.js';

const CREATURE_HANDLERS = {
    disparador: actualizarDisparador,
    baby_whale: actualizarCriaBallena,
    orca: actualizarOrca,
    shark: actualizarTiburon,
    whale: actualizarBallena,
    mierdei: actualizarMierdei
};

const GORE_TYPES = ['whale', 'baby_whale', 'shark', 'orca'];

function procesarColisionJugador(a, ctxData) {
    const {
        jugador,
        Levels,
        infligirDanoJugador,
        generarExplosion,
        generarGotasSangre,
        generarBurbujasDeSangre
    } = ctxData;

    const collisionX = (jugador.x + a.x) / 2;
    const collisionY = (jugador.y + a.y) / 2;

    if (GORE_TYPES.includes(a.tipo)) {
        generarBurbujasDeSangre(collisionX, collisionY);
        generarTrozoBallena(collisionX, collisionY, 4, 120, a.w);
        generarGotasSangre(collisionX, collisionY);
    } else {
        generarExplosion(collisionX, collisionY, '#ff5e5e', a.w);
    }

    let damage = 1;
    if (a.tipo === 'whale') damage = 7;
    else if (a.tipo === 'orca') damage = 3;

    infligirDanoJugador(damage);
    Levels.onKill(a.tipo);
}

/**
 * Actualiza el movimiento, máquinas de estado de IA y colisiones de todas las criaturas activas.
 */
export function actualizarCriaturas(dt, ctxData) {
    const { animales, jugador, estadoJuego } = ctxData;
    if (!Array.isArray(animales) || !estadoJuego || !jugador) return;

    const usaCamera = estadoJuego.levelFlags && estadoJuego.levelFlags.scrollBackground !== false;

    for (let i = animales.length - 1; i >= 0; i--) {
        const a = animales[i];
        if (!a) continue;

        if (a.hp !== undefined && a.hp <= 0) {
            animales.splice(i, 1);
            continue;
        }

        if (a.laserHitTimer > 0) a.laserHitTimer -= dt;

        const handler = CREATURE_HANDLERS[a.tipo] || actualizarCardumen;
        handler(a, dt, ctxData);

        if (a.hp !== undefined && a.hp <= 0) {
            animales.splice(i, 1);
            continue;
        }

        if (!a.capturado && Math.hypot(jugador.x - a.x, jugador.y - a.y) < jugador.r + a.r * 0.5) {
            procesarColisionJugador(a, ctxData);
            animales.splice(i, 1);
            continue;
        }

        const despawnLimit = usaCamera ? estadoJuego.cameraX - a.w : -a.w;
        if (a.x < despawnLimit) {
            animales.splice(i, 1);
        }
    }
}

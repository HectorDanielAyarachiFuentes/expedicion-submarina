'use strict';

/**
 * Configuración centralizada y geometría de montaje del arsenal del jugador.
 */

export const WEAPON_ORDER = ['garra', 'escopeta', 'gatling', 'laser', 'mina'];

export const WEAPON_CONFIG = {
    garra: { velocidad: 1400, alcance: 0.7 }, // Alcance como % del ancho de pantalla
    escopeta: {
        enfriamiento: 2.5,
        balas: 25,
        dispersion: 1.2,
        velocidadProyectil: { min: 700, max: 1100 },
        vidaProyectil: { min: 0.5, max: 0.8 }
    },
    gatling: {
        enfriamiento: 4.0,      // Cooldown después de una ráfaga completa
        spinUpTime: 0.35,       // Tiempo en segundos para que el cañón empiece a girar
        fireDuration: 3.5,      // Cuánto tiempo dispara en una ráfaga
        bulletsPerSecond: 45,   // Balas por segundo
        dispersion: 0.22,       // Dispersión enfocada para cubrir objetivos frente al casco
        velocidadProyectil: 1800,
        vidaProyectil: 0.9,
        deployTime: 0.4         // Tiempo para la animación de despliegue/repliegue
    },
    laser: {
        consumoEnergia: 30,     // por segundo
        regeneracionEnergia: 20,// por segundo
        danoPorTick: 2,
        cooldownTick: 0.1
    },
    mina: {
        enfriamiento: 2.0,
        velocidadCaida: 50,
        radioProximidad: 150,
        radioExplosion: 220,
        dano: 25
    },
    torpedo: { enfriamiento: 1.5, velocidad: 1200, dano: 5 },
    boost: { fuerza: 400, consumo: 35, regeneracion: 15, enfriamiento: 2.0 },
    shield: { consumo: 25, regeneracion: 12, enfriamiento: 3.0, danoAbsorbido: 5 }
};

/**
 * Calcula el ángulo mundial actual del submarino según nivel (Nivel 5 vertical) y dirección.
 */
export function getSubmarineAngle(jugador, estadoJuego) {
    const isLevel5 = estadoJuego.nivel === 5;
    const baseAngle = isLevel5 ? -Math.PI / 2 : (jugador.direccion === -1 ? Math.PI : 0);
    return baseAngle + (isLevel5 ? jugador.inclinacion : jugador.inclinacion * jugador.direccion);
}

/**
 * Calcula la posición y ángulo mundial de un punto montado en coordenadas locales del submarino.
 */
export function getSubmarineMountTransform(baseX, baseY, jugador, estadoJuego, offsetX, offsetY) {
    const angle = getSubmarineAngle(jugador, estadoJuego);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return {
        x: baseX + offsetX * cos - offsetY * sin,
        y: baseY + offsetX * sin + offsetY * cos,
        angle
    };
}

/**
 * Calcula la posición y el ángulo del cañón frontal del submarino en el mundo.
 */
export function getCannonTransform(baseX, baseY, jugador, estadoJuego) {
    return getSubmarineMountTransform(baseX, baseY, jugador, estadoJuego, 45, 0);
}

/**
 * Calcula la posición y el ángulo del soporte ventral de la Gatling.
 */
export function getGatlingMountTransform(baseX, baseY, jugador, estadoJuego) {
    return getSubmarineMountTransform(baseX, baseY, jugador, estadoJuego, 18, 22);
}

/**
 * Calcula la posición y el ángulo del puerto superior de eyección de casquillos.
 */
export function getEjectionPortTransform(baseX, baseY, jugador, estadoJuego) {
    return getSubmarineMountTransform(baseX, baseY, jugador, estadoJuego, 0, -25);
}

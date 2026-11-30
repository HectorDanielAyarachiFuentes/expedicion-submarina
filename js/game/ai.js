'use strict';

// =================================================================================
//  SISTEMA DE IA AVANZADA PARA HABITANTES MARINOS (MÓDULO DESACOPLADO / ZERO-GC)
// =================================================================================

// --- Constantes de Cardumen ---
export const CARDUMEN_RADIO_COHESION = 200;
export const CARDUMEN_RADIO_SEPARACION = 50;
export const CARDUMEN_RADIO_ALINEACION = 150;
export const CARDUMEN_RADIO_HUIDA = 300;
export const CARDUMEN_FUERZA_COHESION = 0.8;
export const CARDUMEN_FUERZA_SEPARACION = 1.5;
export const CARDUMEN_FUERZA_ALINEACION = 0.6;
export const CARDUMEN_FUERZA_HUIDA = 3.0;
export const CARDUMEN_VELOCIDAD_MAX = 180;
export const CARDUMEN_BONUS_LUZ = 1.4;

// --- Constantes de Tiburón ---
export const SHARK_ANGULO_FLANQUEO = Math.PI / 4;
export const SHARK_RADIO_ACECHO = 460;

// --- Constantes de Orca ---
export const ORCA_RADIO_CERCO = 260;

// --- Constantes de Evasión de Entorno y Armas ---
export const MINA_RADIO_EVASION = 175;
export const MINA_FUERZA_EVASION = 360;
export const ARPON_RADIO_EVASION = 240;
export const ARPON_FUERZA_EVASION = 440;

const RADIO_COHESION_SQ = CARDUMEN_RADIO_COHESION * CARDUMEN_RADIO_COHESION;
const RADIO_SEPARACION_SQ = CARDUMEN_RADIO_SEPARACION * CARDUMEN_RADIO_SEPARACION;
const RADIO_ALINEACION_SQ = CARDUMEN_RADIO_ALINEACION * CARDUMEN_RADIO_ALINEACION;
const RADIO_ALERTA = 250;
const RADIO_ALERTA_SQ = RADIO_ALERTA * RADIO_ALERTA;
const MINA_RADIO_EVASION_SQ = MINA_RADIO_EVASION * MINA_RADIO_EVASION;

// Buffers reutilizables para evitar asignaciones de objetos por frame (GC Zero Allocation)
const _queryBox = { x: 0, y: 0, w: 0, h: 0 };
const _cardumenOut = { fx: 0, fy: 0 };
const _huidaOut = { fx: 0, fy: 0 };
const _entornoOut = { fx: 0, fy: 0 };
const _cercoOut = { x: 0, y: 0 };

function esPezPacifico(tipo) {
    return tipo === 'normal' || tipo === 'rojo' || tipo === 'dorado';
}

function obtenerVecinos(x, y, radio, listaFallback, spatialGrid) {
    if (spatialGrid && typeof spatialGrid.retrieve === 'function') {
        _queryBox.x = x;
        _queryBox.y = y;
        _queryBox.w = radio * 2;
        _queryBox.h = radio * 2;
        return spatialGrid.retrieve(_queryBox);
    }
    return listaFallback;
}

/**
 * Calcula las fuerzas de cardumen (cohesión, separación, alineación) reutilizando SpatialGrid.
 */
export function calcularFuerzasCardumen(pez, animales, spatialGrid = null) {
    _cardumenOut.fx = 0;
    _cardumenOut.fy = 0;
    if (!pez || (!Array.isArray(animales) && !spatialGrid)) return _cardumenOut;

    const vecinos = obtenerVecinos(pez.x, pez.y, CARDUMEN_RADIO_COHESION, animales, spatialGrid);
    if (!Array.isArray(vecinos)) return _cardumenOut;

    let cohesionX = 0, cohesionY = 0, cohesionCount = 0;
    let separacionX = 0, separacionY = 0;
    let alineacionVx = 0, alineacionVy = 0, alineacionCount = 0;

    const esAgresivo = pez.tipo === 'aggressive';
    const len = vecinos.length;

    for (let i = 0; i < len; i++) {
        const otro = vecinos[i];
        if (!otro || otro === pez) continue;

        if (esAgresivo) {
            if (otro.tipo !== 'aggressive') continue;
        } else if (!esPezPacifico(otro.tipo)) {
            continue;
        }

        const dx = otro.x - pez.x;
        const dy = otro.y - pez.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 1 || distSq > RADIO_COHESION_SQ) continue;

        const dist = Math.sqrt(distSq);

        cohesionX += otro.x;
        cohesionY += otro.y;
        cohesionCount++;

        if (distSq < RADIO_SEPARACION_SQ) {
            const fuerza = (CARDUMEN_RADIO_SEPARACION - dist) / CARDUMEN_RADIO_SEPARACION;
            separacionX -= (dx / dist) * fuerza;
            separacionY -= (dy / dist) * fuerza;
        }

        if (distSq < RADIO_ALINEACION_SQ) {
            alineacionVx += otro.vx || 0;
            alineacionVy += otro.vy || 0;
            alineacionCount++;
        }
    }

    if (cohesionCount > 0) {
        const centroX = cohesionX / cohesionCount;
        const centroY = cohesionY / cohesionCount;
        _cardumenOut.fx += (centroX - pez.x) * CARDUMEN_FUERZA_COHESION * 0.01;
        _cardumenOut.fy += (centroY - pez.y) * CARDUMEN_FUERZA_COHESION * 0.01;
    }

    _cardumenOut.fx += separacionX * CARDUMEN_FUERZA_SEPARACION * 50;
    _cardumenOut.fy += separacionY * CARDUMEN_FUERZA_SEPARACION * 50;

    if (alineacionCount > 0) {
        const avgVx = alineacionVx / alineacionCount;
        const avgVy = alineacionVy / alineacionCount;
        _cardumenOut.fx += (avgVx - (pez.vx || 0)) * CARDUMEN_FUERZA_ALINEACION * 0.1;
        _cardumenOut.fy += (avgVy - (pez.vy || 0)) * CARDUMEN_FUERZA_ALINEACION * 0.1;
    }

    return _cardumenOut;
}

/**
 * Calcula la fuerza de huida de amenazas (jugador con bonus por faro encendido, depredadores y ballenas furiosas).
 */
export function calcularFuerzaHuida(pez, jugador, animales, estadoJuego, spatialGrid = null) {
    _huidaOut.fx = 0;
    _huidaOut.fy = 0;
    if (!pez) return _huidaOut;

    const factorLuz = (estadoJuego && estadoJuego.luzVisible) ? CARDUMEN_BONUS_LUZ : 1.0;
    const radioJugador = CARDUMEN_RADIO_HUIDA * factorLuz;
    const radioJugadorSq = radioJugador * radioJugador;

    if (jugador && estadoJuego && estadoJuego.enEjecucion) {
        const dx = pez.x - jugador.x;
        const dy = pez.y - jugador.y;
        const distSq = dx * dx + dy * dy;

        if (distSq < radioJugadorSq && distSq > 1) {
            const dist = Math.sqrt(distSq);
            const fuerza = (radioJugador - dist) / radioJugador;
            _huidaOut.fx += (dx / dist) * fuerza * CARDUMEN_FUERZA_HUIDA * 105;
            _huidaOut.fy += (dy / dist) * fuerza * CARDUMEN_FUERZA_HUIDA * 105;
        }
    }

    const radioMaxDepredador = CARDUMEN_RADIO_HUIDA * 1.6;
    const vecinos = obtenerVecinos(pez.x, pez.y, radioMaxDepredador, animales, spatialGrid);
    if (Array.isArray(vecinos)) {
        const len = vecinos.length;
        for (let i = 0; i < len; i++) {
            const depredador = vecinos[i];
            if (!depredador) continue;

            const esDepredador =
                depredador.tipo === 'shark' ||
                depredador.tipo === 'orca' ||
                (depredador.tipo === 'whale' && (depredador.isEnraged || depredador.isProtecting));
            if (!esDepredador) continue;

            const dx = pez.x - depredador.x;
            const dy = pez.y - depredador.y;
            let radioAmenaza = CARDUMEN_RADIO_HUIDA;
            if (depredador.tipo === 'orca') radioAmenaza = CARDUMEN_RADIO_HUIDA * 1.5;
            else if (depredador.tipo === 'shark' && depredador.isHunting) radioAmenaza = CARDUMEN_RADIO_HUIDA * 1.35;

            const distSq = dx * dx + dy * dy;
            if (distSq < radioAmenaza * radioAmenaza && distSq > 1) {
                const dist = Math.sqrt(distSq);
                const fuerza = (radioAmenaza - dist) / radioAmenaza;
                _huidaOut.fx += (dx / dist) * fuerza * CARDUMEN_FUERZA_HUIDA * 125;
                _huidaOut.fy += (dy / dist) * fuerza * CARDUMEN_FUERZA_HUIDA * 125;
            }
        }
    }

    return _huidaOut;
}

/**
 * Calcula fuerzas reactivas del entorno: evasión de minas, esquive del arpón en vuelo y curiosidad abisal por el faro.
 */
export function calcularFuerzaEvasionEntorno(criatura, jugador, minas, estadoJuego, soloMinas = false) {
    _entornoOut.fx = 0;
    _entornoOut.fy = 0;
    if (!criatura) return _entornoOut;

    if (Array.isArray(minas)) {
        for (let i = 0; i < minas.length; i++) {
            const m = minas[i];
            if (!m) continue;
            const dx = criatura.x - m.x;
            const dy = criatura.y - m.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < MINA_RADIO_EVASION_SQ && distSq > 1) {
                const dist = Math.sqrt(distSq);
                const fuerza = (MINA_RADIO_EVASION - dist) / MINA_RADIO_EVASION;
                _entornoOut.fx += (dx / dist) * fuerza * MINA_FUERZA_EVASION;
                _entornoOut.fy += (dy / dist) * fuerza * MINA_FUERZA_EVASION;
            }
        }
    }

    if (soloMinas || !jugador || !estadoJuego || !estadoJuego.enEjecucion) {
        return _entornoOut;
    }

    // Evasión táctica del arpón en vuelo para especies ágiles (rojo y dorado)
    const g = jugador.garra;
    if (g && g.fase === 'ida' && (criatura.tipo === 'rojo' || criatura.tipo === 'dorado')) {
        const relX = criatura.x - g.x;
        const relY = criatura.y - g.y;
        const proyeccion = relX * g.dx + relY * g.dy;
        if (proyeccion > -20 && proyeccion < ARPON_RADIO_EVASION) {
            const perpX = -g.dy;
            const perpY = g.dx;
            const distPerp = relX * perpX + relY * perpY;
            const radioCorredor = (criatura.r || 40) + 55;
            if (Math.abs(distPerp) < radioCorredor) {
                const sentido = distPerp >= 0 ? 1 : -1;
                const urgencia = 1 - Math.max(0, proyeccion) / ARPON_RADIO_EVASION;
                const multEspecie = criatura.tipo === 'dorado' ? 1.25 : 1.0;
                _entornoOut.fx += perpX * sentido * urgencia * ARPON_FUERZA_EVASION * multEspecie;
                _entornoOut.fy += perpY * sentido * urgencia * ARPON_FUERZA_EVASION * multEspecie;
            }
        }
    }

    // Curiosidad sutil en zonas profundas si el faro está encendido a media-larga distancia (sin amenaza cercana)
    if (
        estadoJuego.luzVisible &&
        estadoJuego.nivel >= 2 &&
        esPezPacifico(criatura.tipo) &&
        !criatura.alertado &&
        (criatura.semillaFase || 0) < 1.35
    ) {
        const dx = jugador.x - criatura.x;
        const dy = jugador.y - criatura.y;
        const distSq = dx * dx + dy * dy;
        const minCurSq = 340 * 340;
        const maxCurSq = 560 * 560;
        if (distSq > minCurSq && distSq < maxCurSq) {
            const dist = Math.sqrt(distSq);
            _entornoOut.fx += (dx / dist) * 55;
            _entornoOut.fy += (dy / dist) * 55;
        }
    }

    return _entornoOut;
}

/**
 * Alerta a peces cercanos usando SpatialGrid cuando uno detecta peligro.
 */
export function alertarPecesCercanos(pezAsustado, animales, spatialGrid = null) {
    if (!pezAsustado || (!Array.isArray(animales) && !spatialGrid)) return;

    const vecinos = obtenerVecinos(pezAsustado.x, pezAsustado.y, RADIO_ALERTA, animales, spatialGrid);
    if (!Array.isArray(vecinos)) return;

    const len = vecinos.length;
    for (let i = 0; i < len; i++) {
        const otro = vecinos[i];
        if (!otro || otro === pezAsustado) continue;
        if (!esPezPacifico(otro.tipo)) continue;

        const dx = otro.x - pezAsustado.x;
        const dy = otro.y - pezAsustado.y;
        if (dx * dx + dy * dy < RADIO_ALERTA_SQ) {
            otro.alertado = true;
            otro.alertaTimer = 2.0;
        }
    }
}

/**
 * Calcula el ángulo de flanqueo para tiburones seguidores.
 */
export function calcularAnguloFlanqueoTiburon(index, baseAngle) {
    const offset = (index % 2 === 0 ? 1 : -1) * SHARK_ANGULO_FLANQUEO * (Math.floor(index / 2) + 1) * 0.5;
    return baseAngle + offset;
}

/**
 * Calcula la posición de cerco dinámico para una orca en la manada (escribiendo en `out` si se provee).
 */
export function calcularPosicionCercoOrca(
    orca,
    objetivo,
    indexEnManada,
    tamanoManada,
    tiempo = 0,
    radio = ORCA_RADIO_CERCO,
    out = null
) {
    const destino = out || _cercoOut;
    const cantidad = Math.max(1, tamanoManada || 1);
    const faseRotacion = tiempo * 0.55;
    const angulo = (Math.PI * 2 / cantidad) * indexEnManada + faseRotacion;
    destino.x = objetivo.x + Math.cos(angulo) * radio;
    destino.y = objetivo.y + Math.sin(angulo) * radio;
    return out ? destino : { x: destino.x, y: destino.y };
}

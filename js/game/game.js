'use strict';

// =================================================================================
//  0. GESTOR DE ERRORES GLOBAL
// =================================================================================
window.onerror = function (message, source, lineno, colno, error) {
    console.error("!! ERROR NO CAPTURADO !!");
    console.error("Mensaje:", message);
    console.error("Fuente:", source);
    console.error("Línea:", lineno, "Columna:", colno);
    console.error("Objeto Error:", error);
    return true;
};

// =================================================================================
//  1. IMPORTACIONES Y RE-EXPORTACIONES COMPATIBLES
// =================================================================================
import { CONFIG_NIVELES } from '../levels/config.js';
import * as Weapons from './armas/weapons.js';
import { SpatialGrid, fastRemove } from './optimization.js';
import {
    particlePool,
    particulas,
    particulasExplosion,
    particulasTinta,
    particulasBurbujas,
    particulasCasquillos,
    whaleDebris,
    particulasPolvoMarino,
    pilotos,
    proyectilesEnemigos,
    trozosHumanos,
    escombrosSubmarino,
    SUBMARINE_DEBRIS_PATHS,
    PILOT_DEBRIS_PATHS,
    WHALE_DEBRIS_PATHS,
    generarParticula,
    actualizarCasquillos,
    generarBurbujaPropulsion,
    generarRafagaBurbujasDisparo,
    generarChorroDeAgua,
    generarExplosion,
    generarNubeDeTinta,
    generarTrozoBallena,
    generarTrozosHumanos,
    generarEscombrosSubmarino,
    generarGotasSangre,
    generarBurbujasDeSangre,
    generarBurbujasEmbestidaTiburom,
    generarHumoDaño,
    setOnHudShake,
    setContextGetters
} from './particles.js';
import { generarAnimal as spawnerGenerarAnimal, setSpawnerContextGetter } from './spawner.js';
import {
    teclas,
    touchInputState,
    resetControlesTactiles,
    alternarControlesTactiles,
    aplicarEstadoControlesTactiles,
    gamepadConectado,
    prevGamepadButtons,
    actualizarGamepad,
    actualizarGamepadMenu,
    actualizarGamepadJuego,
    abrirMenuPausaDesdeMando,
    inicializarEventosInput,
    setInputContextGetter,
    estaSobreUI
} from './input.js';
import {
    actualizarIconos as _actualizarIconos,
    triggerHudShake as _triggerHudShake,
    actualizarLiveHUD as _actualizarLiveHUD,
    actualizarHTMLHUD as _actualizarHTMLHUD,
    poblarSelectorDeNiveles as _poblarSelectorDeNiveles,
    actualizarSeleccionNivelVisual as _actualizarSeleccionNivelVisual,
    mostrarVistaMenuPrincipal as _mostrarVistaMenuPrincipal,
    mostrarPantallaGameOver as _mostrarPantallaGameOver,
    ganarJuego as _ganarJuego,
    RANGOS_ASESINO
} from './hud.js';
import { actualizarCriaturas } from './creatures.js';
import {
    dibujarPiloto,
    inicializarCanvasOffscreen,
    warmupRenderer,
    dibujarSpriteConTinte,
    iniciarPolvoMarino as _iniciarPolvoMarino,
    actualizarPolvoMarino as _actualizarPolvoMarino,
    dibujarPolvoMarino as _dibujarPolvoMarino,
    dibujarCasquillos as _dibujarCasquillos,
    dibujarFondoParallax as _dibujarFondoParallax,
    dibujarMascaraLuz as _dibujarMascaraLuz,
    warmupWorldRenderer,
    dibujarAnimales,
    dibujarJugadorSubmarino,
    dibujarEscombrosMundo,
    dibujarAlertasYFeedback
} from './renderer.js';
import { warmupSonar } from './sonar.js';
import { clamp, lerp, cargarImagen, cargarJson } from './utils.js';
import { S, THEME_SONG, GAME_PLAYLIST } from './audio.js';
import {
    getPuntuacionMaxima,
    setPuntuacionMaxima,
    getNivelMaximoAlcanzado,
    getRecordsNivel,
    guardarRecordNivel,
    guardarPuntuacionMaxima as _guardarPuntuacionMaxima,
    guardarNivelMaximo as _guardarNivelMaximo
} from './storage.js';
import {
    robotImg,
    robotListo,
    spriteAncho,
    spriteAlto,
    robotEscala,
    HECTOR_SPRITE_DATA,
    HECTOR_FRAME_KEYS,
    dibujarHector,
    criaturasImg,
    criaturasListas,
    cFrameAncho,
    cFrameAlto,
    cFilas,
    FONDOS_TEMAS,
    cargarTema,
    setOnDefaultFondoCargado,
    MIERDEI_SPRITE_DATA,
    mierdeiImg,
    mierdeiListo,
    SHARK_SPRITE_DATA,
    sharkImg,
    sharkListo,
    WHALE_SPRITE_DATA,
    whaleImg,
    whaleListo,
    BABYWHALE_SPRITE_DATA,
    babyWhaleImg,
    babyWhaleListo,
    ORCA_SPRITE_DATA,
    orcaImg,
    orcaListo
} from './assets.js';
import {
    SONAR_SWEEP_SPEED,
    actualizarSonarPings as _actualizarSonarPings,
    dibujarSonar as _dibujarSonar
} from './sonar.js';
import {
    CARDUMEN_RADIO_COHESION,
    CARDUMEN_RADIO_SEPARACION,
    CARDUMEN_RADIO_ALINEACION,
    CARDUMEN_RADIO_HUIDA,
    CARDUMEN_FUERZA_COHESION,
    CARDUMEN_FUERZA_SEPARACION,
    CARDUMEN_FUERZA_ALINEACION,
    CARDUMEN_FUERZA_HUIDA,
    CARDUMEN_VELOCIDAD_MAX,
    SHARK_ANGULO_FLANQUEO,
    SHARK_RADIO_ACECHO,
    ORCA_RADIO_CERCO,
    calcularFuerzasCardumen as _calcularFuerzasCardumen,
    calcularFuerzaHuida as _calcularFuerzaHuida,
    alertarPecesCercanos as _alertarPecesCercanos,
    calcularAnguloFlanqueoTiburon,
    calcularPosicionCercoOrca
} from './ai.js';
import {
    creditosState,
    crearMenuFlyBy,
    crearJugadorInicial,
    crearEstadoInicialJuego
} from './state.js';
import {
    actualizarCriaturasMenu,
    actualizarAnimacionMenu,
    dibujarAnimacionMenu as _dibujarAnimacionMenu,
    renderizarSubmarinoBailarin as _renderizarSubmarinoBailarin
} from './menuEffects.js';
import {
    iniciarAnimacionMuerte as _iniciarAnimacionMuerte,
    actualizarAnimacionMuerte as _actualizarAnimacionMuerte
} from './deathSequence.js';

export {
    particlePool,
    particulas,
    particulasExplosion,
    particulasTinta,
    particulasBurbujas,
    particulasCasquillos,
    whaleDebris,
    particulasPolvoMarino,
    pilotos,
    proyectilesEnemigos,
    trozosHumanos,
    escombrosSubmarino,
    SUBMARINE_DEBRIS_PATHS,
    PILOT_DEBRIS_PATHS,
    WHALE_DEBRIS_PATHS,
    generarParticula,
    actualizarCasquillos,
    generarBurbujaPropulsion,
    generarRafagaBurbujasDisparo,
    generarChorroDeAgua,
    generarExplosion,
    generarNubeDeTinta,
    generarTrozoBallena,
    generarTrozosHumanos,
    generarEscombrosSubmarino,
    generarGotasSangre,
    generarBurbujasDeSangre,
    generarBurbujasEmbestidaTiburom,
    generarHumoDaño,
    dibujarPiloto,
    inicializarCanvasOffscreen,
    dibujarSpriteConTinte,
    clamp, lerp, cargarImagen, cargarJson,
    S, THEME_SONG, GAME_PLAYLIST,
    robotImg, robotListo, spriteAncho, spriteAlto, robotEscala, HECTOR_SPRITE_DATA, HECTOR_FRAME_KEYS, dibujarHector,
    criaturasImg, criaturasListas, cFrameAncho, cFrameAlto, cFilas, FONDOS_TEMAS, cargarTema,
    MIERDEI_SPRITE_DATA, mierdeiImg, mierdeiListo,
    SHARK_SPRITE_DATA, sharkImg, sharkListo,
    WHALE_SPRITE_DATA, whaleImg, whaleListo,
    BABYWHALE_SPRITE_DATA, babyWhaleImg, babyWhaleListo,
    ORCA_SPRITE_DATA, orcaImg, orcaListo,
    teclas, gamepadConectado, prevGamepadButtons, estaSobreUI,
    RANGOS_ASESINO, SONAR_SWEEP_SPEED,
    CARDUMEN_RADIO_COHESION, CARDUMEN_RADIO_SEPARACION, CARDUMEN_RADIO_ALINEACION, CARDUMEN_RADIO_HUIDA,
    CARDUMEN_FUERZA_COHESION, CARDUMEN_FUERZA_SEPARACION, CARDUMEN_FUERZA_ALINEACION, CARDUMEN_FUERZA_HUIDA,
    CARDUMEN_VELOCIDAD_MAX, SHARK_ANGULO_FLANQUEO, SHARK_RADIO_ACECHO, ORCA_RADIO_CERCO,
    calcularAnguloFlanqueoTiburon, calcularPosicionCercoOrca,
    actualizarGamepad, actualizarGamepadMenu, actualizarGamepadJuego, abrirMenuPausaDesdeMando
};

// =================================================================================
//  2. GESTOR DE NIVELES DESACOPLADO Y UTILIDADES DE AUDIO/IA
// =================================================================================
let Levels = {
    initLevel: () => {},
    updateLevel: () => {},
    drawLevel: () => {},
    getEstadoMision: () => null,
    onAnimalCazado: () => {},
    onFallo: () => {},
    onKill: () => {},
    getLevelSpeed: (n = 1, d = 0) => {
        const config = CONFIG_NIVELES[(n || 1) - 1];
        const multi = config ? config.speedMultiplier : 1.0;
        return (260 + (520 - 260) * (d || 0)) * multi;
    },
    CONFIG_NIVELES
};

export function setLevelManager(manager) {
    if (manager) {
        const originalOnKill = manager.onKill;
        Levels = Object.assign({}, manager, {
            CONFIG_NIVELES: manager.CONFIG_NIVELES || CONFIG_NIVELES,
            onKill: (tipo) => {
                verificarFuriaBallenas(tipo);
                if (typeof originalOnKill === 'function') originalOnKill(tipo);
            }
        });
    }
}

export function verificarFuriaBallenas(tipoAnimal) {
    if (tipoAnimal !== 'baby_whale') return;
    if (S && typeof S.reproducir === 'function') S.reproducir('boss_hit');
    if (!Array.isArray(animales)) return;
    for (const animal of animales) {
        if (animal.tipo === 'whale' && !animal.isEnraged) {
            animal.isEnraged = true;
            animal.vx *= 2.5;
            generarGotasSangre(animal.x, animal.y);
        }
    }
}

export const spatialGrid = new SpatialGrid(3000, 2000, 150);

export function dificultadBase() {
    if (!estadoJuego || !estadoJuego.enEjecucion) return 0;
    return estadoJuego.tiempoTranscurrido / 150;
}

export function calcularFuerzasCardumen(pez) { return _calcularFuerzasCardumen(pez, animales, spatialGrid); }
export function calcularFuerzaHuida(pez) { return _calcularFuerzaHuida(pez, jugador, animales, estadoJuego, spatialGrid); }
export function alertarPecesCercanos(pezAsustado) { return _alertarPecesCercanos(pezAsustado, animales, spatialGrid); }

// =================================================================================
//  3. LIENZOS (CANVAS) Y REFERENCIAS DEL DOM
// =================================================================================
const bgCanvas = document.getElementById('bgCanvas'), bgCtx = bgCanvas.getContext('2d', { alpha: false });
export const cvs = document.getElementById('gameCanvas');
export const ctx = cvs.getContext('2d');
const fxCanvas = document.getElementById('fxCanvas'), fx = fxCanvas.getContext('2d');
export const hudCanvas = document.getElementById('hudCanvas');
export const hud = hudCanvas.getContext('2d');
const sonarCanvas = document.getElementById('sonarCanvas'), sonarCtx = sonarCanvas.getContext('2d');

const liveHudContainer = document.getElementById('live-hud-container');
const overlay = document.getElementById('overlay');
const mainMenu = document.getElementById('mainMenu');
const levelTransition = document.getElementById('levelTransition');
const levelTitle = document.getElementById('levelTitle');
const levelDesc = document.getElementById('levelDesc');
const startBtn = document.getElementById('start');
const restartBtn = document.getElementById('restart');
const titleEl = document.getElementById('gameOverTitle');
const captainImage = document.getElementById('captainImage');
const brandLogo = document.getElementById('brandLogo');
const welcomeMessage = document.getElementById('welcomeMessage');
const promptEl = document.getElementById('prompt');
const finalStats = document.getElementById('finalStats');
const statScore = document.getElementById('statScore');
const statDepth = document.getElementById('statDepth');
const statDistance = document.getElementById('statDistance');
const statSpecimens = document.getElementById('statSpecimens');
const muteBtn = document.getElementById('muteBtn');
const touchBtn = document.getElementById('touchBtn');
const helpBtn = document.getElementById('helpBtn');
const pauseBtn = document.getElementById('pauseBtn');
const infoBtn = document.getElementById('infoBtn');
const cheatBtn = document.getElementById('cheatBtn');
const githubBtn = document.getElementById('githubBtn');
const fsBtn = document.getElementById('fsBtn');
const shareBtn = document.getElementById('shareBtn');
const infoOverlay = document.getElementById('infoOverlay');
const closeInfo = document.getElementById('closeInfo');
const logoHUD = document.getElementById('logoHUD');
const bossHealthContainer = document.getElementById('bossHealthContainer');
const bossHealthBar = document.getElementById('bossHealthBar');
const gameplayHints = document.getElementById('gameplay-hints');
const hudLevelText = document.getElementById('hud-level-text');
const hudObjectiveText = document.getElementById('hud-objective-text');

const controllerDisconnectOverlay = document.getElementById('controller-disconnect-overlay');
const resumeWithKeyboardButton = document.getElementById('resume-with-keyboard-btn');
const controllerConnectPrompt = document.getElementById('controller-connect-prompt');
const useGamepadButton = document.getElementById('use-gamepad-btn');
const stayOnKeyboardButton = document.getElementById('stay-on-keyboard-btn');

const statScoreValue = document.getElementById('statScoreValue');
const statDepthValue = document.getElementById('statDepthValue');
const statSpeedValue = document.getElementById('statSpeedValue');
const statDistanceValue = document.getElementById('statDistanceValue');
const statRecordValue = document.getElementById('statRecordValue');
const statLivesContainer = document.getElementById('statLivesContainer');
const statWeaponValue = document.getElementById('statWeaponValue');
const statTorpedoValue = document.getElementById('statTorpedoValue');
const statAssassinValue = document.getElementById('statAssassinValue');
const boostProgressBar = document.getElementById('boostProgressBar');
const laserProgressBar = document.getElementById('laserProgressBar');
const shieldProgressBar = document.getElementById('shieldProgressBar');

const mainMenuContent = document.getElementById('mainMenuContent');
const levelSelectContent = document.getElementById('levelSelectContent');
const levelSelectBtn = document.getElementById('levelSelectBtn');
const levelSelectorContainer = document.getElementById('level-selector-container');
const backToMainBtn = document.getElementById('backToMainBtn');
const infoAnimCanvas = document.getElementById('infoAnimCanvas');
const infoAnimCtx = infoAnimCanvas ? infoAnimCanvas.getContext('2d') : null;
const perfMonitorEl = document.getElementById('perf-monitor');

const perfTelemetry = {
    enabled: false,
    frames: 0,
    accumRafMs: 0,
    accumWorkMs: 0,
    maxWorkMs: 0,
    spikes: 0,
    lastUiTime: 0
};

export function alternarMonitorRendimiento() {
    perfTelemetry.enabled = !perfTelemetry.enabled;
    perfTelemetry.frames = 0;
    perfTelemetry.accumRafMs = 0;
    perfTelemetry.accumWorkMs = 0;
    perfTelemetry.maxWorkMs = 0;
    perfTelemetry.spikes = 0;
    perfTelemetry.lastUiTime = 0;
    if (perfMonitorEl) {
        perfMonitorEl.style.display = perfTelemetry.enabled ? 'block' : 'none';
        if (perfTelemetry.enabled) perfMonitorEl.textContent = 'FPS: -- | Frame: -- ms';
    }
}

// =================================================================================
//  4. ESTADO PRINCIPAL, PERSISTENCIA Y RECURSOS DE PARALAJE
// =================================================================================
let puntuacionMaxima = getPuntuacionMaxima();
let nivelMaximoAlcanzado = getNivelMaximoAlcanzado();

function guardarPuntuacionMaxima() {
    setPuntuacionMaxima(puntuacionMaxima);
    _guardarPuntuacionMaxima();
}

function guardarNivelMaximo() {
    const maxNivel = Levels && Levels.CONFIG_NIVELES ? Levels.CONFIG_NIVELES.length : 10;
    _guardarNivelMaximo(estadoJuego ? estadoJuego.nivel : 1, maxNivel);
    nivelMaximoAlcanzado = getNivelMaximoAlcanzado();
}

let bgImg = null, bgListo = false, bgAncho = 0, bgAlto = 0, bgOffset = 0;
let fgImg = null, fgListo = false, fgAncho = 0, fgAlto = 0, fgOffset = 0;
export let bgOffsetY = 0;
export let fgOffsetY = 0;
export function setBgOffsetY(v) { bgOffsetY = v; }
export function setFgOffsetY(v) { fgOffsetY = v; }

const BG_DRIFT_SPEED = 8;
const FG_DRIFT_SPEED = 25;

setOnDefaultFondoCargado(() => {
    if (FONDOS_TEMAS['default'] && FONDOS_TEMAS['default'].back) {
        bgImg = FONDOS_TEMAS['default'].back;
        bgListo = true;
        bgAncho = bgImg.width;
        bgAlto = bgImg.height;
        if (estadoJuego) dibujarFondoParallax();
    }
    if (FONDOS_TEMAS['default'] && FONDOS_TEMAS['default'].front) {
        fgImg = FONDOS_TEMAS['default'].front;
        fgListo = true;
        fgAncho = fgImg.width;
        fgAlto = fgImg.height;
    }
});

let propellerImg = null, propellerReady = false, propellerRotation = 0, propellerCurrentSpeed = 0;

export let W = innerWidth, H = innerHeight;
export const NUM_CARRILES = 5;
export let carriles = [];

function calcularCarriles() {
    carriles.length = 0;
    const minY = H * 0.18, maxY = H * 0.82;
    for (let i = 0; i < NUM_CARRILES; i++) {
        carriles.push(minY + (i / (NUM_CARRILES - 1)) * (maxY - minY));
    }
}

export let estadoJuego = null, jugador = null, animales = [], escombros = [];
let modoSuperposicion = 'menu';
let __iniciando = false;
let menuFlyBy = null;

const INCLINACION_MAX = Math.PI / 24;
const JUGADOR_VELOCIDAD = 350;

setContextGetters(() => jugador, () => estadoJuego, () => ({ W, H }));
setOnHudShake((intensity) => triggerHudShake(intensity));
setSpawnerContextGetter(() => ({ W, H, estadoJuego, animales, velocidadActual }));

// =================================================================================
//  5. ACCIONES DEL JUGADOR, DAÑO Y UTILIDADES DE PARTÍCULAS
// =================================================================================
export function limpiarTodosLosAnimales() {
    animales.forEach(a => generarExplosion(a.x, a.y, '#aaffff'));
    animales.length = 0;
}

export function agregarPuntos(cantidad) {
    if (estadoJuego) estadoJuego.puntuacion += cantidad;
}

export function activarSlowMotion(duracion) {
    if (estadoJuego) {
        estadoJuego.velocidadJuego = 0.5;
        estadoJuego.slowMoTimer = duracion;
    }
}

export function triggerHudShake(intensity) {
    _triggerHudShake(intensity, estadoJuego, liveHudContainer);
}

const generarExplosionConSacudida = (x, y, color = '#ff8833', size = 80) => {
    if (estadoJuego && estadoJuego.enEjecucion && size >= 110) {
        estadoJuego.screenShake = Math.max(estadoJuego.screenShake, Math.min(12, size * 0.055));
    }
    return generarExplosion(x, y, color, size);
};

export function infligirDanoJugador(cantidad = 1, tipoSonido = 'choque') {
    if (!estadoJuego || !estadoJuego.enEjecucion) return false;

    if (estadoJuego.shieldActivo) {
        estadoJuego.shieldEnergia -= Weapons.WEAPON_CONFIG.shield.danoAbsorbido * cantidad;
        estadoJuego.shieldHitTimer = 0.4;
        S.reproducir('choque_ligero');

        if (estadoJuego.shieldEnergia <= 0) {
            estadoJuego.shieldEnergia = 0;
            estadoJuego.shieldActivo = false;
            estadoJuego.shieldEnfriamiento = Weapons.WEAPON_CONFIG.shield.enfriamiento;
            S.detener('laser_beam');
            S.reproducir('boss_hit');
        }
        triggerHudShake(8 * cantidad);
        S.triggerVibration(100, 0.8, 0.2);
        return false;
    }

    const antes = estadoJuego.vidas;
    if (estadoJuego.vidas > 0) estadoJuego.vidas = Math.max(0, estadoJuego.vidas - cantidad);
    if (estadoJuego.vidas < antes) {
        estadoJuego.animVida = 0.6;
        estadoJuego.damageFlash = 0.35;
        estadoJuego.screenShake = Math.max(estadoJuego.screenShake, Math.min(18, 6 + cantidad * 3));
        S.reproducir(tipoSonido);
        S.triggerVibration(300, 1.0, 1.0);
    }
    if (estadoJuego.vidas <= 0) perderJuego();
    else triggerHudShake(20 * cantidad);
    return true;
}

function actualizarParticulas(dt) {
    const grupos = [particulas, particulasExplosion, particulasTinta];
    for (let g = 0; g < 3; g++) {
        const arr = grupos[g];
        for (let i = arr.length - 1; i >= 0; i--) {
            const p = arr[i];
            p.x += p.vx * dt; p.y += p.vy * dt; p.vida -= dt; p.tw += dt * 2.0;

            if (g === 0) {
                if (p.x < -8 || p.y < -8) { p.x = W + 10 + Math.random() * 20; p.y = H * Math.random(); }
            } else if (p.vida <= 0) {
                p.active = false;
                particlePool.release(p);
                fastRemove(arr, i);
            }
        }
    }

    for (let i = particulasBurbujas.length - 1; i >= 0; i--) {
        const p = particulasBurbujas[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vida -= dt; p.vy -= 40 * dt; p.vx *= 0.98;

        if (p.esChorroDañino && Math.hypot(jugador.x - p.x, jugador.y - p.y) < jugador.r + p.r) {
            infligirDanoJugador(1, 'choque_ligero');
            p.vida = 0;
        }
        if (p.vida <= 0 || p.y < -p.r) {
            p.active = false;
            particlePool.release(p);
            fastRemove(particulasBurbujas, i);
        }
    }
}

function generarCasquillo(x, y, direccion, tipo) {
    const angulo = (Math.random() - 0.5) * 1.5 - Math.PI / 2;
    const velocidad = Math.random() * 150 + 100;
    let color = '#dceebb', w = 6, h = 12;

    if (tipo === 'fuego_rapido') { color = '#ffcc22'; w = 5; h = 10; }
    else if (tipo === 'escopeta') { color = '#aa3333'; w = 8; h = 16; }
    else if (tipo === 'torpedo') return;

    particulasCasquillos.push({
        x, y,
        vx: Math.cos(angulo) * velocidad + (direccion * -50),
        vy: Math.sin(angulo) * velocidad,
        rotacion: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 15,
        vida: 1.5, vidaMax: 1.5, color, w, h
    });
}

function velocidadActual() {
    if (!estadoJuego || !estadoJuego.enEjecucion) return 120;
    return Levels.getLevelSpeed(estadoJuego.nivel, dificultadBase());
}

function puntosPorRescate() {
    const p0 = clamp(estadoJuego.tiempoTranscurrido / 180, 0, 1);
    return Math.floor(lerp(100, 250, p0));
}

export const generarAnimal = (esEsbirroJefe = false, tipoForzado = null, overrides = {}, direccion = -1) =>
    spawnerGenerarAnimal(esEsbirroJefe, tipoForzado, overrides, direccion);

function disparar() {
    if (estadoJuego && estadoJuego.enEjecucion && estadoJuego.armaActual === 'escopeta' && estadoJuego.enfriamientoArma <= 0) {
        estadoJuego.screenShake = Math.max(estadoJuego.screenShake, 4.5);
    }
    Weapons.disparar({
        estadoJuego, jugador, S, W,
        generarRafagaBurbujasDisparo, generarCasquillo, Levels,
        triggerVibration: S.triggerVibration
    });
}

function lanzarTorpedo() {
    if (estadoJuego && estadoJuego.enEjecucion && estadoJuego.enfriamientoTorpedo <= 0) {
        estadoJuego.screenShake = Math.max(estadoJuego.screenShake, 3.5);
    }
    Weapons.lanzarTorpedo({
        estadoJuego, jugador, S, generarCasquillo,
        triggerVibration: S.triggerVibration
    });
}

// =================================================================================
//  6. BUCLE DE ACTUALIZACIÓN (UPDATE)
// =================================================================================
function actualizarMovimientoYCamara(dt) {
    const usaCamera = estadoJuego.levelFlags.scrollBackground !== false;
    const isLevel5 = estadoJuego.nivel === 5;

    estadoJuego.profundidad_m = Math.floor((jugador.y / H) * 4000);

    let vx = 0, vy = 0;
    if (teclas['ArrowUp']) vy -= 1;
    if (teclas['ArrowDown']) vy += 1;
    if (teclas['ArrowLeft']) vx -= 1;
    if (teclas['ArrowRight']) vx += 1;
    if (touchInputState.active) {
        vx += touchInputState.x;
        vy += touchInputState.y;
    }
    const len = Math.hypot(vx, vy);

    if (len > 0) {
        const scaleMove = len > 1 ? 1 / len : 1;
        vx = vx * scaleMove * JUGADOR_VELOCIDAD;
        vy = vy * scaleMove * JUGADOR_VELOCIDAD;
        const baseAngle = isLevel5 ? -Math.PI / 2 : (jugador.direccion === -1 ? Math.PI : 0);
        const finalAngle = baseAngle + (isLevel5 ? jugador.inclinacion : jugador.inclinacion * jugador.direccion);
        const localX = -40, localY = 32;

        let burbujaX, burbujaY;
        if (isLevel5) {
            burbujaX = jugador.x + localX * Math.cos(finalAngle) - localY * Math.sin(finalAngle);
            burbujaY = jugador.y + localX * Math.sin(finalAngle) + localY * Math.cos(finalAngle);
        } else {
            const inc = jugador.inclinacion;
            burbujaX = jugador.direccion === 1
                ? jugador.x + localX * Math.cos(inc) - localY * Math.sin(inc)
                : jugador.x - localX * Math.cos(inc) + localY * Math.sin(inc);
            burbujaY = jugador.y + localX * Math.sin(inc) + localY * Math.cos(inc);
        }
        generarBurbujaPropulsion(burbujaX, burbujaY, isLevel5, -jugador.direccion);
    }

    estadoJuego.velocidad_actual = len > 0
        ? JUGADOR_VELOCIDAD + (estadoJuego.boostActivo ? Weapons.WEAPON_CONFIG.boost.fuerza : 0)
        : 0;

    const targetSpeed = estadoJuego.boostActivo ? 70 : (len > 0 ? 25 : 5);
    propellerCurrentSpeed = lerp(propellerCurrentSpeed, targetSpeed, dt * 8);
    propellerRotation += propellerCurrentSpeed * dt;

    if (estadoJuego.vidas <= 1 && estadoJuego.vidas > 0) {
        const baseAngle = isLevel5 ? -Math.PI / 2 : (jugador.direccion === -1 ? Math.PI : 0);
        const anguloFinal = baseAngle + (isLevel5 ? jugador.inclinacion : jugador.inclinacion * jugador.direccion);
        const offsetX = -45, offsetY = (Math.random() - 0.5) * 25;
        generarHumoDaño(
            jugador.x + offsetX * Math.cos(anguloFinal) - offsetY * Math.sin(anguloFinal),
            jugador.y + offsetX * Math.sin(anguloFinal) + offsetY * Math.cos(anguloFinal),
            isLevel5
        );
    }

    Levels.updateLevel(dt, vx, vy);
    jugador.x += vx * dt;
    jugador.y += vy * dt;

    if (usaCamera) {
        const limiteSuperior = isLevel5 ? H * 0.35 : jugador.r;
        jugador.y = clamp(jugador.y, limiteSuperior, H - jugador.r);

        const deadZoneLeft = W * 0.25, deadZoneRight = W * 0.60;
        const playerViewX = jugador.x - estadoJuego.cameraX;
        let targetCameraX = estadoJuego.cameraX;
        if (playerViewX < deadZoneLeft) targetCameraX = jugador.x - deadZoneLeft;
        else if (playerViewX > deadZoneRight) targetCameraX = jugador.x - deadZoneRight;

        estadoJuego.cameraX = lerp(estadoJuego.cameraX, targetCameraX, dt * 4);
        estadoJuego.cameraY = 0;

        bgOffset = (estadoJuego.cameraX * 0.3) + estadoJuego.tiempoTranscurrido * BG_DRIFT_SPEED;
        fgOffset = (estadoJuego.cameraX * 1.0) + estadoJuego.tiempoTranscurrido * FG_DRIFT_SPEED;
        if (!isLevel5) { bgOffsetY = 0; fgOffsetY = 0; }
    } else {
        jugador.x = clamp(jugador.x, jugador.r, W - jugador.r);
        jugador.y = clamp(jugador.y, jugador.r, H - jugador.r);
        estadoJuego.cameraX = 0;
        estadoJuego.cameraY = 0;
        bgOffset = 0;
        fgOffset = 0;
    }

    let inclinacionObjetivo = vy < 0 ? -INCLINACION_MAX : (vy > 0 ? INCLINACION_MAX : 0);
    if (isLevel5) {
        if (teclas['ArrowLeft'] || (touchInputState.active && touchInputState.x < -0.2)) inclinacionObjetivo -= INCLINACION_MAX * 1.5;
        else if (teclas['ArrowRight'] || (touchInputState.active && touchInputState.x > 0.2)) inclinacionObjetivo += INCLINACION_MAX * 1.5;
    }
    jugador.inclinacion += (inclinacionObjetivo - jugador.inclinacion) * Math.min(1, 8 * dt);

    return { vx, vy, len };
}

function actualizarArmasYHabilidades(dt, vx, vy, len) {
    if (estadoJuego.sonarToggleCooldown > 0) estadoJuego.sonarToggleCooldown -= dt;
    if ((teclas['m'] || teclas['M']) && estadoJuego.sonarToggleCooldown <= 0) {
        estadoJuego.sonarActivo = !estadoJuego.sonarActivo;
        estadoJuego.sonarToggleCooldown = 0.3;
        teclas['m'] = teclas['M'] = false;
    }

    const prevWeapon = estadoJuego.armaActual;
    if (teclas[' '] && estadoJuego.bloqueoEntrada === 0) {
        if (estadoJuego.armaActual !== 'laser' && estadoJuego.armaActual !== 'gatling') {
            disparar();
            teclas[' '] = false;
        } else if (estadoJuego.armaActual === 'gatling') {
            disparar();
        }
    }
    if ((teclas['x'] || teclas['X']) && estadoJuego.bloqueoEntrada === 0) {
        lanzarTorpedo();
        teclas['x'] = teclas['X'] = false;
    }
    if (teclas['1']) { estadoJuego.armaActual = 'garra'; teclas['1'] = false; }
    if (teclas['2']) { estadoJuego.armaActual = 'escopeta'; teclas['2'] = false; }
    if (teclas['3']) { estadoJuego.armaActual = 'gatling'; teclas['3'] = false; }
    if (teclas['4']) { estadoJuego.armaActual = 'laser'; teclas['4'] = false; }
    if (teclas['5']) { estadoJuego.armaActual = 'mina'; teclas['5'] = false; }
    if ((teclas['c'] || teclas['C']) && estadoJuego.bloqueoEntrada === 0) {
        const nextIndex = (Weapons.WEAPON_ORDER.indexOf(estadoJuego.armaActual) + 1) % Weapons.WEAPON_ORDER.length;
        estadoJuego.armaActual = Weapons.WEAPON_ORDER[nextIndex];
        teclas['c'] = teclas['C'] = false;
    }

    if (estadoJuego.armaActual !== prevWeapon) {
        estadoJuego.armaCambiandoTimer = 0.3;
        const gatlingState = estadoJuego.gatlingState;
        if (prevWeapon === 'gatling' && (gatlingState.isDeployed || gatlingState.isDeploying)) {
            gatlingState.isRetracting = true;
            gatlingState.isDeploying = false;
            gatlingState.isSpinning = false;
            gatlingState.isFiring = false;
            S.detener('gatling_spinup');
            S.detener('gatling_fire');
        }
        if (estadoJuego.armaActual === 'gatling' && !gatlingState.isDeployed && !gatlingState.isDeploying) {
            gatlingState.isDeploying = true;
            gatlingState.isRetracting = false;
        }
        generarRafagaBurbujasDisparo(jugador.x + jugador.direccion * 28, jugador.y, false);
        S.reproducir('reload');
    }

    const eraShieldActivo = estadoJuego.shieldActivo;
    estadoJuego.shieldActivo = (teclas['v'] || teclas['V']) && estadoJuego.shieldEnergia > 0 && estadoJuego.shieldEnfriamiento <= 0;
    if (estadoJuego.shieldActivo && !eraShieldActivo) { S.reproducir('powerup'); S.bucle('laser_beam'); }
    else if (!estadoJuego.shieldActivo && eraShieldActivo) { S.detener('laser_beam'); }

    if (estadoJuego.shieldActivo) {
        estadoJuego.shieldEnergia -= Weapons.WEAPON_CONFIG.shield.consumo * dt;
        if (estadoJuego.shieldEnergia <= 0) {
            estadoJuego.shieldEnergia = 0;
            estadoJuego.shieldActivo = false;
            estadoJuego.shieldEnfriamiento = Weapons.WEAPON_CONFIG.shield.enfriamiento;
            S.detener('laser_beam');
            S.reproducir('boss_hit');
        }
    } else if (estadoJuego.shieldEnfriamiento <= 0) {
        estadoJuego.shieldEnergia = Math.min(estadoJuego.shieldEnergia + Weapons.WEAPON_CONFIG.shield.regeneracion * dt, estadoJuego.shieldMaxEnergia);
    }
    if (estadoJuego.shieldEnfriamiento > 0) estadoJuego.shieldEnfriamiento -= dt;
    if (estadoJuego.shieldHitTimer > 0) estadoJuego.shieldHitTimer -= dt;

    const eraBoostActivo = estadoJuego.boostActivo;
    estadoJuego.boostActivo = (teclas['b'] || teclas['B']) && estadoJuego.boostEnergia > 0 && estadoJuego.boostEnfriamiento <= 0;
    if (estadoJuego.boostActivo && !eraBoostActivo) S.bucle('boost');
    else if (!estadoJuego.boostActivo && eraBoostActivo) S.detener('boost');

    if (estadoJuego.boostActivo) {
        if (!estadoJuego.unlimitedBoost) estadoJuego.boostEnergia -= Weapons.WEAPON_CONFIG.boost.consumo * dt;
        estadoJuego.screenShake = 5;
        estadoJuego.cameraZoom = 0.95;
        const boostVx = len > 0 ? vx / JUGADOR_VELOCIDAD : 1;
        const boostVy = len > 0 ? vy / JUGADOR_VELOCIDAD : 0;
        jugador.x += boostVx * Weapons.WEAPON_CONFIG.boost.fuerza * dt;
        jugador.y += boostVy * Weapons.WEAPON_CONFIG.boost.fuerza * dt;
    } else {
        if (estadoJuego.boostEnfriamiento <= 0) {
            estadoJuego.boostEnergia = Math.min(estadoJuego.boostEnergia + Weapons.WEAPON_CONFIG.boost.regeneracion * dt, estadoJuego.boostMaxEnergia);
        }
        estadoJuego.screenShake = lerp(estadoJuego.screenShake, 0, dt * 5);
        estadoJuego.cameraZoom = lerp(estadoJuego.cameraZoom, 1.0, dt * 5);
    }

    if (estadoJuego.boostEnergia <= 0) {
        estadoJuego.boostEnergia = 0;
        if (estadoJuego.boostEnfriamiento <= 0) estadoJuego.boostEnfriamiento = 2.0;
    }
    if (estadoJuego.boostEnfriamiento > 0) estadoJuego.boostEnfriamiento -= dt;

    if (estadoJuego.armaActual === 'laser' && teclas[' '] && estadoJuego.laserEnergia > 0) {
        estadoJuego.laserActivo = true;
        estadoJuego.laserEnergia = Math.max(0, estadoJuego.laserEnergia - Weapons.WEAPON_CONFIG.laser.consumoEnergia * dt);
        S.bucle('laser_beam');
    } else {
        if (estadoJuego.laserActivo) {
            estadoJuego.laserActivo = false;
            S.detener('laser_beam');
        }
        if (estadoJuego.laserEnergia < estadoJuego.laserMaxEnergia) {
            estadoJuego.laserEnergia = Math.min(estadoJuego.laserMaxEnergia, estadoJuego.laserEnergia + Weapons.WEAPON_CONFIG.laser.regeneracionEnergia * dt);
        }
    }
}

function actualizarProyectilesYRestos(dt) {
    for (let i = proyectilesEnemigos.length - 1; i >= 0; i--) {
        const p = proyectilesEnemigos[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.vida) p.vida -= dt;

        if (Math.hypot(jugador.x - p.x, jugador.y - p.y) < jugador.r + p.r) {
            infligirDanoJugador(1, 'choque_ligero');
            generarExplosion(p.x, p.y, p.color);
            fastRemove(proyectilesEnemigos, i);
            continue;
        }
        if ((p.vida && p.vida <= 0) || p.y < -p.r || p.y > H + p.r || p.x < estadoJuego.cameraX - p.r || p.x > estadoJuego.cameraX + W + p.r) {
            fastRemove(proyectilesEnemigos, i);
        }
    }

    for (let i = estadoJuego.proyectilesTinta.length - 1; i >= 0; i--) {
        const ink = estadoJuego.proyectilesTinta[i];
        ink.x += ink.vx * dt;
        if (ink.x < 0) {
            generarNubeDeTinta(ink.x + Math.random() * 100, ink.y, 80);
            fastRemove(estadoJuego.proyectilesTinta, i);
        }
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
        if (d.trailCooldown > 0) d.trailCooldown -= dt;

        if (d.trailCooldown <= 0) {
            d.trailCooldown = 0.05 + Math.random() * 0.05;
            const trailAngle = Math.atan2(d.vy, d.vx) + Math.PI;
            const trailSpeed = 30 + Math.random() * 40;
            generarParticula(particulasExplosion, {
                x: d.x, y: d.y,
                vx: d.vx * 0.1 + Math.cos(trailAngle + (Math.random() - 0.5) * 1.2) * trailSpeed,
                vy: d.vy * 0.1 + Math.sin(trailAngle + (Math.random() - 0.5) * 1.2) * trailSpeed,
                r: 1 + Math.random() * 2.5,
                vida: 0.6 + Math.random() * 0.6,
                color: Math.random() < 0.5 ? '#b22222' : '#8b0000'
            });
        }
        if (d.vida <= 0 || d.y > H + 50) fastRemove(whaleDebris, i);
    }
}

function actualizar(dt) {
    if (!estadoJuego || !estadoJuego.enEjecucion) return;

    estadoJuego.prevCameraX = estadoJuego.cameraX;
    estadoJuego.bloqueoEntrada = Math.max(0, estadoJuego.bloqueoEntrada - dt);
    if (estadoJuego.enfriamientoTorpedo > 0) estadoJuego.enfriamientoTorpedo -= dt;
    if (estadoJuego.armaCambiandoTimer > 0) estadoJuego.armaCambiandoTimer -= dt;
    if (estadoJuego.enfriamientoArma > 0) estadoJuego.enfriamientoArma -= dt;
    if (estadoJuego.chunkGenerationCooldown > 0) estadoJuego.chunkGenerationCooldown -= dt;
    if (estadoJuego.bloodGenerationCooldown > 0) estadoJuego.bloodGenerationCooldown -= dt;
    estadoJuego.teclasActivas = teclas;

    const { vx, vy, len } = actualizarMovimientoYCamara(dt);
    actualizarArmasYHabilidades(dt, vx, vy, len);

    const boostVelX = estadoJuego.boostActivo ? (len > 0 ? vx / JUGADOR_VELOCIDAD : 1) * Weapons.WEAPON_CONFIG.boost.fuerza : 0;
    const boostVelY = estadoJuego.boostActivo ? (len > 0 ? vy / JUGADOR_VELOCIDAD : 0) * Weapons.WEAPON_CONFIG.boost.fuerza : 0;

    const configNivel = Levels.CONFIG_NIVELES[estadoJuego.nivel - 1];
    if (configNivel.tipo === 'capture') estadoJuego.valorObjetivoNivel = estadoJuego.rescatados;
    else if (configNivel.tipo === 'survive') estadoJuego.valorObjetivoNivel = Math.min(estadoJuego.valorObjetivoNivel + dt, configNivel.meta);

    actualizarCriaturas(dt, {
        animales, jugador, estadoJuego, W, H, S, Levels,
        proyectilesEnemigos, particulasBurbujas, spatialGrid, minas: Weapons.minas,
        playerVx: vx + boostVelX, playerVy: vy + boostVelY,
        infligirDanoJugador, generarExplosion: generarExplosionConSacudida, generarChorroDeAgua,
        generarBurbujasEmbestidaTiburom, generarGotasSangre, generarBurbujasDeSangre,
        velocidadActual, perderJuego
    });

    actualizarProyectilesYRestos(dt);
    estadoJuego.animVida = Math.max(0, estadoJuego.animVida - dt);
    if (estadoJuego.damageFlash > 0) estadoJuego.damageFlash = Math.max(0, estadoJuego.damageFlash - dt);

    if (estadoJuego.levelFlags.clearScreen) {
        limpiarTodosLosAnimales();
        estadoJuego.levelFlags.clearScreen = false;
    }

    if (estadoJuego.sonarActivo) {
        estadoJuego.sonarPingTimer -= dt;
        if (estadoJuego.sonarPingTimer <= 0) {
            const sweepDuration = (Math.PI * 2) / SONAR_SWEEP_SPEED;
            estadoJuego.sonarPingTimer = sweepDuration + (Math.random() - 0.5) * 0.1;
            S.reproducir('sonar_ping');
        }
    }

    if (estadoJuego.nivel !== 10) {
        estadoJuego.distanciaRecorrida += Math.abs(estadoJuego.cameraX - estadoJuego.prevCameraX) / 50;
    }

    comprobarCompletadoNivel();
}

// =================================================================================
//  7. RENDERIZADO, FLUJO DE JUEGO Y BUCLE PRINCIPAL
// =================================================================================
export function actualizarLiveHUD() {
    _actualizarLiveHUD(estadoJuego, liveHudContainer);
}

function dibujarFondoParallax() {
    _dibujarFondoParallax({
        estadoJuego, bgCtx, W, H,
        bgImg, bgListo, bgAncho, bgAlto,
        fgImg, fgListo, fgAncho, fgAlto,
        bgOffset, fgOffset, bgOffsetY, fgOffsetY
    });
}

function dibujarSonar() {
    _dibujarSonar({ sonarCtx, estadoJuego, jugador, animales, escombros, Weapons, proyectilesEnemigos, W, H });
}

function iniciarPolvoMarino() { _iniciarPolvoMarino(particulasPolvoMarino, W, H); }
function actualizarPolvoMarino(dt) { _actualizarPolvoMarino(particulasPolvoMarino, W, H, dt, velocidadActual()); }
function dibujarCasquillos() { _dibujarCasquillos(ctx, particulasCasquillos); }

function dibujarMascaraLuz() {
    _dibujarMascaraLuz({
        estadoJuego, fx, jugador, animales, escombros,
        W, H, spriteAlto, robotEscala, particulasPolvoMarino, fxScale: 0.5
    });
}

export function actualizarHTMLHUD() {
    _actualizarHTMLHUD({
        estadoJuego, Levels, puntuacionMaxima,
        uiElements: {
            hudLevelText, hudObjectiveText, statScoreValue, statDepthValue,
            statDistanceValue, statSpeedValue, statRecordValue, statLivesContainer,
            statWeaponValue, statTorpedoValue, statAssassinValue,
            boostProgressBar, laserProgressBar, shieldProgressBar,
            bossHealthContainer, bossHealthBar
        },
        onHudShake: triggerHudShake
    });
}

function dibujarParticulas() {
    if (!ctx) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particulas) { ctx.globalAlpha = clamp(p.baseA * (0.65 + 0.35 * Math.sin(p.tw)), 0, 1); ctx.fillStyle = p.color; ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
    for (const p of particulasExplosion) { ctx.globalAlpha = clamp(p.vida / p.vidaMax, 0, 1); ctx.fillStyle = p.color; ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }

    ctx.globalCompositeOperation = 'source-over';
    for (const p of particulasTinta) { ctx.globalAlpha = clamp(p.vida / p.vidaMax, 0, 1) * 0.8; ctx.fillStyle = p.color; ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }

    ctx.lineWidth = 1.5;
    for (const p of particulasBurbujas) {
        ctx.globalAlpha = clamp(p.vida / p.vidaMax, 0, 1) * (p.color === '#b22222' ? 0.9 : 0.7);
        ctx.strokeStyle = p.color === '#b22222' ? '#ff8080' : '#aae2ff';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
}

function renderizar(dt = 1 / 60) {
    if (estadoJuego) dibujarFondoParallax();
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);

    if (estadoJuego) {
        ctx.save();
        ctx.translate(W / 2, H / 2);
        if (estadoJuego.cameraZoom !== 1.0) ctx.scale(estadoJuego.cameraZoom, estadoJuego.cameraZoom);
        ctx.translate(-W / 2, -H / 2);

        if (estadoJuego.screenShake > 0.1) {
            ctx.translate((Math.random() - 0.5) * estadoJuego.screenShake, (Math.random() - 0.5) * estadoJuego.screenShake);
        }
        ctx.translate(-Math.round(estadoJuego.cameraX), -Math.round(estadoJuego.cameraY));

        Levels.drawLevel();
        dibujarAnimales(ctx, { animales, estadoJuego, jugador, W, H, spriteAlto, robotEscala });

        if (!estadoJuego.enEjecucion) _dibujarAnimacionMenu(ctx, menuFlyBy, estadoJuego);

        dibujarJugadorSubmarino(ctx, {
            jugador, estadoJuego, W, H,
            propellerReady, propellerImg, propellerCurrentSpeed, propellerRotation,
            spriteAncho, spriteAlto, robotEscala, dt
        });

        ctx.save();
        for (const p of proyectilesEnemigos) {
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
        }
        ctx.restore();

        ctx.fillStyle = '#101010';
        for (const ink of estadoJuego.proyectilesTinta) {
            ctx.beginPath(); ctx.arc(ink.x, ink.y, ink.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.imageSmoothingEnabled = true;
    }

    dibujarParticulas();
    dibujarCasquillos();
    dibujarEscombrosMundo(ctx, { whaleDebris, pilotos, trozosHumanos, escombrosSubmarino });
    ctx.restore();

    dibujarSonar();
    dibujarMascaraLuz();
    dibujarAlertasYFeedback(hud, { estadoJuego, animales, W, H });
    actualizarHTMLHUD();
}

function reiniciar(nivelDeInicio = 1) {
    estadoJuego = crearEstadoInicialJuego(nivelDeInicio, estadoJuego ? estadoJuego.armaActual : 'garra');
    pilotos.length = 0;
    trozosHumanos.length = 0;
    jugador = crearJugadorInicial(W, H);

    const configInicial = Levels.CONFIG_NIVELES[nivelDeInicio - 1];
    configurarTemaFondo(configInicial ? configInicial.theme : 'default');
    Levels.initLevel(nivelDeInicio);

    escombros.length = 0;
    animales.length = 0;
    proyectilesEnemigos.length = 0;
    particulasCasquillos.length = 0;
    Weapons.initWeapons();
    whaleDebris.length = 0;
    particulasTinta.length = 0;
    particulasPolvoMarino.length = 0;

    autoSize();
    iniciarPolvoMarino();
    if (gameplayHints) gameplayHints.classList.remove('visible');
}

function iniciarJuego(nivel = 1) {
    if (__iniciando) return;
    __iniciando = true;
    if (estadoJuego && estadoJuego.enEjecucion) { __iniciando = false; return; }
    reiniciar(nivel);
    estadoJuego.bloqueoEntrada = 0.2;
    estadoJuego.faseJuego = 'playing';
    estadoJuego.enEjecucion = true;
    estadoJuego.luzVisible = true;
    S.init();
    S.detener('theme_main');
    S.startPlaylist();
    if (overlay) {
        overlay.style.display = 'none';
        overlay.classList.remove('initial-menu');
    }
    if (gameplayHints) gameplayHints.classList.remove('visible');
    setTimeout(() => { __iniciando = false; }, 200);
}

export function perderJuego() {
    if (!estadoJuego || estadoJuego.faseJuego === 'gameover' || estadoJuego.faseJuego === 'death_animation') return;
    estadoJuego.faseJuego = 'death_animation';
    _iniciarAnimacionMuerte({ estadoJuego, jugador, animales, W, H });
}

function mostrarPantallaGameOver() {
    if (estadoJuego) guardarRecordNivel(estadoJuego.nivel, estadoJuego.puntuacion);
    _mostrarPantallaGameOver({
        estadoJuego, guardarPuntuacionMaxima,
        getPuntuacionMaxima: () => puntuacionMaxima,
        setPuntuacionMaxima: (v) => { puntuacionMaxima = v; },
        uiElements: {
            mainMenu, levelTransition, brandLogo, welcomeMessage, promptEl, titleEl,
            captainImage, statScore, statDepth, statSpecimens, statDistance,
            finalStats, mainMenuContent, levelSelectContent, startBtn, restartBtn,
            bossHealthContainer, gameplayHints
        },
        S, overlay, menuFlyBy, animales, sharkListo, whaleListo, generarAnimal,
        setModoSuperposicion: (m) => { modoSuperposicion = m; }
    });
}

function ganarJuego() {
    if (estadoJuego) guardarRecordNivel(estadoJuego.nivel, estadoJuego.puntuacion);
    _ganarJuego({
        estadoJuego, Levels,
        setNivelMaximoAlcanzado: (n) => { nivelMaximoAlcanzado = n; },
        getPuntuacionMaxima: () => puntuacionMaxima,
        setPuntuacionMaxima: (v) => { puntuacionMaxima = v; },
        guardarPuntuacionMaxima,
        uiElements: {
            mainMenu, levelTransition, welcomeMessage, promptEl, brandLogo,
            captainImage, titleEl, statScore, statDepth, statSpecimens,
            statDistance, finalStats, mainMenuContent, levelSelectContent,
            startBtn, restartBtn, bossHealthContainer, gameplayHints
        },
        S, overlay,
        setModoSuperposicion: (m) => { modoSuperposicion = m; }
    });
}

function comprobarCompletadoNivel() {
    if (!estadoJuego || estadoJuego.faseJuego !== 'playing') return;
    const config = Levels.CONFIG_NIVELES[estadoJuego.nivel - 1];
    if (estadoJuego.valorObjetivoNivel >= config.meta) {
        guardarRecordNivel(estadoJuego.nivel, estadoJuego.puntuacion);
        guardarNivelMaximo();
        const proximoNivel = estadoJuego.nivel + 1;
        if (proximoNivel > Levels.CONFIG_NIVELES.length) ganarJuego();
        else activarTransicionNivel(proximoNivel);
    }
}

function activarTransicionNivel(proximoNivel) {
    estadoJuego.faseJuego = 'transition';
    estadoJuego.enEjecucion = false;
    const config = Levels.CONFIG_NIVELES[proximoNivel - 1];
    if (mainMenu) mainMenu.style.display = 'none';
    if (levelTitle) levelTitle.textContent = config.nombre;
    if (levelDesc) levelDesc.textContent = config.objetivo;
    if (levelTransition) levelTransition.style.display = 'block';
    if (overlay) {
        overlay.style.display = 'grid';
        overlay.classList.remove('initial-menu');
    }
    setTimeout(() => iniciarSiguienteNivel(proximoNivel), 4000);
}

function iniciarSiguienteNivel(nivel) {
    if (!estadoJuego) return;
    estadoJuego.nivel = nivel;
    estadoJuego.valorObjetivoNivel = 0;
    animales.length = 0;
    Weapons.initWeapons();
    estadoJuego.proyectilesTinta = [];
    Levels.initLevel(nivel);
    const config = Levels.CONFIG_NIVELES[nivel - 1];
    configurarTemaFondo(config ? config.theme : 'default');
    if (overlay) overlay.style.display = 'none';
    estadoJuego.faseJuego = 'playing';
    estadoJuego.enEjecucion = true;
    estadoJuego.bloqueoEntrada = 0.5;
    if (gameplayHints) gameplayHints.classList.remove('visible');
}

export function configurarTemaFondo(tema) {
    const t = FONDOS_TEMAS[tema] || FONDOS_TEMAS['default'];
    if (t.back) { bgImg = t.back; bgListo = true; bgAncho = t.back.width; bgAlto = t.back.height; }
    if (t.front) { fgImg = t.front; fgListo = true; fgAncho = t.front.width; fgAlto = t.front.height; }
    if (estadoJuego) dibujarFondoParallax();
}

function mostrarVistaMenuPrincipal(desdePausa) {
    _mostrarVistaMenuPrincipal(desdePausa, {
        S, overlay,
        uiElements: {
            mainMenu, brandLogo, welcomeMessage, promptEl, titleEl,
            captainImage, finalStats, startBtn, restartBtn,
            levelTransition, mainMenuContent, levelSelectContent
        },
        menuFlyBy, animales, sharkListo, whaleListo, generarAnimal,
        setModoSuperposicion: (m) => { modoSuperposicion = m; }
    });
}

function poblarSelectorDeNiveles() {
    _poblarSelectorDeNiveles(levelSelectorContainer, Levels.CONFIG_NIVELES, nivelMaximoAlcanzado, iniciarJuego, getRecordsNivel());
}

function actualizarSeleccionNivelVisual() {
    _actualizarSeleccionNivelVisual(levelSelectorContainer, estadoJuego ? estadoJuego.nivelSeleccionadoIndex : 0);
}

function abrirMenuPrincipal() {
    if (estadoJuego && estadoJuego.enEjecucion) {
        estadoJuego.enEjecucion = false;
        mostrarVistaMenuPrincipal(true);
        if (gameplayHints) gameplayHints.classList.remove('visible');
    }
}

function puedeUsarPantallaCompleta() {
    return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled || document.msFullscreenEnabled);
}

function alternarPantallaCompleta() {
    if (!puedeUsarPantallaCompleta()) {
        document.body.classList.toggle('immersive');
        return;
    }
    const el = document.documentElement;
    try {
        if (!document.fullscreenElement && !document.webkitFullscreenElement && !document.msFullscreenElement) {
            if (el.requestFullscreen) return el.requestFullscreen();
            if (el.webkitRequestFullscreen) return el.webkitRequestFullscreen();
        } else {
            if (document.exitFullscreen) return document.exitFullscreen();
            if (document.webkitExitFullscreen) return document.webkitExitFullscreen();
        }
    } catch (err) {
        console.warn('Pantalla completa no disponible', err);
    }
}

function autoSize() {
    const MAX_LOGICAL_WIDTH = 1920;
    const scale = innerWidth > MAX_LOGICAL_WIDTH ? MAX_LOGICAL_WIDTH / innerWidth : 1;
    const v = { w: Math.round(innerWidth * scale), h: Math.round(innerHeight * scale) };
    [bgCanvas, cvs, sonarCanvas, hudCanvas].forEach(c => {
        if (c) { c.width = v.w; c.height = v.h; }
    });
    if (fxCanvas) {
        fxCanvas.width = Math.max(1, Math.round(v.w * 0.5));
        fxCanvas.height = Math.max(1, Math.round(v.h * 0.5));
    }
    W = v.w;
    H = v.h;
    calcularCarriles();
    if (!estadoJuego || !estadoJuego.enEjecucion) renderizar();
}

let ultimo = 0;
let _prevBodyPlaying = false;
export function gameLoop(t) {
    const isPlayingNow = !!(estadoJuego && estadoJuego.enEjecucion);
    if (isPlayingNow !== _prevBodyPlaying) {
        _prevBodyPlaying = isPlayingNow;
        if (typeof document !== 'undefined' && document.body && document.body.classList) {
            document.body.classList.toggle('playing-active', isPlayingNow);
        }
        if (!isPlayingNow) resetControlesTactiles();
    }
    const rafDeltaMs = ultimo > 0 ? (t - ultimo) : 16.67;
    const perfStart = perfTelemetry.enabled && typeof performance !== 'undefined' ? performance.now() : 0;
    const dt = Math.min(0.033, (t - ultimo) / 1000 || 0);
    ultimo = t;
    actualizarGamepad();

    let dtAjustado = dt;
    if (estadoJuego) {
        estadoJuego.tiempoTranscurrido += dt;
        if (estadoJuego.slowMoTimer > 0) {
            estadoJuego.slowMoTimer -= dt;
            if (estadoJuego.slowMoTimer <= 0) estadoJuego.velocidadJuego = 1.0;
        }
        dtAjustado = dt * estadoJuego.velocidadJuego;
    }

    try {
        actualizarParticulas(dtAjustado);
        actualizarCasquillos(dtAjustado);

        spatialGrid.clear();
        for (const a of animales) spatialGrid.insert(a);
        if (estadoJuego && estadoJuego.jefe) spatialGrid.insert(estadoJuego.jefe);

        Weapons.updateWeapons({
            dtAjustado, estadoJuego, jugador, animales, escombros, W, H, S, Levels,
            generarExplosion: generarExplosionConSacudida, generarTrozoBallena, generarGotasSangre, generarParticula,
            particulasBurbujas, particulasExplosion, puntosPorRescate, teclas,
            generarCasquillo, triggerVibration: S.triggerVibration, spatialGrid
        });

        if (estadoJuego && estadoJuego.enEjecucion) {
            actualizar(dtAjustado);
        } else if (estadoJuego && estadoJuego.faseJuego === 'death_animation') {
            _actualizarAnimacionMuerte(dtAjustado, dt, {
                estadoJuego, animales, H, mostrarPantallaGameOver,
                actualizarParticulas, actualizarPolvoMarino
            });
        } else {
            actualizarCriaturasMenu(dtAjustado, {
                estadoJuego, animales, H, modoSuperposicion,
                iniciando: __iniciando, generarAnimal
            });
            actualizarAnimacionMenu(dtAjustado, { menuFlyBy, estadoJuego, animales, W, H });
        }

        actualizarLiveHUD();
        actualizarPolvoMarino(dtAjustado);
        renderizar(dtAjustado);

        if (creditosState.animarSubmarino) {
            _renderizarSubmarinoBailarin(t, infoAnimCanvas, infoAnimCtx);
        }
    } catch (e) {
        console.error("Error en el bucle principal del juego:", e);
    }

    if (perfTelemetry.enabled && typeof performance !== 'undefined') {
        const workMs = performance.now() - perfStart;
        perfTelemetry.frames++;
        perfTelemetry.accumRafMs += rafDeltaMs;
        perfTelemetry.accumWorkMs += workMs;
        if (workMs > perfTelemetry.maxWorkMs) perfTelemetry.maxWorkMs = workMs;
        if (rafDeltaMs > 24 || workMs > 16.7) perfTelemetry.spikes++;

        if (t - perfTelemetry.lastUiTime >= 250 && perfMonitorEl) {
            const avgRaf = perfTelemetry.accumRafMs / perfTelemetry.frames;
            const avgWork = perfTelemetry.accumWorkMs / perfTelemetry.frames;
            const fps = avgRaf > 0 ? Math.round(1000 / avgRaf) : 60;
            perfMonitorEl.textContent = `FPS: ${fps} | CPU: ${avgWork.toFixed(1)}ms (Max: ${perfTelemetry.maxWorkMs.toFixed(1)}ms) | Picos: ${perfTelemetry.spikes}`;
            perfTelemetry.frames = 0;
            perfTelemetry.accumRafMs = 0;
            perfTelemetry.accumWorkMs = 0;
            perfTelemetry.maxWorkMs = 0;
            perfTelemetry.lastUiTime = t;
        }
    }

    requestAnimationFrame(gameLoop);
}

export function init() {
    menuFlyBy = crearMenuFlyBy(H);

    setInputContextGetter(() => ({
        W, H, estadoJuego, jugador, Levels,
        iniciarJuego, abrirMenuPrincipal, lanzarTorpedo, disparar,
        autoSize, actualizarIconos: () => _actualizarIconos(muteBtn, S),
        alternarPantallaCompleta, alternarControlesTactiles, alternarMonitorRendimiento, mostrarVistaMenuPrincipal,
        poblarSelectorDeNiveles, actualizarSeleccionNivelVisual,
        modoSuperposicion,
        elementosUI: {
            controllerDisconnectOverlay, controllerConnectPrompt, gameplayHints,
            helpBtn, startBtn, restartBtn, levelSelectBtn, backToMainBtn,
            pauseBtn, muteBtn, touchBtn, infoBtn, infoOverlay, cheatBtn, githubBtn,
            fsBtn, shareBtn, logoHUD, resumeWithKeyboardButton,
            useGamepadButton, stayOnKeyboardButton, closeInfo, overlay,
            mainMenuContent, levelSelectContent, levelSelectorContainer
        },
        creditosState
    }));

    inicializarEventosInput();
    aplicarEstadoControlesTactiles();
    autoSize();
    S.init();
    inicializarCanvasOffscreen();
    warmupRenderer(ctx);
    warmupWorldRenderer();
    warmupSonar();
    Weapons.warmupWeaponRenderer(ctx);
    _actualizarIconos(muteBtn, S);
    reiniciar();
    mostrarVistaMenuPrincipal(false);

    cargarImagen('js/svg/propeller.svg', (img) => {
        if (!img) return;
        propellerImg = img;
        propellerReady = true;
        if (typeof img.decode === 'function') img.decode().catch(() => { });
        if (ctx && typeof ctx.drawImage === 'function') {
            ctx.save();
            ctx.globalAlpha = 0.001;
            ctx.drawImage(img, -10, -10, 1, 1);
            ctx.restore();
        }
    });

    Weapons.loadWeaponAssets(cargarImagen, ctx);
}

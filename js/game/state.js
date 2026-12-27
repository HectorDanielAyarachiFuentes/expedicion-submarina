'use strict';

/**
 * Fábricas de estado inicial del juego, jugador, menú animado y estado compartido de créditos.
 */

export const CREDITOS_IMAGENES = [
    'img/imgcreditos/dulce.jpg',
    'img/imgcreditos/dulce1.jpg',
    'img/imgcreditos/dulce2.jpg',
    'img/imgcreditos/dulce3.jpg',
    'img/imgcreditos/dulce4.jpg'
];

export const creditosState = {
    a_creditos_imagenes: CREDITOS_IMAGENES,
    a_creditos_intervalo: null,
    a_creditos_imagen_actual: 0,
    estabaCorriendoAntesCreditos: false,
    animarSubmarino: false
};

export function crearMenuFlyBy(H) {
    return {
        active: false,
        x: -200,
        y: H / 2,
        vx: 0,
        cooldown: 5.0,
        rotation: 0,
        chasingSharks: [],
        fireCooldown: 0
    };
}

export function crearJugadorInicial(W, H) {
    return {
        x: W * 0.18,
        y: H / 2,
        r: 26,
        garra: null,
        vy: 0,
        inclinacion: 0,
        frame: 0,
        timerFrame: 0,
        direccion: 1
    };
}

export function crearEstadoInicialJuego(nivelDeInicio = 1, armaPrevia = 'garra') {
    return {
        faseJuego: 'menu',
        enEjecucion: false,
        rescatados: 0,
        puntuacion: 0,
        profundidad_m: 0,
        vidas: 30,
        animVida: 0,
        velocidad: 260,
        tiempoTranscurrido: 0,
        bloqueoEntrada: 0.2,
        faseLuz: 'off',
        luzVisible: false,
        timerLuz: 0,
        cambiosLuz: 0,
        enfriamientoTorpedo: 0,
        nivel: nivelDeInicio,
        valorObjetivoNivel: 0,
        armaCambiandoTimer: 0,
        jefe: null,
        chunkGenerationCooldown: 0,
        bloodGenerationCooldown: 0,
        proyectilesTinta: [],
        armaActual: armaPrevia || 'garra',
        enfriamientoArma: 0,
        asesinatos: 0,
        teclasActivas: {},
        gatlingState: {
            isSpinning: false,
            isFiring: false,
            spinTimer: 0,
            fireTimer: 0,
            bulletTimer: 0,
            isDeployed: false,
            isDeploying: false,
            isRetracting: false,
            deployProgress: 0
        },
        boostActivo: false,
        boostEnergia: 100,
        boostMaxEnergia: 100,
        boostEnfriamiento: 0,
        unlimitedBoost: false,
        velocidad_actual: 0,
        velocidad_mostrada_kmh: 0,
        distanciaRecorrida: 0,
        laserEnergia: 100,
        laserMaxEnergia: 100,
        laserActivo: false,
        velocidadJuego: 1.0,
        slowMoTimer: 0,
        levelFlags: {},
        shieldActivo: false,
        shieldEnergia: 100,
        shieldMaxEnergia: 100,
        shieldEnfriamiento: 0,
        shieldHitTimer: 0,
        damageFlash: 0,
        screenShake: 0,
        cameraZoom: 1.0,
        cameraX: 0,
        cameraY: 0,
        prevCameraX: 0,
        sonarPingTimer: 0,
        sonarActivo: true,
        sonarToggleCooldown: 0,
        hudShakeX: 0,
        juegoPausadoPorConexionMando: false,
        juegoPausadoPorDesconexion: false,
        hudShakeY: 0,
        hudShakeIntensity: 0,
        nivelSeleccionadoIndex: 0,
        sonarUpdateTimer: 0,
        sonarPings: [],
        gamepadStickX: 0,
        _prevPuntuacion: -1,
        _prevProfundidad: -1,
        _prevDistancia: -1,
        _prevVelocidad: -1,
        _prevVidas: -1,
        _prevArma: '',
        _prevTorpedo: '',
        _prevAsesinatos: -1,
        _prevBoostPercent: -1,
        _prevLaserPercent: -1,
        _prevShieldPercent: -1,
        _prevJefeHp: -1,
        _prevMisionTexto: '',
        _prevMisionProgreso: ''
    };
}

'use strict';

// =================================================================================
//  SISTEMA DE CONTROLES: TECLADO, TÁCTIL Y GAMEPAD (MÓDULO DESACOPLADO)
// =================================================================================

import { S } from './audio.js';
import { inicializarEventosUI } from './uiEvents.js';

export let teclas = {};
export let gamepadConectado = false;
export let prevGamepadButtons = [];

let arrastreId = -1;
let arrastreActivo = false;
let arrastreY = 0;

let getContext = () => ({
    W: window.innerWidth,
    H: window.innerHeight,
    estadoJuego: null,
    jugador: null,
    Levels: null,
    iniciarJuego: () => {},
    abrirMenuPrincipal: () => {},
    lanzarTorpedo: () => {},
    disparar: () => {},
    autoSize: () => {},
    actualizarIconos: () => {},
    alternarPantallaCompleta: () => {},
    mostrarVistaMenuPrincipal: () => {},
    poblarSelectorDeNiveles: () => {},
    actualizarSeleccionNivelVisual: () => {},
    elementosUI: {},
    creditosState: {}
});

export function setInputContextGetter(fn) {
    if (typeof fn === 'function') getContext = fn;
}

export function setGamepadConectado(val) {
    gamepadConectado = !!val;
}

export function setPrevGamepadButtons(btns) {
    prevGamepadButtons = btns;
}

export function getArrastreState() {
    return { arrastreId, arrastreActivo, arrastreY };
}

export function estaSobreUI(x, y) {
    const { elementosUI } = getContext();
    const {
        muteBtn, helpBtn, infoBtn, fsBtn, shareBtn, githubBtn,
        overlay, infoOverlay, levelSelectBtn, backToMainBtn
    } = elementosUI || {};

    const elementos = [muteBtn, helpBtn, infoBtn, fsBtn, shareBtn, githubBtn, overlay, infoOverlay, levelSelectBtn, backToMainBtn];
    for (const el of elementos) {
        if (!el) continue;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const r = el.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
    }
    return false;
}

/**
 * Lee el estado del gamepad conectado y traduce sus entradas a acciones del juego.
 */
export function actualizarGamepad() {
    if (!gamepadConectado) return;
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = gamepads[0];
    if (!gp) return;

    const { overlay, estadoJuego, helpBtn } = getContext();

    if (overlay && overlay.style.display !== 'none') {
        actualizarGamepadMenu(gp);
    } else if (estadoJuego && estadoJuego.enEjecucion) {
        actualizarGamepadJuego(gp);
    }

    const isNewPress = (index) => gp.buttons[index] && gp.buttons[index].pressed && !prevGamepadButtons[index];
    if (isNewPress(9)) abrirMenuPausaDesdeMando();
    if (isNewPress(8) && helpBtn) helpBtn.click();

    prevGamepadButtons = gp.buttons.map(b => b.pressed);
}

export function actualizarGamepadMenu(gp) {
    const isNewPress = (index) => gp.buttons[index] && gp.buttons[index].pressed && !prevGamepadButtons[index];
    const {
        mainMenuContent,
        levelSelectContent,
        levelSelectorContainer,
        startBtn,
        restartBtn,
        levelSelectBtn,
        backToMainBtn,
        estadoJuego,
        actualizarSeleccionNivelVisual
    } = getContext();

    if (mainMenuContent && mainMenuContent.style.display !== 'none') {
        if (isNewPress(7)) {
            if (startBtn && startBtn.style.display !== 'none') startBtn.click();
            else if (restartBtn && restartBtn.style.display !== 'none') restartBtn.click();
        }
        if (isNewPress(6) && levelSelectBtn && levelSelectBtn.style.display !== 'none') {
            levelSelectBtn.click();
        }
    } else if (levelSelectContent && levelSelectContent.style.display !== 'none') {
        const botonesNivel = levelSelectorContainer ? levelSelectorContainer.querySelectorAll('.levelbtn:not(:disabled)') : [];
        const axisX = gp.axes[0] || 0;
        const STICK_DEAD_ZONE = 0.6;
        const stickX = (estadoJuego && estadoJuego.gamepadStickX !== undefined) ? estadoJuego.gamepadStickX : 0;
        const movedLeft = isNewPress(14) || (axisX < -STICK_DEAD_ZONE && stickX >= -STICK_DEAD_ZONE);
        const movedRight = isNewPress(15) || (axisX > STICK_DEAD_ZONE && stickX <= STICK_DEAD_ZONE);

        if (movedLeft && botonesNivel.length > 0 && estadoJuego) {
            estadoJuego.nivelSeleccionadoIndex = (estadoJuego.nivelSeleccionadoIndex - 1 + botonesNivel.length) % botonesNivel.length;
            if (typeof actualizarSeleccionNivelVisual === 'function') actualizarSeleccionNivelVisual();
        }
        if (movedRight && botonesNivel.length > 0 && estadoJuego) {
            estadoJuego.nivelSeleccionadoIndex = (estadoJuego.nivelSeleccionadoIndex + 1) % botonesNivel.length;
            if (typeof actualizarSeleccionNivelVisual === 'function') actualizarSeleccionNivelVisual();
        }
        if (isNewPress(0) && estadoJuego && botonesNivel[estadoJuego.nivelSeleccionadoIndex]) {
            botonesNivel[estadoJuego.nivelSeleccionadoIndex].click();
        }
        if (isNewPress(1) && backToMainBtn) {
            backToMainBtn.click();
        }
        if (estadoJuego) {
            estadoJuego.gamepadStickX = axisX;
        }
    }
}

export function actualizarGamepadJuego(gp) {
    const DEAD_ZONE = 0.25;
    let axisX = gp.axes[0] || 0;
    let axisY = gp.axes[1] || 0;

    if (Math.abs(axisX) < DEAD_ZONE && Math.abs(axisY) < DEAD_ZONE) {
        if (gp.buttons[12] && gp.buttons[12].pressed) axisY = -1;
        else if (gp.buttons[13] && gp.buttons[13].pressed) axisY = 1;
        if (gp.buttons[14] && gp.buttons[14].pressed) axisX = -1;
        else if (gp.buttons[15] && gp.buttons[15].pressed) axisX = 1;
    }

    teclas['ArrowUp'] = axisY < -DEAD_ZONE;
    teclas['ArrowDown'] = axisY > DEAD_ZONE;
    teclas['ArrowLeft'] = axisX < -DEAD_ZONE;
    teclas['ArrowRight'] = axisX > DEAD_ZONE;

    teclas[' '] = !!(gp.buttons[0] && gp.buttons[0].pressed);
    teclas['b'] = !!(gp.buttons[1] && gp.buttons[1].pressed);
    teclas['v'] = !!(gp.buttons[3] && gp.buttons[3].pressed);

    const isNewPress = (index) => gp.buttons[index] && gp.buttons[index].pressed && !prevGamepadButtons[index];
    if (isNewPress(2)) teclas['x'] = true;
    if (isNewPress(5)) teclas['c'] = true;
}

export function abrirMenuPausaDesdeMando() {
    const { estadoJuego, abrirMenuPrincipal, startBtn, restartBtn, modoSuperposicion } = getContext();
    if (estadoJuego && estadoJuego.enEjecucion) {
        abrirMenuPrincipal();
    } else if (estadoJuego && estadoJuego.faseJuego === 'pause') {
        if (startBtn) startBtn.click();
    } else if (modoSuperposicion === 'menu' || modoSuperposicion === 'gameover') {
        if (startBtn && startBtn.style.display !== 'none') startBtn.click();
        else if (restartBtn && restartBtn.style.display !== 'none') restartBtn.click();
    }
}

/**
 * Inicializa los controladores de teclado, puntero/táctil, mando y UI.
 */
export function inicializarEventosInput() {
    const { autoSize, elementosUI } = getContext();
    const { controllerDisconnectOverlay, gameplayHints, helpBtn } = elementosUI || {};

    window.addEventListener('gamepadconnected', (e) => {
        console.log(`¡Mando conectado! ID: ${e.gamepad.id}`);
        gamepadConectado = true;
        prevGamepadButtons = e.gamepad.buttons.map(() => false);

        const current = getContext();
        if (current.estadoJuego && current.estadoJuego.juegoPausadoPorDesconexion) {
            current.estadoJuego.enEjecucion = true;
            current.estadoJuego.juegoPausadoPorDesconexion = false;
            S.bucle('music');
            if (controllerDisconnectOverlay) controllerDisconnectOverlay.style.display = 'none';
        } else if (helpBtn && gameplayHints && !gameplayHints.classList.contains('visible')) {
            helpBtn.click();
        }
    });

    window.addEventListener('gamepaddisconnected', (e) => {
        console.log(`Mando desconectado. ID: ${e.gamepad.id}`);
        gamepadConectado = false;

        const current = getContext();
        if (current.estadoJuego && current.estadoJuego.enEjecucion) {
            current.estadoJuego.enEjecucion = false;
            current.estadoJuego.juegoPausadoPorDesconexion = true;
            S.pausar('music');
            S.detener('boost');
            S.detener('laser_beam');
            S.detener('gatling_fire');
            if (controllerDisconnectOverlay) controllerDisconnectOverlay.style.display = 'grid';
        }
    });

    window.addEventListener('keydown', function (e) {
        teclas[e.key] = true;
        if (e.code === 'Space') e.preventDefault();
        if (e.key === 'F9') {
            e.preventDefault();
            const current = getContext();
            if (typeof current.alternarMonitorRendimiento === 'function') current.alternarMonitorRendimiento();
            return;
        }
        if (e.key === 'Escape') {
            e.preventDefault();
            const current = getContext();
            if (typeof current.abrirMenuPrincipal === 'function') current.abrirMenuPrincipal();
        }
    });

    window.addEventListener('keyup', function (e) {
        teclas[e.key] = false;
        const current = getContext();
        if (e.key === '0' && current.jugador && current.estadoJuego && current.estadoJuego.enEjecucion) {
            current.jugador.direccion *= -1;
        }
        if (e.key === 'Escape' && gameplayHints && gameplayHints.classList.contains('visible')) {
            gameplayHints.classList.remove('visible');
        }
    });

    window.addEventListener('blur', () => { teclas = {}; });

    window.addEventListener('pointerdown', (e) => {
        S.init();
        if (estaSobreUI(e.clientX, e.clientY)) return;
        const current = getContext();
        if (current.estadoJuego && current.estadoJuego.nivel === 5) {
            current.lanzarTorpedo();
            return;
        }
        const tapX = e.clientX;
        const screenW = current.W || window.innerWidth;
        if (tapX < screenW * 0.4) {
            arrastreId = e.pointerId;
            arrastreActivo = true;
            arrastreY = e.clientY;
            e.preventDefault();
        } else if (tapX > screenW * 0.6) {
            if (!current.estadoJuego || !current.estadoJuego.enEjecucion) return;
            if (current.estadoJuego.bloqueoEntrada === 0) {
                teclas[' '] = true;
                if (current.estadoJuego.armaActual === 'gatling') {
                    current.disparar({
                        estadoJuego: current.estadoJuego,
                        jugador: current.jugador,
                        S,
                        Levels: current.Levels
                    });
                }
            }
        } else {
            current.lanzarTorpedo();
        }
    }, { passive: false });

    window.addEventListener('pointermove', (e) => {
        const current = getContext();
        if (current.estadoJuego && current.estadoJuego.nivel === 5) return;
        if (!arrastreActivo || e.pointerId !== arrastreId) return;
        arrastreY = e.clientY;
        e.preventDefault();
    }, { passive: false });

    window.addEventListener('pointerup', (e) => {
        const current = getContext();
        if (current.estadoJuego && current.estadoJuego.nivel === 5) return;
        if (e.pointerId === arrastreId) {
            arrastreActivo = false;
            arrastreId = -1;
        }
        teclas[' '] = false;
    }, { passive: false });

    window.addEventListener('resize', autoSize);

    inicializarEventosUI(
        () => ({ ...getContext(), gamepadConectado }),
        { setGamepadConectado, setPrevGamepadButtons }
    );
}

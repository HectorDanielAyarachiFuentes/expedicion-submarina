'use strict';

// =================================================================================
//  SISTEMA DE CONTROLES: TECLADO, TÁCTIL Y GAMEPAD (MÓDULO DESACOPLADO)
// =================================================================================

import { S } from './audio.js';
import { inicializarEventosUI } from './uiEvents.js';

export let teclas = {};
export let gamepadConectado = false;
export let prevGamepadButtons = [];

// Estado Zero-GC del joystick analógico virtual (móvil / tablet)
export const touchInputState = { active: false, pointerId: -1, x: 0, y: 0 };

const CLAVE_TOUCH_UI = 'expedicion_touch_ui_v1';
let _touchUiEnabled = false;
try {
    const savedTouch = typeof localStorage !== 'undefined' ? localStorage.getItem(CLAVE_TOUCH_UI) : null;
    if (savedTouch === '1' || savedTouch === '0') {
        _touchUiEnabled = savedTouch === '1';
    } else if (typeof window !== 'undefined') {
        _touchUiEnabled = ('ontouchstart' in window) ||
            (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
            (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
    }
} catch (e) { }

let arrastreId = -1;
let arrastreActivo = false;
let arrastreY = 0;

const TOUCH_BTN_IDS = ['mbtn-fire', 'mbtn-torpedo', 'mbtn-weapon', 'mbtn-boost', 'mbtn-shield', 'mbtn-sonar', 'mbtn-flip'];

export function aplicarEstadoControlesTactiles() {
    if (typeof document === 'undefined') return;
    if (document.body && document.body.classList) {
        document.body.classList.toggle('touch-ui-on', _touchUiEnabled);
    }
    const { elementosUI } = getContext();
    const touchBtn = elementosUI && elementosUI.touchBtn ? elementosUI.touchBtn : document.getElementById('touchBtn');
    if (touchBtn && touchBtn.classList) {
        touchBtn.classList.toggle('touch-active', _touchUiEnabled);
    }
    if (!_touchUiEnabled) resetControlesTactiles();
}

export function alternarControlesTactiles() {
    _touchUiEnabled = !_touchUiEnabled;
    try {
        if (typeof localStorage !== 'undefined') localStorage.setItem(CLAVE_TOUCH_UI, _touchUiEnabled ? '1' : '0');
    } catch (e) { }
    aplicarEstadoControlesTactiles();
    return _touchUiEnabled;
}

export function resetControlesTactiles() {
    touchInputState.active = false;
    touchInputState.pointerId = -1;
    touchInputState.x = 0;
    touchInputState.y = 0;
    arrastreActivo = false;
    arrastreId = -1;
    teclas[' '] = false;
    teclas['b'] = false;
    teclas['v'] = false;

    if (typeof document === 'undefined') return;
    const base = document.getElementById('mobile-joystick-base');
    const knob = document.getElementById('mobile-joystick-knob');
    if (base && base.classList) base.classList.remove('active');
    if (knob && knob.style) knob.style.transform = 'translate3d(0px, 0px, 0)';
    for (let i = 0; i < TOUCH_BTN_IDS.length; i++) {
        const el = document.getElementById(TOUCH_BTN_IDS[i]);
        if (el && el.classList) el.classList.remove('pressed');
    }
}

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
        muteBtn, helpBtn, infoBtn, fsBtn, shareBtn, githubBtn, touchBtn,
        overlay, infoOverlay, levelSelectBtn, backToMainBtn
    } = elementosUI || {};

    const joyBase = typeof document !== 'undefined' ? document.getElementById('mobile-joystick-base') : null;
    const actionZone = typeof document !== 'undefined' ? document.getElementById('mobile-actions-zone') : null;
    const elementos = [
        muteBtn, helpBtn, infoBtn, fsBtn, shareBtn, githubBtn, touchBtn,
        overlay, infoOverlay, levelSelectBtn, backToMainBtn, joyBase, actionZone
    ];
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

    window.addEventListener('blur', () => {
        teclas = {};
        resetControlesTactiles();
    });
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                teclas = {};
                resetControlesTactiles();
            }
        });
    }

    // Joystick analógico virtual + botonera multitáctil móvil/tablet
    const joyBase = typeof document !== 'undefined' ? document.getElementById('mobile-joystick-base') : null;
    const joyKnob = typeof document !== 'undefined' ? document.getElementById('mobile-joystick-knob') : null;
    if (joyBase && typeof joyBase.addEventListener === 'function') {
        const updateJoystick = (clientX, clientY) => {
            const rect = joyBase.getBoundingClientRect();
            const cx = rect.left + rect.width * 0.5;
            const cy = rect.top + rect.height * 0.5;
            const maxDist = Math.max(24, rect.width * 0.36);
            const dx = clientX - cx;
            const dy = clientY - cy;
            const dist = Math.hypot(dx, dy);
            const clampedDist = dist > maxDist ? maxDist : dist;
            const angle = Math.atan2(dy, dx);
            const kx = Math.cos(angle) * clampedDist;
            const ky = Math.sin(angle) * clampedDist;
            if (joyKnob && joyKnob.style) {
                joyKnob.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0)`;
            }
            const norm = dist > maxDist * 0.14 ? Math.min(1, dist / maxDist) : 0;
            touchInputState.active = norm > 0;
            touchInputState.x = norm > 0 ? Math.cos(angle) * norm : 0;
            touchInputState.y = norm > 0 ? Math.sin(angle) * norm : 0;
        };

        const releaseJoystick = (pointerId) => {
            if (touchInputState.pointerId !== pointerId) return;
            touchInputState.active = false;
            touchInputState.pointerId = -1;
            touchInputState.x = 0;
            touchInputState.y = 0;
            if (joyBase.classList) joyBase.classList.remove('active');
            if (joyKnob && joyKnob.style) joyKnob.style.transform = 'translate3d(0px, 0px, 0)';
        };

        joyBase.addEventListener('pointerdown', (e) => {
            S.init();
            e.preventDefault();
            e.stopPropagation();
            if (touchInputState.pointerId !== -1) return;
            touchInputState.pointerId = e.pointerId;
            if (joyBase.classList) joyBase.classList.add('active');
            try { if (typeof joyBase.setPointerCapture === 'function') joyBase.setPointerCapture(e.pointerId); } catch (_) { }
            updateJoystick(e.clientX, e.clientY);
        }, { passive: false });

        joyBase.addEventListener('pointermove', (e) => {
            if (touchInputState.pointerId !== e.pointerId) return;
            e.preventDefault();
            updateJoystick(e.clientX, e.clientY);
        }, { passive: false });

        joyBase.addEventListener('pointerup', (e) => releaseJoystick(e.pointerId));
        joyBase.addEventListener('pointercancel', (e) => releaseJoystick(e.pointerId));
    }

    const bindHoldBtn = (id, keyName, onPress) => {
        const el = typeof document !== 'undefined' ? document.getElementById(id) : null;
        if (!el || typeof el.addEventListener !== 'function') return;
        let heldPtr = -1;
        el.addEventListener('pointerdown', (e) => {
            S.init();
            e.preventDefault();
            e.stopPropagation();
            heldPtr = e.pointerId;
            if (el.classList) el.classList.add('pressed');
            try { if (typeof el.setPointerCapture === 'function') el.setPointerCapture(e.pointerId); } catch (_) { }
            if (keyName) teclas[keyName] = true;
            if (typeof onPress === 'function') onPress(getContext());
        }, { passive: false });
        const release = (e) => {
            if (heldPtr !== e.pointerId) return;
            heldPtr = -1;
            if (el.classList) el.classList.remove('pressed');
            if (keyName) teclas[keyName] = false;
        };
        el.addEventListener('pointerup', release);
        el.addEventListener('pointercancel', release);
    };

    const bindTapBtn = (id, onTap) => {
        const el = typeof document !== 'undefined' ? document.getElementById(id) : null;
        if (!el || typeof el.addEventListener !== 'function') return;
        el.addEventListener('pointerdown', (e) => {
            S.init();
            e.preventDefault();
            e.stopPropagation();
            if (el.classList) el.classList.add('pressed');
            if (typeof onTap === 'function') onTap(getContext());
        }, { passive: false });
        const release = () => { if (el.classList) el.classList.remove('pressed'); };
        el.addEventListener('pointerup', release);
        el.addEventListener('pointercancel', release);
    };

    bindHoldBtn('mbtn-fire', ' ', (cur) => {
        if (cur.estadoJuego && cur.estadoJuego.enEjecucion && cur.estadoJuego.armaActual === 'gatling' && cur.estadoJuego.bloqueoEntrada === 0) {
            cur.disparar();
        }
    });
    bindHoldBtn('mbtn-boost', 'b');
    bindHoldBtn('mbtn-shield', 'v');
    bindTapBtn('mbtn-torpedo', (cur) => {
        if (cur.estadoJuego && cur.estadoJuego.enEjecucion && cur.estadoJuego.bloqueoEntrada === 0) cur.lanzarTorpedo();
    });
    bindTapBtn('mbtn-weapon', (cur) => {
        if (cur.estadoJuego && cur.estadoJuego.enEjecucion) teclas['c'] = true;
    });
    bindTapBtn('mbtn-sonar', (cur) => {
        if (cur.estadoJuego && cur.estadoJuego.enEjecucion) teclas['m'] = true;
    });
    bindTapBtn('mbtn-flip', (cur) => {
        if (cur.jugador && cur.estadoJuego && cur.estadoJuego.enEjecucion) cur.jugador.direccion *= -1;
    });

    window.addEventListener('pointerdown', (e) => {
        S.init();
        if (_touchUiEnabled) return;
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

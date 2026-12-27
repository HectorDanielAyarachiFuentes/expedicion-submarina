'use strict';

/**
 * Manejadores de eventos de interfaz DOM (menús, selector de niveles, HUD, créditos y modales de mando).
 */

import { S } from './audio.js';
import { CLAVE_NIVEL_MAX } from './storage.js';
import {
    sharkListo, sharkImg, SHARK_SPRITE_DATA,
    orcaListo, orcaImg, ORCA_SPRITE_DATA,
    whaleListo, whaleImg, WHALE_SPRITE_DATA,
    mierdeiListo, mierdeiImg, MIERDEI_SPRITE_DATA,
    criaturasListas, criaturasImg, cFrameAncho, cFrameAlto
} from './assets.js';

function dibujarMiniaturaBestiario(thumb) {
    const tCtx = thumb && typeof thumb.getContext === 'function' ? thumb.getContext('2d') : null;
    if (!tCtx) return;
    const w = thumb.width || 96;
    const h = thumb.height || 64;
    tCtx.clearRect(0, 0, w, h);
    tCtx.imageSmoothingEnabled = false;

    const tipo = thumb.dataset ? thumb.dataset.bestiary : '';
    let img = null, rect = null;
    if (tipo === 'shark' && sharkListo && SHARK_SPRITE_DATA) {
        img = sharkImg; rect = SHARK_SPRITE_DATA.frames[0].rect;
    } else if (tipo === 'orca' && orcaListo && ORCA_SPRITE_DATA) {
        img = orcaImg; rect = ORCA_SPRITE_DATA.frames[0].rect;
    } else if (tipo === 'whale' && whaleListo && WHALE_SPRITE_DATA) {
        img = whaleImg; rect = WHALE_SPRITE_DATA.frames[0].rect;
    } else if (tipo === 'mierdei' && mierdeiListo && MIERDEI_SPRITE_DATA) {
        img = mierdeiImg; rect = MIERDEI_SPRITE_DATA.frames[0].rect;
    } else if (tipo === 'fish' && criaturasListas && criaturasImg && cFrameAncho > 0) {
        const size = Math.min(w, h) * 0.8;
        tCtx.drawImage(criaturasImg, 0, 0, cFrameAncho, cFrameAlto, (w - size) / 2, (h - size) / 2, size, size);
        return;
    } else if (tipo === 'kraken') {
        tCtx.save();
        tCtx.translate(w / 2, h / 2 - 2);
        tCtx.fillStyle = '#6c18b8';
        tCtx.strokeStyle = '#18062a';
        tCtx.lineWidth = 2;
        tCtx.beginPath();
        tCtx.arc(0, 0, 15, Math.PI, 0);
        tCtx.lineTo(14, 14);
        tCtx.lineTo(6, 8);
        tCtx.lineTo(0, 16);
        tCtx.lineTo(-6, 8);
        tCtx.lineTo(-14, 14);
        tCtx.closePath();
        tCtx.fill();
        tCtx.stroke();
        tCtx.fillStyle = '#ffdd55';
        tCtx.fillRect(-7, -3, 4, 4);
        tCtx.fillRect(3, -3, 4, 4);
        tCtx.restore();
        return;
    }

    if (img && rect && rect.w > 0 && rect.h > 0) {
        const esc = Math.min((w - 10) / rect.w, (h - 10) / rect.h);
        const dw = Math.round(rect.w * esc);
        const dh = Math.round(rect.h * esc);
        tCtx.drawImage(img, rect.x, rect.y, rect.w, rect.h, Math.round((w - dw) / 2), Math.round((h - dh) / 2), dw, dh);
    }
}

function renderizarBestiario() {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
    const thumbs = document.querySelectorAll('.bestiary-thumb');
    thumbs.forEach(dibujarMiniaturaBestiario);
}

export function inicializarEventosUI(getContext, { setGamepadConectado, setPrevGamepadButtons }) {
    const ctxData = getContext();
    const { elementosUI = {}, creditosState } = ctxData;
    const {
        controllerDisconnectOverlay,
        controllerConnectPrompt,
        gameplayHints,
        helpBtn,
        startBtn,
        restartBtn,
        levelSelectBtn,
        backToMainBtn,
        pauseBtn,
        muteBtn,
        touchBtn,
        infoBtn,
        infoOverlay,
        cheatBtn,
        githubBtn,
        fsBtn,
        shareBtn,
        logoHUD,
        resumeWithKeyboardButton,
        useGamepadButton,
        stayOnKeyboardButton,
        closeInfo,
        overlay,
        mainMenuContent,
        levelSelectContent,
        levelSelectorContainer
    } = elementosUI;

    if (startBtn) {
        startBtn.onclick = function (e) {
            e.stopPropagation();
            const current = getContext();
            if (current.modoSuperposicion === 'pause') {
                S.detener('theme_main');
                if (overlay) overlay.style.display = 'none';
                if (current.estadoJuego) {
                    current.estadoJuego.enEjecucion = true;
                    current.estadoJuego.bloqueoEntrada = 0.15;
                    if (gameplayHints) gameplayHints.classList.remove('visible');
                }
                S.bucle('music');
            } else {
                current.iniciarJuego(1);
            }
        };
    }

    if (restartBtn) {
        restartBtn.onclick = () => {
            const current = getContext();
            current.iniciarJuego(current.estadoJuego ? current.estadoJuego.nivel || 1 : 1);
        };
    }

    if (levelSelectBtn) {
        levelSelectBtn.onclick = () => {
            if (mainMenuContent) mainMenuContent.style.display = 'none';
            if (levelSelectContent) levelSelectContent.style.display = 'block';
            const current = getContext();
            if (typeof current.poblarSelectorDeNiveles === 'function') current.poblarSelectorDeNiveles();
            if (levelSelectorContainer) {
                const botonesDisponibles = levelSelectorContainer.querySelectorAll('.levelbtn:not(:disabled)');
                if (current.estadoJuego) {
                    current.estadoJuego.nivelSeleccionadoIndex = botonesDisponibles.length - 1;
                    if (typeof current.actualizarSeleccionNivelVisual === 'function') {
                        current.actualizarSeleccionNivelVisual();
                    }
                }
            }
        };
    }

    if (backToMainBtn) {
        backToMainBtn.onclick = () => {
            if (mainMenuContent) mainMenuContent.style.display = 'block';
            if (levelSelectContent) levelSelectContent.style.display = 'none';
        };
    }

    if (helpBtn) {
        helpBtn.onclick = function () {
            const current = getContext();
            if (gameplayHints) {
                gameplayHints.classList.toggle('gamepad-active', !!current.gamepadConectado);
                gameplayHints.classList.toggle('visible');
            }
        };
    }

    if (pauseBtn) {
        pauseBtn.onclick = function () {
            const current = getContext();
            if (typeof current.abrirMenuPrincipal === 'function') current.abrirMenuPrincipal();
        };
    }

    if (muteBtn) {
        muteBtn.onclick = function () {
            S.alternarSilenciado();
            const current = getContext();
            if (typeof current.actualizarIconos === 'function') current.actualizarIconos();
        };
    }

    if (touchBtn) {
        touchBtn.onclick = function () {
            const current = getContext();
            if (typeof current.alternarControlesTactiles === 'function') {
                current.alternarControlesTactiles();
            }
        };
    }

    if (infoBtn) {
        infoBtn.onclick = () => {
            const current = getContext();
            const credits = current.creditosState || creditosState;
            if (credits) {
                credits.estabaCorriendoAntesCreditos = !!(current.estadoJuego && current.estadoJuego.enEjecucion);
                credits.animarSubmarino = true;
            }
            if (current.estadoJuego) current.estadoJuego.enEjecucion = false;
            S.pausar('music');
            S.reproducir('theme_main');
            if (infoOverlay) infoOverlay.style.display = 'grid';
            if (gameplayHints) gameplayHints.classList.remove('visible');
            renderizarBestiario();

            const creatorPic = document.getElementById('creator-pic');
            if (creatorPic && credits && Array.isArray(credits.a_creditos_imagenes)) {
                creatorPic.style.transition = 'opacity 0.5s ease-in-out';
                credits.a_creditos_imagen_actual = Math.floor(Math.random() * credits.a_creditos_imagenes.length);
                creatorPic.src = credits.a_creditos_imagenes[credits.a_creditos_imagen_actual];
                creatorPic.style.opacity = 1;

                if (credits.a_creditos_intervalo) clearInterval(credits.a_creditos_intervalo);
                credits.a_creditos_intervalo = setInterval(() => {
                    let randomIndex;
                    do {
                        randomIndex = Math.floor(Math.random() * credits.a_creditos_imagenes.length);
                    } while (randomIndex === credits.a_creditos_imagen_actual && credits.a_creditos_imagenes.length > 1);
                    credits.a_creditos_imagen_actual = randomIndex;

                    creatorPic.style.opacity = 0;
                    setTimeout(() => {
                        creatorPic.src = credits.a_creditos_imagenes[credits.a_creditos_imagen_actual];
                        creatorPic.style.opacity = 1;
                    }, 500);
                }, 4000);
            }
        };
    }

    if (cheatBtn) {
        cheatBtn.onclick = () => {
            const current = getContext();
            const cheat = prompt("Introduce un código secreto (o escribe 'nemo' para desbloquear todos los niveles):");
            if (cheat && (cheat.toLowerCase() === 'nemo' || cheat.toLowerCase() === 'desbloquear')) {
                const maxLv = current.Levels ? current.Levels.CONFIG_NIVELES.length : 10;
                try { localStorage.setItem(CLAVE_NIVEL_MAX, String(maxLv)); } catch (e) { }
                alert(`¡Código Mágico Aceptado!\nHas desbloqueado los ${maxLv} niveles escondidos en la región abisal.`);
                if (!current.estadoJuego || !current.estadoJuego.enEjecucion) {
                    if (typeof current.mostrarVistaMenuPrincipal === 'function') current.mostrarVistaMenuPrincipal(false);
                }
            } else if (cheat) {
                alert("Secuencia de comandos no reconocida.");
            }
        };
    }

    if (githubBtn) {
        githubBtn.onclick = () => window.open('https://github.com/HectorDanielAyarachiFuentes', '_blank');
    }

    if (fsBtn) {
        fsBtn.onclick = function () {
            const current = getContext();
            if (typeof current.alternarPantallaCompleta === 'function') current.alternarPantallaCompleta();
        };
    }

    if (shareBtn) {
        shareBtn.onclick = async function () {
            const current = getContext();
            const estabaCorriendo = !!(current.estadoJuego && current.estadoJuego.enEjecucion);
            if (estabaCorriendo) {
                current.estadoJuego.enEjecucion = false;
                S.pausar('music');
            }
            try {
                if (navigator.share) {
                    await navigator.share({
                        title: 'La Expedición',
                        text: '¡He conquistado las profundidades! ¿Puedes tú?',
                        url: location.href
                    });
                }
            } catch (_) { } finally {
                if (estabaCorriendo && (!overlay || overlay.style.display === 'none')) {
                    if (current.estadoJuego) current.estadoJuego.enEjecucion = true;
                    S.bucle('music');
                }
            }
        };
    }

    if (logoHUD) {
        logoHUD.addEventListener('click', () => {
            const current = getContext();
            if (typeof current.abrirMenuPrincipal === 'function') current.abrirMenuPrincipal();
        });
    }

    if (resumeWithKeyboardButton) {
        resumeWithKeyboardButton.onclick = () => {
            const current = getContext();
            if (current.estadoJuego && current.estadoJuego.juegoPausadoPorDesconexion) {
                current.estadoJuego.enEjecucion = true;
                current.estadoJuego.juegoPausadoPorDesconexion = false;
                S.bucle('music');
                if (controllerDisconnectOverlay) controllerDisconnectOverlay.style.display = 'none';
            }
        };
    }

    if (useGamepadButton) {
        useGamepadButton.onclick = () => {
            const current = getContext();
            if (current.estadoJuego && current.estadoJuego.juegoPausadoPorConexionMando) {
                setGamepadConectado(true);
                const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
                if (gamepads[0]) setPrevGamepadButtons(gamepads[0].buttons.map(() => false));
                current.estadoJuego.enEjecucion = true;
                current.estadoJuego.juegoPausadoPorConexionMando = false;
                S.bucle('music');
                if (controllerConnectPrompt) controllerConnectPrompt.style.display = 'none';
            }
        };
    }

    if (stayOnKeyboardButton) {
        stayOnKeyboardButton.onclick = () => {
            const current = getContext();
            if (current.estadoJuego && current.estadoJuego.juegoPausadoPorConexionMando) {
                setGamepadConectado(false);
                current.estadoJuego.enEjecucion = true;
                current.estadoJuego.juegoPausadoPorConexionMando = false;
                S.bucle('music');
                if (controllerConnectPrompt) controllerConnectPrompt.style.display = 'none';
            }
        };
    }

    if (closeInfo) {
        closeInfo.onclick = function () {
            S.detener('theme_main');
            if (infoOverlay) infoOverlay.style.display = 'none';
            const current = getContext();
            const credits = current.creditosState || creditosState;
            if (credits && credits.estabaCorriendoAntesCreditos && (!overlay || overlay.style.display === 'none')) {
                if (current.estadoJuego) current.estadoJuego.enEjecucion = true;
                S.bucle('music');
                if (gameplayHints) gameplayHints.classList.remove('visible');
            }
            if (credits) {
                credits.animarSubmarino = false;
                if (credits.a_creditos_intervalo) {
                    clearInterval(credits.a_creditos_intervalo);
                    credits.a_creditos_intervalo = null;
                }
            }
        };
    }

    if (overlay) {
        overlay.addEventListener('click', function (e) {
            const current = getContext();
            if (
                e.target === overlay &&
                overlay.style.display !== 'none' &&
                (!restartBtn || restartBtn.style.display === 'none') &&
                current.estadoJuego &&
                current.estadoJuego.faseJuego !== 'transition' &&
                levelSelectContent &&
                levelSelectContent.style.display === 'none'
            ) {
                if (current.modoSuperposicion === 'pause') {
                    S.detener('theme_main');
                    overlay.style.display = 'none';
                    if (current.estadoJuego) {
                        current.estadoJuego.enEjecucion = true;
                        current.estadoJuego.bloqueoEntrada = 0.15;
                        if (gameplayHints) gameplayHints.classList.remove('visible');
                    }
                    S.bucle('music');
                } else {
                    current.iniciarJuego(1);
                }
            }
        });
    }

    const infoTabs = document.querySelectorAll('.info-tab-btn');
    const infoPanels = document.querySelectorAll('.info-tab-panel');
    infoTabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            e.stopPropagation();
            infoTabs.forEach(t => t.classList.remove('active'));
            infoPanels.forEach(p => p.classList.remove('active'));
            tab.classList.add('active');
            const targetPanel = document.getElementById(`tab-${tab.dataset.tab}`);
            if (targetPanel) targetPanel.classList.add('active');
            if (tab.dataset.tab === 'bestiary') renderizarBestiario();
        });
    });
}

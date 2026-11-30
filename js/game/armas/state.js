'use strict';

/**
 * Estado compartido y recursos gráficos de los proyectiles y efectos de armas.
 */

export const proyectiles = [];
export const torpedos = [];
export const minas = [];
export const muzzleFlashes = [];

export let thrusterPattern = null;
export let thrusterPatternReady = false;
export let thrusterPatternOffsetX = 0;

/**
 * Carga la textura SVG del patrón de energía para el láser.
 */
export function loadWeaponAssets(cargarImagen, ctx) {
    cargarImagen('js/svg/thruster.svg', function (img) {
        if (!img) return;
        const patternCanvas = document.createElement('canvas');
        patternCanvas.width = img.width;
        patternCanvas.height = img.height;
        const patternCtx = patternCanvas.getContext('2d');
        if (!patternCtx) return;
        patternCtx.drawImage(img, 0, 0);
        thrusterPattern = ctx.createPattern(patternCanvas, 'repeat-x');
        thrusterPatternReady = true;
    });
}

/**
 * Vacía los arreglos de proyectiles, torpedos, minas y fogonazos sin reasignar referencias.
 */
export function initWeapons() {
    proyectiles.length = 0;
    torpedos.length = 0;
    minas.length = 0;
    muzzleFlashes.length = 0;
}

/**
 * Avanza el desplazamiento del patrón animado del láser.
 */
export function advanceThrusterPattern(dtAjustado) {
    thrusterPatternOffsetX = (thrusterPatternOffsetX - dtAjustado * 800) % 512;
}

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
export let thrusterPatternWidth = 256;
export let thrusterPatternHeight = 32;

export let harpoonImg = null;
export let harpoonReady = false;

export let torpedoImg = null;
export let torpedoReady = false;

function precalentarTexturaSvg(img, ctx) {
    if (!img) return;
    if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
    }
    if (ctx && typeof ctx.drawImage === 'function') {
        ctx.save();
        ctx.globalAlpha = 0.001;
        ctx.drawImage(img, -10, -10, 1, 1);
        ctx.restore();
    }
}

/**
 * Carga las texturas SVG para el láser, el arpón y los torpedos.
 */
export function loadWeaponAssets(cargarImagen, ctx) {
    thrusterPatternReady = false;
    harpoonReady = false;
    torpedoReady = false;

    cargarImagen('js/svg/thruster.svg', function (img) {
        if (!img) return;
        const patternCanvas = document.createElement('canvas');
        const patW = img.width || 256;
        const patH = img.height || 32;
        patternCanvas.width = patW;
        patternCanvas.height = patH;
        const patternCtx = patternCanvas.getContext('2d');
        if (!patternCtx) return;
        patternCtx.drawImage(img, 0, 0, patW, patH);
        thrusterPattern = ctx.createPattern(patternCanvas, 'repeat-x');
        thrusterPatternWidth = patW;
        thrusterPatternHeight = patH;
        thrusterPatternReady = true;
    });

    cargarImagen('js/svg/harpoon.svg', function (img) {
        if (!img) return;
        harpoonImg = img;
        harpoonReady = true;
        precalentarTexturaSvg(img, ctx);
    });

    cargarImagen('js/svg/torpedo.svg', function (img) {
        if (!img) return;
        torpedoImg = img;
        torpedoReady = true;
        precalentarTexturaSvg(img, ctx);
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
    thrusterPatternOffsetX = (thrusterPatternOffsetX + dtAjustado * 800) % thrusterPatternWidth;
}

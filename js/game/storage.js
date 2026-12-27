'use strict';

// =================================================================================
//  GESTIÓN DE DATOS DEL JUGADOR Y PERSISTENCIA (LOCALSTORAGE)
// =================================================================================

export const CLAVE_PUNTUACION = 'expedicion_hiscore_v2';
export const CLAVE_NIVEL_MAX = 'expedicion_maxlevel_v2';
export const CLAVE_AUDIO_MUTE = 'expedicion_muted_v1';
export const CLAVE_RECORDS_NIVEL = 'expedicion_level_scores_v1';

let puntuacionMaxima = 0;
try {
    puntuacionMaxima = parseInt(localStorage.getItem(CLAVE_PUNTUACION) || '0', 10) || 0;
} catch (e) {}

let nivelMaximoAlcanzado = 1;
try {
    nivelMaximoAlcanzado = parseInt(localStorage.getItem(CLAVE_NIVEL_MAX) || '1', 10) || 1;
} catch (e) {}

let audioSilenciado = false;
try {
    audioSilenciado = localStorage.getItem(CLAVE_AUDIO_MUTE) === '1';
} catch (e) {}

let recordsPorNivel = {};
try {
    const raw = localStorage.getItem(CLAVE_RECORDS_NIVEL);
    if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') recordsPorNivel = parsed;
    }
} catch (e) {}

export function getPuntuacionMaxima() {
    return puntuacionMaxima;
}

export function setPuntuacionMaxima(val) {
    puntuacionMaxima = val;
    guardarPuntuacionMaxima();
}

export function getNivelMaximoAlcanzado() {
    return nivelMaximoAlcanzado;
}

export function setNivelMaximoAlcanzado(val) {
    nivelMaximoAlcanzado = val;
    try {
        localStorage.setItem(CLAVE_NIVEL_MAX, String(nivelMaximoAlcanzado));
    } catch (e) {}
}

export function guardarPuntuacionMaxima() {
    try {
        localStorage.setItem(CLAVE_PUNTUACION, String(puntuacionMaxima));
    } catch (e) {}
}

export function guardarNivelMaximo(nivelActual, maxNivelConfigurado = 10) {
    try {
        const proximoNivelDesbloqueado = Math.min(nivelActual + 1, maxNivelConfigurado);
        if (proximoNivelDesbloqueado > nivelMaximoAlcanzado) {
            nivelMaximoAlcanzado = proximoNivelDesbloqueado;
            localStorage.setItem(CLAVE_NIVEL_MAX, String(nivelMaximoAlcanzado));
        }
    } catch (e) {}
}

export function getAudioSilenciado() {
    return audioSilenciado;
}

export function setAudioSilenciado(muted) {
    audioSilenciado = !!muted;
    try {
        localStorage.setItem(CLAVE_AUDIO_MUTE, audioSilenciado ? '1' : '0');
    } catch (e) {}
}

export function getRecordsNivel() {
    return recordsPorNivel;
}

export function guardarRecordNivel(nivel, puntuacion) {
    if (!nivel || !Number.isFinite(puntuacion) || puntuacion <= 0) return;
    const key = String(nivel);
    const prev = Number(recordsPorNivel[key]) || 0;
    if (puntuacion > prev) {
        recordsPorNivel[key] = Math.floor(puntuacion);
        try {
            localStorage.setItem(CLAVE_RECORDS_NIVEL, JSON.stringify(recordsPorNivel));
        } catch (e) {}
    }
}


// ================================================
// VAANI AI - REALTIME VOICE CONTROLLER
// Groq AI + Free Browser Speech
// No OpenAI Realtime API or WebRTC required
// ================================================

(() => {
    'use strict';

    const $ = (selector) => document.querySelector(selector);

    const startButton = $('#voiceStart');
    const stopButton = $('#voiceStop');
    const status = $('#voiceStatus');

    if (!startButton) return;

    // START VOICE CONVERSATION
    startButton.addEventListener('click', () => {

        if (typeof window.VaaniFallbackStart === 'function') {
            window.VaaniFallbackStart();
        } else {
            if (status) {
                status.textContent =
                    'VOICE MODULE NOT READY. PLEASE REFRESH.';
            }

            console.error(
                'VAANI AI: VaaniFallbackStart function not found.'
            );
        }

    });

    // STOP VOICE CONVERSATION
    stopButton?.addEventListener('click', () => {

        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }

        if (typeof window.VaaniFallbackStop === 'function') {
            window.VaaniFallbackStop();
        }

        if (status) {
            status.textContent = 'VOICE SESSION STOPPED';
        }

    });

})();

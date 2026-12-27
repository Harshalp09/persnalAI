(() => {
    'use strict';

    const $ = (selector) => document.querySelector(selector);

    const startButton = $('#voiceStart');
    const stopButton = $('#voiceStop');
    const status = $('#voiceStatus');

    if (!startButton) return;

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


/* =====================================================
   VAANI AI
   Groq AI Chat + Browser Speech Recognition + TTS

   Languages:
   English, Marathi, Hindi, Kannada, Telugu

   Personalities:
   Friendly, Energetic, Wise

   Features:
   - Complete sentence recognition
   - Multiple speech result collection
   - Automatic silence detection
   - AI voice responses
   - Automatic microphone restart
===================================================== */

(() => {
    'use strict';

    const $ = (selector) => document.querySelector(selector);

    const log = $('#voiceChatLog');

    if (!log) {
        console.warn('VAANI AI: Voice chat area not found.');
        return;
    }

    
    // APPLICATION STATE
    

    const state = {
        recognition: null,
        active: false,
        voiceMode: false,
        busy: false,
        stopping: false,

        history: [],

        personality: 'friendly',
        language: 'en',
        speed: 1,

        restartTimer: null,
        turnTimer: null,

        finalTranscript: '',
        interimTranscript: ''
    };


    
    // LANGUAGE CONFIGURATION
    

    // Speech recognition language
    const recognitionLangMap = {
        en: 'en-US',
        mr: 'mr-IN',
        hi: 'hi-IN',
        kn: 'kn-IN',
        te: 'te-IN'
    };

    // Text-to-speech language
    const speechLangMap = {
        en: 'en-IN',
        mr: 'mr-IN',
        hi: 'hi-IN',
        kn: 'kn-IN',
        te: 'te-IN'
    };


    
    // ADD CHAT MESSAGE
    

    function addMessage(role, message) {
        const element = document.createElement('div');

        element.className = `chat-bubble ${role}`;
        element.textContent = message;

        log.appendChild(element);
        log.scrollTop = log.scrollHeight;
    }


    
    // UPDATE VOICE STATUS
    

    function setStatus(message) {
        const status = $('#voiceStatus');

        if (status) {
            status.textContent = message;
        }
    }


    
    // GET SELECTED LANGUAGE
    

    function getLanguage() {
        state.language = $('#languageSelect')?.value || 'en';

        return state.language;
    }


    
    // GET SELECTED PERSONALITY
    

    function getPersonality() {
        const selected = document.querySelector(
            '[data-personality].selected'
        );

        if (selected?.dataset.personality) {
            state.personality = selected.dataset.personality;
        }

        return state.personality;
    }


    
    // TEXT TO SPEECH
    

    async function speak(text) {

        if (!('speechSynthesis' in window)) {
            setStatus('SPEECH PLAYBACK NOT SUPPORTED');
            return;
        }

        const synth = window.speechSynthesis;

        // Stop previous speech
        synth.cancel();

        const language = getLanguage();

        const locale =
            speechLangMap[language] || 'en-IN';

        let voices = synth.getVoices();

        // Wait for browser voices if necessary
        if (!voices.length) {
            await new Promise(resolve => {

                synth.addEventListener(
                    'voiceschanged',
                    resolve,
                    { once: true }
                );

                setTimeout(resolve, 1000);

            });

            voices = synth.getVoices();
        }

        // Find matching language voice
        const selectedVoice =
            voices.find(voice =>
                voice.lang.toLowerCase() === locale.toLowerCase()
            ) ||
            voices.find(voice =>
                voice.lang.toLowerCase().startsWith(
                    language + '-'
                )
            );

        const utterance = new SpeechSynthesisUtterance(text);

        utterance.lang = locale;
        utterance.rate = state.speed;
        utterance.pitch = 1;

        if (selectedVoice) {
            utterance.voice = selectedVoice;
        }

        return new Promise(resolve => {

            utterance.onstart = () => {
                setStatus('VAANI AI IS SPEAKING...');
            };

            utterance.onend = () => {
                resolve();
            };

            utterance.onerror = () => {
                resolve();
            };

            synth.speak(utterance);

        });
    }


    
    // RESTART MICROPHONE
    

    function restartListening() {

        clearTimeout(state.restartTimer);

        if (
            !state.voiceMode ||
            state.busy ||
            state.active
        ) {
            return;
        }

        state.restartTimer = setTimeout(() => {

            if (
                !state.voiceMode ||
                state.busy ||
                state.active
            ) {
                return;
            }

            try {
                state.recognition?.start();
            } catch (error) {
                // Recognition may already be active.
            }

        }, 500);
    }


    
    // SEND MESSAGE TO GROQ AI
    

    async function sendMessage(message) {

        const cleanMessage = message.trim();

        if (!cleanMessage || state.busy) {
            return;
        }

        state.busy = true;

        getLanguage();
        getPersonality();

        addMessage('user', cleanMessage);

        const previousHistory = state.history.slice(-8);

        state.history.push({
            role: 'user',
            content: cleanMessage
        });

        setStatus('VAANI AI IS THINKING...');

        try {

            const response = await VaaniAPI.request(
                '/api/ai/chat',
                {
                    method: 'POST',

                    body: JSON.stringify({
                        message: cleanMessage,
                        language: state.language,
                        personality: state.personality,
                        history: previousHistory
                    })
                }
            );

            const reply = response.reply;

            if (!reply || typeof reply !== 'string') {
                throw new Error(
                    'Invalid AI response received.'
                );
            }

            // Display AI response
            addMessage('assistant', reply);

            state.history.push({
                role: 'assistant',
                content: reply
            });

            // Automatically speak AI response
            await speak(reply);

        } catch (error) {

            addMessage(
                'assistant',
                `Unable to connect to AI service. ${error.message}`
            );

            setStatus('AI CONNECTION ERROR');

        } finally {

            state.busy = false;

            // Continue voice conversation
            if (state.voiceMode) {
                restartListening();
            } else {
                setStatus('READY');
            }
        }
    }


    
    // INITIALIZE SPEECH RECOGNITION
    

    function setupRecognition() {

        const SpeechRecognition =
            window.SpeechRecognition ||
            window.webkitSpeechRecognition;

        if (!SpeechRecognition) {

            setStatus(
                'SPEECH RECOGNITION NOT SUPPORTED'
            );

            return null;
        }

        const recognition = new SpeechRecognition();

        recognition.lang =
            recognitionLangMap[getLanguage()] || 'en-US';

        // Collect multiple speech results
        recognition.interimResults = true;
        recognition.continuous = true;
        recognition.maxAlternatives = 1;


         
        // MICROPHONE STARTED
         

        recognition.onstart = () => {

            state.active = true;

            state.finalTranscript = '';
            state.interimTranscript = '';

            if (!state.busy) {
                setStatus('LISTENING · SPEAK YOUR FULL SENTENCE');
            }
        };


         
        // SPEECH RECEIVED
         

        recognition.onresult = (event) => {

            clearTimeout(state.turnTimer);

            for (
                let i = event.resultIndex;
                i < event.results.length;
                i++
            ) {

                const result = event.results[i];

                const transcript =
                    result[0].transcript.trim();

                if (!transcript) {
                    continue;
                }

                if (result.isFinal) {

                    state.finalTranscript +=
                        transcript + ' ';

                    state.interimTranscript = '';

                } else {

                    state.interimTranscript = transcript;
                }
            }

            // Show that speech is being collected
            if (!state.busy) {
                setStatus('LISTENING · COLLECTING YOUR SENTENCE...');
            }

            // Wait for a pause before submitting speech
            state.turnTimer = setTimeout(() => {

                if (
                    state.active &&
                    !state.busy
                ) {
                    try {
                        recognition.stop();
                    } catch (error) {
                        // Recognition may already have stopped.
                    }
                }

            }, 1600);
        };


         
        // MICROPHONE ERROR
         

        recognition.onerror = (event) => {

            state.active = false;

            setStatus(
                `MICROPHONE ERROR: ${event.error}`
            );

            if (
                event.error === 'not-allowed' ||
                event.error === 'service-not-allowed'
            ) {
                state.voiceMode = false;
                clearTimeout(state.restartTimer);
                clearTimeout(state.turnTimer);
            }
        };


         
        // MICROPHONE STOPPED
         

        recognition.onend = () => {

            state.active = false;

            clearTimeout(state.turnTimer);

            // Do not submit speech when user manually stops
            if (state.stopping) {

                state.stopping = false;

                if (!state.busy) {
                    setStatus('VOICE STOPPED');
                }

                return;
            }

            // Get complete final transcript
            const transcript =
                state.finalTranscript.trim() ||
                state.interimTranscript.trim();

            // Clear previous speech
            state.finalTranscript = '';
            state.interimTranscript = '';

            // Send complete sentence to AI
            if (transcript && state.voiceMode) {

                sendMessage(transcript);

                return;
            }

            // Restart microphone if no speech was received
            if (state.voiceMode && !state.busy) {

                restartListening();

            } else if (!state.voiceMode && !state.busy) {

                setStatus('READY');
            }
        };

        return recognition;
    }


    
    // START VOICE MODE
    

    window.VaaniFallbackStart = () => {

        getLanguage();

        if (!state.recognition) {
            state.recognition = setupRecognition();
        }

        if (!state.recognition) {

            addMessage(
                'assistant',
                'Speech recognition is not supported in this browser. Please type your message.'
            );

            return;
        }

        if (state.active) {
            setStatus('ALREADY LISTENING');
            return;
        }

        if (state.busy) {
            setStatus('PLEASE WAIT FOR VAANI AI TO RESPOND');
            return;
        }

        state.voiceMode = true;
        state.stopping = false;

        state.recognition.lang =
            recognitionLangMap[state.language] || 'en-US';

        try {

            state.recognition.start();

        } catch (error) {

            setStatus('VOICE SESSION IS ALREADY ACTIVE');
        }
    };


    
    // STOP VOICE MODE
    

    function stopVoice() {

        state.voiceMode = false;
        state.active = false;
        state.stopping = true;

        clearTimeout(state.restartTimer);
        clearTimeout(state.turnTimer);

        window.speechSynthesis?.cancel();

        try {
            state.recognition?.stop();
        } catch (error) {
            state.stopping = false;
        }

        setStatus('VOICE STOPPED');
    }


    
    // STOP BUTTON
    

    $('#voiceStop')?.addEventListener(
        'click',
        stopVoice
    );


    
    // TEXT MESSAGE FORM
    

    $('#voiceTextForm')?.addEventListener(
        'submit',
        (event) => {

            event.preventDefault();

            const input = $('#voiceTextInput');

            if (!input) {
                return;
            }

            const message = input.value.trim();

            if (!message) {
                return;
            }

            input.value = '';

            sendMessage(message);
        }
    );


    
    // PERSONALITY SELECTION
    

    document.querySelectorAll(
        '[data-personality]'
    ).forEach(button => {

        button.addEventListener('click', () => {

            state.personality =
                button.dataset.personality;

        });

    });


    
    // LANGUAGE SELECTION
    

    $('#languageSelect')?.addEventListener(
        'change',
        () => {

            getLanguage();

            if (state.recognition) {

                state.recognition.lang =
                    recognitionLangMap[state.language] || 'en-US';
            }
        }
    );


    
    // SPEECH SPEED
    
    const speedControl = $('#speechSpeed');

    if (speedControl) {

        speedControl.addEventListener('change', () => {

            state.speed = Number(speedControl.value);

        });
    }


   
    // INITIALIZE

    getLanguage();
    getPersonality();

})();

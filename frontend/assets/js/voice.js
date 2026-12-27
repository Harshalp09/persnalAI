
/* =====================================================
   VAANI AI - COMPLETE VOICE SYSTEM

   AI: Groq API
   Speech Recognition: Browser Speech Recognition
   Text To Speech: Browser Speech Synthesis

   Languages:
   English, Marathi, Hindi, Kannada, Telugu

   Voice Selection:
   Auto, Male, Female, Manual Voice Selection

   Personalities:
   Friendly, Energetic, Wise
===================================================== */

(() => {
    'use strict';

    const $ = selector => document.querySelector(selector);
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
        interimTranscript: '',

        voices: [],
        selectedVoiceName: '',
        voiceGender: 'auto'
    };


     
    // LANGUAGE CONFIGURATION
     

    const recognitionLangMap = {
        en: 'en-US',
        mr: 'mr-IN',
        hi: 'hi-IN',
        kn: 'kn-IN',
        te: 'te-IN'
    };

    const speechLangMap = {
        en: 'en-US',
        mr: 'mr-IN',
        hi: 'hi-IN',
        kn: 'kn-IN',
        te: 'te-IN'
    };


     
    // VOICE NAME HINTS
    // Browser does not provide a reliable gender field.
    // These names are only heuristic indicators.
     

    const maleVoiceHints = [
        'male', 'david', 'mark', 'guy', 'james',
        'daniel', 'george', 'alex', 'thomas',
        'fred', 'ravi', 'hemant', 'prabhat',
        'madhur', 'aarav', 'veer'
    ];

    const femaleVoiceHints = [
        'female', 'zira', 'hazel', 'susan',
        'samantha', 'victoria', 'karen', 'moira',
        'tessa', 'veena', 'heera', 'kalpana',
        'lekha', 'asha', 'swara'
    ];


     
    // CHAT MESSAGE
     

    function addMessage(role, message) {
        const element = document.createElement('div');

        element.className = `chat-bubble ${role}`;
        element.textContent = message;

        log.appendChild(element);
        log.scrollTop = log.scrollHeight;
    }


     
    // STATUS
     

    function setStatus(message) {
        const status = $('#voiceStatus');

        if (status) {
            status.textContent = message;
        }
    }


     
    // GET LANGUAGE
     

    function getLanguage() {
        state.language = $('#languageSelect')?.value || 'en';
        return state.language;
    }


     
    // GET PERSONALITY
     

    function getPersonality() {
        const selected = document.querySelector(
            '[data-personality].selected'
        );

        if (selected?.dataset.personality) {
            state.personality = selected.dataset.personality;
        }

        return state.personality;
    }


     
    // CLASSIFY VOICE BY NAME
    // This is approximate, not guaranteed gender data.
     

    function classifyVoice(voice) {
        const name = (voice.name || '').toLowerCase();

        if (maleVoiceHints.some(word => name.includes(word))) {
            return 'male';
        }

        if (femaleVoiceHints.some(word => name.includes(word))) {
            return 'female';
        }

        return 'unknown';
    }


     
    // GET VOICES FOR SELECTED LANGUAGE
     

    function getLanguageVoices() {
        const language = getLanguage();

        const locale = (
            speechLangMap[language] || 'en-IN'
        ).toLowerCase();

        const exactVoices = state.voices.filter(voice =>
            (voice.lang || '').toLowerCase() === locale
        );

        if (exactVoices.length) {
            return exactVoices;
        }

        return state.voices.filter(voice =>
            (voice.lang || '').toLowerCase().startsWith(
                language.toLowerCase() + '-'
            )
        );
    }


     
    // CREATE VOICE SETTINGS
    // Adds controls if they are not already in HTML.
     

    function buildVoiceControls() {

        let genderSelect = $('#voiceGender');
        let voiceSelect = $('#voiceChoice');

        if (!genderSelect || !voiceSelect) {

            const host =
                $('#speechSpeed')?.parentElement ||
                $('#languageSelect')?.parentElement ||
                log.parentElement;

            if (!host) return;

            const wrapper = document.createElement('div');

            wrapper.className = 'vaani-voice-settings';

            wrapper.style.display = 'flex';
            wrapper.style.flexWrap = 'wrap';
            wrapper.style.alignItems = 'center';
            wrapper.style.gap = '10px';
            wrapper.style.margin = '12px 0';

            const genderLabel = document.createElement('label');

            genderLabel.textContent = 'Voice type';
            genderLabel.htmlFor = 'voiceGender';

            if (!genderSelect) {
                genderSelect = document.createElement('select');
                genderSelect.id = 'voiceGender';

                [
                    ['auto', 'Auto'],
                    ['male', 'Male'],
                    ['female', 'Female']
                ].forEach(([value, label]) => {

                    const option = document.createElement('option');

                    option.value = value;
                    option.textContent = label;

                    genderSelect.appendChild(option);
                });
            }

            const voiceLabel = document.createElement('label');

            voiceLabel.textContent = 'Choose voice';
            voiceLabel.htmlFor = 'voiceChoice';

            if (!voiceSelect) {
                voiceSelect = document.createElement('select');
                voiceSelect.id = 'voiceChoice';
            }

            genderSelect.setAttribute(
                'aria-label',
                'Select voice gender preference'
            );

            voiceSelect.setAttribute(
                'aria-label',
                'Select available speech voice'
            );

            wrapper.append(
                genderLabel,
                genderSelect,
                voiceLabel,
                voiceSelect
            );

            host.appendChild(wrapper);
        }

        genderSelect.value = state.voiceGender;

        genderSelect.addEventListener('change', () => {

            state.voiceGender = genderSelect.value;
            state.selectedVoiceName = '';

            refreshVoiceChoices();
        });

        voiceSelect.addEventListener('change', () => {

            state.selectedVoiceName = voiceSelect.value;
        });

        refreshVoiceChoices();
    }


     
    // REFRESH AVAILABLE VOICES
     

    function refreshVoiceChoices() {

        const voiceSelect = $('#voiceChoice');

        if (!voiceSelect) return;

        const languageVoices = getLanguageVoices();

        const previousVoice = state.selectedVoiceName;

        voiceSelect.replaceChildren();

        if (!languageVoices.length) {

            const option = document.createElement('option');

            option.value = '';
            option.textContent = 'No matching voice installed';

            voiceSelect.appendChild(option);

            state.selectedVoiceName = '';

            return;
        }

        let candidates = languageVoices;

        if (state.voiceGender !== 'auto') {

            const matchingVoices = languageVoices.filter(
                voice => classifyVoice(voice) === state.voiceGender
            );

            // If gender cannot be identified by its name,
            // keep all available voices for manual selection.
            if (matchingVoices.length) {
                candidates = matchingVoices;
            }
        }

        candidates.forEach(voice => {

            const option = document.createElement('option');

            option.value = voice.name;

            const gender = classifyVoice(voice);

            const label = gender === 'unknown'
                ? voice.name
                : `${voice.name} (${gender})`;

            option.textContent =
                `${label} - ${voice.lang}`;

            voiceSelect.appendChild(option);
        });

        const selected = candidates.find(
            voice => voice.name === previousVoice
        );

        const chosen = selected || candidates[0];

        if (chosen) {
            voiceSelect.value = chosen.name;
            state.selectedVoiceName = chosen.name;
        }
    }


     
    // LOAD SYSTEM VOICES
     

    function loadVoices() {

        if (!('speechSynthesis' in window)) return;

        state.voices = window.speechSynthesis.getVoices() || [];

        refreshVoiceChoices();
    }


     
    // CHOOSE SPEECH VOICE
     

    function chooseVoice() {

        const languageVoices = getLanguageVoices();

        if (!languageVoices.length) {
            return null;
        }

        // Manual selection has highest priority.
        if (state.selectedVoiceName) {

            const manualVoice = languageVoices.find(
                voice => voice.name === state.selectedVoiceName
            );

            if (manualVoice) {
                return manualVoice;
            }
        }

        // Try selected gender preference.
        if (state.voiceGender !== 'auto') {

            const genderVoice = languageVoices.find(
                voice => classifyVoice(voice) === state.voiceGender
            );

            if (genderVoice) {
                return genderVoice;
            }
        }

        // Automatic fallback.
        return languageVoices[0];
    }


     
    // TEXT TO SPEECH
     

    async function speak(text) {

        if (!('speechSynthesis' in window)) {

            setStatus('SPEECH PLAYBACK NOT SUPPORTED');

            return;
        }

        const synth = window.speechSynthesis;

        synth.cancel();

        getLanguage();

        if (!state.voices.length) {
            loadVoices();
        }

        const locale =
            speechLangMap[state.language] || 'en-IN';

        const selectedVoice = chooseVoice();

        const utterance = new SpeechSynthesisUtterance(text);

        utterance.lang = locale;
        utterance.rate = state.speed;
        utterance.pitch = 1;

        if (selectedVoice) {
            utterance.voice = selectedVoice;
        } else {
            setStatus(`NO ${locale} VOICE INSTALLED`);
        }

        return new Promise(resolve => {

            utterance.onstart = () => {

                setStatus(
                    selectedVoice
                        ? `VAANI AI SPEAKING - ${selectedVoice.name}`
                        : 'VAANI AI IS SPEAKING...'
                );
            };

            utterance.onend = resolve;

            utterance.onerror = resolve;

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
                throw new Error('Invalid AI response received.');
            }

            addMessage('assistant', reply);

            state.history.push({
                role: 'assistant',
                content: reply
            });

            await speak(reply);

        } catch (error) {

            addMessage(
                'assistant',
                `Unable to connect to AI service. ${error.message}`
            );

            setStatus('AI CONNECTION ERROR');

        } finally {

            state.busy = false;

            if (state.voiceMode) {
                restartListening();
            } else {
                setStatus('READY');
            }
        }
    }


     
    // SPEECH RECOGNITION
     

    function setupRecognition() {

        const SpeechRecognition =
            window.SpeechRecognition ||
            window.webkitSpeechRecognition;

        if (!SpeechRecognition) {

            setStatus('SPEECH RECOGNITION NOT SUPPORTED');

            return null;
        }

        const recognition = new SpeechRecognition();

        recognition.lang =
            recognitionLangMap[getLanguage()] || 'en-US';

        recognition.interimResults = true;
        recognition.continuous = true;
        recognition.maxAlternatives = 1;


        // MICROPHONE STARTED

        recognition.onstart = () => {

            state.active = true;

            state.finalTranscript = '';
            state.interimTranscript = '';

            if (!state.busy) {
                setStatus('LISTENING - SPEAK YOUR FULL SENTENCE');
            }
        };


        // COLLECT COMPLETE SPEECH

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

                if (!transcript) continue;

                if (result.isFinal) {

                    state.finalTranscript += transcript + ' ';

                    state.interimTranscript = '';

                } else {

                    state.interimTranscript = transcript;
                }
            }

            if (!state.busy) {
                setStatus('LISTENING - COLLECTING YOUR SENTENCE...');
            }

            // Wait for pause before submitting.
            state.turnTimer = setTimeout(() => {

                if (state.active && !state.busy) {

                    try {
                        recognition.stop();
                    } catch (error) {
                        // Already stopped.
                    }
                }

            }, 1600);
        };


        // MICROPHONE ERROR

        recognition.onerror = (event) => {

            state.active = false;

            setStatus(`MICROPHONE ERROR: ${event.error}`);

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

            if (state.stopping) {

                state.stopping = false;

                if (!state.busy) {
                    setStatus('VOICE STOPPED');
                }

                return;
            }

            const transcript =
                state.finalTranscript.trim() ||
                state.interimTranscript.trim();

            state.finalTranscript = '';
            state.interimTranscript = '';

            if (transcript && state.voiceMode) {

                sendMessage(transcript);

                return;
            }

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
                'Speech recognition is not supported. Please type your message.'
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
        event => {

            event.preventDefault();

            const input = $('#voiceTextInput');

            if (!input) return;

            const message = input.value.trim();

            if (!message) return;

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

            refreshVoiceChoices();
        }
    );


     
    // SPEECH SPEED
     

    const speedControl = $('#speechSpeed');

    if (speedControl) {

        speedControl.addEventListener('change', () => {

            state.speed = Number(speedControl.value);
        });
    }


     
    // LOAD AVAILABLE BROWSER VOICES
     

    if ('speechSynthesis' in window) {

        loadVoices();

        window.speechSynthesis.addEventListener(
            'voiceschanged',
            loadVoices
        );
    }


     
    // INITIALIZE
     

    getLanguage();
    getPersonality();

    buildVoiceControls();

})();

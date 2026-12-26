
(() => {
  const $ = (selector) => document.querySelector(selector);

  const log = $('#voiceChatLog');
  if (!log) return;

  const state = {
    recognition: null,
    active: false,
    history: [],
    personality: 'friendly',
    language: 'en',
    speed: 1
  };

  const langMap = {
    en: 'en-IN',
    mr: 'mr-IN',
    hi: 'hi-IN',
    kn: 'kn-IN',
    te: 'te-IN'
  };

  const add = (role, text) => {
    const el = document.createElement('div');
    el.className = `chat-bubble ${role}`;
    el.textContent = text;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
  };

  let activeAudio = null;

  // SPEAK RESPONSE IN SELECTED LANGUAGE
  const speak = async (text) => {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio = null;
    }

    state.language = $('#languageSelect')?.value || 'en';

    const locale = langMap[state.language] || 'en-IN';

    if (!('speechSynthesis' in window)) {
      add('assistant', 'Speech playback is not supported in this browser.');
      return;
    }

    const synth = window.speechSynthesis;
    synth.cancel();

    let voices = synth.getVoices();

    if (!voices.length) {
      await new Promise(resolve => {
        synth.addEventListener(
          'voiceschanged',
          resolve,
          { once: true }
        );
        setTimeout(resolve, 1200);
      });

      voices = synth.getVoices();
    }

    const selectedVoice =
      voices.find(v => v.lang.toLowerCase() === locale.toLowerCase()) ||
      voices.find(v => v.lang.toLowerCase().startsWith(state.language + '-'));

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = locale;
    utterance.rate = state.speed;

    if (selectedVoice) {
      utterance.voice = selectedVoice;
    } else {
      $('#voiceStatus').textContent =
        `NO ${state.language.toUpperCase()} VOICE FOUND IN BROWSER`;
    }

    synth.speak(utterance);
  };

  // SEND MESSAGE TO AI
  async function send(message) {
    const clean = message.trim();

    if (!clean) return;

    state.language = $('#languageSelect').value;

    add('user', clean);

    state.history.push({
      role: 'user',
      content: clean
    });

    try {
      const data = await VaaniAPI.request('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: clean,
          language: state.language,
          personality: state.personality,
          history: state.history.slice(-8, -1)
        })
      });

      add('assistant', data.reply);

      state.history.push({
        role: 'assistant',
        content: data.reply
      });

      await speak(data.reply);

    } catch (error) {
      add(
        'assistant',
        `I couldn't reach the conversational AI service. ${error.message}`
      );
    }
  }

  // MICROPHONE SPEECH RECOGNITION
  function setupRecognition() {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      $('#voiceStatus').textContent =
        'SPEECH RECOGNITION NOT SUPPORTED IN THIS BROWSER';

      return null;
    }

    const rec = new SpeechRecognition();

    rec.lang = langMap[state.language] || 'en-IN';
    rec.interimResults = false;
    rec.continuous = false;

    rec.onstart = () => {
      $('#voiceStatus').textContent = 'LISTENING · YOU CAN SPEAK NOW';
      state.active = true;
    };

    rec.onresult = (event) => {
      send(event.results[0][0].transcript);
    };

    rec.onerror = (event) => {
      $('#voiceStatus').textContent = `MICROPHONE: ${event.error}`;
      state.active = false;
    };

    rec.onend = () => {
      state.active = false;

      if ($('#voiceStatus').textContent.startsWith('LISTENING')) {
        $('#voiceStatus').textContent = 'READY';
      }
    };

    return rec;
  }

  // START FALLBACK VOICE MODE
  window.VaaniFallbackStart = () => {
    state.language = $('#languageSelect').value;

    if (!state.recognition) {
      state.recognition = setupRecognition();
    }

    if (!state.recognition) {
      add(
        'assistant',
        'Speech recognition is not supported. Please type your message.'
      );
      return;
    }

    try {
      state.recognition.lang =
        langMap[state.language] || 'en-IN';

      state.recognition.start();

    } catch {
      $('#voiceStatus').textContent = 'VOICE SESSION ALREADY ACTIVE';
    }
  };

  // STOP VOICE
  $('#voiceStop').addEventListener('click', () => {
    window.speechSynthesis?.cancel();

    if (activeAudio) {
      activeAudio.pause();
      activeAudio = null;
    }

    try {
      state.recognition?.stop();
    } catch {}

    $('#voiceStatus').textContent = 'VOICE STOPPED';
  });

  // TEXT MESSAGE FORM
  $('#voiceTextForm').addEventListener('submit', (event) => {
    event.preventDefault();

    const input = $('#voiceTextInput');
    const message = input.value;

    input.value = '';

    send(message);
  });

  // PERSONALITY SELECTION
  document.querySelectorAll('[data-personality]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.personality = btn.dataset.personality;
    });
  });

  // LANGUAGE SELECTION
  $('#languageSelect').addEventListener('change', () => {
    state.language = $('#languageSelect').value;

    if (state.recognition) {
      state.recognition.lang =
        langMap[state.language] || 'en-IN';
    }
  });

  // SPEECH SPEED
  const speedControl = $('#speechSpeed');

  if (speedControl) {
    speedControl.addEventListener('change', () => {
      state.speed = Number(speedControl.value);
    });
  }

  // INITIAL SETTINGS
  state.language = $('#languageSelect').value;

})();

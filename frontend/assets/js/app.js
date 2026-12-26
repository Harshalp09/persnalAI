(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  const state = { user: null, authMode: 'login', personality: 'friendly' };

  const personalities = {
    friendly: ['Here with you.', 'A patient, friendly space to ask anything.'],
    energetic: ['Ready when you are!', 'A curious, upbeat companion for your next idea.'],
    wise: ['Let’s think it through.', 'A calm space for thoughtful questions and clear answers.']
  };

  /* ---------- Toast ---------- */
  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 2800);
  }

  /* ---------- View switching ---------- */
  function showView(name) {
    $$('.view').forEach(v => v.classList.toggle('active', v.id === `view-${name}`));
    $$('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === name));
    $('#pageTitle').textContent = ({
      home: 'Overview',
      understand: 'Understand text',
      voice: 'Voice companion',
      documents: 'Documents',
      history: 'Your history',
      settings: 'Settings & privacy',
      admin: 'Admin analytics'
    })[name] || 'Overview';
    $('#sidebar').classList.remove('open');
    if (name === 'history') loadHistory();
  }

  $$('[data-view]').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));
  $$('[data-go]').forEach(b => b.addEventListener('click', () => showView(b.dataset.go)));
  $('#mobileMenu').addEventListener('click', () => $('#sidebar').classList.toggle('open'));

  /* ---------- Personality & language preferences ---------- */
  function setPersonality(p) {
    state.personality = p;
    $$('[data-personality]').forEach(b => b.classList.toggle('selected', b.dataset.personality === p));
    $('#voiceGreeting').textContent = personalities[p][0];
    $('#voiceDescription').textContent = personalities[p][1];
    if (state.user) savePreferences().catch(() => {});
  }

  $$('[data-personality]').forEach(b => b.addEventListener('click', () => setPersonality(b.dataset.personality)));

  $('#languageSelect').addEventListener('change', () => {
    if (state.user) savePreferences().catch(e => toast(e.message));
  });

  async function savePreferences() {
    return VaaniAPI.request('/api/profile/preferences', {
      method: 'PUT',
      body: JSON.stringify({
        preferred_language: $('#languageSelect').value,
        voice_agent: state.personality,
        speech_speed: 1,
        communication_style: 'simple'
      })
    });
  }

  /* ---------- Auth UI ---------- */
  function updateAuthUI() {
    $('#profileName').textContent = state.user?.name || 'Guest user';
    $('#profileStatus').textContent = state.user?.email || 'Not signed in';
    $('#avatar').textContent = (state.user?.name || 'G').slice(0, 1).toUpperCase();
    $('#authButton').textContent = state.user ? 'Sign out' : 'Sign in';
  }

  function openAuth() {
    if (state.user) {
      sessionStorage.removeItem('vaani_token');
      state.user = null;
      $('#adminNav').classList.add('hidden');
      updateAuthUI();
      toast('You are signed out.');
      return;
    }
    $('#authModal').classList.remove('hidden');
  }

  $('#authButton').addEventListener('click', openAuth);
  $('#profileButton').addEventListener('click', () =>
    state.user ? toast(`Signed in as ${state.user.email}`) : openAuth()
  );
  $('#closeAuth').addEventListener('click', () => $('#authModal').classList.add('hidden'));

  function setAuthMode(mode) {
    state.authMode = mode;
    $$('[data-auth-mode]').forEach(b => b.classList.toggle('active', b.dataset.authMode === mode));
    $('#nameField').classList.toggle('hidden', mode !== 'register');
    $('#authTitle').textContent = mode === 'login' ? 'Welcome back.' : 'Create your VAANI space.';
    $('#authSubtitle').textContent = mode === 'login'
      ? 'Sign in to keep your preferences and saved history.'
      : 'Your account is private and yours to control.';
    $('#authSubmit').innerHTML = mode === 'login' ? 'Sign in <span>→</span>' : 'Create account <span>→</span>';
    $('#authPassword').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    $('#authError').textContent = '';
  }

  $$('[data-auth-mode]').forEach(b => b.addEventListener('click', () => setAuthMode(b.dataset.authMode)));

  $('#authForm').addEventListener('submit', async e => {
    e.preventDefault();
    $('#authError').textContent = '';
    const payload = { email: $('#authEmail').value.trim(), password: $('#authPassword').value };
    if (state.authMode === 'register') payload.name = $('#authName').value.trim();
    try {
      const data = await VaaniAPI.request(`/api/auth/${state.authMode === 'login' ? 'login' : 'register'}`, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      sessionStorage.setItem('vaani_token', data.access_token);
      state.user = data.user;
      updateAuthUI();
      window.VaaniAdmin?.check();
      $('#authModal').classList.add('hidden');
      toast('You are signed in.');
      if (state.user) loadPreferences();
    } catch (err) {
      $('#authError').textContent = err.message;
    }
  });

  async function loadPreferences() {
    try {
      const p = await VaaniAPI.request('/api/profile/preferences');
      $('#languageSelect').value = p.preferred_language;
      setPersonality(p.voice_agent);
    } catch {}
  }

  /* ---------- History ---------- */
  async function loadHistory() {
    if (!state.user) {
      $('#historyList').innerHTML = '<div class="empty-state">Sign in to view your saved interactions.</div>';
      return;
    }
    try {
      const rows = await VaaniAPI.request('/api/history');
      $('#historyList').innerHTML = rows.length
        ? rows.map(r => `<article class="history-item"><strong>${escapeHTML(r.operation)} · ${escapeHTML(r.created_at || '')}</strong><p>${escapeHTML(r.input_text)}</p><p>${escapeHTML(r.output_text)}</p></article>`).join('')
        : '<div class="empty-state">Nothing saved yet. You are in control of what stays here.</div>';
    } catch (e) {
      toast(e.message);
    }
  }

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  $('#clearHistory').addEventListener('click', async () => {
    if (!state.user) return toast('Sign in first.');
    if (!confirm('Delete all saved interactions? This cannot be undone.')) return;
    try {
      await VaaniAPI.request('/api/history', { method: 'DELETE' });
      loadHistory();
      toast('Your saved history was deleted.');
    } catch (e) {
      toast(e.message);
    }
  });

  /* ---------- Understand text ---------- */
  const source = $('#sourceText');

  function inspectLocalText(value) {
    const text = value.trim();
    let kind = 'Empty text';
    if (text) {
      if (/https?:\/\//i.test(text)) kind = 'URL or link';
      else if (/\b(password|passcode|otp|one[- ]time code|cvv|pin)\b/i.test(text)) kind = 'Potentially sensitive text';
      else if (text.length > 700) kind = 'Long document text';
      else if (text.split(/\s+/).length <= 3) kind = 'Word or short phrase';
      else if (text.length < 240 && (text.includes('?') || /^(hi|hello|dear|hey)\b/i.test(text))) kind = 'Message';
      else if (text.includes('\n') && text.length > 180) kind = 'Document or paragraph';
      else kind = 'Paragraph';
    }
    $('#smartType').textContent = `Content type: ${kind} · inspected locally`;
    const warning = /\b(password|passcode|otp|one[- ]time code|cvv|pin)\b/i.test(text);
    $('#sensitiveNotice').textContent = warning
      ? 'This may contain a password, OTP, PIN, or other secret. Remove sensitive details before submitting. VAANI does not need them.'
      : '';
  }

  source.addEventListener('input', () => {
    $('#charCount').textContent = `${source.value.length.toLocaleString()} / 12,000`;
    inspectLocalText(source.value);
  });

  $('#pasteButton').addEventListener('click', async () => {
    try {
      if (!navigator.clipboard?.readText) throw new Error('Clipboard access is unavailable. Paste using Ctrl+V instead.');
      const text = await navigator.clipboard.readText();
      source.value = text;
      source.dispatchEvent(new Event('input'));
      toast('Clipboard text pasted.');
    } catch (e) {
      toast(e.message.includes('denied') ? 'Clipboard permission was denied. You can paste manually.' : e.message);
    }
  });

  function speakResult(text) {
    if (!('speechSynthesis' in window)) {
        toast('Speech is not supported in this browser.');
        return;
    }

    const language = $('#targetLanguage').value;

    const languageCodes = {
        en: 'en-IN',
        hi: 'hi-IN',
        mr: 'mr-IN',
        kn: 'kn-IN',
        te: 'te-IN'
    };

    const lang = languageCodes[language] || 'en-IN';

    const voices = window.speechSynthesis.getVoices();

    const selectedVoice = voices.find(
        voice => voice.lang.toLowerCase() === lang.toLowerCase()
    );

    if (!selectedVoice) {
        toast(`No ${lang} voice installed. Please install a supported voice.`);
        return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.voice = selectedVoice;
    utterance.lang = lang;
    utterance.rate = 0.95;
    utterance.pitch = 1;

    window.speechSynthesis.speak(utterance);
  }

  $('#processButton').addEventListener('click', async () => {
    if (!state.user) {
        openAuth();
        return toast('Sign in to use VAANI text intelligence.');
    }

    const text = source.value.trim();

    if (!text) {
        return toast('Add some text first.');
    }

    const button = $('#processButton');

    button.disabled = true;
    button.textContent = 'Working...';

    try {
        const data = await VaaniAPI.request('/api/ai/text', {
            method: 'POST',
            body: JSON.stringify({
                text,
                operation: $('#operationSelect').value,
                target_language: $('#targetLanguage').value,
                save_history: $('#saveHistory').checked
            })
        });

        $('#resultCard').classList.remove('hidden');
        $('#resultText').textContent = data.result;

        $('#resultMeta').textContent = data.demo
            ? 'Demo response · AI provider not connected'
            : 'Completed';

        $('#demoNotice').textContent = data.notice || '';
        $('#demoNotice').classList.toggle('hidden', !data.notice);

        $('#resultCard').scrollIntoView({
            behavior: 'smooth',
            block: 'nearest'
        });

        // Automatically speak the AI response.
        speakResult(data.result);

    } catch (e) {
        toast(e.message);
    } finally {
        button.disabled = false;
        button.innerHTML = 'Continue <span>→</span>';
    }
  });

  $('#readResult').addEventListener('click', () => {
    if (!('speechSynthesis' in window)) return toast('Speech playback is not supported in this browser.');
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance($('#resultText').textContent);
    utterance.lang = ({ en: 'en-IN', mr: 'mr-IN', hi: 'hi-IN', kn: 'kn-IN', te: 'te-IN' })[$('#targetLanguage').value] || 'en-IN';
    window.speechSynthesis.speak(utterance);
  });

  $('#copyResult').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('#resultText').textContent);
      toast('Response copied.');
    } catch {
      toast('Could not access clipboard.');
    }
  });

  /* ---------- Documents ---------- */
  $('#documentInput').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast('File exceeds the 10 MB limit.');
      return;
    }
    if (!state.user) {
      openAuth();
      e.target.value = '';
      return toast('Sign in to validate a document.');
    }
    const form = new FormData();
    form.append('file', file);
    $('#uploadStatus').textContent = 'Validating file…';
    try {
      const result = await VaaniAPI.request('/api/documents/extract', { method: 'POST', body: form });
      window.vaaniExtractedText = result.text || '';
      $('#uploadStatus').textContent = result.notice || `Extracted ${result.text.length} characters using ${result.method}.`;
      $('#useExtractedText').classList.toggle('hidden', !result.text);
      toast(result.text ? 'Document text extracted.' : 'No readable text found.');
    } catch (err) {
      $('#uploadStatus').textContent = err.message;
    }
  });

  $('#useExtractedText').addEventListener('click', () => {
    source.value = window.vaaniExtractedText || '';
    source.dispatchEvent(new Event('input'));
    showView('understand');
  });

  /* ---------- Session bootstrap ---------- */
  if (VaaniAPI.token()) {
    VaaniAPI.request('/api/profile/me').then(user => {
      state.user = user;
      updateAuthUI();
      window.VaaniAdmin?.check();
      loadPreferences();
    }).catch(() => {
      sessionStorage.removeItem('vaani_token');
      updateAuthUI();
    });
  } else updateAuthUI();
})();

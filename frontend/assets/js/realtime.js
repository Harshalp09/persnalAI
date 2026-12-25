(() => {
  const $ = (s) => document.querySelector(s);
  const log = $('#voiceChatLog');
  if (!log) return;
  let pc = null, mic = null, channel = null, remoteAudio = null;
  let connected = false;
  const add = (role, text) => {
    const node = document.createElement('div');
    node.className = `chat-bubble ${role}`;
    node.textContent = text;
    log.appendChild(node);
    log.scrollTop = log.scrollHeight;
  };
  const setStatus = (text) => { const el=$('#voiceStatus'); if(el) el.textContent=text; };
  function stop() {
    connected = false;
    try { channel?.close(); } catch {}
    try { pc?.close(); } catch {}
    if (mic) mic.getTracks().forEach(track => track.stop());
    if (remoteAudio) { remoteAudio.pause(); remoteAudio.srcObject = null; remoteAudio.remove(); }
    channel = null; pc = null; mic = null; remoteAudio = null;
    setStatus('VOICE SESSION STOPPED');
  }
  async function start() {
    if (!window.RTCPeerConnection || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('This browser does not support WebRTC microphone sessions. Use the regular voice mode instead.');
    }
    stop();
    setStatus('CONNECTING SECURE REAL-TIME SESSION…');
    const language = $('#languageSelect').value;
    const selected = document.querySelector('[data-personality].selected');
    const personality = selected?.dataset.personality || 'friendly';
    const session = await VaaniAPI.request('/api/ai/realtime-session', {
      method:'POST', body:JSON.stringify({language, personality})
    });
    pc = new RTCPeerConnection();
    remoteAudio = document.createElement('audio');
    remoteAudio.autoplay = true;
    remoteAudio.setAttribute('playsinline','');
    remoteAudio.hidden = true;
    document.body.appendChild(remoteAudio);
    pc.ontrack = (event) => { remoteAudio.srcObject = event.streams[0]; };
    pc.onconnectionstatechange = () => {
      if (pc && ['failed','disconnected','closed'].includes(pc.connectionState)) {
        setStatus(`VOICE CONNECTION ${pc.connectionState.toUpperCase()}`);
      }
    };
    channel = pc.createDataChannel('oai-events');
    channel.onopen = () => { connected=true; setStatus('CONNECTED · SPEAK NATURALLY · INTERRUPT ANYTIME'); };
    channel.onmessage = (event) => {
      let data; try { data=JSON.parse(event.data); } catch { return; }
      if (data.type === 'conversation.item.input_audio_transcription.completed' && data.transcript) add('user', data.transcript);
      if ((data.type === 'response.output_audio_transcript.done' || data.type === 'response.audio_transcript.done') && data.transcript) add('assistant', data.transcript);
      if (data.type === 'error') setStatus('VOICE SERVICE REPORTED AN ERROR');
    };
    mic = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    mic.getTracks().forEach(track => pc.addTrack(track,mic));
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    const response = await fetch('https://api.openai.com/v1/realtime/calls', {
      method:'POST',
      body:offer.sdp,
      headers:{Authorization:`Bearer ${session.value}`,'Content-Type':'application/sdp'}
    });
    if (!response.ok) throw new Error('Realtime connection could not be established. Check your model access and network.');
    await pc.setRemoteDescription({type:'answer',sdp:await response.text()});
    setStatus('CONNECTING · WAIT FOR AUDIO…');
  }
  $('#voiceStart').addEventListener('click', async () => {
    try { await start(); }
    catch (error) {
      stop();
      setStatus('REAL-TIME VOICE UNAVAILABLE · TRYING BROWSER SPEECH');
      add('assistant', `${error.message} Falling back to browser speech where supported.`);
      if (window.VaaniFallbackStart) window.VaaniFallbackStart();
    }
  });
  $('#voiceStop').addEventListener('click', stop);
  window.addEventListener('beforeunload', stop);
})();

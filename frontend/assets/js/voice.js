(() => {
  const $ = (s) => document.querySelector(s);
  const log = $('#voiceChatLog'); if (!log) return;
  const state = {recognition:null, active:false, history:[], personality:'friendly', language:'en', speed:1};
  const langMap = {en:'en-IN',mr:'mr-IN',hi:'hi-IN',kn:'kn-IN',te:'te-IN'};
  const add = (role,text) => { const el=document.createElement('div'); el.className=`chat-bubble ${role}`; el.textContent=text; log.appendChild(el); log.scrollTop=log.scrollHeight; };
  let activeAudio=null;
  const speak = async (text) => { if(activeAudio){activeAudio.pause();activeAudio=null;} window.speechSynthesis?.cancel(); if(VaaniAPI.token()){try{const headers={Authorization:`Bearer ${VaaniAPI.token()}`,'Content-Type':'application/json'};const response=await fetch('/api/ai/speech',{method:'POST',headers,body:JSON.stringify({text,personality:state.personality})});if(response.ok){const blob=await response.blob();activeAudio=new Audio(URL.createObjectURL(blob));activeAudio.onended=()=>URL.revokeObjectURL(activeAudio.src);await activeAudio.play();return;}}catch{}} if ('speechSynthesis' in window){const utterance=new SpeechSynthesisUtterance(text);utterance.lang=langMap[state.language]||'en-IN';utterance.rate=state.speed;window.speechSynthesis.speak(utterance);} };
  async function send(message){
    const clean=message.trim(); if(!clean)return; add('user',clean); state.history.push({role:'user',content:clean});
    try { const data=await VaaniAPI.request('/api/ai/chat',{method:'POST',body:JSON.stringify({message:clean,language:state.language,personality:state.personality,history:state.history.slice(-8,-1)})}); add('assistant',data.reply);state.history.push({role:'assistant',content:data.reply});speak(data.reply); }
    catch(err){add('assistant',`I couldn't reach the conversational AI service. ${err.message} You can still use your browser's speech controls when available.`);}
  }
  function setupRecognition(){
    const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SpeechRecognition){$('#voiceStatus').textContent='SPEECH RECOGNITION NOT SUPPORTED IN THIS BROWSER';return null;}
    const rec=new SpeechRecognition();rec.lang=langMap[state.language]||'en-IN';rec.interimResults=false;rec.continuous=false;
    rec.onstart=()=>{$('#voiceStatus').textContent='LISTENING · YOU CAN SPEAK NOW';state.active=true;};
    rec.onresult=e=>send(e.results[0][0].transcript);
    rec.onerror=e=>{$('#voiceStatus').textContent=`MICROPHONE: ${e.error}`;state.active=false;};
    rec.onend=()=>{state.active=false;if($('#voiceStatus').textContent.startsWith('LISTENING'))$('#voiceStatus').textContent='READY';};return rec;
  }
  window.VaaniFallbackStart = () => {
    if(!state.recognition)state.recognition=setupRecognition();
    if(!state.recognition){add('assistant','Speech recognition is not supported in this browser. Please type your message instead.');return;}
    try{state.recognition.lang=langMap[$('#languageSelect').value]||'en-IN';state.recognition.start();}
    catch{$('#voiceStatus').textContent='VOICE SESSION ALREADY ACTIVE';}
  };
  $('#voiceStop').addEventListener('click',()=>{window.speechSynthesis?.cancel();if(activeAudio){activeAudio.pause();activeAudio=null;}try{state.recognition?.stop();}catch{}$('#voiceStatus').textContent='VOICE STOPPED';});
  $('#voiceTextForm').addEventListener('submit',e=>{e.preventDefault();const input=$('#voiceTextInput');const value=input.value;input.value='';send(value);});
  document.querySelectorAll('[data-personality]').forEach(btn=>btn.addEventListener('click',()=>state.personality=btn.dataset.personality));
  $('#languageSelect').addEventListener('change',()=>state.language=$('#languageSelect').value);
  const speedControl=$('#speechSpeed'); if(speedControl)speedControl.addEventListener('change',()=>state.speed=Number(speedControl.value));
  state.language=$('#languageSelect').value;
})();

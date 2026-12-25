(() => {
  const $ = (selector) => document.querySelector(selector);
  const signedIn = () => Boolean(window.VaaniAPI?.token());
  $('#exportData')?.addEventListener('click', async () => {
    if(!signedIn()) return alert('Please sign in first.');
    try {
      const data = await VaaniAPI.request('/api/profile/export');
      const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href=url; link.download='vaani-personal-data.json'; link.click();
      URL.revokeObjectURL(url);
    } catch(error) { alert(error.message); }
  });
  $('#passwordForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const status=$('#passwordStatus'); status.textContent='Updating…';
    try {
      const result=await VaaniAPI.request('/api/profile/password',{method:'PUT',body:JSON.stringify({current_password:$('#currentPassword').value,new_password:$('#newPassword').value})});
      status.textContent=result.message; sessionStorage.removeItem('vaani_token'); setTimeout(()=>location.reload(),900);
    } catch(error) { status.textContent=error.message; }
  });
  $('#deleteAccountForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if(!confirm('Permanently delete your VAANI account and all saved data?')) return;
    const status=$('#deleteStatus'); status.textContent='Deleting…';
    try {
      const result=await VaaniAPI.request('/api/profile/account',{method:'DELETE',body:JSON.stringify({password:$('#deletePassword').value})});
      sessionStorage.removeItem('vaani_token'); status.textContent=result.message; setTimeout(()=>location.reload(),900);
    } catch(error) { status.textContent=error.message; }
  });
})();

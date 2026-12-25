(() => {
  const nav=document.querySelector('#adminNav');
  if(!nav || !window.VaaniAPI) return;
  window.VaaniAdmin={async check(){
    try{
      const data=await VaaniAPI.request('/api/admin/overview');
      nav.classList.remove('hidden');
      document.querySelector('#adminUsers').textContent=data.users;
      document.querySelector('#adminInteractions').textContent=data.saved_interactions;
      const target=document.querySelector('#adminOperations');
      target.replaceChildren();
      for(const item of data.operations){
        const row=document.createElement('div'); row.className='history-item';
        const label=document.createElement('strong'); label.textContent=item.name;
        const count=document.createElement('span'); count.textContent=String(item.count);
        row.append(label,count); target.append(row);
      }
    }catch{nav.classList.add('hidden');}
  }};
  if(VaaniAPI.token()) window.VaaniAdmin.check();
})();

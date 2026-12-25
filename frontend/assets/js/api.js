const API = {
  token: () => sessionStorage.getItem('vaani_token'),
  async request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (!(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
    if (this.token()) headers.set('Authorization', `Bearer ${this.token()}`);
    const response = await fetch(path, {...options, headers});
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || 'Something went wrong. Please try again.');
    return data;
  }
};
window.VaaniAPI = API;

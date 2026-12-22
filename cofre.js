/* Embaralha e abre os dados com senha (AES-GCM; chave por PBKDF2). Navegador e Node. */
const Cofre = (() => {
  'use strict';
  const ITERACOES = 600000; // caro de propósito: atrasa quem tentar adivinhar a senha
  const paraTexto = bytes => { let t = ''; for (const b of new Uint8Array(bytes)) t += String.fromCharCode(b); return btoa(t); };
  const paraBytes = texto => Uint8Array.from(atob(texto), c => c.charCodeAt(0));

  async function chaveDe(senha, sal, iteracoes) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha.normalize('NFC').trim()), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteracoes }, base,
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  async function trancar(dados, senha) {
    const sal = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const chave = await chaveDe(senha, sal, ITERACOES);
    const cifrado = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, new TextEncoder().encode(JSON.stringify(dados)));
    return { versao: 1, iteracoes: ITERACOES, sal: paraTexto(sal), iv: paraTexto(iv), dados: paraTexto(cifrado) };
  }

  /** Devolve os dados, ou null se a senha não serve. */
  async function abrir(cofre, senha) {
    const chave = await chaveDe(senha, paraBytes(cofre.sal), cofre.iteracoes);
    try {
      const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: paraBytes(cofre.iv) }, chave, paraBytes(cofre.dados));
      return JSON.parse(new TextDecoder().decode(claro));
    } catch {
      return null;
    }
  }
  return { trancar, abrir };
})();
if (typeof module !== 'undefined') module.exports = Cofre;

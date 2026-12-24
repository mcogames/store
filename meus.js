/* MCO GAMES · base do Meus Jogos e do presente (NEXUS 2M.11.10).
 * Nada de conta, cliente ou senha fica neste site: tudo vem do MCO Entregas depois da senha de 6 números.
 * O endereço do MCO Entregas vem do MCO PAGAMENTOS (acao=meusjogos), para não precisar ser colado aqui. */
window.MJ = (function () {
  'use strict';
  const PAG = 'https://script.google.com/macros/s/AKfycbx3pGnkWH4o00lW3gR8poQbHtSTkjqAXt7h8DTfaHUhkuQ3guZNmqenk9wUCdORn__E/exec';
  const TUTORIAL = 'https://mcogames.github.io/tutorial-ps5-/', FONE = '5599981810222', LOGO = 'mco-logo.png';
  const VERSAO = '2026-11-v1'; // mesma versão dos termos do tutorial
  const $ = id => document.getElementById(id);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const guarda = {
    ler(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } },
    por(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  };

  /* ---------- servidor ---------- */
  async function busca(url, op) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 45000);
    try { const r = await fetch(url, Object.assign({ credentials: 'omit', signal: c.signal }, op)); return JSON.parse(await r.text()); } finally { clearTimeout(t); }
  }
  async function endereco(novo) {
    const g = guarda.ler('mco_mj_url');
    if (!novo && g && g.url && Date.now() - g.em < 864e5) return g.url;
    let j; try { j = await busca(PAG + '?acao=meusjogos'); } catch (_) { throw Error('Sem conexão agora. Confira a internet e tente de novo.'); }
    if (!j || !/^https:\/\/script\.google\.com\/.+\/exec$/.test(j.url || '')) throw Error('O Meus Jogos está em manutenção. Fale com a MCO GAMES.');
    guarda.por('mco_mj_url', { url: j.url, em: Date.now() }); return j.url;
  }
  /* Vai no corpo do pedido (POST): senha e link pessoal nunca aparecem no endereço. */
  async function api(op, d) {
    const corpo = JSON.stringify(Object.assign({ op }, d));
    let j = null;
    try { j = await busca(await endereco(), { method: 'POST', body: corpo }); }
    catch (e) {
      // Só consulta é repetida sozinha: uma gravação pode ter chegado mesmo sem resposta.
      if (/mj\.(link|lista|g|gabrir)$/.test(op)) { try { j = await busca(await endereco(true), { method: 'POST', body: corpo }); } catch (_) {} }
      else { guarda.por('mco_mj_url', null); }
    }
    if (!j) throw Error('Não consegui falar com a loja agora. Confira a internet e tente de novo.');
    if (!j.ok) { const e = Error(j.erro || 'Não deu certo. Tente de novo.'); e.cod = j.cod || ''; throw e; }
    return j;
  }

  /* ---------- termos (mesmo texto do tutorial) ---------- */
  const COMUNS = ['Não altere <b>nenhum dado</b> da conta: e-mail, senha, nome, data de nascimento ou qualquer outro.', 'Não ative a <b>verificação em duas etapas</b>.', 'Não passe os dados de acesso para <b>ninguém</b>.'];
  const GARANTIA = ['Garantia de <b>1 ano</b> para recuperação de login e senha.', 'O jogo é <b>vitalício</b> enquanto estes termos forem respeitados.', 'Qualquer alteração na conta faz você <b>perder a garantia</b>, sem direito a reembolso.', 'Vender ou trocar o jogo sem avisar o ADM <b>cancela a garantia</b>.', 'A MCO GAMES não se responsabiliza por punições aplicadas pela Sony.'];
  function termos(cons, vaga) {
    const li = l => l.map(x => '<li>' + x + '</li>').join(''), p1 = vaga === 'primaria', ps5 = cons === 'PS5';
    const como = ['Você cria um <b>usuário novo</b> no seu ' + cons + ' e entra com a conta enviada pela MCO GAMES.',
      ps5 ? 'Nessa conta, você <b>' + (p1 ? 'HABILITA' : 'NÃO HABILITA') + '</b> o Compartilhamento do console e jogo offline.' : p1 ? 'Nessa conta, você <b>ATIVA</b> este console como seu PS4 principal.' : 'Nessa conta, você <b>NÃO ATIVA</b> este console como PS4 principal (não altere o PS4 principal).',
      p1 ? 'Depois de baixar, o jogo funciona no <b>seu usuário pessoal</b>.' : 'O jogo só abre <b>logado nessa conta</b> e com o ' + cons + ' conectado à internet.'];
    const regra = p1 ? 'Use a conta <b>somente</b> para baixar o jogo e jogar no seu usuário pessoal.' : 'Jogue <b>sempre logado nesta conta</b>: em outro usuário o jogo não abre.';
    return '<div class="quadro rola" tabindex="0" role="region" aria-label="Termos da vaga"><h3>Como funciona</h3><ul>' + li(como) + '</ul><h3>Regras de uso</h3><ol>' + li(COMUNS.concat([regra])) + '</ol><h3>Garantia</h3><ul>' + li(GARANTIA) + '</ul></div>' +
      '<label class="termo"><input type="checkbox" id="li"><span>Li e aceito os termos da vaga <b>' + nomeVaga(vaga) + '</b> do <b>' + cons + '</b>.</span></label>';
  }
  /* O tutorial fica no mesmo endereço base e lê esta chave: quem aceitou aqui não aceita de novo lá. */
  function lembraAceite(j) {
    const s = j.jogo.slice(0, 90).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    const a = guarda.ler('mco_termos_aceites_v1') || {}; a[j.console.toLowerCase() + '_' + j.vaga + (s ? '_' + s : '')] = { id: 'MEUSJOGOS', versao: VERSAO, quando: new Date().toISOString(), final: '' };
    guarda.por('mco_termos_aceites_v1', a);
  }

  /* ---------- peças ---------- */
  const nomeVaga = v => v === 'primaria' ? 'Primária' : 'Secundária';
  const etiqueta = j => '<span class="pl ' + (j.console === 'PS5' ? 'ps5' : 'ps4') + '">' + esc(j.console) + ' · ' + nomeVaga(j.vaga) + '</span>';
  const capa = (j, cls) => '<div class="capa ' + (cls || '') + '"><span>' + esc(j.jogo) + '</span>' + (/^https:\/\//.test(j.capa || '') ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(j.capa) + '">' : '') + '</div>';
  const topo = (dir) => '<div class="topo"><img src="' + LOGO + '" alt="MCO GAMES">' + (dir || '') + '</div>';
  const pin = (nome, novo) => '<label class="c">' + nome + '<input class="pin" id="pin" ' + (novo ? 'type="text" autocomplete="new-password"' : 'type="password" autocomplete="current-password"') + ' inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></label>';
  function mascara(e) {
    const i = e.target; let d = i.value.replace(/\D/g, ''); if (d.length > 11 && d.slice(0, 2) === '55') d = d.slice(2); d = d.slice(0, 11);
    if (i.selectionStart !== i.value.length && e.inputType) return;
    i.value = d.length <= 2 ? (d ? '(' + d : '') : d.length <= 6 ? '(' + d.slice(0, 2) + ') ' + d.slice(2) : '(' + d.slice(0, 2) + ') ' + d.slice(2, d.length - 4) + '-' + d.slice(-4);
  }
  const fone = v => '<label class="c">Seu WhatsApp<input id="fone" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="(99) 99999-9999" maxlength="16" required value="' + esc(v || '') + '"></label>';
  function mostra(html, larga) {
    const a = $('app'); a.className = larga ? 'larga' : ''; a.innerHTML = html; window.scrollTo(0, 0);
    a.querySelectorAll('.capa img').forEach(i => i.onerror = () => i.remove());
    const f = $('fone'); if (f) f.addEventListener('input', mascara);
    const p = $('pin'); if (p) p.addEventListener('input', () => { p.value = p.value.replace(/\D/g, '').slice(0, 6); });
    const h = a.querySelector('h1'); if (h) { h.tabIndex = -1; h.style.outline = 'none'; h.focus({ preventScroll: true }); }
  }
  const espera = t => mostra('<div class="meio"><div class="roda"></div><p class="sub" role="status">' + esc(t || 'Abrindo…') + '</p></div>');
  let tm; function aviso(t) { clearTimeout(tm); document.querySelectorAll('.aviso').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'aviso'; d.setAttribute('role', 'status'); d.textContent = t; document.body.append(d); tm = setTimeout(() => d.remove(), 3200); }
  async function copiar(t, nome) {
    let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (_) {}
    if (!ok) { const x = document.createElement('textarea'); x.value = t; x.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.append(x); x.select(); try { ok = document.execCommand('copy'); } catch (_) {} x.remove(); }
    aviso(ok ? 'Copiado: ' + (nome || 'texto').toLowerCase() : 'Não consegui copiar. Segure o dedo no texto e copie.');
  }
  /* Botão ocupado até a resposta; erro aparece no lugar certo da tela. */
  async function faz(b, f) {
    if (b.disabled) return; const t = b.textContent, er = $('erro'); b.disabled = true; b.textContent = 'Aguarde…'; if (er) er.textContent = '';
    try { return await f(); } catch (e) { if (er && er.isConnected) er.textContent = e.message; else aviso(e.message); if (MJ.aoErro) MJ.aoErro(e); }
    finally { if (b.isConnected) { b.disabled = false; b.textContent = t; } }
  }
  const tutorial = j => TUTORIAL + '?jogo=' + encodeURIComponent(j.jogo) + '&licenca=' + j.vaga + '&console=' + j.console.toLowerCase();
  const falar = t => 'https://api.whatsapp.com/send?phone=' + FONE + '&text=' + encodeURIComponent(t);
  return { $, esc, guarda, api, termos, lembraAceite, etiqueta, capa, topo, pin, fone, mostra, espera, aviso, copiar, faz, tutorial, falar, nomeVaga, VERSAO, LOGO, aoErro: null };
})();

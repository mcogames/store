/* MCO GAMES · base do Meus Jogos e do presente (NEXUS 2M.11.10).
 * Nada de conta, cliente ou senha fica neste site: tudo vem do MCO Entregas depois da senha de 6 números.
 * O endereço do MCO Entregas vem do MCO PAGAMENTOS (acao=meusjogos), para não precisar ser colado aqui. */
/* Seletor de país. Basta pôr data-fone no <input>: o botão aparece ao lado, também em campo criado depois.
 * O próprio campo guarda o código ("+351 912 345 678"), então ler e escrever .value continua como sempre. */
window.MCOFone = (function () {
  'use strict';
  /* Regras de telefone (iguais no NEXUS, PLEX, Pagamentos, Entregas, site e tutorial; geradas de nucleo.js: mude lá, não aqui).
   * Brasil: 55 + DDD + número, só dígitos, como sempre foi. Outro país: "+" + código + número (ex.: +351912345678).
   * O "+" é obrigatório porque o número dos EUA tem 11 dígitos, igual a DDD + celular. Tabela: código do país : tamanhos aceitos (em hexadecimal). */
  const REGRAS = '|1:a|7:a|20:89a|27:56789|30:a|31:9b|32:89|33:9|34:9|36:89|39:6789abc|40:69|41:9|43:56789abcd|44:9a|45:8|46:789|47:8|48:79|49:56789abcd|51:89|52:a|53:678a|54:ab|56:9|57:8a|58:a|60:89a|61:9|62:789abc|63:689a|64:89a|65:8|66:89|81:9a|82:5689a|84:9a|86:789ab|90:a|91:a|92:9a|93:9|94:9|95:6789a|98:67a|211:9|212:9|213:89|216:8|218:9|220:79|221:9|222:8|223:8|224:89|225:a|226:8|227:8|228:8|229:a|230:78|231:789|232:8|233:9|234:a|235:8|236:8|237:9|238:7|239:7|240:9|241:78|242:9|243:789a|244:9|245:9|246:7|248:7|249:9|250:89|251:9|252:6789|253:8|254:789|255:9|256:9|257:8|258:89|260:9|261:9|262:9|263:9|264:89|265:79|266:8|267:78|268:8|269:7|290:45|291:7|297:7|298:6|299:6|350:8|351:9|352:456789ab|353:789a|354:79|355:89|356:8|357:8|358:56789a|359:6789|370:8|371:8|372:78|373:8|374:8|375:9|376:69|377:89|378:8a|380:9|381:789abc|382:8|383:89abc|385:89|386:8|387:89|389:8|420:9|421:679|423:79|500:5|501:7|502:8|503:8|504:8|505:8|506:8|507:78|508:69|509:8|590:9|591:8|592:7|593:89|594:9|595:789|596:9|597:67|598:8|599:78|670:78|672:6|673:7|674:7|675:78|676:57|677:57|678:57|679:7|680:7|681:6|682:5|683:47|685:567a|686:58|687:6|688:567|689:8|690:4567|691:7|692:7|850:8a|852:8|853:8|855:89|856:89a|880:6789a|886:89|960:7|961:78|962:89|963:89|964:89a|965:8|966:9|967:789|968:8|970:89|971:89|972:89bc|973:8|974:8|975:78|976:89a|977:8a|992:9|993:8|994:9|995:9|996:9|998:9|';
  /* Devolve { fone, cc, n, erro }. Vazio = fone '' sem erro. Só o código do país = erro: a pessoa escolheu e esqueceu o número. */
  function ler(v) {
    let t = String(v == null ? '' : v).trim(); if (t.lastIndexOf('+') > 0) t = t.slice(t.lastIndexOf('+')); // colou "+351…" depois do código já escolhido
    const fora = /^\(?\s*(\+|00)/.test(t); let d = t.replace(/\D/g, ''); if (/^\(?\s*00/.test(t)) d = d.replace(/^00/, '');
    if (!d) return { fone: '', cc: '55', n: '', erro: '' };
    if (!fora || d.slice(0, 2) === '55') {
      if (fora && d === '55') return { fone: '', cc: '55', n: '', erro: 'falta o número depois do código do país' };
      d = (fora ? d.slice(2) : d).replace(/^0+/, ''); if (d.length === 10 || d.length === 11) d = '55' + d;
      const ok = /^55[1-9]\d{9,10}$/.test(d);
      return { fone: ok ? d : '', cc: '55', n: ok ? d.slice(2) : d, erro: ok ? '' : 'precisa do DDD e do número, ex.: (51) 99999-0000' };
    }
    let cc = '', tam = ''; for (let i = 1; i <= 3 && !cc; i++) { const p = REGRAS.indexOf('|' + d.slice(0, i) + ':'); if (d.length >= i && p >= 0) { cc = d.slice(0, i); tam = REGRAS.slice(p + cc.length + 2, REGRAS.indexOf('|', p + 1)); } }
    if (!cc) return { fone: '', cc: '', n: d, erro: 'não conheço esse código de país' };
    let n = d.slice(cc.length); if (!n) return { fone: '', cc, n, erro: 'falta o número depois do código do país' };
    const cabe = x => tam.indexOf(x.length.toString(16)) >= 0;
    if (n[0] === '0' && !/^(39|225|229|241|242)$/.test(cc)) n = n.replace(/^0+/, ''); // zero de ligação interna (ex.: Reino Unido 07…)
    if (cc === '52' && n.length === 11 && n[0] === '1') n = n.slice(1); // México: o "1" antigo do celular
    if (!cabe(n) && n.slice(0, cc.length) === cc && cabe(n.slice(cc.length))) n = n.slice(cc.length); // código digitado duas vezes
    return cabe(n) ? { fone: '+' + cc + n, cc, n, erro: '' } : { fone: '', cc, n, erro: 'o tamanho não confere com o país +' + cc };
  }
  /* Para mostrar: (51) 99999-0000 ou +351 912 345 678. O que não dá para entender volta como veio. */
  function bonito(v) {
    const r = ler(v), n = r.n; if (!r.fone) return String(v == null ? '' : v);
    if (r.cc === '55') return '(' + n.slice(0, 2) + ') ' + n.slice(2, -4) + '-' + n.slice(-4);
    const g = []; let s = n; while (s.length > 4) { g.push(s.slice(0, s.length === 8 ? 4 : 3)); s = s.slice(g[g.length - 1].length); } g.push(s);
    return '+' + r.cc + ' ' + g.join(' ');
  }
  /* Para o link do WhatsApp: só dígitos, com o código do país. Número antigo de fora, salvo sem o "+", continua abrindo quando tem 12 dígitos ou mais. */
  function zap(v) { const f = ler(v).fone.replace('+', ''), d = String(v == null ? '' : v).replace(/\D/g, ''); return f || (d.length >= 12 && d.length <= 15 ? d : ''); }
  /* Para saber se é a mesma pessoa. Brasil: DDD + 8 últimos (o 9 a mais não separa). Outro país: o número inteiro. */
  function chave(v) { const f = ler(v).fone; return !f ? '' : f[0] === '+' ? f : f.slice(2, 4) + f.slice(-8); }
  const PAISES = 'AF93Afeganistão|ZA27África do Sul|AL355Albânia|DE49Alemanha|AD376Andorra|AO244Angola|AI1Anguila|AG1Antígua e Barbuda|SA966Arábia Saudita|DZ213Argélia|AR54Argentina|AM374Armênia|AW297Aruba|AU61Austrália|AT43Áustria|AZ994Azerbaijão|BS1Bahamas|BD880Bangladesh|BB1Barbados|BH973Barein|BE32Bélgica|BZ501Belize|BJ229Benin|BM1Bermudas|BY375Bielorrússia|BO591Bolívia|BA387Bósnia e Herzegovina|BW267Botsuana|BR55Brasil|BN673Brunei|BG359Bulgária|BF226Burquina Faso|BI257Burundi|BT975Butão|CV238Cabo Verde|CM237Camarões|KH855Camboja|CA1Canadá|QA974Catar|KZ7Cazaquistão|TD235Chade|CL56Chile|CN86China|CY357Chipre|VA39Cidade do Vaticano|CO57Colômbia|KM269Comores|KP850Coreia do Norte|KR82Coreia do Sul|CI225Costa do Marfim|CR506Costa Rica|HR385Croácia|CU53Cuba|CW599Curaçao|DK45Dinamarca|DJ253Djibuti|DM1Dominica|EG20Egito|SV503El Salvador|AE971Emirados Árabes Unidos|EC593Equador|ER291Eritreia|SK421Eslováquia|SI386Eslovênia|ES34Espanha|SZ268Essuatíni|US1Estados Unidos (EUA)|EE372Estônia|ET251Etiópia|FJ679Fiji|PH63Filipinas|FI358Finlândia|FR33França|GA241Gabão|GM220Gâmbia|GH233Gana|GE995Geórgia|GI350Gibraltar|GD1Granada|GR30Grécia|GL299Groenlândia|GP590Guadalupe|GU1Guam|GT502Guatemala|GG44Guernsey|GY592Guiana|GF594Guiana Francesa|GN224Guiné|GQ240Guiné Equatorial|GW245Guiné-Bissau|HT509Haiti|NL31Holanda (Países Baixos)|HN504Honduras|HK852Hong Kong|HU36Hungria|YE967Iêmen|CX61Ilha Christmas|IM44Ilha de Man|NF672Ilha Norfolk|AX358Ilhas Åland|KY1Ilhas Cayman|CC61Ilhas Cocos|CK682Ilhas Cook|FO298Ilhas Faroé|FK500Ilhas Malvinas|MP1Ilhas Marianas do Norte|MH692Ilhas Marshall|SB677Ilhas Salomão|TC1Ilhas Turcas e Caicos|VI1Ilhas Virgens Americanas|VG1Ilhas Virgens Britânicas|IN91Índia|ID62Indonésia|IR98Irã|IQ964Iraque|IE353Irlanda|IS354Islândia|IL972Israel|IT39Itália|JM1Jamaica|JP81Japão|JE44Jersey|JO962Jordânia|XK383Kosovo|KW965Kuwait|LA856Laos|LS266Lesoto|LV371Letônia|LB961Líbano|LR231Libéria|LY218Líbia|LI423Liechtenstein|LT370Lituânia|LU352Luxemburgo|MO853Macau|MK389Macedônia do Norte|MG261Madagascar|MY60Malásia|MW265Malaui|MV960Maldivas|ML223Mali|MT356Malta|MA212Marrocos|MQ596Martinica|MU230Maurício|MR222Mauritânia|YT262Mayotte|MX52México|MM95Mianmar|FM691Micronésia|MZ258Moçambique|MD373Moldávia|MC377Mônaco|MN976Mongólia|ME382Montenegro|MS1Montserrat|NA264Namíbia|NR674Nauru|NP977Nepal|NI505Nicarágua|NE227Níger|NG234Nigéria|NU683Niue|NO47Noruega|NC687Nova Caledônia|NZ64Nova Zelândia|OM968Omã|BQ599Países Baixos Caribenhos|PW680Palau|PS970Palestina|PA507Panamá|PG675Papua-Nova Guiné|PK92Paquistão|PY595Paraguai|PE51Peru|PF689Polinésia Francesa|PL48Polônia|PR1Porto Rico|PT351Portugal|KE254Quênia|KG996Quirguistão|KI686Quiribati|GB44Reino Unido (Inglaterra)|CF236República Centro-Africana|CD243República Democrática do Congo|CG242República do Congo|DO1República Dominicana|CZ420República Tcheca|RE262Reunião|RO40Romênia|RW250Ruanda|RU7Rússia|EH212Saara Ocidental|WS685Samoa|AS1Samoa Americana|SM378San Marino|SH290Santa Helena|LC1Santa Lúcia|BL590São Bartolomeu|KN1São Cristóvão e Névis|MF590São Martinho|PM508São Pedro e Miquelão|ST239São Tomé e Príncipe|VC1São Vicente e Granadinas|SC248Seicheles|SN221Senegal|SL232Serra Leoa|RS381Sérvia|SG65Singapura|SX1Sint Maarten|SY963Síria|SO252Somália|LK94Sri Lanka|SD249Sudão|SS211Sudão do Sul|SE46Suécia|CH41Suíça|SR597Suriname|SJ47Svalbard e Jan Mayen|TJ992Tadjiquistão|TH66Tailândia|TW886Taiwan|TZ255Tanzânia|IO246Território Britânico do Oceano Índico|TL670Timor-Leste|TG228Togo|TK690Tokelau|TO676Tonga|TT1Trinidad e Tobago|TN216Tunísia|TM993Turcomenistão|TR90Turquia|TV688Tuvalu|UA380Ucrânia|UG256Uganda|UY598Uruguai|UZ998Uzbequistão|VU678Vanuatu|VE58Venezuela|VN84Vietnã|WF681Wallis e Futuna|ZM260Zâmbia|ZW263Zimbábue'.split('|').map(x => { const m = /^([A-Z]{2})(\d+)(.+)$/.exec(x); return { iso: m[1], cc: m[2], nome: m[3] }; });
  const TOPO = ['BR', 'PT', 'US', 'PY', 'AR', 'UY', 'ES', 'IT', 'GB', 'IE', 'JP', 'AO'], por = iso => PAISES.find(p => p.iso === iso), PRINCIPAL = { 1: 'US', 7: 'RU', 39: 'IT', 44: 'GB', 47: 'NO', 61: 'AU', 212: 'MA', 262: 'RE', 358: 'FI', 590: 'GP', 599: 'CW' };
  const LISTA = TOPO.map(por).concat(PAISES.filter(p => TOPO.indexOf(p.iso) < 0));
  const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const nativo = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  let aberto = null, fechou = 0;
  function estilo() {
    if (document.getElementById('mfoneCss')) return;
    const s = document.createElement('style'); s.id = 'mfoneCss';
    s.textContent = '.mfone{display:flex!important;gap:6px;align-items:stretch;width:100%;min-width:0;box-sizing:border-box}.mfone>input{flex:1 1 0!important;min-width:0!important;width:auto!important;margin:0!important}' +
      '.mfone>button{order:-1;flex:none!important;width:auto!important;min-width:0!important;margin:0!important;padding:0 10px!important;font:600 14px/1 system-ui,sans-serif!important;cursor:pointer;white-space:nowrap;box-shadow:none!important;text-transform:none!important;letter-spacing:0!important}' +
      '.mfone>button:focus-visible,.mfonePop :focus-visible{outline:2px solid #4fc3ff!important;outline-offset:1px}.mfone>button:disabled{opacity:.55;cursor:default}' +
      '.mfonePop{position:fixed;inset:auto;margin:0;z-index:2147483000;width:min(330px,calc(100vw - 16px));box-sizing:border-box;padding:8px;border:1px solid #35506e;border-radius:12px;background:#0d1b2c;color:#fff;box-shadow:0 14px 40px rgba(0,0,0,.55);font:15px/1.3 system-ui,sans-serif;text-align:left}.mfonePop.solto{position:static;width:100%;margin-top:6px}' +
      '.mfonePop input{display:block!important;width:100%!important;box-sizing:border-box!important;margin:0 0 6px!important;padding:10px 12px!important;border:1px solid #35506e!important;border-radius:9px!important;background:#071221!important;color:#fff!important;font:16px/1.2 system-ui,sans-serif!important;text-align:left!important}' +
      '.mfonePop [role=listbox]{max-height:260px;overflow:auto;overscroll-behavior:contain}.mfonePop [role=option]{display:flex!important;justify-content:space-between;gap:10px;width:100%!important;min-height:42px;margin:0!important;padding:9px 10px!important;border:0!important;border-radius:8px!important;background:none!important;color:#fff!important;font:15px/1.3 system-ui,sans-serif!important;text-align:left!important;text-transform:none!important;cursor:pointer;box-shadow:none!important}' +
      '.mfonePop [role=option] span{color:#a9c0d8;white-space:nowrap}.mfonePop [role=option]:hover,.mfonePop [role=option]:focus{background:#1b3654!important}.mfonePop [aria-selected=true]{background:#14436b!important}.mfonePop hr{border:0;border-top:1px solid #274058;margin:5px 0}.mfonePop p{margin:8px 10px;color:#a9c0d8}';
    document.head.appendChild(s);
  }
  /* País do que está escrito: null quando o código ainda está incompleto. */
  function pais(el) {
    const r = ler(nativo.get.call(el)); if (!r.cc) return null;
    if (r.cc === '55') return por('BR');
    const x = por(el._mfIso || ''); return x && x.cc === r.cc ? x : por(PRINCIPAL[r.cc] || (PAISES.find(p => p.cc === r.cc) || {}).iso);
  }
  function mostra(el) {
    const b = el._mfBt; if (!b) return; const p = pais(el), t = (p ? p.iso + ' +' + p.cc : 'País') + ' ▾';
    if (b.textContent !== t) { b.textContent = t; b.setAttribute('aria-label', p ? 'País do telefone: ' + p.nome + ', +' + p.cc + '. Trocar' : 'Escolher o país do telefone'); b.title = p ? p.nome : ''; }
  }
  function escolhe(el, p) {
    const r = ler(nativo.get.call(el)), n = r.n; el._mfIso = p.iso; fecha();
    el.value = p.cc === '55' ? n : '+' + p.cc + ' ' + n; el.dispatchEvent(new Event('input', { bubbles: true })); mostra(el);
    el.focus(); try { const f = nativo.get.call(el).length; el.setSelectionRange(f, f); } catch (_) {}
  }
  function fecha() { const a = aberto; if (!a) return; aberto = null; fechou = Date.now(); a.solta(); a.pop.remove(); a.bt.setAttribute('aria-expanded', 'false'); }
  function abre(el) {
    const era = aberto && aberto.el === el; fecha(); if (era) return;
    const bt = el._mfBt, pop = document.createElement('div'), q = document.createElement('input'), l = document.createElement('div'), topo = 'showPopover' in pop, sel = pais(el);
    pop.className = 'mfonePop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Escolher o país do telefone');
    q.type = 'search'; q.placeholder = 'Buscar país ou código'; q.setAttribute('aria-label', 'Buscar país ou código'); q.autocomplete = 'off'; l.setAttribute('role', 'listbox'); l.setAttribute('aria-label', 'Países'); pop.append(q, l);
    const pinta = () => {
      const t = norm(q.value).replace(/^\s*\+?\s*/, '').trim(), num = /^\d+$/.test(t), ve = LISTA.filter(p => !t || (num ? p.cc.indexOf(t) === 0 : norm(p.nome).indexOf(t) >= 0 || p.iso.toLowerCase() === t));
      l.textContent = ''; if (!ve.length) { const x = document.createElement('p'); x.textContent = 'Nenhum país com esse nome ou código.'; l.append(x); }
      ve.forEach((p, i) => { if (!t && i === TOPO.length) l.append(document.createElement('hr'));
        const o = document.createElement('button'), c = document.createElement('span'); o.type = 'button'; o.setAttribute('role', 'option'); o.tabIndex = -1; o.setAttribute('aria-selected', String(p === sel)); o.append(p.nome, c); c.textContent = '+' + p.cc; o.onclick = e => { e.preventDefault(); e.stopPropagation(); escolhe(el, p); }; l.append(o); });
      l.scrollTop = 0;
    };
    const lugar = () => { if (!topo) return; const r = el.parentNode.getBoundingClientRect(), h = pop.offsetHeight, w = pop.offsetWidth; if (!r.width) { fecha(); return; }
      pop.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px'; pop.style.top = (r.bottom + 6 + h > innerHeight && r.top - 6 - h > 0 ? r.top - 6 - h : r.bottom + 6) + 'px'; };
    const fora = e => { if (!pop.contains(e.target) && !bt.contains(e.target)) fecha(); };
    pop.addEventListener('keydown', e => {
      const op = [...l.querySelectorAll('[role=option]')], i = op.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); (op[i + 1] || op[0] || q).focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? op[i - 1] : q).focus(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (i >= 0) op[i].click(); else if (q.value.trim() && op[0]) op[0].click(); }
      else if (e.key === 'Tab') { fecha(); return; }
      e.stopPropagation();
    });
    ['input', 'click', 'keyup', 'change', 'pointerdown', 'mousedown'].forEach(n => pop.addEventListener(n, e => e.stopPropagation())); q.addEventListener('input', () => { pinta(); lugar(); });
    const esc = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); fecha(); bt.focus(); } }; // antes do Esc da janela que estiver por baixo
    if (topo) { pop.setAttribute('popover', 'manual'); (el.closest('dialog,[role=dialog]') || document.body).append(pop); } else { pop.classList.add('solto'); el.parentNode.after(pop); }
    aberto = { el, bt, pop, solta() { removeEventListener('keydown', esc, true); document.removeEventListener('pointerdown', fora, true); removeEventListener('scroll', lugar, true); removeEventListener('resize', lugar); } };
    pinta(); if (topo) pop.showPopover(); lugar(); bt.setAttribute('aria-expanded', 'true');
    addEventListener('keydown', esc, true); document.addEventListener('pointerdown', fora, true); addEventListener('scroll', lugar, true); addEventListener('resize', lugar);
    if (matchMedia('(pointer:fine)').matches) q.focus({ preventScroll: true });
  }
  function poe(el, v) { const r = ler(v); nativo.set.call(el, r.fone && r.cc !== '55' ? bonito(r.fone) : v); mostra(el); }
  function liga(el) {
    if (!el || el._mfBt || !el.parentNode) return el; estilo();
    const c = getComputedStyle(el), w = document.createElement('span'), b = document.createElement('button'), foco = document.activeElement === el;
    w.className = 'mfone'; w.style.margin = c.margin; b.type = 'button'; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false');
    b.style.cssText = 'background:' + c.backgroundColor + '!important;color:' + c.color + '!important;border:' + (parseFloat(c.borderTopWidth) || 1) + 'px solid ' + (parseFloat(c.borderTopWidth) ? c.borderTopColor : 'rgba(140,170,200,.4)') + '!important;border-radius:' + (c.borderTopLeftRadius || '8px') + '!important';
    el.parentNode.insertBefore(w, el); w.append(el, b); // o campo vem antes no código, para o <label> continuar apontando para ele
    el._mfBt = b; b.disabled = el.disabled; if (el.maxLength > 0 && el.maxLength < 26) el.maxLength = 26;
    b.onclick = e => { e.preventDefault(); e.stopPropagation(); if (!el.disabled) abre(el); };
    Object.defineProperty(el, 'value', { configurable: true, enumerable: true, get() { return nativo.get.call(el); }, set(v) { poe(el, v); } });
    el.addEventListener('input', () => mostra(el));
    el.addEventListener('blur', () => { const r = ler(nativo.get.call(el)); if (r.fone && r.cc !== '55') el.value = bonito(r.fone); });
    if (el.form) el.form.addEventListener('reset', () => setTimeout(() => mostra(el), 0));
    poe(el, nativo.get.call(el)); if (foco) el.focus(); return el;
  }
  function varre(n) { if (n.nodeType !== 1) return; if (n.matches('input[data-fone]')) liga(n); else if (n.firstElementChild) n.querySelectorAll('input[data-fone]').forEach(liga); }
  function comeca() { varre(document.documentElement); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(varre))).observe(document.documentElement, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', comeca); else comeca();
  return { ler: v => ler(v).fone, erro: v => { const r = ler(v); return r.fone ? '' : 'Confira o WhatsApp: ' + (r.erro || 'falta o número') + '.'; }, bonito: bonito, zap: zap, chave: chave, fora: v => ler(v).cc !== '55', liga };
})();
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
  /* semCaixa: quem chama põe o botão "Li e aceito" logo abaixo (Meus Jogos). O presente (g.html) continua com a caixinha. */
  function termos(cons, vaga, semCaixa) {
    const li = l => l.map(x => '<li>' + x + '</li>').join(''), p1 = vaga === 'primaria', ps5 = cons === 'PS5';
    const como = ['Você cria um <b>usuário novo</b> no seu ' + cons + ' e entra com a conta enviada pela MCO GAMES.',
      ps5 ? 'Nessa conta, você <b>' + (p1 ? 'HABILITA' : 'NÃO HABILITA') + '</b> o Compartilhamento do console e jogo offline.' : p1 ? 'Nessa conta, você <b>ATIVA</b> este console como seu PS4 principal.' : 'Nessa conta, você <b>NÃO ATIVA</b> este console como PS4 principal (não altere o PS4 principal).',
      p1 ? 'Depois de baixar, o jogo funciona no <b>seu usuário pessoal</b>.' : 'O jogo só abre <b>logado nessa conta</b> e com o ' + cons + ' conectado à internet.'];
    const regra = p1 ? 'Use a conta <b>somente</b> para baixar o jogo e jogar no seu usuário pessoal.' : 'Jogue <b>sempre logado nesta conta</b>: em outro usuário o jogo não abre.';
    return '<div class="quadro rola" tabindex="0" role="region" aria-label="Termos da vaga"><h3>Como funciona</h3><ul>' + li(como) + '</ul><h3>Regras de uso</h3><ol>' + li(COMUNS.concat([regra])) + '</ol><h3>Garantia</h3><ul>' + li(GARANTIA) + '</ul></div>' +
      (semCaixa ? '<p class="sub">Ao tocar no botão abaixo, você aceita os termos da vaga <b>' + nomeVaga(vaga) + '</b> do <b>' + cons + '</b>.</p>' : '<label class="termo"><input type="checkbox" id="li"><span>Li e aceito os termos da vaga <b>' + nomeVaga(vaga) + '</b> do <b>' + cons + '</b>.</span></label>');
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
    const i = e.target; if (/^\s*\(?(\+|00)/.test(i.value)) return; let d = i.value.replace(/\D/g, ''); if (d.length > 11 && d.slice(0, 2) === '55') d = d.slice(2); d = d.slice(0, 11);
    if (i.selectionStart !== i.value.length && e.inputType) return;
    i.value = d.length <= 2 ? (d ? '(' + d : '') : d.length <= 6 ? '(' + d.slice(0, 2) + ') ' + d.slice(2) : '(' + d.slice(0, 2) + ') ' + d.slice(2, d.length - 4) + '-' + d.slice(-4);
  }
  const fone = v => '<label class="c">Seu WhatsApp<input id="fone" data-fone type="tel" inputmode="tel" autocomplete="tel-national" placeholder="(99) 99999-9999" maxlength="26" required value="' + esc(v || '') + '"></label>';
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

// Marcações da tela de autenticação; regras de login continuam no controlador.
export function loginTemplate({ local }) {
  return `<div class="entrada"><div class="painel">
<div class="logo"><img src="imgs/logo-ordo.png" alt="Ordo Realitas" class="emblema"></div><h1>ORDO REALITAS</h1><p class="sub">Arquivo de Catalogação Paranormal</p>
<div class="selo">Acesso restrito</div>
<p class="boot">&gt; Sistema de registros sigiloso<br>&gt; Identifique-se para continuar<span class="cursor">_</span></p>
<label>Nome do agente<input id="n" maxlength="60" autocomplete="off" placeholder="Digite seu nome" onkeydown="if(event.key==='Enter')entrar()"></label>
<button class="pri" onclick="entrar()">Entrar como Player</button><button class="sec" onclick="entrar(true)">Acesso do Mestre</button>
${local ? '<p class="nota">Modo de teste: dados salvos só neste navegador.</p>' : ""}
<p class="nota">Conexão monitorada · Nível de acesso: classificado</p></div></div>`;
}

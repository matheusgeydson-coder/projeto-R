// Inicialização do aplicativo e composição das telas.
let sb, LOCAL, $;
let ST, AM, E, AT, PER;
      // Encerra a sessão atual após concluir gravações pendentes.
      async function trocar() {
        await flush();
        await flushA();
        await sb.auth.signOut();
        history.replaceState(null, "", location.pathname);
        rota();
      }

      // Utilitários comuns: escapam HTML, mostram avisos e tratam erros de backend.
      const esc = (v) =>
        String(v ?? "").replace(
          /[&<>"']/g,
          (c) => "&#" + c.charCodeAt(0) + ";",
        );
      let eu,
        grupos = [],
        P,
        etapa = 0,
        timer,
        fila = Promise.resolve(),
        vez = 0;
      const val = (k) =>
        k === "grupo_id" || k === "ameaca" ? P[k] : P.dados[k];
      const grupo = (id) =>
        grupos.find((g) => g.id == id) || {
          nome: "Sem grupo",
          simbolo: "?",
          cor: "#555",
        };
      const aviso = (t) => {
        $("#msg").textContent = t;
        clearTimeout(aviso.t);
        aviso.t = setTimeout(
          () => ($("#msg").textContent = ""),
          t.startsWith("FALHA") || t.startsWith("ACESSO NEGADO") ? 15000 : 3500,
        );
      };
      async function q(p) {
        const { data, error } = await p;
        if (error) {
          aviso("FALHA: " + error.message);
          throw error;
        }
        return data;
      }
      const op = () => eu.role === "operador";
      const pode = (p) =>
        op() ||
        (p.dono === eu.id && ["rascunho", "rejeitado"].includes(p.status));
      async function url(path) {
        if (!path) return "";
        const { data } = await sb.storage
          .from("fotos")
          .createSignedUrl(path, 3600);
        return data?.signedUrl || "";
      }
      const img = async (p) => {
        const u = await url(p);
        return u ? `<img src="${esc(u)}" alt="Retrato">` : "";
      };

      const LOGO =
        '<img src="imgs/logo-ordo.png" alt="Ordo Realitas" class="emblema">';
      // Exibe o formulário inicial quando não existe sessão autenticada.
      function login() {
        $("#nav").innerHTML = "";
        $("#app").innerHTML = `<div class="entrada"><div class="painel">
<div class="logo">${LOGO}</div><h1>ORDO REALITAS</h1><p class="sub">Arquivo de Catalogação Paranormal</p>
<div class="selo">Acesso restrito</div>
<p class="boot">> Sistema de registros sigiloso<br>> Identifique-se para continuar<span class="cursor">_</span></p>
<label>Nome do agente<input id="n" maxlength="60" autocomplete="off" placeholder="Digite seu nome" onkeydown="if(event.key==='Enter')entrar()"></label>
<button class="pri" onclick="entrar()">Entrar como Player</button><button class="sec" onclick="entrar(true)">Acesso do Mestre</button>
${LOCAL ? '<p class="nota">Modo de teste: dados salvos só neste navegador.</p>' : ""}
<p class="nota">Conexão monitorada · Nível de acesso: classificado</p></div></div>`;
      }
      async function entrar(mestre) {
        const nome = mestre ? "Mestre" : $("#n").value.trim();
        if (!nome) return aviso("Informe seu nome.");
        if (!mestre && nome.toLowerCase() === "mestre")
          return aviso("Esse nome é reservado ao Mestre.");
        await q(sb.auth.signInAnonymously({ options: { data: { nome } } }));
        if (mestre) {
          const { error } = await sb.rpc("virar_mestre");
          if (error) {
            await sb.auth.signOut();
            return aviso("ACESSO NEGADO: " + error.message);
          }
        }
        aviso("ACESSO AUTORIZADO");
        rota();
      }

      // Interpreta a rota da URL, carrega os dados comuns e seleciona a tela.
      async function rota() {
        const v = ++vez;
        await flush();
        await flushA();
        const {
          data: { session },
        } = await sb.auth.getSession();
        if (!session) return login();
        $("#app").innerHTML =
          '<p>Digitalizando arquivos…</p><div class="scan"></div>';
        eu = await q(
          sb.from("profiles").select().eq("id", session.user.id).single(),
        );
        grupos = await q(sb.from("grupos").select().order("id"));
        if (v !== vez) return;
        $("#nav").innerHTML =
          `<a href="#">Terminal</a><a href="#novo">Criar personagem</a><a href="#registros">Meus registros</a><a href="#agentes">Agentes</a>${op() ? '<a href="#central">Central de Inteligência</a><a href="#usuarios">Usuários</a><a href="#grupos">Grupos</a>' : ""}${LOCAL ? '<a href="javascript:trocar()">Trocar perfil</a>' : ""}`;
        const [r, id] = location.hash.slice(1).split("/");
        if (r === "novo") {
          const p = await q(
            sb.from("personagens").insert({}).select().single(),
          );
          etapa = 0;
          location.replace("#editar/" + p.id);
        } else if (r === "editar") {
          P = await q(sb.from("personagens").select().eq("id", id).single());
          pode(P) ? editor() : location.replace("#ficha/" + id);
        } else if (r === "ficha") ficha(id);
        else if (r === "registros") lista(eu.id, "Meus registros");
        else if (r === "agentes") listaAgentes();
        else if (r === "agente") fichaAgente(id);
        else if (r === "central" && op()) central();
        else if (r === "usuarios" && op()) {
          const u = await q(sb.from("profiles").select().order("nome"));
          $("#app").innerHTML =
            "<h1>Usuários</h1>" +
            u
              .map(
                (x) =>
                  `<p><a href="#usuario/${x.id}">${esc(x.nome || x.email)}</a> (código ${x.id.slice(0, 8)}, ${x.role})</p>`,
              )
              .join("");
        } else if (r === "usuario" && op()) {
          const u = await q(sb.from("profiles").select().eq("id", id).single());
          lista(id, "Registros de " + (u.nome || u.email));
        } else if (r === "grupos" && op()) telaGrupos();
        else
          $("#app").innerHTML =
            `<div class="selo">Acesso autorizado</div><h1>Terminal de catalogação</h1><p>${esc(eu.nome || eu.email)}, credencial de ${eu.role}, código ${eu.id.slice(0, 8)}. Todo indivíduo ligado ao ocultismo deve ser registrado.</p><div class="grade"><a class="card" href="#novo">Catalogar indivíduo</a><a class="card" href="#registros">Consultar meus registros</a><a class="card" href="#agentes">Fichas de agentes</a>${op() ? '<a class="card" href="#central">Abrir Central de Inteligência</a>' : ""}</div>`;
      }

      // Personagens: cartões, listagens, central, editor, ficha e moderação.
      async function cartoes(l) {
        return (
          await Promise.all(
            l.map(async (p) => {
              const g = grupo(p.grupo_id),
                d = p.dados;
              return `<a class="card" style="--c:${esc(g.cor)}" href="#ficha/${p.id}">${await img(d.foto)}<h3>${esc(d.nome || "Sem nome")}</h3>${esc(d.codinome)}<br>${esc(g.simbolo)} ${esc(g.nome)}<br>${p.numero}<br><b>${ST[p.status]}</b></a>`;
            }),
          )
        ).join("");
      }
      async function lista(dono, titulo) {
        const l = await q(
          sb
            .from("personagens")
            .select()
            .eq("dono", dono)
            .order("criado", { ascending: false }),
        );
        let h = `<h1>${esc(titulo)}</h1>`;
        for (const s in ST) {
          const x = l.filter((p) => p.status === s);
          h += `<h2>${ST[s]} (${x.length})</h2><div class="grade">${await cartoes(x)}</div>`;
        }
        $("#app").innerHTML = h;
      }

      async function central() {
        const [l, u, hist] = await Promise.all([
          q(
            sb
              .from("personagens")
              .select()
              .order("criado", { ascending: false }),
          ),
          q(sb.from("profiles").select()),
          q(
            sb
              .from("historico")
              .select()
              .order("id", { ascending: false })
              .limit(50),
          ),
        ]);
        const quem = (id) => {
          const x = u.find((a) => a.id === id);
          return x ? x.nome || x.email : "?";
        };
        const sel = (id, n, o) =>
          `<select id="${id}" aria-label="${n}"><option value="">${n}</option>${o.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join("")}</select>`;
        $("#app").innerHTML =
          `<h1>Central de Inteligência</h1><input id="b" placeholder="Nome, codinome ou número">${sel(
            "fg",
            "Todos os grupos",
            grupos.map((g) => [g.id, g.nome]),
          )}${sel(
            "fa",
            "Todas as ameaças",
            AM.map((a) => [a, a]),
          )}${sel("fs", "Todos os status", Object.entries(ST))}${sel(
            "fu",
            "Todos os usuários",
            u.map((x) => [x.id, x.nome || x.email]),
          )}<div id="res" class="grade"></div><h2>Histórico de alterações</h2>${hist.map((h) => `<p>${new Date(h.criado).toLocaleString("pt-BR")}: ${h.numero}, ${esc(h.acao)} (${esc(quem(h.autor))})</p>`).join("")}`;
        let n = 0;
        const filtra = async () => {
          const t = $("#b").value.toLowerCase(),
            vz = ++n;
          const h = await cartoes(
            l.filter(
              (p) =>
                `${p.dados.nome} ${p.dados.codinome} ${p.numero}`
                  .toLowerCase()
                  .includes(t) &&
                [
                  ["fg", "grupo_id"],
                  ["fa", "ameaca"],
                  ["fs", "status"],
                  ["fu", "dono"],
                ].every(
                  ([i, k]) =>
                    !$("#" + i).value || String(p[k]) === $("#" + i).value,
                ),
            ),
          );
          if (vz === n && $("#res"))
            $("#res").innerHTML = h || "Nenhum registro encontrado.";
        };
        ["b", "fg", "fa", "fs", "fu"].forEach(
          (i) => ($("#" + i).oninput = filtra),
        );
        filtra();
      }

      function campo({ k, n, t, o }) {
        const v = val(k) ?? "";
        let c;
        if (t === "area") c = `<textarea data-k="${k}">${esc(v)}</textarea>`;
        else if (t === "select" || t === "grupo") {
          const l =
            t === "grupo"
              ? grupos.map((g) => [
                  g.id,
                  g.simbolo + " " + g.nome + ": " + g.descricao,
                ])
              : o.map((x) => [x, x]);
          c = `<select data-k="${k}"><option value="">Selecione</option>${l.map(([a, b]) => `<option value="${a}" ${a == v ? "selected" : ""}>${esc(b)}</option>`).join("")}</select>`;
        } else if (t.startsWith("foto"))
          c = `<input type="file" accept="image/png,image/jpeg,image/webp" ${t === "fotos" ? "multiple" : ""} onchange="envia(this,'${k}')"><small>${[].concat(v || []).length} imagem(ns) anexada(s)</small>`;
        else c = `<input type="${t}" data-k="${k}" value="${esc(v)}">`;
        return `<label>${n}${c}</label>`;
      }
      // Monta o formulário de personagem e liga os campos ao salvamento automático.
      async function editor() {
        const fim = etapa === E.length;
        $("#app").innerHTML =
          `<h1>Registro ${P.numero}</h1>${[...E.map((e) => e[0]), "Revisão"].map((n, i) => `<button class="${i === etapa ? "on" : ""}" onclick="ir(${i})">${i + 1}. ${n}</button>`).join("")}<small id="salvo"></small><div id="corpo" class="${fim ? "" : "form"}">${fim ? await documento(P) : E[etapa][1].map(campo).join("")}</div>
${etapa ? `<button onclick="ir(${etapa - 1})">Voltar</button>` : ""}${fim ? `<button onclick="salvarSair()">${op() ? "Salvar" : "Salvar sem enviar"}</button>${P.status !== "pendente" && P.dono === eu.id ? '<button onclick="enviar()">Enviar para registro</button>' : ""}` : `<button onclick="ir(${etapa + 1})">Avançar</button>`}`;
        document.querySelectorAll("[data-k]").forEach(
          (el) =>
            (el.oninput = () => {
              const k = el.dataset.k;
              if (k === "grupo_id" || k === "ameaca") P[k] = el.value || null;
              else P.dados[k] = el.value;
              agenda();
            }),
        );
      }
      function agenda() {
        clearTimeout(timer);
        timer = setTimeout(flush, 800);
        if ($("#salvo")) $("#salvo").textContent = " alterações pendentes";
      }
      function flush() {
        if (!timer) return fila;
        clearTimeout(timer);
        timer = 0;
        const { id, dados, grupo_id, ameaca } = P;
        return (fila = fila
          .then(async () => {
            await q(
              sb
                .from("personagens")
                .update({ dados, grupo_id, ameaca })
                .eq("id", id)
                .select()
                .single(),
            );
            if ($("#salvo")) $("#salvo").textContent = " salvo";
          })
          .catch(() => {}));
      }
      async function ir(i) {
        await flush();
        etapa = i;
        editor();
      }
      async function envia(el, k) {
        aviso("Digitalizando imagem…");
        const alvo = P,
          novos = [];
        for (const file of el.files) {
          const path = `${alvo.dono}/${crypto.randomUUID()}`;
          await q(sb.storage.from("fotos").upload(path, file));
          novos.push(path);
        }
        alvo.dados[k] =
          k === "galeria" ? [...(alvo.dados[k] || []), ...novos] : novos[0];
        if (alvo !== P) return;
        agenda();
        await flush();
        editor();
      }
      async function salvarSair() {
        await flush();
        aviso("Arquivo salvo");
        location.hash = "ficha/" + P.id;
      }
      async function enviar() {
        if (!P.dados.nome || !P.grupo_id)
          return aviso("Preencha o nome e o grupo antes de enviar.");
        timer = timer || 1;
        await flush();
        await q(
          sb
            .from("personagens")
            .update({
              dados: P.dados,
              grupo_id: P.grupo_id,
              ameaca: P.ameaca,
              status: "pendente",
            })
            .eq("id", P.id)
            .select()
            .single(),
        );
        aviso("INDIVÍDUO CATALOGADO");
        location.hash = "ficha/" + P.id;
      }

      async function documento(p) {
        const g = grupo(p.grupo_id),
          d = p.dados,
          nivel = AM.indexOf(p.ameaca) + 1;
        const dado = (n, v) =>
          v ? `<div><dt>${n}</dt><dd>${esc(v)}</dd></div>` : "";
        const parte = (titulo, lista) => {
          const h = lista
            .filter(([k]) => d[k])
            .map(([k, n]) => `<h4>${n}</h4><p>${esc(d[k])}</p>`)
            .join("");
          return h ? `<section><h3>${titulo}</h3>${h}</section>` : "";
        };
        const textosDe = (i) =>
          E[i][1].filter((c) => c.t === "area").map((c) => [c.k, c.n]);
        const galeria = (await Promise.all((d.galeria || []).map(img))).join(
          "",
        );
        return `<article class="doc" style="--g:${esc(g.cor)}">
<header><span>${esc(g.simbolo)} ${esc(g.nome)}</span><span>${p.numero}</span></header>
<div class="topo"><figure>${(await img(d.foto)) || "<div>Sem retrato</div>"}</figure>
<div><div class="selo">Confidencial</div><h2>${esc(d.nome || "Indivíduo não identificado")}</h2>${d.codinome ? `<p class="apelido">“${esc(d.codinome)}”</p>` : ""}
<dl>${dado("Idade", d.idade)}${dado("Origem", d.origem)}${dado("Altura", d.altura)}${dado("Classe", d.classe)}${dado("Elemento", d.elemento)}${dado("NEX", d.nex && d.nex + "%")}${dado("Classificação", d.classificacao)}${dado("Paradeiro", d.paradeiro)}${dado("Status", ST[p.status])}</dl></div></div>
<div class="ameaca">Ameaça: <b>${esc(p.ameaca || "não avaliada")}</b><div>${AM.map((a, i) => `<i class="${i < nivel ? "cheio" : ""}"></i>`).join("")}</div></div>
${parte("Registro criminal", textosDe(4))}${parte("Capacidades paranormais", textosDe(3))}${parte("Histórico", textosDe(2))}${parte("Aparência", textosDe(1))}
${galeria ? `<section><h3>Evidências fotográficas</h3><div class="grade">${galeria}</div></section>` : ""}${p.agente ? `<div class="rodape">Relatório redigido por<br><b>${esc(p.agente)}</b></div>` : ""}</article>`;
      }
      // Mostra os detalhes de um personagem, observações e ações permitidas.
      async function ficha(id) {
        const p = await q(
          sb.from("personagens").select().eq("id", id).single(),
        );
        let h =
          (await documento(p)) +
          `<button onclick="print()">Exportar PDF</button>`;
        if (pode(p))
          h += `<button onclick="etapa=0;location.hash='editar/${id}'">Editar</button><button onclick="excluir('${id}')">Excluir</button>`;
        if (op()) {
          const [u, obs] = await Promise.all([
            q(sb.from("profiles").select().eq("id", p.dono).single()),
            q(sb.from("observacoes").select().eq("personagem", id).order("id")),
          ]);
          h += `<section class="adm"><h2>Administração</h2><label>Agente redator do relatório<input id="agente" maxlength="80" value="${esc(p.agente)}"></label><button onclick="salvaAgente('${id}')">Salvar agente</button><p>Conta responsável: <a href="#usuario/${u.id}">${esc(u.nome || u.email)}</a></p>${["aprovado", "rejeitado", "arquivado"].map((s) => `<button onclick="status('${id}','${s}')">${{ aprovado: "Aprovar", rejeitado: "Rejeitar", arquivado: "Arquivar" }[s]}</button>`).join("")}${obs.map((o) => `<p>${esc(o.texto)}</p>`).join("")}<label>Observação administrativa (visível só a operadores)<textarea id="obs"></textarea></label><button onclick="anotar('${id}')">Adicionar observação</button></section>`;
        }
        $("#app").innerHTML = h;
      }
      async function status(id, s) {
        await q(
          sb
            .from("personagens")
            .update({ status: s })
            .eq("id", id)
            .select()
            .single(),
        );
        aviso("Registro: " + ST[s]);
        ficha(id);
      }
      async function salvaAgente(id) {
        await q(
          sb
            .from("personagens")
            .update({ agente: $("#agente").value.trim() || null })
            .eq("id", id)
            .select()
            .single(),
        );
        aviso("Agente redator registrado");
        ficha(id);
      }
      async function anotar(id) {
        const texto = $("#obs").value.trim();
        if (!texto) return;
        await q(sb.from("observacoes").insert({ personagem: id, texto }));
        aviso("Observação anexada");
        ficha(id);
      }
      async function excluir(id) {
        if (!confirm("Excluir este registro permanentemente?")) return;
        await q(sb.from("personagens").delete().eq("id", id).select().single());
        aviso("Registro excluído");
        location.hash = "registros";
      }

      // Renderiza a administração dos grupos disponíveis para os personagens.
      function telaGrupos() {
        $("#app").innerHTML =
          '<h1>Grupos</h1><div class="grade">' +
          grupos
            .map(
              (g) =>
                `<div class="card" style="--c:${esc(g.cor)}">${["nome", "simbolo", "cor", "descricao"].map((k) => `<label>${{ nome: "Nome", simbolo: "Símbolo", cor: "Cor", descricao: "Descrição" }[k]}<input id="${k}${g.id}" type="${k === "cor" ? "color" : "text"}" value="${esc(g[k])}"></label>`).join("")}<button onclick="salvaGrupo(${g.id})">Salvar grupo</button></div>`,
            )
            .join("") +
          "</div>";
      }
      async function salvaGrupo(id) {
        const d = {};
        for (const k of ["nome", "simbolo", "cor", "descricao"])
          d[k] = $("#" + k + id).value;
        await q(sb.from("grupos").update(d).eq("id", id).select().single());
        aviso("Grupo salvo");
        rota();
      }
      // ---- AGENTES (ficha jogável) ----
      const get = (o, p) => p.split(".").reduce((a, k) => a?.[k], o);
      // Agentes: auxiliares da ficha, cálculos automáticos, autosalvamento e navegação por abas.
      function set(o, p, v) {
        const ks = p.split(".");
        ks.slice(0, -1).forEach((k, i) => {
          o = o[k] ??= /^\d+$/.test(ks[i + 1]) ? [] : {};
        });
        o[ks.at(-1)] = v;
      }
      const inp = (p, t = "text", ph = "") =>
        `<input data-p="${p}" type="${t}" placeholder="${ph}" value="${esc(get(A.dados, p))}">`;
      const L = (n, p, t, c = "") =>
        `<label class="${c}">${n}${inp(p, t)}</label>`;
      const linhas = (p, n, cols) =>
        Array.from(
          { length: n },
          (_, i) =>
            `<div class="lin" style="--c:${cols.length}">${cols.map(([k, ph]) => inp(`${p}.${i}.${k}`, "text", ph)).join("")}</div>`,
        ).join("");
      const linhaPer = ([nm, at, fl]) => {
        const k = nm
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, ""),
          t = get(A.dados, "pericias." + k + ".t");
        return `<div class="per" data-r="${k},${at}"><span>${nm}${fl & 2 ? "*" : ""}${fl & 1 ? "+" : ""}</span><b>${at.toUpperCase()}</b><select data-p="pericias.${k}.t">${["Destreinado", "Treinado +5", "Veterano +10", "Expert +15"].map((x, i) => `<option value="${i * 5}" ${t == i * 5 ? "selected" : ""}>${x}</option>`).join("")}</select>${inp("pericias." + k + ".o", "number", "Outros")}<output></output></div>`;
      };
      function calc() {
        const d = A.dados,
          n = (k) => +get(d, "atrib." + k) || 0;
        document.querySelectorAll("[data-r]").forEach((r) => {
          const [k, at] = r.dataset.r.split(","),
            b =
              (+get(d, "pericias." + k + ".t") || 0) +
              (+get(d, "pericias." + k + ".o") || 0);
          r.querySelector("output").textContent =
            `${n(at) || "2↓"}d20 ${b < 0 ? "-" : "+"} ${Math.abs(b)}`;
        });
        $("#def").textContent =
          10 + n("agi") + (+d.def_equip || 0) + (+d.def_outros || 0);
      }
      const agendaA = () => {
        clearTimeout(timerA);
        timerA = setTimeout(flushA, 800);
        if ($("#salvo")) $("#salvo").textContent = " alterações pendentes";
      };
      function flushA() {
        if (!timerA) return filaA;
        clearTimeout(timerA);
        timerA = 0;
        const { id, dados } = A;
        return (filaA = filaA
          .then(async () => {
            await q(
              sb
                .from("agentes")
                .update({ dados })
                .eq("id", id)
                .select()
                .single(),
            );
            if ($("#salvo")) $("#salvo").textContent = " salvo";
          })
          .catch(() => {}));
      }
      let ab = 0;
      const passo = (p) =>
        `<div class="passo"><button type="button" aria-label="Diminuir" onclick="mexe('${p}',-1)">−</button>${inp(p, "number")}<button type="button" aria-label="Aumentar" onclick="mexe('${p}',1)">+</button></div>`;
      function mexe(p, d) {
        const el = document.querySelector(`[data-p="${p}"]`);
        el.value = (+el.value || 0) + d;
        el.dispatchEvent(new Event("input"));
        navigator.vibrate?.(8);
      }
      const larga = matchMedia("(min-width:900px)");
      larga.onchange = () => {
        if ($(".ag")) aba(0);
      };
      function gruposAba() {
        const n = document.querySelectorAll(".ag section").length;
        return larga.matches
          ? [[0, 1, 2, 3], ...Array.from({ length: n - 4 }, (_, i) => [i + 4])]
          : Array.from({ length: n }, (_, i) => [i]);
      }
      function aba(i) {
        const g = gruposAba(),
          ss = document.querySelectorAll(".ag section"),
          bs = document.querySelectorAll(".ag .barra");
        ab = Math.max(0, Math.min(g.length - 1, i));
        ss.forEach((x, j) => x.classList.toggle("on", g[ab].includes(j)));
        $("#abas").innerHTML = g
          .map(
            (x, k) =>
              `<button class="${k === ab ? "on" : ""}" onclick="aba(${k})">${x.length > 1 ? "Ficha" : bs[x[0]].textContent}</button>`,
          )
          .join("");
        $("#abas .on").scrollIntoView({ inline: "center", block: "nearest" });
        scrollTo({ top: 0 });
      }
      function swipe() {
        let x, y;
        const el = $(".ag");
        el.addEventListener(
          "touchstart",
          (e) => {
            x = e.touches[0].clientX;
            y = e.touches[0].clientY;
          },
          { passive: true },
        );
        el.addEventListener(
          "touchend",
          (e) => {
            if (e.target.closest("input,textarea,select")) return;
            const dx = e.changedTouches[0].clientX - x,
              dy = e.changedTouches[0].clientY - y;
            if (Math.abs(dx) > 70 && Math.abs(dy) < 50)
              aba(ab + (dx < 0 ? 1 : -1));
          },
          { passive: true },
        );
      }

      // Renderiza a ficha editável de agente, incluindo cálculos e abas internas.
      async function fichaAgente(id) {
        A = await q(sb.from("agentes").select().eq("id", id).single());
        const d = A.dados;
        $("#app").innerHTML =
          `<h1>${A.tipo === "npc" ? "Agente catalogado" : "Agente de player"} ${A.numero}</h1><small id="salvo"></small><div class="abas" id="abas"></div><div class="ag">
<section><div class="barra">Personagem</div><div class="g3">${L("Nome", "nome")}${L("Jogador", "jogador")}${L("Origem", "origem")}${L("Classe", "classe")}${L("NEX (%)", "nex", "number")}${L("Deslocamento", "desl")}${L("PE por rodada", "pe_rodada", "number")}</div></section>
<section><div class="barra">Atributos</div><div class="g5">${AT.map((a) => `<div class="atr">${a.toUpperCase()}${passo("atrib." + a)}</div>`).join("")}</div></section>
<section><div class="barra">Status</div><div class="g3">${[
            ["PV", "pv"],
            ["PE", "pe"],
            ["SAN", "san"],
          ]
            .map(
              ([n, k]) =>
                `<div>${n} (atual / máx.)<div class="lin" style="--c:2">${passo(k)}${passo(k + "m")}</div></div>`,
            )
            .join("")}</div>
<div class="g3"><div>Defesa <b id="def"></b> = 10 + AGI + <div class="lin" style="--c:2">${inp("def_equip", "number", "Equip.")}${inp("def_outros", "number", "Outros")}</div></div>${L("Proteção", "protecao")}${L("Resistências", "resistencias")}</div></section>
<section><div class="barra">Perícias</div>${PER.map(linhaPer).join("")}<small>+ penalidade de carga · * somente treinada · 2↓ = rola 2d20 e fica o pior</small></section>
<section><div class="barra">Ataques</div>${linhas("ataques", 5, [
            ["arma", "Arma"],
            ["teste", "Teste"],
            ["dano", "Dano"],
            ["crit", "Crítico / alcance / especial"],
          ])}</section>
<section><div class="barra">Habilidades e rituais</div>${L("DT de rituais", "dt", "number")}${linhas(
            "habilidades",
            10,
            [
              ["nome", "Nome"],
              ["custo", "Custo"],
              ["pag", "Pág."],
              ["desc", "Descritivo"],
            ],
          )}</section>
<section><div class="barra">Inventário</div><div class="g3">${L("Pontos de prestígio", "prestigio", "number")}${L("Patente", "patente")}${L("Limite de itens (I a IV)", "lim_itens")}${L("Limite de crédito", "credito")}${L("Carga máxima", "carga")}</div>${linhas(
            "itens",
            12,
            [
              ["n", "Item"],
              ["cat", "Categoria"],
              ["esp", "Espaços"],
            ],
          )}</section>
<section><div class="barra">Descrição</div>${[
            ["aparencia", "Aparência"],
            ["personalidade", "Personalidade"],
            ["historico", "Histórico"],
            ["objetivo", "Objetivo"],
          ]
            .map(
              ([k, n]) =>
                `<label>${n}<textarea data-p="${k}">${esc(d[k])}</textarea></label>`,
            )
            .join("")}</section></div>
<div class="rodapeab"><button onclick="aba(ab-1)">‹ Anterior</button><button onclick="aba(ab+1)">Próxima ›</button></div><button onclick="print()">Exportar PDF</button><button onclick="excluirAgente('${id}')">Excluir</button>`;
        document.querySelectorAll("[data-p]").forEach(
          (el) =>
            (el.oninput = () => {
              set(A.dados, el.dataset.p, el.value);
              calc();
              agendaA();
            }),
        );
        calc();
        aba(0);
        swipe();
      }
      async function listaAgentes() {
        const l = await q(
          sb.from("agentes").select().order("criado", { ascending: false }),
        );
        const u = op() ? await q(sb.from("profiles").select()) : [eu],
          quem = (id) => u.find((a) => a.id === id)?.nome || "?";
        const card = (a) =>
          `<a class="card" href="#agente/${a.id}"><h3>${esc(a.dados.nome || "Sem nome")}</h3>${esc(a.dados.classe || "Classe não definida")} ${a.dados.nex ? esc(a.dados.nex) + "%" : ""}<br>${a.numero}${op() && a.tipo === "player" ? "<br>Jogador: " + esc(quem(a.dono)) : ""}</a>`;
        const sec = (t, x) =>
          `<h2>${t} (${x.length})</h2><div class="grade">${x.map(card).join("")}</div>`;
        $("#app").innerHTML =
          `<h1>Agentes</h1><button onclick="novoAgente()">Novo agente${op() ? " catalogado" : ""}</button>` +
          (op()
            ? sec(
                "Agentes catalogados",
                l.filter((a) => a.tipo === "npc"),
              ) +
              sec(
                "Agentes dos players",
                l.filter((a) => a.tipo === "player"),
              )
            : sec("Meus agentes", l));
      }
      async function novoAgente() {
        const a = await q(
          sb
            .from("agentes")
            .insert({ tipo: op() ? "npc" : "player" })
            .select()
            .single(),
        );
        location.hash = "agente/" + a.id;
      }
      async function excluirAgente(id) {
        if (!confirm("Excluir este agente permanentemente?")) return;
        await q(sb.from("agentes").delete().eq("id", id).select().single());
        aviso("Agente excluído");
        location.hash = "agentes";
      }
      // O roteador acompanha #rotas; o carregamento inicial espera backend e configurações.
      onhashchange = rota;
      Promise.all([import("./backend.js"), import("./config.js")])
        .then(([backend, config]) => {
          sb = backend.sb;
          LOCAL = backend.LOCAL;
          $ = backend.$;
          ({ ST, AM, E, AT, PER } = config);
          return rota();
        })
        .catch((erro) => {
          console.error("Falha ao iniciar o aplicativo:", erro);
          document.querySelector("#app").textContent = "Não foi possível iniciar. Confira a conexão e recarregue a página.";
        });

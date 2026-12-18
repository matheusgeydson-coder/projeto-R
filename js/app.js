// Controlador principal da SPA: roteamento, sessao, estado de edicao e telas.
// A apresentacao e o acesso a dados ficam em modulos separados.
let sb, LOCAL, $;
let ST, AM, E, AT, PER;
let authView, shellView, characterView, agentView, escapeHtml, imageTemplate;
      // Encerra a sessão atual após concluir gravações pendentes.
      async function trocar() {
        await flush();
        await flushA();
        await sb.auth.signOut();
        history.replaceState(null, "", location.pathname);
        rota();
      }

      // Utilitários comuns: escapam HTML, mostram avisos e tratam erros de backend.
      // Mantém o nome curto usado pelo código de tela legado; implementação fica no módulo de views.
      const esc = (v) => escapeHtml(v);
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
        return imageTemplate(u, "Retrato");
      };

      // Exibe o formulário inicial quando não existe sessão autenticada.
      function login() {
        $("#nav").innerHTML = "";
        $("#app").innerHTML = authView.loginTemplate({ local: LOCAL });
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

      // Carrega o contexto compartilhado e despacha o fragmento para a tela correspondente.
      async function rota() {
        const v = ++vez;
        await flush();
        await flushA();
        const {
          data: { session },
        } = await sb.auth.getSession();
        if (!session) return login();
        $("#app").innerHTML = shellView.loadingTemplate();
        eu = await q(
          sb.from("profiles").select().eq("id", session.user.id).single(),
        );
        grupos = await q(sb.from("grupos").select().order("id"));
        if (v !== vez) return;
        $("#nav").innerHTML = shellView.navigationTemplate({
          operator: op(),
          local: LOCAL,
        });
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
          $("#app").innerHTML = shellView.usersTemplate(u);
        } else if (r === "usuario" && op()) {
          const u = await q(sb.from("profiles").select().eq("id", id).single());
          lista(id, "Registros de " + (u.nome || u.email));
        } else if (r === "grupos" && op()) telaGrupos();
        else
          $("#app").innerHTML = shellView.terminalTemplate({
            user: eu,
            operator: op(),
          });
      }

      // Personagens: cartões, listagens, central, editor, ficha e moderação.
      async function cartoes(l) {
        return (
          await Promise.all(
            l.map(async (p) => {
              return characterView.characterCardTemplate({
                person: p,
                group: grupo(p.grupo_id),
                statusLabel: ST[p.status],
                portrait: await img(p.dados.foto),
              });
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
        const sections = [];
        for (const s in ST) {
          const x = l.filter((p) => p.status === s);
          sections.push({ label: ST[s], count: x.length, cards: await cartoes(x) });
        }
        $("#app").innerHTML = characterView.characterListTemplate({
          title: titulo,
          sections,
        });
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
        const history = hist
          .map((item) => shellView.historyItemTemplate({
            date: new Date(item.criado).toLocaleString("pt-BR"),
            number: item.numero,
            action: item.acao,
            author: quem(item.autor),
          }))
          .join("");
        $("#app").innerHTML = shellView.intelligenceCenterTemplate({
          groups: grupos.map((group) => [group.id, group.nome]),
          threats: AM.map((threat) => [threat, threat]),
          statuses: Object.entries(ST),
          users: u.map((user) => [user.id, user.nome || user.email]),
          history,
        });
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
        return characterView.characterFieldTemplate({
          field: { k, n, t, o },
          value: v,
          groups,
        });
      }
      // Monta o formulário de personagem e liga os campos ao salvamento automático.
      async function editor() {
        const fim = etapa === E.length;
        const body = fim ? await documento(P) : E[etapa][1].map(campo).join("");
        $("#app").innerHTML = characterView.characterEditorTemplate({
          person: P,
          step: etapa,
          steps: E.map(([title]) => title),
          body,
          operator: op(),
          canSubmit: P.dono === eu.id,
        });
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
          d = p.dados;
        const textosDe = (i) =>
          E[i][1].filter((c) => c.t === "area").map((c) => [c.k, c.n]);
        const galeria = (await Promise.all((d.galeria || []).map(img))).join(
          "",
        );
        const sections = [
          ["Registro criminal", 4],
          ["Capacidades paranormais", 3],
          ["Histórico", 2],
          ["Aparência", 1],
        ].map(([title, index]) => ({
          title,
          fields: textosDe(index).map(([key, label]) => ({ key, label })),
        }));
        return characterView.characterDocumentTemplate({
          person: p,
          group: g,
          threatLevels: AM,
          statuses: ST,
          sections,
          portrait: await img(d.foto),
          gallery: galeria,
        });
      }
      // Mostra os detalhes de um personagem, observações e ações permitidas.
      async function ficha(id) {
        const p = await q(
          sb.from("personagens").select().eq("id", id).single(),
        );
        let h = (await documento(p)) + characterView.characterActionsTemplate({
          person: p,
          canEdit: pode(p),
        });
        if (op()) {
          const [u, obs] = await Promise.all([
            q(sb.from("profiles").select().eq("id", p.dono).single()),
            q(sb.from("observacoes").select().eq("personagem", id).order("id")),
          ]);
          h += characterView.characterAdminTemplate({
            person: p,
            user: u,
            observations: obs,
          });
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
        $("#app").innerHTML = characterView.groupCardsTemplate(grupos);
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
      // Estado temporário e fila de gravação da ficha de agente.
      let A, timerA = 0, filaA = Promise.resolve();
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
        agentView.agentInputTemplate({
          path: p,
          type: t,
          placeholder: ph,
          value: get(A.dados, p),
        });
      const L = (n, p, t, c = "") =>
        agentView.agentLabelTemplate({
          label: n,
          className: c,
          input: inp(p, t),
        });
      const linhas = (p, n, cols) =>
        agentView.agentRowsTemplate(
          Array.from({ length: n }, (_, i) =>
            cols.map(([key, placeholder]) =>
              inp(`${p}.${i}.${key}`, "text", placeholder),
            ),
          ),
        );
      const linhaPer = ([nm, at, fl]) => {
        const k = nm
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, ""),
          t = get(A.dados, "pericias." + k + ".t");
        return agentView.skillRowTemplate({
          name: k,
          attribute: at,
          flags: fl,
          trained: t,
          otherInput: inp("pericias." + k + ".o", "number", "Outros"),
        });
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
        agentView.agentStepTemplate({ path: p, input: inp(p, "number") });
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
        $("#abas").innerHTML = agentView.agentTabsTemplate(
          g,
          ab,
          [...bs].map((bar) => bar.textContent),
        );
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
        const description = agentView.agentDescriptionTemplate([
          ["aparencia", "Aparência"],
          ["personalidade", "Personalidade"],
          ["historico", "Histórico"],
          ["objetivo", "Objetivo"],
        ].map(([key, label]) => ({ key, label, value: d[key] })));
        $("#app").innerHTML = agentView.agentSheetTemplate({
          agent: A,
          character: [
            L("Nome", "nome"),
            L("Jogador", "jogador"),
            L("Origem", "origem"),
            L("Classe", "classe"),
            L("NEX (%)", "nex", "number"),
            L("Deslocamento", "desl"),
            L("PE por rodada", "pe_rodada", "number"),
          ].join(""),
          attributes: AT.map((attribute) => agentView.agentAttributeTemplate({
            name: attribute,
            step: passo("atrib." + attribute),
          })).join(""),
          status: agentView.agentStatusTemplate({
            entries: [["PV", "pv"], ["PE", "pe"], ["SAN", "san"]],
            step: passo,
          }),
          defense: agentView.agentDefenseTemplate({
            equipment: inp("def_equip", "number", "Equip."),
            other: inp("def_outros", "number", "Outros"),
            protection: L("Proteção", "protecao"),
            resistance: L("Resistências", "resistencias"),
          }),
          skills: PER.map(linhaPer).join(""),
          attacks: linhas("ataques", 5, [["arma", "Arma"], ["teste", "Teste"], ["dano", "Dano"], ["crit", "Crítico / alcance / especial"]]),
          rituals: `${L("DT de rituais", "dt", "number")}${linhas("habilidades", 10, [["nome", "Nome"], ["custo", "Custo"], ["pag", "Pág."], ["desc", "Descritivo"]])}`,
          inventory: agentView.agentInventoryTemplate({
            statistics: [
              L("Pontos de prestígio", "prestigio", "number"),
              L("Patente", "patente"),
              L("Limite de itens (I a IV)", "lim_itens"),
              L("Limite de crédito", "credito"),
              L("Carga máxima", "carga"),
            ].join(""),
            rows: linhas("itens", 12, [["n", "Item"], ["cat", "Categoria"], ["esp", "Espaços"]]),
          }),
          description,
        });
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
        const profiles = op() ? await q(sb.from("profiles").select()) : [eu];
        $("#app").innerHTML = agentView.agentListTemplate({
          agents: l,
          operator: op(),
          profiles,
        });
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
      // Mantemos o script classico enquanto templates usarem handlers inline no escopo global.
      // O roteador inicia depois que dependencias e configuracoes assincronas estiverem prontas.
      onhashchange = rota;
      Promise.all([
        import("./services/backend.js"),
        import("./config/schema.js"),
        import("./views/html.js"),
        import("./views/auth.js"),
        import("./views/shell.js"),
        import("./views/characters.js"),
        import("./views/agents.js"),
      ])
        .then(([backend, config, html, auth, shell, characters, agents]) => {
          sb = backend.sb;
          LOCAL = backend.LOCAL;
          $ = backend.$;
          ({ ST, AM, E, AT, PER } = config);
          escapeHtml = html.escapeHtml;
          imageTemplate = html.imageTemplate;
          authView = auth;
          shellView = shell;
          characterView = characters;
          agentView = agents;
          return rota();
        })
        .catch((erro) => {
          console.error("Falha ao iniciar o aplicativo:", erro);
          document.querySelector("#app").textContent = "Não foi possível iniciar. Confira a conexão e recarregue a página.";
        });


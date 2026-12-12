// CONFIGURE AQUI (Supabase > Project Settings > API). Use somente a chave anon/publishable.
      const URL_SB = "https://SEU-PROJETO.supabase.co",
        KEY = "SUA_CHAVE_ANON";
      const LOCAL = URL_SB.includes("SEU-PROJETO") || KEY === "SUA_CHAVE_ANON";
      function bancoLocal() {
        const copia = (x) => JSON.parse(JSON.stringify(x));
        let db = JSON.parse(localStorage.getItem("arquivo") || "null") || {
          eu: null,
          n: 0,
          img: {},
          profiles: [],
          personagens: [],
          observacoes: [],
          historico: [],
          grupos: [
            ["Círculo Rubro", "◉", "#a3222b"],
            ["Arquivo Cinza", "▣", "#8d8d8d"],
            ["Vigília Oca", "☾", "#6c5a9c"],
            ["Sindicato do Véu", "✠", "#a8803a"],
          ].map(([nome, simbolo, cor], i) => ({
            id: i + 1,
            nome,
            simbolo,
            cor,
            descricao: "",
          })),
        };
        db.agentes ??= [];
        const grava = () => {
          try {
            localStorage.setItem("arquivo", JSON.stringify(db));
            return null;
          } catch {
            return { message: "Armazenamento do navegador cheio." };
          }
        };
        const agora = () => new Date().toISOString();
        const log = (p, acao) =>
          db.historico.push({
            id: ++db.n,
            numero: p.numero,
            autor: db.eu,
            acao,
            criado: agora(),
          });
        function from(t) {
          let op = "select",
            d,
            um,
            ord,
            asc,
            lim,
            fs = [];
          const c = {
            select: () => c,
            insert: (x) => ((op = "insert"), (d = x), c),
            update: (x) => ((op = "update"), (d = copia(x)), c),
            delete: () => ((op = "delete"), c),
            eq: (k, v) => (fs.push([k, v]), c),
            order: (k, o) => ((ord = k), (asc = o?.ascending !== false), c),
            limit: (n) => ((lim = n), c),
            single: () => ((um = true), c),
            then(ok, erro) {
              let r = db[t].filter((x) =>
                fs.every(([k, v]) => String(x[k]) === String(v)),
              );
              if (op === "insert") {
                const x = { id: ++db.n, criado: agora(), ...d };
                if (t === "personagens") {
                  Object.assign(x, {
                    id: crypto.randomUUID(),
                    numero:
                      "OP-" +
                      new Date().getFullYear() +
                      "-" +
                      String(db.n).padStart(5, "0"),
                    dono: db.eu,
                    status: "rascunho",
                    grupo_id: null,
                    ameaca: null,
                    dados: {},
                  });
                  log(x, "criado");
                }
                if (t === "agentes")
                  Object.assign(x, {
                    id: crypto.randomUUID(),
                    numero:
                      "AG-" +
                      new Date().getFullYear() +
                      "-" +
                      String(db.n).padStart(5, "0"),
                    dono: db.eu,
                    tipo: "player",
                    dados: {},
                    ...d,
                  });
                db[t].push(x);
                r = [x];
              }
              if (op === "update")
                r.forEach((x) => {
                  if (d.status && d.status !== x.status)
                    log(x, x.status + " → " + d.status);
                  Object.assign(x, d);
                });
              if (op === "delete") {
                if (t === "personagens") r.forEach((x) => log(x, "excluído"));
                db[t] = db[t].filter((x) => !r.includes(x));
              }
              if (ord)
                r = [...r].sort(
                  (a, b) => (a[ord] > b[ord] ? 1 : -1) * (asc ? 1 : -1),
                );
              if (lim) r = r.slice(0, lim);
              const error = op === "select" ? null : grava();
              return Promise.resolve({
                data: copia((um ? r[0] : r) ?? null),
                error,
              }).then(ok, erro);
            },
          };
          return c;
        }
        return {
          from,
          auth: {
            getSession: async () => ({
              data: { session: db.eu ? { user: { id: db.eu } } : null },
            }),
            signInAnonymously: async ({ options }) => {
              const nome = options.data.nome;
              let u = db.profiles.find(
                (x) => x.nome.toLowerCase() === nome.toLowerCase(),
              );
              if (!u) {
                u = { id: crypto.randomUUID(), nome, role: "agente" };
                db.profiles.push(u);
              }
              db.eu = u.id;
              return { data: { session: true }, error: grava() };
            },
            signOut: async () => {
              db.eu = null;
              grava();
            },
          },
          rpc: async () => {
            db.profiles.find((x) => x.id === db.eu).role = "operador";
            return { error: grava() };
          },
          storage: {
            from: () => ({
              upload: async (path, file) => {
                const b = await createImageBitmap(file),
                  e = Math.min(1, 600 / Math.max(b.width, b.height)),
                  c = document.createElement("canvas");
                c.width = b.width * e;
                c.height = b.height * e;
                c.getContext("2d").drawImage(b, 0, 0, c.width, c.height);
                db.img[path] = c.toDataURL("image/jpeg", 0.8);
                return { data: {}, error: grava() };
              },
              createSignedUrl: async (path) => ({
                data: { signedUrl: db.img[path] },
              }),
            }),
          },
        };
      }
      async function trocar() {
        await flush();
        await flushA();
        await sb.auth.signOut();
        history.replaceState(null, "", location.pathname);
        rota();
      }
      const sb = LOCAL ? bancoLocal() : supabase.createClient(URL_SB, KEY),
        $ = (s) => document.querySelector(s);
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
      const ST = {
        rascunho: "Rascunho",
        pendente: "Aguardando análise",
        aprovado: "Aprovado",
        rejeitado: "Rejeitado",
        arquivado: "Arquivado",
      };
      const AM = ["Baixo", "Moderado", "Alto", "Crítico", "Extremo"];
      const f = (k, n, t = "text", o) => ({ k, n, t, o });
      const textos = (a) => a.map(([k, n]) => f(k, n, "area"));
      const E = [
        [
          "Identificação",
          [
            f("nome", "Nome"),
            f("codinome", "Codinome"),
            f("idade", "Idade", "number"),
            f("origem", "Origem"),
            f("grupo_id", "Grupo", "grupo"),
            f("foto", "Retrato", "foto"),
          ],
        ],
        [
          "Aparência",
          [
            f("altura", "Altura"),
            ...textos([
              ["aparencia", "Aparência (olhos, cabelo, roupas)"],
              ["marcas", "Marcas e traços paranormais"],
            ]),
            f("galeria", "Outras imagens", "fotos"),
          ],
        ],
        [
          "Histórico",
          textos([
            ["historia", "História"],
            ["personalidade", "Personalidade e motivações"],
            ["ocultismo", "Envolvimento com o ocultismo"],
          ]),
        ],
        [
          "Capacidades",
          [
            f("classe", "Classe", "select", [
              "Combatente",
              "Especialista",
              "Ocultista",
              "Mundano",
            ]),
            f("elemento", "Elemento", "select", [
              "Sangue",
              "Morte",
              "Conhecimento",
              "Energia",
              "Medo",
            ]),
            f("nex", "NEX (%)", "number"),
            ...textos([
              ["poderes", "Rituais, habilidades e poderes"],
              ["equipamentos", "Equipamentos"],
              ["fraquezas", "Fraquezas"],
            ]),
          ],
        ],
        [
          "Registro criminal",
          [
            f("ameaca", "Nível de ameaça", "select", AM),
            f("classificacao", "Classificação criminal"),
            f("paradeiro", "Último paradeiro"),
            ...textos([
              ["crimes", "Crimes e atividades paranormais"],
              ["investigador", "Notas do investigador"],
            ]),
          ],
        ],
      ];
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
        '<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAaQAAAIICAYAAAAhepo9AAEAAElEQVR42ux9d3hcV5n3e869d2bUJcu9xXESp5mQYkgDgoEkJAQIxaZDll0S6i69LYvWwEfvdc0CoSxNgRACmDRQIM1JlMRxFBfZsixZvUyfW057vz9mzujOaNRHsmLf3/PMY2vmzp1zT3l7ATgOiHV21mNbWwgCBAgQIMCiQ3Nzs3E8ftc8Hj+qKsOXeMuXhwHgj8HSBwgQIMDiQXwgvlEiey4A/OakeGDGMlsQxYNo26cEyx8gQIAAiwMtLS0RZjvNdjLz4+Px+/R4/KiVsPuUUPWSqtcFWyBAgAABFgfOO+OM661w6BUOd+8+aR667/HHlwnX3i2lODg0tG9VsA0CBAgQ4PhisK1tpes4rYJzhYgXnDQP3gRAuet+F1Fy5qY/EWyFAAECBDiuoHZ05FOCc+nZ9iEnFjv1pHp6Idi/IyIKzp6y+44EvqQAAQIEOE4Y6Oh4lmDOQUREO5X63e07d1aeVBOQGuh+k2Cei4jImNsUbIkAAQIEOD5w0ulvIiIqpdBznM8dNzXteP3wcG//MYWYRkSg1LwxPtC1MdgWAQIECLCwOLZ373lmOPwWx3GAc86dROLYSceQejq69hNCRwghAIjLaxpX/zs2NdFgewQIECDAwmDnjTdaK04/7X2A2EApBVCYSSeTvSfdRHzrfe8Lo5SPZE12DAXnvbaduCzYIgECBAiwMBgZ7L1KcD4shEDOOTLX6zq8Z9/mk05Diniekox1SSkBEcEwzdVhq+Jfdu7caQXbJECAAAHmF/fff1tNZaT6Q4ZpLqWUgmmaQCgd3ffw4SMn5YREe7o/5ThOVkMSIhvgMdJ7ZbBVAgQIEGB+0X/k0HYhhPI8T9NfRIl3AAA56TSkLHCvaZpAKQVEBACoCNc0frx9967aYLsECBAgwPxgzwN3Lq9fueoDhmEQ0zRBKZX7RPUCAJ6cDMkyo0opIISAUgqEEGCFrEtO2XzJq4ItEyBAgADzg9POPn+bZYW2MMaAEAKEEEBE4KnM0eM5ruPKkMLhkEcplQAAhqGrndNKs6L2XYlET2OwbQIECBCgvOjr6zulorbxPYZpmYZhgFIKDMMAQgi4gu07aRmSUtI1TdOmlAIhBAzDAEQEQujFYaPm7XAcbZkBAgQIcAKCNERC7zEM42xtndIWKkQE5NBz0jIkkYynFXMHxs0YAbAilTeNdj19TrB/AgQIEKA86D9y8LlWVc0bEFH77bOMIOvHZ8pQ7KRlSMeODceZ444AQMHkSKmAUOO0mqUbPtwWdJYNECBAgDmjra05VL9s1buNUGitlNKnAGS1JEAcilhW7KRlSKOHDzsSsLdQOxpzsBmh0KvWLmvYGmylAAECBJgbllSef6kViVynlAJKKWhXiQYK8XR6YGD0pJ6kTDz+FUREIQQqpbKh8FIiYwwREQXz7r7z5z+vCrZTgAABAswOzd9tqk7HRv6oC6j6of920pmvnvQT5WYyH9AMSUqJSqn8v7mE2YyXSr0p2FIBAgQIMDvER4deh4In/PRV/6sZkuu6nzze4zzuxUwJUYNSSq7/1glaUkqglIJhGJU0ZL2nf//+DcG2ChAgQICZofvgwTVVVTXvA8OszUYxk7zPPu8/AkBKafqkZ0jKzgyjkhltz9QTpoGIYIbCl9atWvG2YGsFCBAgwMxQs6Tu9WY4cjnnHCgdI/n6/5jVBOLKdXuO91iPO0PKREd6AWDUz7H1ZOnQRM45hKtq3hDtaFsfbK8AAQIEmB6efuyBUyqr627UFRm0BUozI/23UioZ9ryuk54h9ex+vItSY0BPkJ+D6xpLhmEApeT0yuVrPrZt2zYj2GYBAgQIMDmaAOja9Wd8KBQJbzJ8NUP9FiiAXPUBQpKZTKYvmDUAQClv80faaYeb7tGh32eu0zd08OnnBzMWIECAAJOj+8Djz2GOcwwRs72OGEMpZUEwg5QyF83MWrqbmytOeg0JAEB46aztMqdSakebP1ZeKQVWOLKqfu26j7W23l4ZbLcAAQIEKI22trZQ/bJ177EikbW+ALE8Tc2S23xAAyAhPbtvuYUFMwcAib7uD0kphY6J98fJ+7WlLDeXTqzv2GuCWQsQIECA0hg4dOhS7nkxf3h3ce6RT0NS6DlfhkVQO3RRaEi24x5ERK+Ya2vkuTgiANBIdeOyD3S03l0XbLsAAQIEKETrzp3WknVr32uGQvXa4lQMHUSW05aE52Z64Dj2QVpUDAlR9mfnaPx86MnUJjwAAGqYz119+kVvDrZegAABAhRi06tefik1jKsAIN9WYjKmBADCTbn7FsPYFwdDMiIZQoih85CKGZO/vh0iAjUMK1RV/W+Dg4Mrg+0XIECAAFk0NzcbFTUNr6GGuVS3lJhcGUCQUgIJhboDhpSDydMcpYgpRJhsEv1cnprW+TWW9aJgCwYIECBAFtu2bVtqRiIvL6URTURPCSGMEZJeDONfFAypfziZ4o7djjl7pz8XqZSWpEunE0LODrZggAABAmSRyWRWAsDaiXxHpegqpbRrqWnaAUPKIcZYVKE6OpGt0w+tQUkpgUspgi0YIECAAFkg50uUUqbf916S8PuEfuHaTx0afsgJGFIOW7duFUBoD6UUlFL5chaTqZmICFKIVLAFAwQIECDHXDhPAICcju9I01lE8vSmTdd6AUPyT5BhHYVsxdmSJjs/QxJCgGEYwISIBlswQIAAAbIwCLEppWyM2Uzsj89rT4TEF8v4Fw1DCpvQp6R0AWDCwAb9vmmagIiSUHok2IIBAgQIkEUqOWgLx+4yDKNkxLJfO8oJ94iUOotl/IuGITmjIwnOPFtz7lK2T6095RhSmljWYLAFAwQIECCLzqf2Cs91Bv2l14qZUeEbqteLxw8HDKkIQ4PRIQDSP93rlRTO0qWV+VDFpqYmGmzHAAECnEwY3r+/pvPhh/P5mDyDDAlMGjGnK34TQgAQB0ZGRo4FDKkIj//iFz2EGr0AMGmkXT6oQQg3PZjKR9m98/rr1/fs27Mp2KIBAgQ4SUCq169924qzznqJfiPhOB5BapfUhvwCvfYxAYkne3pGAoZUhO3f+IZjUuzWEzlVlAgTIn6sqyvPkFaeffazl2847Qvtu3fXBvs0QIAAJzra259cE6msfJciZI1+r+vJJxmhZFKGRAgBwzD0H8n/96MfuQFDKoFUPHpMc+6JtCQ9yVKq/vannsqXS/ek3GhVVF+78bxzXxZs1QABApzo2Ljm1GsB6CYpRIN+L/qd73DErMlOFxKYTEMyDOPwLbfcIgOGVAJ2MvW0UsqdSjvKcayRJ44d47m/DJbJrAGACJjht2Nvb9AvKUCAACcseh5+uBGN0FsAwBRc5hvr7QBQ1DAcvzZUSkPKCvWCI3M7FtNzLSqGlEnZBxHRnY4PiQLEYccOrSEpoFQBABBKNjsV1kXBlg0QIMCJioZNm7YqgAsBAKSS9e973/vC+jNE4hVrQuPoZzb6zkPmHltMz7WoGJLVEI5mm8NOXKlBa09GKJTeAaAAAJquuMIQUjQCAFDDXAlm5PmISIJtGyBAgBMNiK2WFYlcFwqHKwEAUKnGKzdvNsY+l8nptDYihCrpyUBDmgj19VUuoVRMVqnBx+kz+T82bDAJYIWWCMIVFS/vePLJZcHWDRAgwImG3t6GU8Gg1+oi09Sgy1Zv3Gjpz5mdjisp2TRqg3pp180EDGkCOEdjjIA8OpEzTsfPg1KIOFY26NzzziOApAYAQAgBCuA5S5cvuTDYugECBDjBQOoilVdbVmiZZkjhUMiqNs08QxJMHFMKp1PnM25i3F5MD7eoGFLvww8zJxY/mtOAxn2uTXlSCoelE8P6/erlyy1CoIpzjqZpAgEwKuuWvC3YuwECBDiR0NTUFK6oqb8KYKxid0V1dVXVmjURfY1UahgRnYnoqI/4R584MrqoClQvKoa05aabuBDyqJ/5FAw2twAIkGROJl/VoaK6miLBMKWUAAAYpgk0FHru8P4nzwy2cIAAAU4U/Me/ve1MoMa5mh5KKYFQunTp8uUhfY3tJmOEEAegdE6n/tuz7bZ7771XBQxpEhim2TehrqqrNCgccZMsz5CqlkANpWa1TvZCRDBM45SatRuuC7ZwgAABThREGhuvItRY7y//QwiJMMZMfY1JwmlCyJTtJCTne3bs2BEwpEknScEQAMhSgQ2asxPDSKdGR4f0+5VWRTgUMiNKZT/PalfUoIZ5Tc/DDzcG2zhAgADPdIy0t9dSNF5OKTX8mg+llBIh8gzJ6+xME0KSfppZUsC3rOHF9oyLjyHxdBQkT082mZQQ9UD7r/MSQHVkeShUURnRWhTJxo6DEY5cEVq3anOwlQMECPBMB6mvf16oovL5OpjB59agrlL5PKTehx+2AWBSZoOIQCm1F9szLjqG5DneKOcso5lLwYLkG0qBfc9NP8yvRmVDQ5iaoQYde68XigIaDVWV1wBAkJMUIECAZzRqqyuv0X2MioRvQyLmfUhbd+wQFNVIKRqq30MlR5WUi67B6aJjSER4o0pBdCKuDgAISg3ckkuKBQAglBpSyoi/Dh6lFJBQAhW1r9l7zx+XB9s5QIAAz1TsveeeFSQUuYL6covyPnVEoFKaBV8QLFGKIWmrEwp5yB0ePrbYnnPRMaQD99w/TIB06cnzv5RSAIhEuZke8KciE0JyKmiByQ4AgFKy6rRnXfi8YEsHCBDgmYpTn332i1HKTVCkHeUqdwtqjGlIAABCcCfvc/cxJf2eAjh65J57+hfbcy46hrT1ve9NE8MoOVGUUlCoFOO84PNQiJoT5S1Rw6yyapZc3dzcbATbOkCAAM80NDc3G+Hq+qvMUCisTXZ+7QgAQpRYBVYgj4k4AE7WyodtuekmHjCk6QyK0p5S6mZ2AUAoIQf87xnCaMzyH5VnXP4FI6ax9eqtW08PtnaAAAGeabj6hZedRk3r+X4NR9PHHM0jYctY7/+O47mDpfhQ3txnkNiipP2LcVDJwf5OKQSb4GMlkcb9b5ghYxMAGAUqqc/5Z1rh06hFLwi2doAAAZ5pIEboBYZpnco5B8MwCtwYmsaFK8KrC74kRQ+lVPhpor5eSek58eT+gCFNE7H+wf0AULqkBSJIgHTBelVUnGYYhunPXUJEkFLqxSBhy3r5zp07rWB7BwgQ4JmClpYWs7KqejvmIoXzTEWpAoZkhqy6An7EjBEAYCXNdYieE4t1BgxpmmCM9SJAvg2v3w5KKCWCsXyF2qYrmgxaUbEGlEK/qc4wjIKFo1bkkpdeesG6YIsHCBDgmYIzNyw9A6l5oRQiGzmcC+7yB3ABAEgaXrHzxhvzAneooToJAAxgrHOs/lcBuJKxnoAhTRMZJ5KhhEi/ROCbfJcTku8Bf/F5UQMB6oAWOpwIIWCaZjYQQikASjasOOW0VwVbPECAAM8ULF229mWU0gbDMIBSmhe0i4IaAKhRd9F11+UZkpQprqTI6OuEEOALiHBtIUYChjRNuJkeBb7igJrB5JA0fP6l+g0bKAGoACDjtCl/gVZCKKWRqquira11wTYPECDAYkdH6911YIavooZBizWdcUBV6SqVjyTODGdQSe7o71BK88WpCSEjbixmL8ZnXpwaUjKppOf16UUghICUEgARKIUkp16eIWXWrQsBQKQU89KLZxgGKCXBClmXVpx11qXBVg8QIMBix4pTz7vEMM1LlFJ+f7hPyC5owBepXbGiUv9hQ4oJIYf91+p7UEp7Nm/dmlmMz7woGdKDP/6xl45GO/0OPAAAqRSAEGlEL8/dVy1bVgEAln/iNXT1b845EGIAIqkB6V0CQSmhAAECLHKEI5UvAGLWIOKEpjqfFShU11hdrf8wk8gVYp7p+IV15XndMJ0e5wFDymLHP/4hhJRPYxZ5J152ZiFlmixfWLWxYVUFYmGWsl4AKaXPl5RdyFB1zat79j28JNjuAQIEWKzoaG2tMyOVr9Z8Q5veJqneHaqwwrX6D9bd7aJUMa0V6XJqACCcdPqxxfrcdLEOzKysPEIpJdqRp6UELmWctafyYkGkLlwHACGAsQZ+egG1hlQQFIHGWZGqhqC9eYAAARYtGlctuUQBbijy/YyrYzdG8zAUqQrnNaTN27dzBTikaaCO0AMAE0zSv1ife9EypAilo6CUU+zEU6gGT926daz1RHVFIwGonM49ERGoQa3a5WvespifPUCAACc3KhtXb6PUiEzWz6iYZBq0oHwQEoCEZkY6wk5KKUPUcgKGNEPYqVRMChaDnKrKOc9xerMLfPZPs6pqKaW0crr3RUSgpnlp8mj7WcG2DxAgwGLDUMe+TZSSy2fyHcM0wlZVXUE9O8MgBYELhAAYAL3I+WjAkGaI2NBQirksTn2JrjlmUpjQFQpVAaXTrsCglALDNDdGlq54WbD1AwQIsNhQs3zdlYZhnj4D7QhAQRiIsaRQ+DaShRcRkEK0O729fQFDmiG8aDSDSvZqrcY0TSCEpA3DKOiVJBVZAgDmtB+YUgCglBC4rqP17iAnKUCAAIsGnZ2dEULhOiTEnBFDopQQQqqL2E8UAJg/qFgCHKo777x4wJBmiOFwOElM65BWNaXkoKTIcCeVLmBIkjfCNMO4tVNQCAEkFLmocfnGTcERCBAgwGJBZaV5JjFDz/NHx5VMhC2pJamCaGPupGJKMBtAAWKuE4JhpMkiDfle1Axp69atghLSBUqhUhIMwwSl5ODQQG++5EVTUxMFJPUzuW8+WdYMVVU1Lrk+OAIBAgRYLKgKV70iFApV67JnMwLB+tadY/XsRgb7RzhnMUIgm/aipEApBxfz8y/qSDM3ET0mOHezyV8ECND+R588kJ/QG19+UQSUXDbT++ZDJiM1L+l8oqU+OAYBAgQ43uhovbvOqqi8Jt8de4ZAKVduePb1Ffrv5MjoMAKNA1AghIJUKqXS6aMBQ5ol+o/1tSOBYcsKAQCCAhS/+tWv8m0paqpXV1JCZsSQdIJZ7uHPXnfmBVcGRyHAbNEEQLG52cDmZgODCiAB5oBVp26+2qR0s1LjW49Pyohy9MwwjFUVq87N+5EyCY8RQnJl1hAQgaWTyZ7FPAfmYh5cR0fHkdMvvDCRm04AIJlbbrlF6s9tUlNbQaBxRlJErtAgIgKhRo0E8wUA8DtYxHbVAAvMZJqa6As3bAit3bhxWeXSpRuWrl62yaipXUqIUQUKIgBgKaUsIBgGoFSAIhSoAZxJjsApQQZABVBAAGAoZULZqZiTSncrh/dnYrFue3Q0venaa71gtgMAZNuU04raK6lp1SglAREmLqQ6EV0zrdVGQ1UdAPQBAAwlEh4hunccBUox6WYyfYt5HhY1Qxpub3cAQCEqIMQAQkRB63IapvWEZkMdp7t4WkOSUoFpUjBDxgvt0Z61lY1rjwXH4uRC/513VlWcddZKqyq0VCk4BRWeGaquOseqqD5TKVUJqCKIWE0I1hFimJSaeZsCnYnJgRoAVXWiqrLOBgCnesOGNCHEE0L0s3S8UzjeIbDMDi55v/CcoT33PtR/9VvfmglW6OTBVVddscEKh1+SLQ8EMwpmyPd9I2SJNCpq9PtP/v3vmeu2b/fnHKUHBgaSwWzPAULI3YgKUQkU6fh/+T9Ljo5ezjljSkmcLqSU+ZdSCoWU0o4PvS6Y6RMfO2+80Ro6fPgM4Xnbuef9tx2P3SbcTKcULFO4hyQKwVApgUoJFJKjzL30e0qJcX8XvxAVKpV96f3m33sldmdKeHaHl0r90bXtjyHy144ca1/bvG1bKFi9ExvRwZ63ISJXSiHnHIUQE+yR0sjuLYGpWOyF/vvydOL7+d0lxD9abr45Esz2HCCluDNHIGRqpP+9/s/ig4NXZwnJ9BdOMyWlFDLGEBFRCPbHpiuuMIPZPrHQ0tJiIuLS0d7uq71k8muS838I5u4VnDP/fmDMQ869PIPRzAdRFrwmYz6lX7Ik4RgjIBKFEMgYQ8YYep6HUo7tZSG443nefmbbu+yRgf9M9nY9L9V/eDk2NxvB6p5A5rpt2wzJ2F2IiJzz3NrPjCFpjA4OvtR/bzcR+25u5yFK+UdEXNR+zkVPhBX3Rmi4AgCJl7EzvYUfqoYSDfwmha6Yq4u2KqUAEJ77wV/+z2k71p59MDgez3zEu7tPr1jacAkh5nVc8BfULF3RYJhGhFIjv+WFryV0thLy2P7R4ba6/pd/75TaZ/5AmVL7baL3tFnGV/gSCBn7nFIjIqU6ywiHz7IqVlwjhPAIiiPqulUPeY5zP9jxR8KNq54OVvyZjRd88bPnKgLPJrkC0jOhZ+MJpipI9veYp8I59zh37WioqmZR+8oXPUNy4/He6hUVIJVkkomhopNdl21NYcB0108TAX3os8ENdFnFknWvBIAvB8fjmYn29t21pzaecblZW/smrsSFhmGdQQ3DZIzlCD6AlLIgt2OM8FOgtHBPlMJkeSGlCQgBf+CdFoZK9bXx78kxP6fMEygpJSilwpYVPptY5Gxg7F9IZe1+yflu5aT/MjLUdf+q088fCnbCMw9L1qy/1qRGI+aEIN37aCZBDVleJBGVWlHEkFztg08l092LfS4WPUPintcmpQQAUKQyHC0kELAse2BnLk3oLoyWZQEhxJCUvnh4//0/WHb281LBEXnmIDVw7DyjovYl4aqqtwDAWWAYEQtMUEqBECK7yU0ThBAF0qeugEwpzQszxYJKMfPSuSH+vjTFAk6hvARAyMStA0oxQP//i9sO5DsnZz8jZqjyHAA4R0aq3rJywzkHpJO6UwHcMfR0y0NrtrzCDnbH4kf3gw8uQaVejIQYWvAY31pi+qAE1xTQT+ZFBRdADQSXsccX+3wsWB5Sc3Nz6MDu3ac2b9s2I/s3CVf2okJlUOry1FhjvqamJmqa5BRCKM5UvdUEyTTH+LFhWpeFV5zx7OCIPDOQGDh2Cbft70WWrGiuqK39GjWM8wmlEaWyzEIzINM085qGvwOxv19WVjjJJV+TbBIhpWbueGRfhBhAqZnTxrMal1KIuVcuTDf7HiDJfYfkfyfL+Mi4nl3F7+W19tz7lFKtHeW/o7P4lVL6WgsM61k0Uv1hRa0/rD7/pc1efOh1rbffXhnslMWNpWeddY5phS7We9KyrFnfi1IDKqurCjQk5Dyeo4+p6vr6AzO9pz0wcGlbW9uCNTRdSA1Jrjp1/fNP/dEPKNxyy0+n+yWLhEdNy0iDwtGQ4eTr2L189WojXFO3YTbqUbGkCgBADbPaskJXNzU1Pbhjxw4VHJVFaJbb9a3wuue+7gWRhsZ/Y0xcLQDqIpZVkNWu19SyLGCM6aK8Beav4u6bWSZD8swJANKAKo6IaSAkBQBICMkAwCHpOIeZ60YRqYMgbUotF7mQYKAQANQixABFQ4SSECJWEUKWRipCy2kkslIBrEPEOkAMAUKDYdA6oLTWLw1rwqSUyptvihmW1uz8JketEYZC4Rop5ctIpOZFF738ZQfcdOLXidH4rStOOaUj2EGLECH64mzukRqnSc8CxIpEljU3NYW279jBAAAYVxkAwgFgpLa2dkZtJ9I9PReEGhu/soGQ155wDGn79u3Sdd2UYdDPIkb/QMiSxLRmuDo0BECTQKUDVZDPzUiFQgaY4VVl3RsV1a++8eUv/9aOHTtGgpOyeLDnzjurznrepVcaVugNBOg1QM0aahIgqIAxBqFQqIS5DCEcDue1CE20NQH3BzQopfqIkkeFkE8RSrsBsdNIJA6OxmKDPUePxv/w4IPOjh07EOaWPE1ampqMZeduo7VroXrFqY2rjYaGjdI0NxDEtaDUmdSg6xBgIyFGHSEEiE9b0qYcren5GasmYKFQKP+MhhWqEEJdEK6qvaAxXPlG107/NtHTd8uKTZsCxrRI0NLSErHCla/WQshMfUaltGqg1vJl559fCQAMAEAI7lDDcJXnDIKdYNO+X1tbSDY2fsIwzY1Vy5ePnpALgJnMxVLwuJ2IfWQGE12DQjyM0rsXEfOiYvvu3bWC88NYRgjB08nBY68Njsoi2S+dnZF0dOhlzPPuQpRpHQ6r8zSEECjlxDlojLFxeT9SSlsI0YOIDyHn/4876Ze6yeQ5mOxd2nQcS2n179lTlRkeXu2l0xd4qfg25Pw7gvMnBeejMveQClU+PFznN/lfOoxc/9/zPHRdFxERbdtWQvBu6WW+nBkZWRPsruOP0d4jV3Pm2XrNZhPmXZxOIIXofOSOf6zTv3HgycdeLIWI2qnkj7fNwF0SGxx8reBcSiFaEfHETDNg8eEt0nWGpRDtXQf3bpwWUWpuNpCxX0gvfav//UOPPLKOc34UywzO3J9jU1PQ3vx4So5NTSbn/CXM824VQjB/Uqn+d6JcDf2353n5v4UQcZSiBVF+HRHf7MT6N2BL06IP6Gltba3EZPJ5iOI/JGM/loK1+3Ob/HPiZ0qMMeSco+u6ecbEGMt/zjl/imXiN/W2Bj6m44WmpibKXPvHeh9PnCw9Q/rF+eiBxx9/Tp5OPtl6oZAyJQT79+mObe8996wQnveIlBLdePJTJ+wiHDuw9zw3lepFRMU957PTlpQ5fp45yV/53+t5+ukLpBB9fiI0F+SJHHMOJPsOnh0cmeMDd3j4TOk6P+Ocj/gra3ieh35JknOeJ7L+l087ikspHhDMeS8y9rxUqn/5M15jTCbP8lKp16PwfieEGJBSeD6mmydsWlMSQqDnefm5yzEjVEqh69ieZN5dbnLk1e27doWDnbfAtPDw4TO45zyt164cDEkphZ7rpo8d3Jfvhn30wJ5TpRS9iPiq6Y4tE0+9z3VdgYjoJjMnrsXowT/9aY2dTD6Um7+RTCZz0TTNdm/IpKNfLVB3OzuvkULEysGQiiVNJxl/d3BkFhap/v7lbjr9X45tD6rcWnDOC0xuPgk/f4j9h1kIoaTgj0jJv4aMPaf7wQcrTkhTJiKJ7d+/AYX7AcnY36WUcS1pu66LnPP8SzOmUhpmdn4F507ml6P9hzcHu3DhkEjEblBK5U2q5YBSCpnneUPdHW/Xv9Pd3b0EJb8PndTW6Yyrv7Nzg5PJPKWUQu6xVHxk5CUn7CI0NzeHXNf95Zh66X53Ot9LJkfOGejpKJgYbyR2g+SCqbL6kERWW2LOrv49d1YFx2ZhEO3teh7zvL9rv4+f4fg1nzyBzTGp/LpxPiKZ+3MhvNedbP6RaGtrHXecF3HX/jZKccxv0tMMynEc9NdIE0Lk38vveeHuEZnRd7a1tVQHO3KeBfMHH6xwkvE/TV7XcHYMiTOmor297/MJLxHO2Q87O/dvmM7YnETis/rMZeKJx/bcufvUE3oxJOdf1MSFed5gOp2+YDoSYXNR/S5E/Gi5zHV+f0TuwEajRw4GOUnzjMzw8Gonk/kMShz11xcs1or8ZlXP85AzJnIO3DaU/KteNPqs9vb2k93sRBI9PZvQc3agFHulECilygeB6FcpJq9rOnquK5nn3ZoZ7ntOsDvnD32dB88WnMf0ntZCQTkYklIK7Xj84z46STv27l0xnRp2A8eOnee57rDeD5lY4s4Hm+9YckIvxkjvsfdzzrg+EMx1b25rbp5xNWNE/Kzf91MOhpSPUpISmR3/z+DozB+cePylKPijmBMCpuMXyq8VYwcl5zu8VCowM5WAHe07BV33Q5yzvVJKVLnyw1JKdBwHGWMFApj2KzmOo+f3qGDOu3qDxNp5QWqk9z+klFLv79kWUp0o0o573mdnMSzqpNPfwtw5RER0bOe2b73vWye2oHdoT+vVnLFE3v4vxEAqHp9x11aU8vPlZEh+x3CWQXkt3W0PLgmOT5mlw76+ZXYy3iQ4T2lBwE8U/X4h/yuHfUKwT7iJxBnBTE6N9ODgSnTtj6MU+znniuUYvj903h8EoYUCLgRyxiSz07ckR/rOCWayfNi9a1etZN4dfo1G7/0yMqSvzfhctrdfwT33mJ+meq73vRPffnrPn9YIIXr0gchpSXfPNNJHSvnlcpns/JEueZuuFBl0M68MjlD5MNzVdZHwvH9oX5E/8st/QAsEg+zhGEYpv+TE4xuDWZyFxtRzaB0K9lHBvCP+/a6UQtu2CwIgtFkva7ZRKATfb8fjr29qCtqzlAOJ0aFrXMce1XRrqly6mZrrcikPM2Ikzc3Nhuc4zdqEm6V/UgnX/fgJvyCtt99eKYQ4UKSVuImhoetmxJA4/2Y584+KI7kQEbljf9OfjBtgDkRxdHS74Owp/yHUCZ66J5A/ig4RUXIeRSl+l8lknnu8x4/t7eFoNFqHAwMrnP7+DW5iaFNqdHRzOhY7Px2LXZhOpy9Mx2IXpmOxC1LR6LMSw8NnxvqPnorJvmU4vL+meRH0MEqO9J0tOf+R4Dyqc7V0L6ZkMlkQhaeZU85XZ/NU/CvRaEddsJPnsIcASDoZb1JFfbHKJVTn6ZbnfXsm44r3928TnLv+1AHOmOMMjtyw0HO08FJPfz8HQvJVuxERDNMMVzXUfTje1fVA/SmnxKZn8aRlHbu/ZEe+2m4o9KpYf+c3AKArOE6zQ8vNN0cuf8MbPmaFwx8FgEpdXw4R81W4da02XRLHMEwAJR9HQr5ODPOXCzhcsufOOytPO++sDdUrV58OYC6XXNaj5KsEwOo6QpZDTVVVBEgVUFodpkalUiqEiAYhhEJFBaGUKgDwQIq0klWMC2UbVfX9r7rulGPMdbuoaSYNwxgFJ9WVGerp6Nt3d/Q/b75f3HLLLXK+H6526er9APBv3En9UmHogyHTvIYJYRBCIBQKgRBCV7/P19PLteyogHDFB6vM1Wc5sdi/VzQ0dAY7exakr7196fJI5DUExmpQTdZLa5Y0DAkhwzMw1S2rXrLk3YZphgtqJBLCmWSDJ/yiNG/bZkjP/pM/6dH1PJRC8Ewq/t4ZmOy+W84ou1Lqr5RS2vHoG4OjNDscaG1d6mYyO/0VBPJhxrm112HeUkoUnKMQfERK+d1Yf+eGeZVWW1utZG/v0qGengtGu7tf78Sj35BC3C2FeFRwdkhwbs/E7+gPypjKBCOlVFKIYcH501KIf7JM6ieZ4eF3Z0ZGnpvs61uG2DLvguJI++5a4TjvQsRupRR6nqf8eV/FFgPGGDLPRe6592Pgw5sVBvu6X1ruUO8ScIXjTFuzcZLJf5VSsmJtTUo5NNTRselkWBeSHBn6rjbN6MXJZpPzI9He3vXTIihSfna+GVLOXLGrJWhvPmPEB7o2MsfehYj5ZM3iagt+hpQ7BI97dmrbfI1pYO/eFTw9eo2bTn6U2anfS8HauBCuyL4mjbz05/AUV0XQz+In4qWqJPjvk91nRTkkXGQQxT7pOr9lmdR7kaeuTPUfntcKE5hJXCKY9xdEdP2+pGKGpM172fV0nnJi/S8Mdvn00dTURFkq9bNiE125THa+nLw4T8evns6Yevbta+Su21ac9pJDe9d9extOisWJDQx8qPhg56OtPOf/TesgMXaTlNIV8yRtjDEk1pU61nFecKSmDy82dIFwMw8qNaYF+TUif9WA3AHgUrL/s237lHKOo3XnTmu4q2u1PTr6einlj4TnPYqCJ8fWeCy3yb8HS+VBFdeMK6FNF0QEFldGKN7v/u/ounN+piiEUIgiLrj3sPTc//FSQ9ujfUdOuX0eQrHjXV0NkjufY56X8CcnFzNYKSXadjahVgp+JD3Ye3Ww26eHnv37z+TMO1AcVFJuoVpwPspGRy+dzphYOv0Rv7WiaG8/tBj8ngsjPQ8NvU5HdBQn53HmDaeGj00pfXn9/ZuFEL3lljBKsCZ07fQngiM1PdjJ5OVS8AMit7bFhFtrS75yNv1CsPeU00zlJofP8mz7bSyd/IUUvJcxJoudv36NpZSJqjjqzx+WXsxQJnoVJ/X6zXt+Jl1c4kePya+peZ7HEeUAd51fera9HV33zJam8haI5en0tZyx/cxjeSZdnBdWEAHJWb+wR98Q7PppmMac5LuE4KLcEXWFlApRCHGk98CBpVMqBYM953PGjiEWlujS42OZ9C9PmsVJjI5eI4SQxQmQ+QPpJH+N7ZOHgWNLiykZuwvnkxXp0Ewv09J7oHVpcKymWtfBy1DKg3KCKty6ZI2uQi05f5g7zovL8dstLS2mMzz8Qul532eu2zFGzOU4raeY4PsJrT85V0f/FZrVSn/Xz8z8BKOYATqOM64On9+U5zfp+ZlUUXiwFJwfka77s8zwwCu69pbPtJIcGTkbUdwqBM+3uvAzIf8zcy6QM3dIpEa3Bbt/ElrV2RnxbPv3ar5pVVblv33nzp3WVOZDz8l8TQtDtm0XCGGIiMmRkZNHCI8PDz9HCj7gTworOOxSMjcZnTIHyE0lPjBffqQCyZZznhoeeHFwtCaRAFOprYjYV4oo5ws/Zk1B2aIBnP/YHh1dN9ffjfb1nWInEm8RQtzDOUsX+39KtWcoXt9SpjXly1jX0udkQQqI6CGiK+XUdWDyiYeeV5D342dcxeMuFY6dNa95thSiTbj2xzKZ4S0wiw7K4wjoSHut9NzvCM7TQnBVHKjh95EJIRAFGxFe4gYsw2+foPTuIsF5Qqc5zBedQkR0Eom3Tzmekf7nep6X8hfdLe7JlIxGj0sO5nFx1st4fEBVVQ7ScGSFr2snGIaRDQO2LMuqrPlo6vCeh2pOP39oQhMDd/5myaoRahjzor3obqOGYZiRysg1APB3mFvX0BMSqVTqhZHKyl8j4go9ZwCQ73Cq/58L8/YA4OaRaPSjK1asSM+eER05pbp+5Q3UNLcZlnUuAIDMBU5LKXW4MlBK82H8uuuq/n9x59jibp2maQ4DwAgo5RDEUaXUgCI4SKlpI6ILAI5hGIxSKgGASylNAyAEUkYAwJIAFkGsAsQGQGygAMuUaaxQCldRSut0qDUhBCwrK9T6xyKEyI+FEJLveqvHnu0kqyooNc6locgXw9Ic5ozdDsr9U+ff779j07XXerOZW7J0U7KlpeUDz7/8kv1ArB2maSzVa+pv/W4YRradumk2Eqj4CghWAWboB8GJKCKyhrrKMM1ampu7ObQoHy885O6ZS50YJeHwA5Nd37xtm1FZU/8RwzSr9TkwDCP/bw5CEpI4aRaoffeuWjeTuqNYuylKjJTMdSdtDoXt7WHmOr+YL+3Ib56Rgj/Z8/DDjcHxKvIZ2fbzOGNH/NWki01MWvJijKUQ8WOdnZ2R2f5erL9/gxuPf1oK3qV8jfr8vsjinkATlCHSSEkpjqGU7Yj4J3TdT/JM5tXccV6Innce2vY6xNRyjEbrWqcwhUy4TwFI94MPVsS7u5cg4ipEPIfZ9vPcZPLVLJn8OErxB0TsQCmGJ/J1lfI3Fbea0EeJeV4GpfibsOPbsLd1TkEQyPn1iNhbXJxVSpk3vearbggeFanhN0OgKeXxREtLvee5j/qtQPMWEczY76ZquZIY7n85Zyzl+pLSS1g0+r1U6vgEcqV6ul6CAx0rFtSmmu2W+MPiWnR54p9nAqLdicUmLX9uJxJvk0LYpZhbGfOREKV0PDv9luCI+fwNyeTlUohDfn+H30+jw/mllCiFGEJ0/m22vzXY3n5aJpH4vGBeV3FodnGDs8LQajXOPo5SJlGwVsn5TxDx3eilzx/ev7+m3EEC00VLU5OZ2LevEUdGLkYUH5HM/S0Ktodz7vnPBvdV7vY/k9/05/d7MebawnP+4qVS29taZt9WAhFfhIj7ixm8f67zhFaKXmdk8KrgdOTMY/0926UQjj8Hr9yMKPevK1z3I5ONZf/++2uE597pL91VbA7ORas8kB4cXHlcJgzt5HcEsz+50L/LPe9LE0WM+CUJN52c1Ll2dN++VVKI/f5Y+nIlnvmDLXLtzX+CTRCUEgKAwc7O87nnPKI1kuIQ6YIINiH6kbuvmk0ZpmhHR50di32QM7avuMxTAbHO/ZafQGqmKITgUog+KeWfhZ36EHecF6E9d//VfKF1504LnfhGN52+Rtjp/0Ip/iKE6OWcMz8TLm6+54+W0oEZOcEuJRj7sxOLbZ01nUC8RErZ6XkeOo6TbxHvZ07Z/ysUnB3wUtFnBacEqGenv11qz5ZLUNZ0UgjRnRoYmFSrsePxbVKK5FTj4K77s9bW2VkDZovOzs5Ib0fHehC2/SFE7BoaGlq1oIxQiA9rX/FEEVk5wtZ2552TN8vjjvMNPxMrZzn3gt4xnnfYHe4582Q/ZZ1tD6/krnO//6D5TWIFxJDzo9xNvGzGWsPNN0e8VOr13PMe8heiLJbQ/dFwYxKfFtbFgGRsF3rODX1Hnj6ltbXVeibONzY10fTg4Ep00jcIxv4gBR/Q86GfWwcZ+Bkz59wX1SeQczbiOc633MTQrDLwEXELZ+4TqVRqXH6W/r/ugCoFf3wq68YJrx0Ndp0mmLfPv3/LxZD8BQVye/2Pzdu2TZg31Nraakkp7p9OhwTued9dyHlqbm42mJ3+T55J/RRc170GEdMonPcsrGaWfgtKwSZiSHqyGWPD/V1d5052r8zw8BYhhfIX6yxnwUKfP0Ta6ejbTuZD1r9nT5Wbydzsn+dS0p+UCqXgvWinXjfT38gkRi6RnP0MEW1tXvAT2+LoIn9otpDCRsFamJ38FEsmn9fbemL19OlsaYkgyzzHTac/gsz7G2aDLQrmQgtn+jxoLVbPk2TukyyTee+ePXtm3BUZ0TtPSrGv+IzlW1foSg+Co+e5LZhInLR+19To0OuF4MIfSVyuPCS9lnod3Ezm+snGwkZHLxdCxCf7fZ8Z9hsLOU+J/mMvQyGSXibzefDS6QtQiB6Jon2059CCmTGiR9qvEMwbmYghjSXKsnh395ErJj0kw8M1knsP+s0W5eyR5O9XIpzMnztbWiIn6yHjnveZkj62InOalCKKXur1M7l3++7dtW4q9SEpRYc/kbaUWTD3GzrkGqXgPSjlj+xk9Hn777+/5qQwm7a1Vcf6j72QM/ZDKUW3X2vyBz/4W33kmVLWL3oXs6PPmwVTukBK9jjn2URP/zkZ50t0nd90PvFE/cl2Tlpbd1qenbrNb8IuF0PyWyWyVTPEnoGBgUnjAEQ6+a8oRMZfkGCCvEuJjH14oeap56lH1knO788N4WXQ8/Ddjcy1/57tS5T+1EINZP8TD20QnO+bzGSXk7iiR44cvHiq+zHX/WhxXkm5OskWZqfzgf5DT597MjKjzPDwKxAx6jcV+A/ZWEADGxae83bA6UdbxWKxUyVjv3VsWxbvCV1WZ5wJlQsmpdgvPecLjB3/FhXHESQeH97ipFJfktw7VNxwz+9TK/Y9cc76GXP/c7CtbUZBD4jes6WUBzyPSf+Z80cAZv2HzPaS0a/u3HmjdTItSE/70xcIIUaLaUi5LTeIiJ4zdbm1we4jVwvOE1OZ7KQQ8czI4GsWap7cROLDnDObud7wUF/fCwABCOf8p7qgnm3bC6IlNTc1haSUT0zkpPYV3xzet2/flK2qvVjsfClEpzbxlDsBbSyMmEsh3JOulNBIZ+cl3MvW4ioudeMneIiYFMJ597QJW0uLmYpG38hc97D/3n6flA7n9kl2QgrRxmz7o+VIrj2hCOGhQ+uc+PB7pOB7GPOUyp0Hf3i2ZvCe56HUwgVjdydGey6bGVPCSxBxf3G5pMJwdYVSCDc9MvSvJ9M6MDv5aUQ1UZ24sgjKOcLUi9MQxjqfeGKDEKJ3IoaUD+DirG+4u/s5CzFHdm/HesnZk0JKtFPpffvvf+RMSgDQpHQgl+x2BqVqwXwkFEV0ks2eTf4DYE487ur3t03guAs3NOwBQh72JYmVVwTNJbMZhklBkhd13Xdfw8lyuPr6+pY1rFn9eSNknakT6HQys56XXOKrC0p9+8CBjh9NS0u+//4addllX65uqPtfw7JO8/eF0f+XUoJpmvlEUM5Zu2Lsc/GBzmtClZVfrmxsPBawoTGsPeOMYxX1y77X29H2MhDsw0qKdtOyABHzid56LgkhQPRcW9ZLautX/ko4zk3TjbAihOwGgH9FxFG9Vv6k3WyvHwXUMMIV9Q07UrHYi06GNTjQ2rIUwXyhTsfKz3WZEmL9Scpcyif/es+PnpzSuhGPjxCAhJ+WTbCqac/zBhZinlS46i1I6LnZBHqzu+fpRPZ3UyP97+OMqaxUww8uhC9p5407rVh/zy8m0pB81Wv3t/z5z/mY+P7OQ1sPPfVUyfF5qdTrPObJ4vIq5Y5sQSlT6UTimpPhcCEilZx/S9cu85uD/KaZ7LLxnYgYms59411dW5jj/N5fNiedTo8reCqEULm5H5Be5mtu0ItnZlJoNHoKs5MfF5wd4UWReH5/k0/r9dCzvz8ycmztdH9DCLFNSjlUHP1Y+EIUrvNAz1OPnPAabToRfZkuYzUfxZ/9ZbjsRGJCBWKwrW2lP7IUpXxgohxNX4rAg3umiGouB5548J41gnlP5839jP8UIJdS03vgwOWC82SWMAjFeeaLLS3z3ySs99DBT0xmskNE9DLpB2/70Y9qxiaVf3mi6tsjBw+ukYIfniAjv6xtgr1U8suIeMJnpHu2vV0KkSpuReDvZ5R1kIvbsb9/Whs5E42+Qnhee7EDXpvmNKPL7QVPMO/3jLHnBOxl9kiOjJyNkv+Mc+ZpIUJH4kkp0XGcgp5VQvBHmW0/f9pMibF3Sikzxb6+YuLnZjI7d954YvuTUvHoV+az6LNPIDw22NlZMoEVHedU6SS/FW9rW5JfI9u+ayqGhIi/a2pqmvdcy/jQwH9xzpl2rziJ1OfGTDLt7cs4532auAjBBxIjI5fM96CGjhx5XSmG5HfaJYaH7mjyNchDxK+glI8ne3vH1a/D5mZDes7ny13tu2QFcMYODXTsXXEiHywnHj9dStlWSkssaOYlxeOYGJpSc0Fsom4q9X6UstfPfPzrXdBVlrMnhW2/DQcHqwOWUgYBsLe10k4n3saYt9/PlLQ/0HGcfIh9LnqrG93ka2EapYCwrS3EPfvbuWCTktUzsgzPzTjp2NtP1Dne88Ce5ZyxtvlkSPmGlpx/ZSKhWEr5GcG9h4b2tebzS91k8ldT0jru/mi+56jr6SfOZY6d7w3lOo7qP3TkffkLOlpb64QQnX4NgLv2T3CeGzSl+vu3lspj8UfrRIcHflM00T/I5qeIkiXvueNchVImyhXNMqGWJCXLJEdee6IerNadOy3uZH7tD+go9a8UIs1dd8rE1z133lnlpRKfz1X7Lqjurtc/H5IsRFpK/pNodHrdgwPMDG5i+EzO3J9n5SpWwIQ0g8r/zVgaUX5pOtpvMplchlLuKkpsL6gOjqjQc52jmf7uEzIqMt7fsw2lFPPJkJRS6LlOmrtuyYrc/f17lkspWzlzn/SbSDOx2BeklGqioAYppRTp2Efm2QVAnEz6q/q85xhS+sjjT489S+vdd9cJIR5GX0SOlCLuDPfMa8uFeDy+RUrJS7Uq0FLyyGD/D31fMRhjt+SkhB8j4jizInZ01AnG/j6fbSnyUh9z/6/pBC0l5Nn2G4UQXnGvIN3KWhMu5rpNU91r+P77a7x08ltSSkcVdV8tweSeFnZqe3f35EUiA8xdW0LEdzmO3efve+Rvu+4zo0qU/KvtuybvUQYA4KVjF6CUR/3RkZqm+HMEnUT0D3v3nliBQdu2bTOY6/x88mYl5epkLf4e7+oqOX/Cs9+AiAnm2E8PHX46b7lIj47+22QWKaUUpvqH5zXwpP/IwYullN3+Qsyc8aG2f+4+J3/RzTffHGGpRLMQQhXk3Hjen2eanzAjk91QzybBWW+pwqh6DMP9/V/T1zd/7X+X2Onk36WSiIj9iLi2tD3b/WApRlf2xn2cHUicgKWE4gMDG5nrPlmqTEmBf07KXbFYrH6ye8U6O+tZJvXjYsbmOE7eHu44jkJEwZ3MrxLHjgVBCwsITKXOE4LdxXm275EmEnqtdfM2IYRAyW/GKdYbAABt+61SSlvkvq/9U4Wdd4Vk6dGPwQlUGbxzb+tZnmsfms8u1lqTkZzvKDWGwcG2asnY7Zxz9Gz7YN/Bg2ePacaJa0sFWvhC9VViZOTiedtrbW0h5jm/KzbnCiE6HrjzzuUAuaiGf/mXf3ElEwcppUSHJyqlgBj0RfUb1s2bWUrEh2LCcSYNMZRSJvX/N5y5oZ4oupQQCkqp5ZKxkhoc7x+8DRCT2bDT+WlfhIhgmNZpFdV1V55gNIpUVVW9i5rmeTpUWL8MwwDGGEgpAZTq5q7b1NDQEJ/oRtGOjrrq5Uu/QUORf+Gc59eCUgqhUAg450AIgUgk4grGvpg51PGeunXrDgVsYgEXu6Zmbzo98HoK6ou5qvngum6+N45pmtn1BjAU0Bugvv5/pjLfHR0cbKYAvyGIYJpmvteTUirffwoRqFVR/++ZxPwRwIXGsnXrn2cY5gapG3PNx3plQ7bjmcTwb0p93hBZdy61rBchABBKIlbEyJfOMih1NO2a4L6eK6U7X2NPr1lxOSHGCwGy/EX3+zIMI85CoWieIQEAoGHsgxwBz8epE1pBQxUfHDnWvnY+Btja8mhGKezyTUgBwQcAoKbZp99buXplIyFQT7JEjRLTfE0pCSvyk58cBYAHlFLztjE45wAAJgV6bUdHa90Jox0ND29RlvWvSinUzMOf90ApRcuyhHQynw1VVT060X3a2lqqa1au/LZZUXUDAhCdG8YYyzefsywLENUgY5l3f+7zn/90/XnnxQIWsfCor18fNazwJ6ni76OEDJimKTG39pTSPHNyHAcA4HWwfPnNsc7OCTWlU0891XVZ8jOUwGOWZalck8v8Pso3caR0dShc8e+4ABG98407f/7zKiDGywzTMn2N7uYL9z721MFxghsCEKu6+o0AUJUjiiEktHqMxqOYjCEhZwc9Lz4yHwNubm4OhSNV76Om2YiooGCOhDi8detWUfAFJx6/Wkqp/Fn3nHPkWT/Bp+eL4dvJ5NcnCa+W0eHhl+ftjwcOv8jN2DEx1i+py3WT55S6sZ1OvFWpgsKoZQ279BWxzIycIA7a/fvvrxHMu8WX5+AzsUj/2vwah4drpjLT6e/6TUEFUUKCt3En/dJn4lxt27bNuH3nzsq2O+5YcviBB5Z3PPTQisMPPLC89e7mupabb460NDWZzdu2GdsmqcC8KAWSwd6rpBRP+KuoF1fPyC3ir3CKRovcdV/NPM8tThHQ5sDsfbmbjHa/4BlvrjvYdj733IRSOC80xw/Ptt9Ycu3a2pYIIfbl/bGCR9Ojo/nzxWz7cpwgHB8RMRmP3jxfPcF4Jna94Dyj95S/1JQdjY/3Q3uxoQtRsEEhxoi4rleGUhxIRbvnpb9JJpX6QHFfFR8BdDK+8PP+jo7rmOMkfdFZEgX7QKn7OvH46SjF437nef55ylBGyF9KSHqp/3ciMCQ7nX4LInrFBTKL6tUdxGTy7Inu0b5rV5hnMj/yMzX//XSUnRT8/vTg4LOnbSKNRutKBbHMJ7B/TxX29i5NJpNnjfb1vTTa3f2+9NDAd4VgdyDiEzJ7+NulFIekFIelEIelFAelFG1SyselYH9PR4d+OdLd/amhrq7XDfcNX4SZzNr23btrF/Q52tvDM7k+Fhu6UHjuP/1dk/2NAYUQ2on4zckSoZsAqOfa/5OVHQtbZfj3FPPsP+6/7bZndEFcnkp8BhHzicflajXhz+vK4YDruudMIABcL6Uc8QkT0rPtN+T3geedj4jJ4vQNfe9MKvWF+Zib9t27agXz/oYoVXEvLykl2vESHQHi7U+dxu1Mm+bwmqDoBEXupL86H4mgnm2/TSK6xUU6cxjyUql8HbvU0NA2lCKTT8bMUrb7ELFhArPat4r76JQzQXas4Kr34J4Hsk65Zyp69u1r9FznETlB+w7OuRJCCMHYeye6x/D+/TU8nf4alsgryq2ZQpSeYN7fncHB06dU82GbYY+OXoqCfVy66e+lUgPzmvfVunNnJYsOPV8I8S/ccb4qXPsO6Tp7pJSjRd05ZyzA5P5NCc896mXSf3dSqS/Z0eibBzsPnt/c1BSaV2LpZl4lhPgUcvfV0Wmalx0nfprwnF3+aDkt1PksKA4KNmlzz3g8fpoUYq+mJaUItuQsasejb3qmnp0H72hewl3nXs2Q/IFh5RKAMdc8TnL+g1JjaGlpMT3X/k5x0EI6nc7XEEwMDW2SUnRMVEHCteenuHY6OfoOKbjt5yt+rdtNpK8b96XuO+5Y4qWT92ipyL8Bs6GbXiw9NHRBuQfrjMavFpyP+Cfelxh52IkPnpaX3IZG34GISmsorusiF8JhdrJkRjlPx6+WUo76w9nL3Uk2q6R5CTcxZlp8JsIZHf234lYbBc+MiMxzbp1M2paOs0MKwYoTLnUlgJyZ9bZMd/eayaTq4f1dqxP9/ddJJv4gpTiKKDOI3r8ilt/X0LV//+p4X99LJfd+IDh/VAreN5kQMqYZi4LGdKWqzPs755YiUIIxjzOvWwrxJ5aMf3y46/BFra13l90f6Xnp81HKdkQ5JIR4hHvet+ODg1f1HjiwdLLvJXsPLLVTyZ8opVD4upP6NSbOWQK5e91k9xHCeY/HPKVNdf6cpzFm7f1jcLDtGZkAPdx15BWMuSP+3lPlbhCaLXzKR3GCnD8nFtuAKA/4CX7WDBd/p75m6Oi+VZ6TedAvpPtakQjHcW4qu6Db09MopXx0LDHaK2xPwrlwHOcl46XRbdsM7to/9g+22FzD3cxvyt3atqu19TTheU9rRujn3K6dfrSzs23lmH175BOlespzz/1+SYn39tsrpcSn9TOVY6NMVK3AzaR+1PIMdc5GOzrWSyEem1RKEyLKndSEeWnMcd4ppeD+8F5/6HBufX+d6CndsO2JlpZ6TKevs+OxbzE70y6EcHM/nULED5bzeVtuvjmCjvPiTDL+VZZJ7kUpksVmEr+vY6KWJn4mVZzg7RdYiltO633u+RoLKqmQeW7UTSf+YSdiHxzoOrixnM/MEolLpZQHhGaSjCk7mWh1MumvIucvy4yUFhKiHR11bir1YyGl9JvtxgQOiVKILpbJbJnot7u7uytcx7nXb7Lz30NbYWw79YzTkhCAZNLJr/nNm+Vsf1PUkbdtojpzzHHeXVRWCBERE7HY+/U1bS0t1U56rEdTQddlxoZ5rOw5SMROJj/peZ70J78X0GIpj0xouuee9yW/huJvi5x9CBHnjlPWMOebm5oigrGWUvZSx7Z/19zcnE+QTA6Pfr04yz83uYcSPT2lCB2RnvPFUu3Iy5GH5J9gwdmReHxqM9RiBEunP4yIXqkagPmmXVJ+FRGNCWzXL5NSjugCvf77+NrK31K8Rk1NTaGep5++wE0mPyU4/4fnunauKaOu2uBIKb+BiGVJPt6/f3+Nl4q/Xgr2F+a5eSbkOE6hJFpUZaC4hUBxuSP/fijO7/C35yi+j3+epF8DQSE5c/c6idgXRjo7z24uU8WUTCL6Cin4oL+brJQSXcf1JGePS8k/N3jw4Pnt7YUJsB2trXVuKvUTf/07v+kuh/uTyeSEGhez7ecj4rA23fm1LZ+kfm//nvkv7FlOHGt/ci1zMnsLTGtl7Azr3xco5WdKjaGzpSWCiI8U701ExGQs9tGx83aF6TqZn/kZnZ577nn74+1PnVbOuenrPHg2Z6xd73O/9pj3HzrOnztaJzAjMzfxQUQpNMEvPoA5beSf8XhXOTOsiRDiDyUbT7net/3XJYaGflDcqTQ3Phft9FtLHsKRkeciYkIfwHL5kEoRFS8dfcszjRmNjHSvkYLtL9WJcozYyH1DQ0dXlTQHRaPPlpy1FWsD2uyb065u2bt3rO7fP5ubl8UGR16TicV+zRmL5u3jubnUwSec8x+UI0qta+/eBi8Vf6OU8kEps5trov5bE2WyT/R3cQTiVHus+LeKf7eAmTOGzHNHJbP/NzXcv7Uc6+0mR17FPG+EcYZSKeTapJirdsM5T3Mn80AqOvye4SNH8knfu37xi9pkbPS7UgihNUd/qSFEVDwT/Vpvb2/lRD4O7tjf1FFeOkrV36dJSmELL/2MOkPJ4YFXYhE9Kqfg6wskcZhtl+xXlYz2XSGFiJViholY7HN+Gspse6df+M8LjJzv7mxpqS+b5tjSYnqO/Q2/IFbcSy3HCP9nYglq8NhrBWfJUpUTxsJ/FTrJkbI220LP/Z9SB9rzvC/7fQvxoeGfTrR4jHm3trU1j3MOY7SjTjLvrnI6GScMbvCcPzY3NYeeSQcqMzpwk8z2eBjXflozFMFYSZMZdnU1SM+5RW9wvfnykp3nceY4v+zuzlYcbr397vXxwZH3uhn7b4JzpyC9wFeWKFeS6K6uvXvnKvgQNxF9hWTe3ZxluVwx0V9M8As4fv8TIqKdSQ9xx/lKsq/z7Dn7C5PxGznzki7zkAmOHmfocYZC5X471x6eO/Y+z7G/7sRiW29vaqr81Te/uWK0v/8uIXiBX2xM8GCjzMm8b8K91td3kcw1ifNbFwqClJj3x5GR9tpnwtlpamoKeenE7+a7zUROqLtjoioZknufy14+/vdT0WgBweeO8+VS1igpREvLzTdHyjU3saGhCwVjw8VWhHHuFs6/NOFNRg/v2yw47ygVTeQz4ynBWftw1/7V5Rp8vLfrE5yzcaV+XF+dtO7m5opMNLprEtmzD9EraYsUjH0SEcV8bJgCTY3xge59ezY/U5jR4QceWM4526MDRUqEmCKifKxUF2FENFHKL+kCnX5CmtcYHae3tWXXJd2PP/WcaG/vl1k6/aQUQum25H6zTwERZmxfbKj3wjnZrkdHL2N2uhlR2lkNQE7qD1pMDKnY1OefH869Q24y/l9z6VnWvG2bwdz0f3Eh8gyJ5bSk4orrOU0t6WWSfz/85BM3HHq67Rv+QA0twLAxf1iKu+6rJvptnsl8xf99/7p7nocopUiPDj0jeo317NuzSXDeNx8dYYsINxeMfbTUGAYGOlYI7v1zoghQOxH9q78GoWunP5LdW4VjFkL8rgnKU5ezpanJ5Mz9jV8ALGZIOpJFeN6/TMzVOjvrpRBPTdUSAlFKnkl9vmxmo87OV3HGHL/UKqWUjDnvyjOkBx9cwu3M45PWlnNKt87GVOpZMlfNfL4IUTYRTUg3HW96pjCkdCz2DimzwQM+guLXHjhjrGTvKeT81bmAg4Iadf6gAOZ5mVQ8di933S4ps7kr/oAZrRVp7ZtzLgTnCe5OHrU1aYBGa2uddDI7OGejsigKTj/jYmRGpcwtxQVK9ee2nUHuOrt5Jjnrsl5tLS3VzPPuQkR0PDerJTGvIHLQr71mlRfPFpxnXJ/52x+plZfmpdgXi3VuKHnW+46ew1y3S/hMlr71zz4j8/4wXwma5YSbSn1IcM71/MwHQ8pN6KGJGlM66fhVUopEcWPTPF1y7Va/jyY22H8DZ8z1CwNKKZScf7NsVpdk8jWMMUebdktpSLn2GVFneLjAFF3AEeNHj7q6hk9xy11CCFBKc/WHKCVW6A2p/q5zy/EAipAuzErdY2UtEG3CVa++pnLp0koaCpd0mua/Z1lv2L9//7gEO1JT00YJaSOEYLnaCBfDMAyghkEJtV4wWVmVxYKOjtY6K2xdS6kRZozla5ZJKfPrrpTal+jv/9m4QxCPbwSTfg4AqnPlhPIlZvzlmgzTrKyqq7+CWtZ6QijVn+kyQpRSME3T3w5deen0961I5M+zeSY72vu8uvOf/Rcarvi0aVpLKCG6Dlv+t/RefiZAz5NuGa/3uWGYYIYjF9Nw5c3I2c7h/TO3VmzeujVtJ0f/U0nZHg6F8iWiOOf5OTNNM/+bjDGwQqEKQmmlQWlBu3Jd61BfT6lxdnX12k+UquTw9/sfOYhK/NVfkkqXkcnTHGpcftFNNyzqIrv3339bDVL6ImoYpn7u+YJCPPCFurqOEiZDSim9jlKjdqL6eUY4XF1ZX5/XkASXowDgFpUEQ5ZJHS7HWPft29dohsx3W5YV0fMyYSklQmzmuj0TMqQNW7d6ACBLEXy96XQdMsMKbYgsWf5v5XgIgehk9+MYE0REh7tuvq6SQ2kFEDIpoScELlheU7O5pJsqk/yJUkrM16bRB5daoUvM+vrzFzuxW1q34SxiWi8SQuQJQbEQIm37h8tOOaWv6DmrQzU1/w+Anq0ZjP5Xb3BNrJRSAEX1y0oVvNWblgD8udJ1vzHTZ2nftSvMXPujFbXLf0cN83LIMSLNLPWY5pNolAv++dfzpRm+/lufQWoY1WBaNzZsPPU2N5N5xUx/q37Z6kdd2/66lIoppcC0LDBNM/9bmslQSoH4mLtmln5C42eY2e/RN8vVq8fl5m3fvl0qib9HKUfGCZQAIIQAqeTSimWrX7eY12nj+gsvMC3zUqUUzFcx1dxe4MjYL3YAjCvMecO2bctDFTWvnEKsqUdK85HKwvMU5O6l95qU0nWS6b3lGPOGNWuuA2I8X5/3fN3C0g8YjY6MDE/IkAgAUoDh4g3mYxJgmmZ+I1LTemNioOfSOTMkIbhlGEn/QQBC7JjrRn0aiAkA5kQLl5XWjIr6FStKJo6lWfpRQNWln8l/eMoFKSWYpllpmuTaxU74IpbxSssK1VJK89WYNeHLHbIepdRd457Rc96NqF7tP4Ragtcv0zTzmo9+GYZRcJ1fA8hJ4ANOKvU5smrV0Eyeo7vtsdPXv+Dyb1nhis+BYa7QzFD/lv4dTdgXOzMqtkr4n8EwjAJNTykFnHMwQuHnmKHQT1kmc2Nra+uM8gSTR478H3LvDwY1Cs6Ef770mur3NJMqZk56nrNrSiqJaf4XZkbG5Tc98dRT96PkD2rN2E8cCSFgWSFCFL4kNTCwaDsy19RUvdi0Qg3+dZqL5o2I+erXfgatlHK45z1S6jur1669Qim1SgteJX9fqQqz2soHWikTEgAgfFYQMAxDeVJ2z3VOeg8cWBqqrPxgKBSyNF2wLKuAfxQJXZn2oSE+IUMCAFCet9dfGrx40/gfhFJjedWSZZ/obW2tnMuDOMPDjmKsJ1dgOrvZET0Wi8X1NSYhFTBBPoouaw8AFAh5calKAEuXrutVnN2qGW3xoSsXMZFSAg1VXN/++OPLFq25bu9DK8yqmteUMl9pYi45/79IXV1BRWHuOC9Cw/o0IoQYY+Mkej0H+nD4TTETEV5EBMuyJJH8a9UNDY/PyIafTlyzauOmX5mRin9FREtre34ho5j5PdMw0biL20NQw2gwIpHvX/Ssc76E8fi0oxNXnX9+hqUyXwZUwzTb1iW/Pn7JdqKzUmpt82cS8FyI1H2h+8HCZouXXXaZw9L2b0Q2wAX8QoTeg8S0Lrcqw5cvxjV5+O67GyurKl9TRHvKstZaAcibt5X6faS+vq/42ra25pBZVXU9pdQqZupFNw0Jx8tHLbrxdAIB3KLzOoLhcGau429cu+oGQscsJ1PtFUrp8NGjR9mkDIkJ72m9SfzculgK0JOGhGxtPOuMOWX4hjxv1HOcDsQx9Q4BWGZ4OJ0fKLEagRCc6tAi4ubKVcvPKyWEmELdpaQY8vs7yqUhaSklO35cs3L1issWK5Fbs+Gs51MCqyd6BillrxOL3VrwWXf3EmLQ/zRNs0pKmWsdgTOeI/93tKlOcn63PTz64xlp1ba93aqq/alZUf0cw7BM3dbimcx8Zir8+DU/RATGuaHM0HtVTc2PBmagXey6994nkYsfSSmkYRh5c6v2J85E8vfTCySUeky8ZvUFF7y5+LqRTP+dJoEn/H7EvJkXAJSUQCi9cj7qZ84V605ffzFSa6MWDMphCi7sFZU/Jxmp1N8JIWzcGV522TkI6pJJtaPsfWkFNTfov1MDA4OUkBG/YKMYa1/leak5KRXxgY1WpPIGSqk1maBScIYd59hNN900uYYEinQX24f1A/uZUf4zw6wGhI/t33//rKv1nrp1q4uE7C9yfqkdw9939B8VYeM0mKK7ZLZpnlnNuLiyVHb/QEfHbgBo17bquarZpWCaJoRC4cpI/ZI37rzxRmuxHabWna0WNcPXAjWqi82x+bWV8pE/7Nz5lP5Oe3t7GFat+jiX8gq/I3s2fV/yv5dbTCllDKX31fpTTplWL6Tm5mZDZDLvBcv6BQVYrscdDofzJsf5bMy4WBkUpRTCoRAQQi0p5auXLVt6ixOPT6v80Pbt22Xajf8QUO3TAS5aU5qpwOZnYkIICEUilWBZX8zEhy/yX7d+/eYo89idlFLwa9t6TxmmCaGK6lcPdB3csJjmugmALlmx9jWEkIpi3+lcoAVkzZhN0wQl5dMjPT13l7q+qrpuKyHGeu2jmWQMhlUR3qT/+H8/+tGoQWlcrxUAAGPiYXLqqbNuzIeIhIbr/o1S41y/hj2V0OLZ9mNT3jwTjz9HCJEpFfpdKixR55M4I4M3zInDptPvKMp32lNgLkrFvzhR8pe/OkC2PhLfN9DRUVJClNz7rJRSFlcWKFcSmy9Jdl+0e/+zFhvxSg73nsUd+8CEOVWIIj06WhCsYg8PvAkRk/5eUHPN5VFKoRRCSc/7Nk6zjTUCEJbJvA+lTOswc9d1C8LIF2tI93yEiJfslZNLLpZSIKJ8wInHp10ORnj26xEx7Q/11kVxZ1NdYCykX6LwnF3YXpjwmh7qv04KHi2ub5evcec4rjPSf8NiOj9dT7Wexhxnr57rcnYQ0OdqLJSef73UGAbb2qol8/4+vYRchV48+pUihnC7n9Yyx3nPXObEHRk5x3WdgYna+0xQTkslo9HnjbN2jduUhCQBsb/YtDIRBw6FQhAKhcCqrfuQEx+YdUFIM2wOKFDMJ/UV2hYjlUsm05A453mVVyI5s2HF0qtLXZeODf2cAvTOh8lOO3allGCEImdWNqy8EqZJbBdOnA6fa0YqzigVGUQIARRiMJFM3p9nYH19LwjXN34WAGr8EuFMtMsiM4SOvEFqkPuplF8jWYVpcsm0qYnKZPImKxL5fwqgSktioVzIst/xPhtTYqmxlooGLBUU4/+31HdLjcd/zWwk7FJzn/PH5TRYBERymVVd9dORkYmrqxeewcrfSMk/SAA6tHZUrAVPNVa//0l/l3MB1Ipcw9ev//Zg21hF78NP7G1BKe7VASic83zwCwCAFQqFjar6V3e2tEQWy/GpX3PKpTQUOltbWPzujbnC3+odAGxmu38qdV310qWbkRqXc879kXITrQiYZqjGT4eUlF7BkgKdtf8Im5sNq67uA4ZhrJgs/L3YH0kIERQgNSVDwkRi2FDyqN85ORHxKciNsMKbrcr6N8+aIaGKIxcu1RF8lA4XjtRYOlHYsCZGvpwYakSqXluqDtqxoUQXID7mPzzlgGZE2lQBANS0rOs6Wu9eNGVQ2pqbQ6ZBXwKTZGRzN/NYV/+jXQAA0b6+U0INDd+lpnmqtnEbhgGhUGjCedO5LFpIKCDkAKCUBCUlp6C+AeC+kVRWdk1n7J/66EdfRaqqvgyU1mQjsaxxUXuTEevJiKoWTDjnJRlNsUnT/77fj1MqGEATC+m7j37p3yv215ZjL2rfhmGYz2uoX/n9VH//tPp1mWbohyIx/HKC+FUpxJBlWcA5z8+PUgoYY/kw+lKM1286HfMRAZih0NvqN274STxXyfz8q6/OxIeHbldKCUTM76uC3DbTOGf1+eectSjM3bffXmlQer1BqTkud6oMZlc9p4ZhIAD0RhDbSioBddWvNQwjpOffnztYcr9HIo1XXHFFnha6ybFgMVDKQSVGZztu8fJrXiCkfKVhWJM+W/F5opTGDTqeEY4jTHVDQymFqtO/sSY7KP7DTAzzXYnhnjNn82DpgZE4KjlMxu47XHRJxUTSr38D56V3wAt++b/fP7/42s2bNzM3k/kTgFKTxsjPkhDog4WIQKzIhTUrT9m4WBgS3bixMVRd84pSkUF6QzPB91x22Xan7b7W9bXLl/8kHIk8S0dczsSfoXNYtKOaZBc1ClL90mTsunv/ef/HCKnqmc49GWNXmJWVOymlNVpAKhf0IfFLvHp+9AukHJVSdirJH1W2/UMZT32cxxI38WTyTV7Kvj4TTb7MSyZfJpLJ6+x4fJuIJ9/B4vFPKs/7XynlIwDQBVLGx/L4ZIHvrtw+r4JcMikBiHFdZUPt5/v790yrknZk6er9hmV9BBl7iXLdbyBit46C05YIv0ZYKnS7+CWlBMYYEMPaVtW48teZ4YFXAoDxwD/v+qvnZLq1xcLv11RKATWtDZxGnr0Yzs+SM089I1JVc40QAnRgz3QEoOnuQ18SN1FC/AZqasYxioG9e1dQy3o+IoxLrZjYr6fqX3HhK/Icw9UBDFmtNJaJxUZmNebu7goFxoescHiZNnJMNA5/CkF2UOJQBCA6PZug635qgppKpUvm5JrlCSFQcve7s3m4vX++r4G5bt4uKrnjL7pHhBD3TDSW4srJvkZ/7y/pr3L6T5WCt/rbI5S7CjhjDFEp5E7qs4uFIaV6ul7ieZ6ty9CUQmJ09MNt//znOdLz/j7bhmP+zpC57yUlc/8PndSVMy0J4wx2ny6F2Oe/b7nWSvsudEOzgh5Xgh+QzP0FCvFpNjpwaW9r69I9d95Z1dTUNJMQPtLb2lo5+PDDK/nwwIullJ8TnteMUvQwX3FS7TOZa6XoUlXJhRBoOw5KKTzhpj82m30TPXLkFO45XxCcdcmiTgDa7zNVR12/j4gxhsxjTnpk6KsHHtv9lnh0uMdflHdciwI782NcBL3G0sODH5NSopfb1/72DeVqVS6lRMb5EDJWsumom4y9RnCe8Rcyngqe6z1y35//nE8F6O/q+Lj+Lce297Y/1T6rthOeZ7/V71Oeai4KKtu77o8mamczXg0T7J2IUk71sP4CkGMtwuUQssQls3lAKeXP8g4+O52vodb8ta9VcM+7byKGVOogIiJK5v0FEasn+K2fTCdwYzaFVv33FII/2LX3vobFwJAk974s5Vhf+5KBIZ7X7TrOU8JXbXqm1bH1s3ue5zE308Izyeu7uwtzUaYlgSV7l6Ln3KomaKs+V2bkfybOmCOE2IOO8zVh26/DRGJT687yR0m2f+tbYZaJX8QSifejFHcKzkeK+9jMNthmojYZY71oREJ43vZZS/Hp2PnSsb/OGev3CzWlekWVOqOMMbRtO9ucMOcAT8SijhBCFRe+lQW17ljPcFfX6uN5dlqam6uZa99VXCm7nL2P8vcT4vbOEmWXcOdOi7vut4t7bU1VR485ztOP3H133lLTd+Tw22S+xY97/8MP3904Y+Y8dHQV5+xxfw3LyYKKipm39LwvTH/jZYavl4KlpyOxac5YQNg5+22pCZ2G2vpVvSkzqcQH9Pv/3LVrGXPd1sm0teJ2v7mNYydGRi4u+VvCfr2U0pZSlbW74zhiIkXKzcRefbyZ0f77b6sRzPurv7NlyQK1ulJ3rtVwcTPEyeZ8jEAJIQW7040Ov6Kzc3YOaWxCKjn/kn+PTSWIzCSaKT9WlFEpxS6eHH5lR0dH3UKuSWtrqxXv6rrIs+1voOD9peZ1LgzJH/WmC59yzntZfHjLXMadPHr0HM/JfE1KOawFHH+ka6lz4BcC/JF0pVrAj1U2z1cUZ5n+/ouP5/kZ7Gq/invusFI4rk1LmQVaTzhjRaX9SAwNnYFS9BTvkak0Ezdjdxxsbc3P30BX10vG2vawvzQ1Nc24ZY5w3SbNnF3XnVRoLTVOzvn0LUfpnoPnC+Z1zUSD0EQj12gr7TixF874IdPptzLGmFIKk76eS+2tracx122bqaSBiIq5yY+XNF8NDKyQUnYUNqIrW7n4wr5O6dT3jnf14nhfx3OE57T7zSfTnMNJzUHFrbullAeZk3lPqv/w8rmM140NvhYRo7oS+Ww12YIeQ4VjdoTn/M5109fGYse3GG4TAGWZ+HN5JvUFKcSQ3yRW3CxzNlWlNZPIVwx3k7/s6dnXOJcxN2/bZnDHeakU4i4hhOtv1qcZoL8raSmmUyzoFDc99FUBV9zzdhzPNcokYp/NNuKbOvR+LmH8UsoBuy96Skn6mEq8udT5nEpD8xyn78hTT12Vf5bh4Yt8HXt/PmNaMjh4uhRin592TsaY/fs495sOc5wbpx+NdccdS7jnPTCVGjYRU8oqBs4tbc0z47xef/+5QvCYlBKTsVi+tH7P/v2XMdfpnk0ZfynEUxO1RRau/Wkp5bwmriilELnXfezw08e1enEqHn0TonRna17wExLtc9GaVG6eu5nrfjLWX7rtwIwk8JGRs6XgewsbQ86MIRVL7DonRkrJJef38UzyVc3Ni6+Z4kh7+zncyXyeM++oX1PV/85GeNJzMJZfJBlz7f8sR2v09t27a71U/HUoxX16vH4G6Pd1TKRRT0fTE0Lc0dzcdFzWq2v//tXcdZ6aTzqRWxeBUv66pMmwpcVEyf48G0YoOLeHjx3Ld+JNjY6eK3KEWs6Q0SMikZ7zTb9gOx3XToFgwnmfMzw8fYWl5eabI5KJv02H+060kaQQKeTua2bEebu6GhBxQErJ46ODL81Ly9GBVwjmxWbqI8jaSO0B7iZK9tdhNrtMCD6COH9MSZtKUqNDx7V6sZNK/bcez2wku+JOsjopUEqZkZz/jGUSZTGpICKV3P2pn7jNxnlcLIUz12XMc3uYbX96YBEX7cxLsX19W6Tkv0BEm3OuNNHyCwPTXUd/0IRO3uacjdjJ8YmJs1637oNrpON8Qwjhake3FgiKNb6pNL1S7eEl53ujHW3rj8daDPd2vXKmtHA2squUkvFMpmSPq/SxY88WnA/MUitTqUTiQ/pe3d2HTheM9SMislTiP2akNMSGLpRCRGdqrvSbZwVjT8e7ukpGH5eMGBretYuDZTB/SOJ0wlL9oazUMKolkPfPxHQTU8oBgDillLkcE/p9s6q21jCM8EyTWLMl9cPLTKvyRaWqASR7jrYRpXYD0HlLXtWh4OGautc3HSezXXdzc4VFYLPKJSvOJtzdXw4mm4tkSlRqL2POq6lp/luoqu7hsgReOM4bgJhvEkLkkzxnm5+jlAKp86dMuNd2Uq8KVVZ+ZuXKlYOLnSFVrV7dSumTb3dS0StNine5rosAMKvkX39yq55T07Qaw5XVH99//+xLfhXsj/Vn9n7mi1/8EDrONaD47ZZlASuR11WKXkxER/T/ERGoaW6oXbXxeBRbJUuWr3qjpmvlRFESNaGI95lS3lvq2tCyZdciwPJZhpgTCpD3j8r+aJq5zgAAoESensF4LVpV+x+E0obJ6udNtKb5djCEpHqOHBmaGWFg9g+xqEX3dEuY+FQ06TnJf52JOoiIv0bE4UQika+/xBznJkTk05WS/SG9UkpEKZ5ETK8qabYT7FOIKOZL7MmHoHPeNdx54Lgk+PUfPrxccnbALzHPxg/hKykTF8z9tNPff2pZD2hPzzopxIHi35yNmcJns3ak53wZh49vlNZc0LPv4UaeyezwPJf5HcjTNZcUn5t80ABjGWGn31Lu8fa1ty/jnvN1wXmc+fxJM5GqS0XNMtv+0ELP/dDTT58hGDvml/LLac73raXinve5ksEMPT2NUrCWuWhp6Xg832esraW5OpNM3I0o3fTI4FXTnQvupK9ClLGZRhYWBzVIIe5q3bnTmraGBAAg7UwrIPKpqslOxA1zZUeoGar695GiGlaTfA9BykcBwK01zXwWr5KyBgDMmRTz9FdBBmo8SzIoOfEykbpNSTnol4DKKQnpexmUrqlbtf5Vx4OghSxcpoCsA8j3bJrWM5YonYOo1L1uYnS7EYp8tmLVqs4yzhNRyxpvUoBn+JtB6urTU2lCpaoqgBSPiVT8TTT0xY+TZaf0PVMZ0tpzLh61qqr+25D8raDkHn/m+0RrVXwOdDKnP/GUUFppVFR9FhHXlHO8qzdtGjY//8UPO/H4qwxUd+XMhTM6V/7k2HziLYVzZ5gHNmfUblj/MiBktS4qXE6a4K9sAYAx9Ly/ljy/jXXnAaGz0g7z1dNRrdDRdN239nMAGASgrkQ6rUopuGdPFQ1V/DcArfeXLJqdzkl6txRV+Z7ahj08/BwppTtXn4MQgjM38+8zWKytiPIAIuajgJx0+muzCfUdc4gLJYV9S8sEyXWSeX/xc/3iqKa5SECe52XvhYjSc+9c6JyktpbmapaM/thzXVkcFTOdhFGfHyzFOf+feFfXvIw/2dd3DkrRredrpn46xpgOP1VS8LRk7PdOf/8GOMEwcuzYWhTiVr+mpP1CM9mz+nuIiCwd/xjMU83F9t27a+108mNSikF9rvwa04ysDUKkvHR0wao2PHz3rY1eJrWr2J9VDq2oOLdOCrF7z57xlTSam5sN7qS+Mtvf199Jx+P3tN59tzbbUS+d/joiHu7G7mnlBwon+Q4huPCH68+y6K5AKT8zcwKRHDlbCJGe6UYvzjzO5aW0IU6v6jAiXoTI7kwmk0sBAJqbmkJuMvnLmeZnFFdtkFJ0xPqPljQxCTv1On/+RDmdl37CjlI4yaGhKxbqQLXcfHMkk4h9QQqRLA73niq3LG/WEQJdx44LJ/127O2tnK+xSu58M+fYnfH8u67rj8ZLS85/hLFYPZygGBkZqUWU32aMZTzG0HGcWUUijpmT3bbU4bmF6U8FOx7fJpjzpJcTHmYbxi+Y98f43r0LItTFBnpezJnnTCf5dJYh3mNrkMl8oJSfu//w4eUoxaHJko6n81uZePSxx/+5K980VDD3k4j4KE6j3xRmMqsRs1GUWviZbZARSpkRqfjMk7Pj8fhGznl8Lvb7wnwX+dWWaZT/sG17fSYT/VJPoqcRIFtqnWUy9xSHjs4kHyl3PRestKZmj/ask5w/WqoUSrlyk/Rm8pzUV8oRbjvlJtq503JSiS8iohovIEzuE9TSc64clGCZ5Dvnc6zp2OD5QvABXYJqNhpS7jsxRPwGziIp+5mGlpYWE+3EB1GIuN/fNh2BozhRVUrBWSr1gfkes2fbb+acJ2fTtkEphSIbocVQyl/gyMi8Fy120+lv+89OuXxIJZjLkJdKnVvyHHv2m5nnefpczKZqSrbyTebQ0NF9q8Z85+Ltkjs/mxZDkvwz/ojh2WhrvsRfx0ulzpuFhtS3DCV/YlZx70UZ/iLr2IyyTPyiqTWktlBPx75Nu3btCgMAdLS21rFMpsV/0GZiliiQSIT40+BgW+lSQp735VKaVTkZUm5u9vc8/HDjfB8mlkm9X0rpFWt9Uz2bv/JGThL6PSJWzOdYued8rjjLfxY5Z1xy/sXu7u4KOEmATU1UJEbezjkb8Euv0zkj4+s+8scwlZrXcPjm5mZDCPHXPF2YIYHX32GMCSnlL+azskbbg3csQSn3lxau526y8wsPUvLvY2urVWp9JWc/HxekNRvNBHHQjkbzYfPI3ZfZiZG3Ts9SxofmShv1dwXntptIzLwAd2trqyVd5xez1ZC0tKvNKblcgl/NtLdJ94MPLvHS6b/5JfuZMKSiigIx7qS2ljzcTuolKMWx6daHmq1EhFJkvPjofOYkEcGcd7uua2sCVVx8dioJJ58/wthwZo5lZqbUxAe7TxeM7fNL7LOQRG0p5Tfbc0LMyQZnZPAGKUS8uKrDdLUk3TDNm40pZYbIRIdfng065TNK8tVjLaAnUt6aTPYtmxcTY7TvLboR5GzNVNOyIjEW58lYydyjTDy+RQreWazRzsaPJKVM26Oj6/S9O594or59imAzBCCc8//xn0k9D3OomtJn2/a6iX5zwrCRLVu2cN2GYrY5K6ZpgmEYYJo5Sx0lr1h92ZZXzEhtjkQMIDCrIpfFZdkppfWU0peUvPhgx0MApNPnyypbtJ2OdMoOwqiklVVX75wg7HHOBymdfgsxrM+bplkx0Tgmau6Gvt4qlFJEyR74v4/e+uR8EqiwWfEiw7I26cgd9DV2KzVGHa0lhNB9pzylVHM0Gv2vTdde652MDOmL3/n+z1ls9JMoZVKftYlyf4rn098WwAhXvKNtnqtXcGrdL5n3iL9d+UzOcjgczu9TSumraqqW35wqc6JzUxNQs7L++UBplT+ybibjnTZNIGSAp51HS11jRUJbqWFu8P/+TCP9fFGVYSZEXmA79YIL4ps2bUpOKujY9iWU0lf7W/vMZgwAY9F+IOUTsVhsdv2XmOu+v9wZypJ5f9u/f/+0k/EO79mznDv2QzMNapjEoPhUoqenpMkM0+l3MM9T2sZd7rwDn2e2IxXtfla5D5GTib8LEYd1Rv9M6vT5KxdrCSg11L9tPonT7l27aqXg9yOitG27oLLFVGabfMkizn7bvntXLQQgIh3/uBRCeK4rdbDHZAUviz8TQgwP9R69cL4Hyj3vs3OxQPj3aXbc7K7E0LGyleZK9XedK5l3qHw0p7RWKqVUkvNflQplb0E0pRT3lyMPMjdPLDY4eP60LVPd3RWSsdvLZSnS93DT9qdm74R0nHeglKJcgxJCICpEwdhN0x1D/549y4Vj7y7H5lAKEaVk3E2+sqREEI9vFEIMzjaycCYL4yTjZQ0UEI7zPilFzO8Dmm7yZKkgEClE92j/6LnzSZiivV3Pk0Im/Tb1yYQAf8CJUgql593V9/jjywJelBOoensrXcf5OedMKqXQcZxJ53NciR4pBXcyX553hpRJvAJlNvJzLn5ZpRS6rpuLFPT+4c6yOeh4U9noTcUugnIXUs0Jioqn09eUVAYSI5cgoluuSF8pJR/p73/u9Nco+cqs2708bV/yva0Ye89kvzup7hUC9wgADmkVc84HBhEQEICS//DbMydDZSgkCaFiNqbDklZRSi3Tqihps939xBPdRIg/6GTMcnYmHaeOV1a89sEHm8vigEfG/gMN8wuUGvVaRdcdUGc6b/p7Ssq/LFm55OB8EqbaZau2UoNWa/ON7tQ6UYkobToQQgAiDkopd6y+8MLhgBXlVKQ1a2wV6/8vCtiqTeaTrb1/f2cTyKlBqHmFPxprPjDYduABhXBoLuYu/TIMA2zbBsMMvQCql/wsOXL0nLmMrfX22yvDodAr/QnE5YRO9M2Z/x51ksnWUtcZkZo3I2K4HL+XW18SDofdaa3PYFs1jVR+OHvkaFnmQXedpojerBmSE40eAoVly3DXtkdEONOqrX434tThz26j8oCQeLmYIgCAQticGTm2tvj9rVu3CiTqb6CUU66s7Elm45JzNly0ea538RznHZKQL5qWWcU5z1c10G3U/fM+HWR9EMpVSj1KCBHz9fStt99eCYDPAQCi25zrOm1TMnPD4Nxxvh6qrHwgYENFAtzqjV08mdihpLSn8h/pV4E/xzDOq126fl7Ndmt37YopwR7Uba/nAsMwwDAMYIyBYVoX19Sv+UlypO/s2d5v5emnrzUqqi8ud1v5EsxUeZnMrbWrV48TqGL9nRvANC4pF73LMZWoSUhqOtc31p72NkqNi2dT83KydQKlRlGpo7NmSD1PHhxUhIyWc0EQEUzTpITQf8lkrpiSIO/bd4urpOwup5ZGDXpOuGZpyeAGHh1qVYgH5pshGQatrGpcPScfjZ1KvcEMhb5EKA1zzvOHUyk1JpHM8DkIISCF7LIHjv59Pp//tIvOOwsAztObVWtGnPMJC6oKIYBSClJ4u/offfTbAfspjbe88z13MifzXUKInKykkF+D1i/DMCIS5fy2StmxQ6VT0dtAoSw+m7NBKBTKFtA1DADDvLiipvGHyeHeWdWNXHn6xusAVP18WkgopaCkbKdC/K3U5zVLVr+AUuNZU5XMmgkDBCl3R2x7yqLCTjx+GgmF/kMpZZXHKgVjgUqIx8xY7NCcbiaFuHWm+T/TcUYqRJTM+WV7+9ShuoKxD86kh/x0TJoonObe3taSlQdQ8h/InO+s3P4j//ilFPdPFGAxpeaYHr0WUfbJMiXzFuSkcPGPpm3b5jXayk6l3jiV3dufkKgbtdmZ9JH5DkWfzblf6BprU+HwngeWc9d9QGFhh9OJfAK+oBaFQvxtvpOLMZVagVL2FeUXzflMaZ8Zd53daE/PLTCmte+sZMy7q5wpHxNUK5Ao5e+wRIJ8Z2dLRLrOT8sVTJbvBM3YJ6dF7z3va5oWzLb/1iSln+7CEuWRpq0h5VisXS7txK8GKymBGqHr1q+59LopTWxu6mFA1VM2PxYiBSPyosbQKSU3LI8n/49S6szXYdRFLiklWyLLlrx4pt9P93ReYIVrvgZAV6mcuUsX3CyLNKPkEztuuYXPKwUHOHNSLTbnL9I2d0QESogyTOu2qvpljy0Wwp8+duzZ3HF++pZXvvK0xcSQTj//8iHBnJuJUp4+e/kipZOcI0opAcN41oDnzasfCbq6YoKze/17djZWieLUjrz/1DAv5qRyZ7ytbcl073XOFa893zCMZ82X/0jvbakUAmP3kO3bx6lADQ0XrAbLelm5tJMcrR1EpfZOdZ0XjT6bhsw3AcC09sosFotDLDZ7HxIAAFVquFw5OdqZpx3TQGmtFa5+fzo9uHKy7932r+/cTanRVjYfUnayG8N1VSWrbydHR59SUuydqylhMpU965inYYr40tYZ5CTZPYfWVSxb9V0F5CzXdUseyjkeGOW5mb9BOQz8E/1Gb29lpLry6qn2lWZMhmHo6zpGe3u/NZ9jmwmam5sraF3N+81I5K2Nq1e/fbGZ7qLtHb9SUt7nJzCayU8075xzEELU1tTWnj2fYyObNzOpsG3Mr4xj1fnnKPRSSkEqBUDJS2vO3PTdkWmWGQpVVF1JqbGyHKayiU31BhiU9sWi0V2lPq+0jFdSaiydc0VtvxIAeCh6+KF7pzj3YVpd/XGlYIVeEx1kVDYolYStW+c2uV5s6F85Z7wc4X/+roE+VVu6bmrKauCebb+tHGa0AhVfyn/iBPX1hG1/eKq6b3MJV83mOilE5N19fUdOmc5adD/4YIXn2L8vbgk8lyzu4qoWUspUsm9kXolRaqBjhZRydBqhqvmcI6UQ3XTyo4uJ4Hft3Xul5CwlhEDXdh7+4//+76LrRJsaHnixlCLhKwVVMhTcv6c455Kl45+c77F5qdSbUUq3aP+VLdcnZx7jUspvtLRM3hwzGu2oE5wdmK90D7/5jHveVxFxnLmudedOSwjZomsTziVPy/ddhdybsrq2m068DFEm/VUpyrUe+khLKb80pbA+1QWZdOpRAGKXg1v7pSGf1EZNM/LuqaoNDx89+mcA6CrHQRiTzPEMccn5JatvK84fkIIPzKVj6WQmu6zUr4BzXLN86Yrrp/pOW1tbaN3FF3+ZGOardaUCrRn5o6XmIkkRQgBQ7Af05jWUWsjIGkQMTaUdEUJASgmWZQEq1ZmJxnctFkJ/xRVXmMtPWXcDEFotpQRU8uxLtm69fLExpP5HH79fSfFnv6Q7mdSbCxenJFR53jaAeS0C7CYSj0glO/xWg3JI5FpL4pwDUGoqKd97+Zb/eBdO4uerCa24HAFOn4/IOv+4lJQpz3XvJYSM0xSevf3VlxPAsyarVjI9ulbw/9RoYvTXk32vvX1XOFxR9T4AWuOnz2XWFF10M1P2T5ty9YmgSUIIL5fpSk+2DjVFRDCIeXr1hg1vnux7a84+OyZd92/6HnMNSczmXRgrgUZeWurzUbtzLyA8UWqh50r0dXmXXFklqsB6+VTtzc/dtOm9TIh/0981TbPg8E636V6x6RIL2yiDYPzROx54IDafhChiGBcBYGSy8er8B71XhOB/7Rwamte8qJngv9///rWGaZ5DDQMsy4JIVVVN5ZIl17Qcpzb1E2HTtdd6RIoWUMrWfjm/Cc+/N4v+XvWhXbuq5nNsD/z+911AoNsvgJQj1FjfKxwOZ+8HYBoVtf/pfuDfryxpet22zaDh8BtNahD/mSibidrXPBKU+udoV1fJdAVaXf8SamRNhtrPPBtm5G/EKDm/M5XyJmUEG0958SsUkCv0vjBNM/9vuUx2SinFbW/u53e4q2u1lKJHlld9G6fGIsrWTCYzaZtpOx5/o5TSLi4SOpvir2ORH+7u9NDR0u3NmfsBKQTzVz4oJ3yVljsnixxzM9GXC877pZToeV7ZShqVykR3M5l5b0MgM6kvqUnms0TzspFEf//LFhOhHzp88A2CeamC6vau09W195GNi01LOrqvdZXgfL9e5+mYgwRjTw4eOnT6vO8Fzr8js7brshY0nqBE0hOlcpR6ezvPEpw/WW4Tvb9qSu6eSnreF0ubsQdWoMj2HJpNq4vi0l+57wvP89422fwPDg5WCyluRURVNNZy07rRaG/v+rlrSF5/mqI4Rucp6kRHxQDQ80Oh0KThvGJg4C7IJmwWaBwzNVX5pSBqhC+uql12cUkbdzLdLHPtzUtJlXM1243lfpgbQhXVryvVmySTSVxsReq+Y5jmSi0JlcP5O4HphitCRuabCKlQZD2ZQvLyBTIAABx5/Pe//8diIfDN27YZ1UtXXGxYoWod4YiIQK3Q+uq6pc9ZbAxpwzlb+hXn9/m1/KnOjGHQJbUrl66b77FRbh+lANx/LufFVJY9u+dX1TZ8AYuqXC9ZsvwlCHDOVJVC5joGAIhSIf5Q8oJweDMYxmWzfX5NB/V+pJSClGJfCPHByb63fPnyLQY1tkopyTwvtWcgZubMkBp/+de0YvzpeSVQ2Q1gKKUm7W9Se9ZZI8i9u/0mOx0WPFOTof97ilpvKmVqqWxs7Cco78ibFueh2i8iAuccCDWvAYAlhcwoszoSqf4epfQUPdZQKDTtskaTmR78c5g3l0jRa2Jm/3wTc4JYN5kvw+8XQ0RQrvfPre99bwYWCS78xCc2hsKhq/Ue0sSAEgJVjUtffgXAojLbAQBkEolfIYDinI9V35/IlA0AQI1GGqpcOd/jYmm7R01gNizXOdNnTSkFSKxr5Pq179Wf9++5s8oA8kLTNE1/JGLZGK7/Xkod6YvHnyp1XWVt5Sv99Hi2lSL81dsJkEPwhS90TPGVBillvTaPl6tUUPG2opQ6tmFMWbpoag1pxw4lwdg3byp7zsGfk4qn5CzJgaE/EcRhfahmqiH5iV1eKiPk4kve/e5TSlyrPI//EUB5xQEZc7Up+3NsTNMEIGRTcnjgUn1NX/vjy8IW/S4iXuS3J+evn8ZvTMWUiv0HiKor1tl2YD4J0Ck3vqEepxA8/PuCEJJJJuJ/gEUS6g0AUL+88TIjUnEWABSuBSFghiLPbT7YthkWGbjnHTQQ92nhahpCXIUBUD3vDEnxfZDTkMrNDEpaRgiYxAp/SjjO2wEAVP3GM4lpXTUf2lFR6S7FXffna9assYuvi3d1NSAa1/gtJ2OWo9kJuqCUIxznN2THjskfSAhBCOHzXJmGgFJPrFy5cu4MCQDAMozR+RqpjzAjItpTXT9y4MABJdhumTUM5yXUWWhkY+YJk66KLG+8tuT4UqknJeNPlVNqyJt4ck7mXNkfq6K29nU6sql+5cZ3ADFfOZ3xz0VDK5BMkWRWbN5qz+fOXLlyfT1iliFNxijzGrAUR0KGcXixEPb2b30rXNO49O2+85xn+rl1PLVhzfrrYJFh2Sk3DzLXvU8HiUy2n33CjzHf4+LSSGiGNJ8RbnnTnZSUUloBpvGfo50HXlpf3/B60zRrNEMq5xiKihsPoGm2lLquamnDFQRwlRCyoGzWbCwyPrNn10Bn5z3T+IpNAZxSEXXlDO6QnvdIqcjCWTEkCYadU7vmZZNkozlg1DRxylpLm6691hNc/s4wDOKP1JupdqIPZm4aTCXVVRgd3xK5cu3aYwSM+3xVc8tuShhrYGi+8L/3PHBez4EDLzZC4XcBIVQ/o1anJ2uQpcPB/Y32UEmRY/YlTXb5JOWshmoDgJpPolATqqkGhMhEJhr/uAghwF3vHzUrVw4tFsK+9o2v325Q4xy/tpr3R1IKSKhpVFS8NT7QtaiCGwjZoZDSYzP80rx34HUJcShAVGsFk50vIQRwzlWuGK8s5XOajIgauYjI7G/RjXVrT/tdpKbhfX5Nt5AulEcrI4SAEuIfTz31VPu4/d7cbIAVejk1zCotoOozPttmfIQQEIz99pTzzpsyWpZnMnGlVEwzP//8zTXh3q+JS4CBaSko07qxcmIAkJq/w0JACRnzUslphRuHTPMRJUTHbIIa/Nf7/08N67k83FiynA3jmTtRqRiZx8AORABCyPK16874ypJVq74YCkdWzkYTyvuFpBhJR6Nf8BznVsMgWDz0gmfPaqmoYPJKvGU5oCFSAXRqQqcJBDXN7sVirtuz584qs6rmlUYovNTfbVUTj6y2y4BS8wzTCG2HRQYiWQcolZnszBR9Nu8Mqa+1NSOZ99RU51hXeZHc2yU8539RSiaEULPtZk0oBcM0qwgh81qzL3e2PER8ZMuWLePKcbkvv3I9pcbl2bGVyUyoVAwA7p3O9Q5jKQBIlMvyMpGWCIYxrW7O02JIyrGHlRDR+Vw4ROjd33GsX//d2dkSSY70ndPf3z8+FyISOaiUvAsAtLQ0+4kaI+LLqREqWQE8+egTDwAhR5RSav5srQiGYYaq6pa82Kyo2MI5Nwtan89A2wTEpBuPfaqmsfGTIjb6FxDKBiATmg5z/0p0M4fmmwBRwwxRQqZVKklJOcpsez8sEpy++oIX0lDoOq2FFpt4lFJgWRZIKSFU03DTUE/PpsXEkOIDw48LKXsm0/SL3p93hrTlFa+wGWdPTGV9yM21Erb9xBduePt7RTr+M9OgqngNpiug+oXS+aVrCIjYx0dHbytNgK0rqGGeWa7q4oZhAGfiwWjH+D5LiBhxE4lrMBrNW4ISQ0MjABCfX5OpylBKE2VjSCyWHkCl+ueXUtHYBRdckB/0hg3PClXVNnyqsbF2XMMtAoCKOz9WSo3Otsd7qc1rhCu29baOrwC+YuvWNCj+M6Blz14uqeLqvkDa9DZDc6SSjD3060//908AAEIVtRZQSqZS8QmAdD3WO98EyDRNAgB0MtOKXhMl5cFj+/Y9vhiIeWdLS8SqrnqnYRhhnTBY/AzaPCOlBCsc3tCwrPE927aBAYsEiUOHjlFK+6YixL5nYguiuRnWgH/+JtKQlJKqsq5qE9xyi+h97MmPK8/9JYCSsEiRNz0j/vNP9913rMQ8U9MKvanUesyGOeToh6IGuW/F5hXpcSZPz9sarq3+ATRULNXvrTv33DgQkpi3tSUElMQnGWNtZWNI1Rs3Ds/Y/jzjgSMvMM0kTINSaz0o4wUlzXZf+eaTkO05Xxa1OhvDL9cu27TxolLXCJffjRJH5jMaRfuLNBOajR1ZSkkysdE7bvrhD7PmAZQScHK/UC6bXUrmjc73ITUNlFOZ4LKdhQEIIeypvr7YYiAuS88643pqha7UWfRaM/dHX+p0gnwkG5J/+dVPM69cLARy07XXepSQrqkIno84OgsxLorIpnM2CAAoCRyamuC0K69MdO8/+DXB5ZH51nLmaK4SynV/ub1EZW9vtP9MRHKhPutzYUa+e3TzTOa3xZ81Nzcb1LJuAqDrGZO1vjEqICRTPIYyM+bOL3/5y9Nq9EqnObGKUpqaKwefYiiFNkbLqgACDVY4/Pq25rZxvXnIjh2KJVN/Qhzf5Gs2JrysdmEsNapq3lLq8/Do6FGixD1ac/EHOZTL9qolRB3EMMuADeJJkQ8CUI6TUiobteAfZ7FkDwCSmBWJ+T6knCsJAAImcWBr7UMh8tg994jjTVhi/f0bKpau+BilNOwPMCmVCuAPtLHC4RoIhb7U3fbY6YuGSio2MG0NCZEvyJgoZdMZEzVMU3osHzr89i1b9hPIlh6a7vlYSBiGAUrKhxxMPlFSOKuuv96gtNY/rjloRqCUUorz+/90443jlIfnP+dZ6wDxXKWUDME4i/nQfJgv83ldhHg7pgo/nwlDyhGJRPGklSsnJzsQVRBJlU4mGwCxFgDOOfNVZ5YsgJph8DBF7MxpBvkIs9mMbSxSimyxo33jc5JOPdVFBa1KKdSLV66wSG0284fk+gMOZnrYamsrt0DOaeQwlgQcM72Uyk/K/ZZyMpl5N9EoDi6i8sgEByD/3FnHc+xXBw8e14CGliuuMEMWfR+h5Gz/ISteI/0qWLfsHJ++8rSzPje8f3/NYuBH3HFSk0lQ/kg3ahgLYg5DRM8viEymtUkhEpq4nXnRRUT5cpimOo8LpUkVMBil7q6tXTOu+kks1llPTPOFQKnpjxacSaBWcRt6SimVjN26/ZZbxq3bsqVrnwMEGhERuJQVhbRdHlMqa/osRyubovwroJTGp81npm8K4p1KKTkfUoaUwuNuqiCjWIC5DAyzDhArTdN8NZTwyj918Kl2kWsDrAMA/FnZs5tI44JQVWNJBsjj8T8CqkP+/IKZBh4shJkgVLXkyo6H7lkOAOCk00cVwKh/g2iHvD8fyjAMaVly3rWRtB1LI2ZNQRNt/DEhBVPLly8/rgzp4ttvf1O4vvF9ACQ8m4hOSilYkcrX1W/c+KWJWp0sJFzbHVEAYhqmJgSkC6IhGYZhSynZZEwlN/fIXDdfNeaT3/veWgqw/HhpQNPQEAYNy/p7qc+qq9duoYZ1WbnGjIighDgKiG0llzQcfgkgVBFCDOY4hf2hXGcEUYlyjkWvmVKKA8r2sjMkTGXaACBTKmS6DHZWnorHjxRY7EJWGBFrVFYdvQwR1xZ/d+vWrcIk5D6llOOvzzWbpDK/ZGiEzOuxvX1chFHFypVHqGE+nTU98eLEt8VyCIBQumn1s557HQDAQ398sB8Aon6TYInKzgAAzFZSzff4nNF0nJCs+XcioSE/Psm8W2655bhNbqr/2NZwVeVnDMOwPM+bcYsP7WdijIEZMt8uL7/8/cd7fzCXRWGSXLN8YIGUSeElowsyqKyG5EymyeTMUsg9zCdJL9u06RrDMM72C4fHy5/k11Z8Js/OvsceK2muA8FeCADV5erMmhXC5R3h2toj44TAo0MrKSWbqWGEAEBxIaqKNuowIUSVqyO3FnyllKCk9ECwaccfTJshefH4AUBMz4/qS7jHxbFC045b6ZPgz5OOUzK4obej4w5A3G8YRp5JzCYU3F/+Xim4IrZ0ack6XnYs9lMpJdd5MouJGfl6yoQsy7y69fbbK7fveG/aNIx+36GeyOzKpQzNu4nmr7fckiQ5FX6yBF9EhFnVTikTogcPPjtcV/81BFgvpYRwODxjE60WirLJmCRsWMYnWDL67qYZnLuyCyzZApdT/r5QaqCvq/foQg3LmMI8SAgBoNQLhyuHAACG9++vsSKRq4DSiiLT83GFj44oqtRv12zZMq7ySSo1sIJYoW2Iqiy143LnKAoId5aqhmAuiVymCNmSC5YyIhHz/AKa5shBCoSVex4opUAo9YBj+RnSMdfN6GiMyaTbWYKjZRSEKUrEJVJK1JyWhELXYyuO88atPeecUc7c2wCyWtJsm9UppXxlYFR1bRUtWQG8sqHhfsm9w6W+vxgOg3aoI9AXn37plnMAANxk8pjknPkj+MYxU6VkZAEe4j++8x0PAJKTMfN85eLjRLcThw+fUbV2zTfNiuoLCKEwkyrZxXtCCwFZIQmWGBXVO/7TSd54HDVoDoh0GtfF47FY30KMSWTN8eZUAh6V8khtbXgUAIBXVZ1lhcNXlKM55TycQ6SU2o4Qvy/1eYRUXEgIPVXvrXKMXUnZ3blnzzjzYEtLi2mFQ1sJofmGmCHTKrA2cduOAqVuOZ5dC/X5BqIANmQy0660Mu0Tn8lkXEppppStsAwwhDALpGHLsNYAAMmrgIRszawbOrfkhk7bf5FCSU2MZ1OTyi+pGIYRIkbl69uam0MlLo0BwF+z5d1lQcn3cjf2mor5aKKXL0/iKxBphsJLLBJ6PgBAcmj0bqDU9muB/mdGRBBSErJAp1qi7Mqd28kJ0HHg8kNPP31GZNXKH9BQ5IWqKPx+OkVtiw9nKBQqiJikprXUilR91XMyn0HE8EI/n1LKhElKNvm0jdijf/vbQlVYD0EuCVdbOIQQ+fB6xrLCu+c4D8Mdd8QAAKpDofPlFFXjj4fJLjceAkL8tqKioqf4um3bthk0VPFqAmDNdnvrEmE+OoCUkNs3XXJJsvjaTevXr6am9dKxEm0UIBxZ3XLzzfkKFbblpZRSZvFzzIUu+UiJHXccb9p0eLoXXnTRRQIEP+A/bGUkvjKiUvnVQQAClK7UhCAn1S+JNNSVLFrp0vhhguq+sT4gclYTqQmOEBIoMS4/9/rrLilBZJAq+CcomdIJrOUuyjiThddzVCzFK6UgUltzzc6dOy0vOvyU9LzBXBOvAt9X3vZOaYVnsAVJ4kwNDN3NGHMnkg7HDurCUhqv/9C5jaef9r1QZdWLJ8glnjFD8v9f702loCoUqfgvwfl3cHCweiGfkRJSAaXKdsBYyHru/4l7duzwFmJMRKkIAISK87o0cwqFQgAADlL6ONm+XTZv22bULFnyIsMwFoVa5D9zuTEzScgDhJBxROHn//vVU6hBtxBKZ+330swlJ0AgKCUzyWTJPksr1q7aCgDr/e12qGGtrDj77LywLQST5SRgBdGmhKTs0dFpmwPpDCYBPcd+SnPncjoQCSHJ0aGxiJ57b745XFFZsVof4tyLADFe1n/48PLi7y9duikphbzHMIia7SJrYpEnkpQuV8S4tlTTvMGutvsVwt7sYgo4HlKav1KAlmx12Hi+HBClm699znM2rLv00j7uuj+BrK0+v35+Cc0wjLApLHOBBr8PALwpKzXQhatyYEeHrjCXnfILMK0rtS9SH6xyV3rPEjEAw7LeAQ0N/4eJoTMWbN8YpGEq4iqlkJTzg7cALEjYNyEq7GeS1EestZmZe/zIcGfnnQAAl37qU6sEkOdMJHiWMy1lugwpz0wJAUA8bKTT/yw5/xUrn6+AbJ7LOAuEUcMggPIfPB4/Wnxd87ZtBqHWtUCp5f8NIUSF1ogAAMJJYH53TLnmI4feB44cKb+GBABATOPofESWUUpHzQYzz5DWrDg7RCtCGzTBJ4QAAoBh0vOWrl373JKmCDv+V1B40B/lMRsir78rhABqmq+CVGpp8XVrz7l4VDL2FwBQpUrILJDpZZyE5a/ynSN+jctP2/ivhBAc7Oz/jeT8cb+d1/9dpRQxLCu0IAc4nU6YBI9OZALLM4DsBfMuBdvx+Bsqaup3UsO6QO+3onksGzMquBcigGW9EqqX3Oam0wvSsqKyqmIVpVPMKYLMpOJPLNRelkqF/EKh33SnBS3pOX9Zv3nzEQCApevXvwQAV6kSFcKLifxCnEttJqe5iUWA3aS+/sh4Qt1qmZS8lBBizqXhp78/GiACF+quhlNPjY8zD/74x2cCyVaCKCgqDWAtjUTyPy4aGhQFOlxeISO3xThvLVWloiwMCblKFjjOy7bYcjQyMpJnSMJKWVJivZ94AiIA0EqKeCWWcMqGG1cdACBPUkpxplKtv32AP0lVKThDWKRkszU7lWoGpfo1A1tod0d2nACcM+CcY7HZMFd5ImRUVLxmtPvw5tO2bO62o4kfEgCXUopSFvZeQUQjYlnLFmLsS886K20n03dPRDDy7xlmfdMVV8wbQ+poba2z49H/Misrf4CGeSbnvKCCdzmYUfHz+Z2+WpIUCs+xKip+6qXT78C25nkVCirqGpZNZgrNlW2ykxl330LtZcFVZGzP0jwTyp8tztsHOzp+BgCq/847q4xQ6CrTsipIiXPnE7AW3KebW0+Hc/vHUKI81sjIqtOA0iv9Y9LMZabRm3kriFJdIGnJPkvSsp5PDeNUPR95CxClNIxjAWKxWEwAVcfKR5dIvi2LkPKpGTH3GV1smsNKybjfblomcX90XU9P3s7IVKVRlFyV3WBKAY2Eru7v728sZVIEz/uDEMKeqWTkt+/rCc19n5iRyGtLSel1y5cfAVD3aMKy0FE+hBBQXIw4yfhvlZLDenNrqUuHvhtW6PRIXcPrAICkuo78EqW8l3meMgwj3yMp50AOEaVWL9DYEZR6ApTkUELjzudmICw594UvnA9bKEkMDFy64YLzfmNVVX+GGkadbu3tr5gxn7Asq8D0TSltNCKRH8LZ1/8qE49vmbcfNkP1U5BWIIT0JEdGRhdsMyvV4HcF+E12JqXMjse/t+HCC/cBANRfdNHlJBR6uRCCFAlUAAAQjUaVEHyckDifAmOBpQLVI4mE/WSp6+qqaq8lhDb6A6Bms8+09pj745HbbrhtXAFi7O6uIIbxKgAw/AweEQEQw6G6iiX62nM3b+Ygytt6Jpd/J03Lis8bQ7JIvN9APFquw5onQkoliE+tq6ghFvGFAukoJYUIQsjTl1VVlTTbjY6MPEAAEog4qyQvn0M3b75TkmxND3auKEVUmcf/VtxYbCEYk/4tKeQjvU8f+HIkUmEWS07+PKlwRfXbutvaTlt/2WXO8LFjHzEoeRIRCWMMPM/TRNgIV0bWLxQNyqSiTwvOukppEj4TZOXG5z2vopy/e/9tt9UIO/3RyiUNv6fUeikhWTOLZVkFmlHZTRd+npBbm1AoVBxIABLpa6yKit+JdOJfWlpaytqrp2nbthBK2TiJdA+UGoCc/62tqyu+UHsBEU/Vc19U0ooJ7v3fUHf3zwAAdu/aVRuqrb2JEBLxVxnxP0N/77G/D/X13u0vw1XOepMTnUftS5acNa9atWqcP2Z4//4aI1zxCr8Z2N+Mb6algnICNOeZTPP2W8abxJy6qvOR0hf6maXPJWGGK6ryvkQCgIDYNdmenammCABoGgYDy5pRtY+Znb6RrmGFcMhP/MrCTYEUZITXVS9pJARCpR7WNC2DVlffgM3N4wywjbt3DxhK/t4wDFqOsSmlAAjZFGlc94qSky8yjxqEtJUjuW02lg7TtFqNSK2SUpZMDtSH0bBC61advuGDbc3NoVWnn97Go7EbmecesSwrH85MCaGksvqihRr8b7/5vYMKyRPa7JIvqOqPtFJq6ZrVq9eW4/d23nijlY5Gr7vkqpf8gYQjnzOt0KpcEjEsBkgpgfPs2SWUngLhyh+84PmX/xxZvGxrsv3971+lpNw4kQVBV02RXN07E7v/XNC/Z09VVXX1OTrMW5uWssKgenTwyNGPnrZlSwIA4NwtW25AQq41DMPwp1r4I0fXrl77z0w0/mUlRJLkAnb9wuZ8gFIKkUgEAFQnUvPBkmbq009/vpLqwnLVvjQMAwFgWDjO/SWVh8raN2QtcyV/LxwOF5rnJWK0zHNCDNPsAs+bkW9qZkEN6y9zgJDhIk5YBgmjsNdSRV3FBkRV47dJ+iVLAHwuv/5lF44b3/btUiDcAQB2ucoaUUoNgmorIo6TVm+/o+WQAnhYE5SFNNdJIdNuyv5rbW19PSqkBb2NinxoiAjECL9u7Quffz0AQNXq1Y/ZI0PvkowdNAwDPM/LRgdJOC2xb1/jQjzDf3znO570vMeVlKiJkF+izTJSa1XtunVzjkDrP3x489u/+fXvROrq/g/CFS8mhJo6zL84mm42XYjLBX/iMqE0TA1rm6JVtwk73ZTZv3/O5tTVa9acBoQ0TiQF56TuNieTfHLB9nJNTbURDp9uWRaYpglCiKz/Qam7UqMjb1t7zjmjAACpgYErKxoaPoIAEc450a0+ijtARyKVhB8+vJsxdr9CJIjlKc0zLQFWqPtCoVBJn4kA9XwgpCwFdnN7hBiE/KZq+fLB4s87HnpoBQBePlGdTUogZIWspUXCfqac9Cn70OJJ6O+fkW9q5uIhpaP+DVyWCcbCarAVNTVrCJDKYoY0pq4a6ygNX40lfDtuLNaqpCxbUzelFCChr7ITifPGSZzbt0s3Hv+1UiqhTT4LRrwo6Xvk74+3hcNWLRAwJguhVkqBVGpJXeOyz470H7kYAGDpKRvvGujoeKuS4tFwOJxj+HRDxdq1Zy/UMwx1dd2FiFEtaBSXNaKGURuORFbO9v6x/v4NbjL+qZWnnno3WOGbKCF16ItOLK4QfzzhNzHpqC0hBAip1qIV/u/IGaf/A53MO/v7x6c9TBeVK1acRgxjyWSyoVLqsYZVqzoXTM2ndKMQok5rq6ZhCCnl3SMHjr2tfsWKDgAAOxp9XmVj448RYK2PcRaYOvOJ4kIs2bx9e5oCtFIKbrFJb760W1QqoSS7rVTpnsyxY2tNQq/WuUNlIPgIAI5w3YdK5TqtOfeM55uUnq4mbPBJTGpWFBRYNQ2DlWsuxixfMExOPXVGFSBmzFEopVH9w3OVOvI1nygWlA2y6upWU9MkpSKUcgSEoBQvj8didcX3rFm1aghQtgDMfeV9odVm2CKXlLqm4/HHd1PANkS1oFI1s9O3bt2+NcMZZ5SQTHFekV9SyUtK1NjUuGzdN1P93ZsBANZv3vzI0MH2V3PGWpjncZd59RgOb1yoZ3jk1lvbDEKeytKlwjIqemMzIZbO9L6Dh9pOd9Ppj9Q0Nv4pXFP3WaB0pWma+XsWO5QXA0PSfoHiJOd8lQcgp2O44gfLl51yi/C8t8eeeKJ+RvfPCm/nGKZp+Ssy+IVLJWXKicdvXcjnXrpixYsIQKVpmqCk7GKZzKcH9+x544rNpw4AANgDo5dWNDT8jwJY4xda/Hu7MKFWrNp5441Wur//LpSYWIiAI8MwgBpGV/Rw592lPg8tqb1AIJxXLisKpZSAUg87icQ/ij9r3bnTImbl84AateibF/8+A0opCVcUCnomOAAgykHTfc+ZWYiD81ZEZLmsfywDEo7jvLCIy34PEcfdXymFQgiUUqKUkiNLlmwTkRrtP5dzPlp0Pc50zJxzVEqhlFIK7u3ubm4u6WBnburf9fj0S0o544nQ40XEceP23x+lFKNDQ9cCAIy0H7lKCJFQSiHnvOR9pZQohMjdU6H0nEej3R3P0uM/+MQTa5jr/owzz2OMfXAhCZITT74TEdHzPPQ8L//Meh7ctP19mEYuUmdLSyQ6MHCeTKe/KoToklKqgjmbYt4XG/SY/PtWvycE96QQe1gi8e/2aM+66cxz6+23VzqZzJ8VIjLGCu7LGMvuPc4f27lz54Kp+i0tLdVSiLulEBknmfzNaFfXuVdccUU+Oc0djr5SCtHnuu74M5CDPie595SbiN7dcffddbt+8YtawflefS7Kucacc5RSFtxXMPfDE9JMKf93tvRSCFGw/rnzr1DKb5T6LTsaXS+lOOSnfaXmTXK+s4CGMXYRIvb5r/v/7H13mF1Xde/a+5xzy3RJo95d5Cbb2BZuYGyBMeBQ4hA5hBpScAoJAUIoKWOFwCMJIeEFAuZBTCcZBVwAgQuMjauMZMvqGpXRjKaX20/bbb0/7j1H+565M5qqGUl3fd98M3Pvqbusvn5rKs8b8D4phCdc9w9nXzPPpW6RnA/P4ASf9At+WTyIM/aNsQakjNlL/ytjCM2YZOzRYENPRRgF5Ps+cs6Rc17gnvemimNi25ukEINRITCVxadvMs55KEj0xYVCtA2eOLEcACDb0XGnFMLXBVel65beIbyG5GxPuq/vtSFzaG2tczKpd+VylYX8bFGut/cywXlnKpUq2ziqOIgqOzTyV+PGh3bvXuKMDL5DuE6r4Kx/KuN+NlGwFoK/fcc+yH33095w7+XjKpL79sW8bPY/9fXl+37xGr5fFEi2e0ZBX/ft21fnFwq/l+rufmtba2sIoXTwwQfr7eHhP+e+P4BKhYrK6QQ3IqLw7F2Fjn3LAIBwp/DF4lcSZ3JdBHtTUwALTi53S6V3TB0/vhZRtk+VJwT7Idi7JWafYdlsRfBnN5f50+IUizKBGeV/nLFvlq0PN70eUbykj+l0BJJgrM8dGnrdrC+ioYMHVwjOj47HACc3u+JlRHddcP377rvPYp73P2NZSCFDlRI5Z4dyPYeaKwuJ3B8LIVR0Uic7uPqkcu5/seJmf/bZpGD+/1aw4qZkIQXn6haDfj3O+ReCe2c7u98ihfDG0wIDJhZoxsE9hBCd2YG+f9j9zDNL4AwgIlSilpYWao+MfIAzNiKlTAnOj9r57BPdx4//R/exjt8vBmgj1lBHRyIzNPRK7vufl0LsEozlSvIrFOLz0eqZSWYYro2AIQveLqX8jjs8fEfq2LHGip6Do0eXDHZ2fsR3Cs9xzjNla8T3n+85dKgZ5pBaW75UN3LkyM3S97dJznNKKeSlNTve3i0XSrLHHei6CADA7u//zeB7z/NmXDEIvSGCbU93dFR0oQrBPiCl8CMCbMJzrfO7kOdKueNghQ7EO++7z5JSPKF7RcYUSB77rt4GJZfrXSwFf2K6AkmzIrvynZ1XzPqi6Xl4Z40QYt9UJX4FgfRoJtMZ5sSnX3qpifneY+MJpMDFIIWwhfDfVVHzHu69XAh2UEqJruviVBZEwMBPWRV8J9rDFdOQhe//HkrpB0JM12Qnq13ognBkZKRsUQop877vvyM00fv734VS+uMtoEoLW9eMuefuywwPf/LEgQPXzhUzOvLCCzcf2bXrrU899tia1paWWDS++fQ/fb3e7u+/0c7k/1w4zqOMMa40d0SwLqKa4blGOrPQlYvShyil9KXvPeMVCp90Uqlb97W2jQJvbbv//sSRnbvf4Nj2N5yC/Qs7m3tspKPjprma+0c++i+1qb6+N9sj6W9LxobLXczF/eD7/rh7RlvbmSBG6qdSVyFibiYtpEBp1Ji9FIy1VHQjd3QkOGf/E/CSqSjEuuLPGEOFiMy2P1TpfvZw3/VSiN7oPq/o6mT+gzsffrgmtORSxxqlYNtnSiAJIQ5l9u1bONm1MGkwzWe842ILuSYTBEKnnTgAmDp6dChMarAWLEgaUDk9Mhpwo4ZRo4S6va2t7X82b95c1r6i/kTvEXVV81PUopcG6b2TDdgFtVZB0JSa5iuErLsWAEbByg8fPvyzpVdcfogQetV00oY1XCzs7DjWVbDt2gULFjQHQW/BeW9Xe/szYcA0Hl+qECkZp/I7SAbRv9NbVhDTuqxx0aLP1tTWvJczttsrFH6SHx5+dMWGDUNniildfP31ZfUb3/7ov9SuvnVTctWi2g3LL1zz+sSChTcBgasMy1qulAJahLgBLKF4BND6QQ3LuUrBnFVqs4LF9RNTVuxmSujNRizWd+nbXrVX2vkXhk50PdnfndkzMHDM3vze99oA8AgAPP7tln9ZVN9ksrs+/OHsmXyP++67z3rT9dcvqWtadGvtssXvNAzjBsOympVSwDkHy7LK2ruMV0ekFckiAICQ1AIAsNPHO43ay3cYseTtQY2TvjamU8yuIXwPSMZ+XOmYFYsXX26axs1BcoqOPznRuQ72KqU0KN7OCEJ2Vzreqql/IzWMJePxzFOfQ9PF116UBAAHAKBwaIA1Xr/WnYnkHEIIGIRkc7ncpK83aYG0f/9+8fa77jpCCHnVZCdTRzU4dR51Nm3aFFbzGvF4HAjWjpf5FkxuMXOMvPq2225cBwBlTfPIpk2c5zPbqFH7ZtM0l08l20avSSmdb1AD3oKIP42mdy676qoByf1HKDU2AgCdKiQIYwxM00RAle84cvj/rb/w4jcRQppPpcVaXU/v3BkKCiORWAyEUDXO+wUMO8hQCqrDNTw7yhiDWCJ5KQBcmmxouCvZUD+Ekj/FPfaUpPSwyGT21S9fPgQVMLpmInHoR//xHwsu2LChoWnR0vXxhQ2vjMeTr2xY0nwFAKw1TDMZZSA6oKW+aWcKg26+C6Ww6LmkNIXFpMVi7mCOlwPAcohZdzRv2PDhpZdSx8ldvnug8+QvvUz2QM/xIx07nth98r1bt2bOxHPv/va3a1e95sa18aYlV1CgNyTqa98KiKuoYSR1BIJ4PB6u2YkqvqX9SQAgIZHHAQAWXrgp69v5F40Y3B5cgzGGvuumauvrFgAQOpm1oiM+aM90vPNXv9pfcd8Z+CqlcEXAs6ZanKu/v+L+o/7AwKg6sVzPoWYwzNsAwAhgsKSUY/fwUljTkFgSJmkN7t0rVr7ylVx/16kIbI3Pdq9+5JFJty+Z0q4VduYekqj/6mStpIBpCCHCugshxDcsywqzMTA3fDkk638KZmxdJSESxTwzDAOkZ/+Bmaz7r+j9XnrppaarrrrqOUrppQFDn4z1Uik1WCnVm+nru6F59epRVlJ+aOh1NQsXPoaIZCroDUrT9gv5/KM7n3jiK7fd+aavSiBLg94nVNF/shLmp6BYf0Al51+ipvnHiEimC/kR1cCDDcQZy1CA/UjICUJpu2HIwyzjHGZ+qi81aDNVX++ur1Bv0NLSQq+44grzgnQaF23YYEBTU2LBwoULaxsa1puJxFpIJBoFY8tRyoWCi9VSiMWxRGJZrCa5fLy5qNLk5lVHMiAlRGrmuq7veccMw+iLxWIvYKFwMpPL9ViGsZ8VCkNLN24sTEdm7ty501wAULN67dqLrAULLlOIG1GIK5GQNWY8fhkiGnqpwlS9Cvq6LTFRnh3ouX3hijW/AgDwCoWPWcnE5wihlBACzPfYoT0vf3X1+vWXL2hecruqkBp9OtIUOakE+0crnrx3VDxn586aa15x9c+oQW9Wqqj4R0sbJvN+pd8OSv4pM5YYFct2crlbrGTyZ4Zh1EZT4Su/BD/CsiN3xRct36+91zcopb+vC6PJopKH76fUV4hh/OmsW0gAAEiNdsE5mqY5qRUUDJD+gpTSMkvDBbIgSWnd6TRE3doyEsl3IuL90SKxVzz4YA6u2vgzALoBEel0THPN1F3QtGTBmwDg/1VYqB0o2X7DjG9UU2SgxWp1nhs8ebJ15ZpVyznCEkpOuQ89zz4AyUb9PRuLQzJz+ILBxglcJpZlNXEhXmVZ1quKDI54ZkNDLgYN2brFQKF4/ABwdz93WJcCJQmShlg8tgySiVWgYLkCSAKigYgJRKyRhCRAStOMxQgAgFXS1TjnwDkvWyNVQTR9a0qbYEBEiCWTSWJZGy3T3AgArwfLUouamoaBUomIXAghDcPIAahjynFPcCW7lMRhRPQAkWMsxkEIBQBogEmIRRKK84RJyHIrmbwSLOtKpdRSQKwDw6ijADEwTeClQuSoa3WqczzKjU+JZRArLPqUzG234vEsMckCxhjE4glr3SWXHR/o6np8QfOS1yilLDrBbozBcxuGAYEVwgvOoUrHXnrR+lsA6LUA1FRq6hBVZfwHMVVIZSq6B+OWdRc1zVrd0hz3eoa1TCYbmyIacQYibuDJPnd4fcmPT+V9pySQTEVzyiSTVsn1wdJe2iu3JM0mBbSOTnAhFrUBvE646asAoMyUJVu3Kvbxjz9gxemfAUBsOr2STvmpjSSYyTdjR8d3olXIR7u7T15dX/8CWGQjaphcEx2mU+CSYB/Zu3fnrXfe+ddmqStmyRp0Pc4PhxZI8cFqZ9KKqGQVoobAXBrDBAAkAED3V18IVvJmq7FCqRYtz1BQSgGWzPNI6+fQtRjF5KvSNPyh0TUfxA718SeERuMPpbOvpjW1ED8VpiK6t6PEpJFSSmhNzaj76th0JaTpMqV0JjpPl59PgIAKMzNZttAVr2/MA8CC0joiIPkV3HV/JZjXQc3YJZPhATqAMaWUxpJmRUinZG3TWwkldbo3KLquJ8MzS+O1v/Hg0q7oMb3t7YshFnubPi8T8FTVW5ZVhtaAkqfAnN68hB0EXP/glNbqVE7ypXRN08xOJSYTWUAKEXvKhB0hSUJIYjLXo5Q2msn6t1c6xuXJAwC4w7KsSQ9wFFtNo+v50qXXRI/ftGkThxKSxeiNMmFhgCD4XkPKPI3FLtKDukqIdnDd3shDxqZyr9MxrwAxXMcMi7r0gkBx1MQf7//gHlQb12jb6qowOjOWk85cQ4gprT+PPrelH6K3wuacB2uT6G1ipJTlTeS09anDREVRF2ZKkaImDYFDc935EwCkMxCCSilVk0y8QnLbFT7fNVkFNUAiKHZe5kCs+PXR0Ef/4T0XKOQ36TiJARr4VPq0hegljLWSzUREj1u0ZNFrAXBZtGv0WAC6YfiB8zJPFGfusJKKTycpqDTGiJY1JbDWKd057gyNgGCHp7KQIhDzDoA8GRkwawrXJYDkVsx0jUozbGwkI5yLRwDAnwnEX6UUAKXLANSoAtK2lhYTEOv1DT+ZdyltUJIeHjl0/c03XwpKXagvLM75C3uPHu0f9e4wO/A3uuUyloCIMh1deOn+ff0zPbki2kZgKj79Kk2dgY/Giaw816NgqErCpVJcNhrAD5QX3c0etF6YqXcJW7JIiYRgWEay9par0oTSE9pzEGolLkk0rUwqQjoAQE12/wfPbZoWAWLekOk8vF4/pm7lqldTw7pctyJ1oT/FcEGPy9iO6DEtLS0mram/g1KjJvQ+VFAEKinyXKgyl50UpAcR3ekog8Fcg2nyqczllHb+yeMDOaXk8akuHC3wxZTye8tddrJxPPfTWINEDeNKiDVXrFa3GPsRgDoRXbyTtZR0i8mKmbcOtz9fZvJe+c53LqWGcVlpY0zJlQkA6NreC7FFi1bEksmFOogkAJzU09uv2LKFIKJRMVYw3VhD5Dvd9Rj8DhiPPja6K2asa45lAUWRm6vW0ey78fTxjipQleZwvLbuepajvm5M0wTLsmalBURUsBqGgYZllmn+vp0/CEph6RkJAjTUJWIX+HbuoJSiMBmFLroXqGGsqlu6OqwL7Hr22WQyUftblFKr0thOZk0H40kpBSXEz+rq6tqjx9x7773rqGG8uhLG3+n2H6VQXnQuRC8C+FNVboPzDEr7LKWmVEYwJYG05uabXQVG71QfOphQBehbig2Vq/u0aYoDsUAY5K6KBzQ0HJISj6sZgNoNzWcwX2U1rCwTgNaihlVoGNdMNjOlzMIQ4iRl7h7GxA0AoGfrZQjACf349O23UwAwZsu1NZ6Amk4Qejy3XFUIzY37bizFYDxFYqrrYDb6h2nXo5QaZYHMbGpkj0RkmjBRybr4NScPHz2ICvumch/tfiYxjTvtoc4VAADmkgVXUGK+Yawkqilm3haQkEcJIaOsDubZmymlG/REr9PdI2znQ8gaRAwPZkKMEEL88ZSOiSgHVKnnYXCw+4wJpNLNc1NZNJHFyGyRSJf7IKF5Cs9SvL5hvW24vb1htD8P0JDyv0tFxDOyAQxK6xONzb+pj6FFrUsJIfVTTS6glIJnO+0jvak8peTS4qsF3WFFysvljunHr169mkLJQqpSlc53F2S4N03LBC2ug7FkBwDoLgtS39R0zcnu7gyhZGi696VG7JU+xq4FAFiwdNnbgVJjpgRuyeV3wu7v/2X0u65nn03GYonfnmzBbcivEom1J597LozXu4g2IaQwHQEKACAQD5M1a6ZUZDtlgWSa5gAAiKm67Yr/AAghwky19u3b42bcunAqk1YyftYsWrvqLRUPsu0nCGAfFgt2ZkIlA8M03jzYfewiAIDWlpZYrK7ht0YX/k7yXSxzd31DzEnW1iwV5e66TDqVKrOQLlmyJEFmOKmhSlU668k0rAhTdUvKHRaZtyKEmhcuX7GCurnsgWkLQaWsRDxxx4Nf//oKasRuBABrJvoehbFWQp5uXLVqJPr9sssv3qiA3KSHEibJOFfRpqYwNTKdTnuU0mwlIT8p1mgY+SkL4ClPBiv0gpL5qQ5ySR6BGhkJP1h40UVxMBLrAAAnmwxQSq+0IJb8TWxpGf1eCxZ0A6pWo5RGPR0KArSGaWxoWND8RgCAy2+6qU4hXqxXzE/mHYrHKpEwzf01zSsWGbHYOsF50BMKCaXZ4aeeGtbPqa+pqQk62VYFUpXOR4p2Ri7y2XisdcuWU54LzplhGCOnYicGKKUWL1vVfGEhlX9+2oIDEWM1dXdvfttbvmDEYq8Isg9n4t0QkYNtf7+ihVPf9DYASOodlyfJi2vM+MKw9Kd2aEhACUpoKkKpFD8UUsrhMy6QTCH7ACE/zQEXSsrwjZ1EwpRSNut+zUlYbKUMLrmJfepTGyvcSymgvwKlclMd8NAlUEqFBqCWQY2373vqsTUrr7rqNkrpch2qY7LXFkyMHN17aA8iXOL7vqUFiBEAspvuuafMhxyrrU1WLaQqne8UXfsKiPXlwcFTQSU+WADOjusFsNQw6pYuX7OUS7ZfKSVGeW8mw0QNgwoplzY0L/kdpbDJMIyxIXsm4D3SE78opS+CUvuixxYGBpYpoJsppebpsP7GESDUMP3wxBMAQk0xGUGzFoeIlO1nXCDl+0c6FcDQZB9aT32klI74uVzo9ltgWSYixqZa31RMszTWGYZxZaXjnIEjTyulDuiW1VSLvyilwBgDGktcu+KSjZ+va27eaphmU/A8Ew3cltXsAOT2vPByN7XgUsuyMKidQkSqBBs1yYRSA5Wi09lMVarSuWAlRdEobrvttvDfbY9/zfFZsaA8xHA0jJgwk+tGUqlByf3uoFYoqBeayF7S7xuPF0uHLcuaUtkCIoIQIqzPKvFIlJz/gDQ1pUcp4I11N1FKrwqE0ZQSTJRqEErFgn83b94sKFXdxTrpySdflF4kY/l+5xkXSO1PPpkFQuzJDnqZma3UUDqRCAUS8TxKCCGTNXejgoUQ9ZuIOKrzZeOqy0cohZdLbQum3MJanyxKjbpkfdMW07I2TlcgEErdZx941G5srL+AEEK0CnfBbHdU1krMFBxIMVhbzU6rUtVSwmCDlm3Ee+75GgdKj4/aJ0qt6erY5/q+fzjwsmjx6DNOgZcnSBNXUh4zbHtUm3JsbTXiVuz1AFAXqeuc1FhJpcz6mpqmsi84H5gKKwmNAoD8yOHDqamOwZQFUsl9JKY1A5R2XLFtW3gNGo/HAZFO/jKnivOKGo7xBt/PX1TpWJ5Nf48ahqcvuumAoCJiGZL2dEh49sm6SxcYyQVN62TJlYmIQBEVc9kogZR18i4A8IpaYpWqdJ6568IYEYAEeCLK7AsAUBZrUUqsra2tBVTqSNSLc6b3UiXUEmoYL2577LG90WMzr79lDVDzLfo5U0nRBgAznkis1j9nUnVPRUnXJoG/kEr5Ux2H6ZbE5yf3rJGJ5m4f2bo15OTJZHIRTBFfL0giKGkMNfF4zW9WOi47MLIblDqow6ZMtVA2WOD67+ksyMzI8MsXLlyYkAoXGqZJwtYCACAUz0TPGe4asQGIGzxT1WVXpapwAgBK5YEDSzDyZRZKqd9BDNgwYMWa1RcsQoBOpZSqlCBxpigKGC2lFMDYz+++++5RjKW+pum1SqmVISoCwJQUYgQwzJixqOwzRUamIkg1ANjeQqEwZUNlWgJJCbEHptgfRykFXGJ5NoZlLQOA2FR7CQVkGIahJNzV0fFSU/S4xZddlue+/9/RRTDVCQgq0adbhY6IyHx2OLF4MUUpDVK+yBAMY1Q7gANPPMEIJWyuNlGVqjSfLCSdu1y+bVvZF0hVn5JyJAQ5BQKxRO2S2oXNC9xM+piSwtGBn+diLwUeHkopmJSm08PDv4ge03b//QkwjHcGCRpFTD0xJYuOABhgkKZygaS8yY59GU4l949WEqJnRiAxtk8IEQIgTGQiy3GdIumBsdhaQmlsKhMZhUKhhnHpunUbbx7jIZ4CJbsDoMTJLD4dHqfsflM3m0PgSjTN1Op16xYgQLhIStcVtFhLUUb7AUTJgKq666p0XlKkgWbImrZGFGVV8FIAmAl5DypQSjXEE3VJr+AOoFJOwA90fnImKfDylGDVHlqwYsUoFIlX3fXmKwmQsnDEVJ6VEAKGaVJlxBZGeJKH43SfrqQIaHyfe3ahfTpjMK1RF0p1IqLSkYEnCltBCEFUsjzF0DA2UEqN6SxMzXVVDwpegxViUnu++91dCmFH0SizpqQNTSaT7nRaXemZpeAqvXjZsuVQEkgauKnyfRxlk2/dulUZ5JSFVBVKVTofBVKZcqcUAEg36rlRLF8ABDcCeRRDKWs9P5dChba+P890YoMOZKyUSgPAtkpQQVDTuJka5mr9+SYL4lzOf+jCiIXkIqr0RK8R8MGSUJQK6b45E0gGQJpSyscy38YSGiW/p41olPdCAlgxoxoHwlvBcUZdc9M993AK6imllJhKj5KZWHy6pViaVJf7mFu2fPkFlNKaiIBRiFhxh6hSUkOVqnS+0qg+Z0KMcm9LRxYQlBNl/gRFU7qnMx1A5gTej7mIIYUKLuJL6a6uUcje2Wx2kWEYb4VSQ87pJF+EAk2pshgSdd0Ring06nEazzLVhLg0pgApN2MCyRbCNQzSP9GBibQnSCtt4SAgAcT4jJq/1LjMB3Ftpe9T/YM/QsSBufIVB+MRBCUphVTCyw1ZTQ1rDasIfaK1ZJCWhWOpbN5cbKAqVWk+CaRwb1EKSshRxZ2u59mARbd3eWYeXLDnxSfyhNJCVDjMBSmlJCrx+MILLxz1DkmLXKYQX1Xm2puG8AMAQEJqt2zZEnqlEiMjQ0oWOyNMhpcFjx+vrXXmTCAhYha4OBSYbBMtJitqISplEBIO+sjzR+pBqfpAmMwEgyWEQDxRUxFKaOHKlT0G4kOGYUw7Q26qAim4LyEEuOvl7HQnkwoWAZyqKC9pfxLHeEhKaaj1VV12VTofhVG09YIUYlSm2MDevT6h1I3ulZramnXf3/o1Rkq8SI8jnWFBFFhII3Y2/6NR7wlALCt5lxFp8TFtIa7A/NM7/zSs2bx32zZHAQxPRMmNenoopf1QU1OYM4G06D/+oyBEsS/SRHyuZb5ZqXLC98NAfc2GugUIsCg0pWdoQSigr3H/4i9WVhAKSgj/IaWUNxt9Wia6IIJ7u46T7U8JSwm1UB/P0jhIhPhYq8OpWkhVqlLI2IWQYjD6+bYvf1khgB/dg4m62qYlWwAJyJFKFteZokDIUEqfOtLZOarXXL63vVlReudMlXeEXhoi6y++YWlt8PnWrVtVoOSezjA41T0aAEAJ4P4OOHLEndY4TOultm5VWOrRMxEzVxc0SmG2bng4DCQmY8mFBqX1M2WBaE2oVsUa699W6bhC/9ALIOXTc7EIo/hTQsnjqVSKKCWaK2yMAiq3cgyJeVl9QVepSucThagGp+DIFCjsiR639cknJSLyQAkMGLuQ2PiGTf9U4zl2P2IRpHSmCt2nQFw4zrc2bdo0Ki5cv3DNrYC4uoKbbErK8KnYD2msW7iwMcKnw3qt0/HFIk8HAKCmFOolsmGDP51nmzYXs2KxwcCnOVGXXemP4SeGhk4lNcRicSBQMxMDrktvABo3CH0dItZEj1mwfn1GIT4/F66usElhaeFbZmygvrGREICFwfc6uKpSsYo7RHKeiy6yKlXpfKHA6xIod0opipQ4YzA7pe8VSikAoQ0XXrG+1s3bPQQBAyZ8JhS84NkD/qmE+LWPuHPUcS0tVBjkdmoYtRrO3cwIdIAak5D6iLIcosRMJGtag2xyp/s8M+GMHARU9kSsjMj3ab0dtyCxeij1hZ/JCUdEAGrcDpxvrHiMl/+JUnLoTAulYCLDMTHpyLLm5rhpmUv0uq7TEfNYLwCoavyoSlXhhMUW5WjyMTadNUrhJTRhxZoo56xHzlSvtEnwJo0HKER8tK6ubnQH209+8iIActtMwRrp3izTMOqMmoZFUUttwoZFoPwDKCi5+uZUIHE7mwbA7EQnQTMRoqZdI5R6e8yEph9MXikXoA4MvLPScT0v7n0ZgHTMhashsIQAAExisNr6mEFL4LIR7YSMbeOLHgAQVYFUpfORNLiwgG94pmGw6HGtW7ZQBDCifIgQo7YmFqsFpG7QUXq2raMofyvVHuVQ+k9Vfkm8hRJ6CU4zu24MV02DFaPl8EGE5EZZP6d7Hyn7lW9Pm49Oe+Sd7MgwCpUKBvZ0QbBT4wBli4YUM+ysiNYwI0IJEUEouuXYsWON0WPWb97sScf577l0NyilBKHUjdXUxgkBJKPhS6hPfDKGQEpJKau1SFU6L0n3JpT4S78SYnQXgi2XGwSIoe+70h6rbVhY34iE5AghSlNiz4gw1QTM0eHMsVG1R+3t7XFlxt5NDUMhwGzEtpKgVJP+gWHAMAB4k8ncRZQ9PD1wdM4F0kj7yyNAin3po/2OxhNIAFREGGtNVJBMd7J1JFxKyZIL1ix5ZaVjGee/BICUtkjPrKWEIi+cfFZ6ygBqGIaG+FvadIlkMllxQGKWlRtL86pSlc4nS6kUh+lhND+qOPOWDXdZADIZKM6lAlQARGrF4gkJ4BEAdSYK5QP+WNY9W8pvLV/+ilGC9OLliy5Cpa5GRDqTAMplnijDKJcDQgwqJU/rfitrJ0TI4EhPOj3d55q2QPr2P37ZBlJEiJ1E9TADKct6ZliG0RgslpnKsw8stmJfIWMhmInXVTp2KJs9LHz/R5SSMMAYNOqabbOdUgqolHJsmynDUEoVu+VGxtEijFQcFMGYTwjxRwv8KlXp/BBEOkkhThz9n6FRtTDJhQvjACSuu8mgyOANaqCFyBQCkKAeaDb3vZbiDaT4d7dw3Ucq2y+1byCU1kfbU8wwlQMSoEoBFj1Y4/GUiIHhr37kEX+6DzLtt9v65JOCGDgCoOTpispCy0epHKB3ovzlcIn+kjOhCeh9kqSUVClyK2JhWfS49evXe4SQZ6WUbogGPMvtHPTFpRSiELYUUlJCAFS0kSGAKQxRsS0H931GKfRWC2OrVBVMAASgc9M9o9OmTSljiBAr34MAQIAQRQ1DGTJUEGfRSxJcO4wTAwAw9tN4Q8Oo2qNMpmshEPMOSqmpnz8Tbrvy7ghkDWpxapZ3c0CKuH+no8C9aRCS01sJzZlAAgBA7ndIqcTpJHjogkL0WL5wMvh8586dFgCu1CdsJgZc1yo450CpcT1zsaKVVMhkngKATkppCOd+5lxgBJErYRqGQqUQIosWAGJjgc52DA7mJWPHAar9kKpUJRwj9bi2MRYjBEZ3EkAAMIxiNsMZoEDgGYZRTGYAyApKHyeEjApc1VqLXqWA3BrwguDcmbCSyj0wZAO0t4djk7eHMwDEKyrLalzBGh5D6ZEZGZ+ZuIiTKzyHCvkkGt45POcNBf9ctHhxHVC6CisO1vRJKQWJRKJonpv0Lbhv36iF2bR06TGDwC4AwJmc+NNpSqckEirPdRViqQignIw4IRUF0s033+xKJY8U3bhVC6lK56dlpLnAK/vazfpaSkii/NySg0pKzosXOCNp32WxIyGOmF1dj1XgD4aZiN1OKU3o4YeZSmoouw41VmWXLAnRGtAeygFAdjxPlR5yAEQBrnt0Jp5rRjiuJUkXIcQ/HUKsthK8XtYfBvAEITVIjCWkZALOZCZJICQZY6UBjL/OX71kbaVDvVzmGwDg65XfZ2RhYjFupKRUqDCMo2lWHjUAasYeTtpbZU1VOm+tomJyQtHeGasWJmHUASWj9xABSbQWLrOhEEef1TTNsA+bYZpPkwpAqr29vQskkt8qY/wwMfSEyXiQStRsCSsZ/DOwt9eHUjfw8dC+w9+EeJyxE/NGIEnD8BFRnk6YnNJmFCaGVejnNSzLAiDLg4rrmbJMAlgRQghYllXMtiOkMV7b9NZKx3uZwkug5C59AcwWGYYRVpcTUCqWrIkblMqg4R4A6J0gCSFk2ZiLXMFwyflQRWyo0vknjKCE8q1Uv1Jsb6XjBIk1AtCmsnMIAUIoYy63CaXUMAwcz001kxZdSeHMMtv+ZqXjli5oeAMhZKlexKorqjPhndHS25u5ycPEho13380BoHC699DOd23XHZw3AinLOTcNI0MnqFkQQl0vk1Hay1FCCDkjBWmUWorQ29ra2kYlCSxYvz7DOXvkTMDPF83vYDMZZtyyzEw26yhEO4AHCbQhVIrGErFVY04ipSOBiV2lKp1PVLZXEUfkSLZrjOMWAUB9tDSFEKKYUvkaywKlFJmQh2ea+z5M/BLi5wOp1KgOqy0tQIkVfyul1JqtMYvwOJIgiXJ+qORps+zCBBClfMvw/Zl4thnhup2dnTYAHoAJTyQOtZ08GQokBVAX1SBmma657fprN1X8RsGvQKm+M/McIeK3ETNN68hLHQ4iZoMNE6I4WJaRaGy8bMyrePl+kKMh96tUpfOBNIsmmxkYGKp4DOfNUEJqKLOSAJTnulwIQUHrMjtbXgbNHegzIR5bs2bNqCSMez9WuFoh3DDbglzjcZSacoHOUqgcv2tsWOOJiIQSVzKTzRuBdPPNN7vM8/dNNGWbKtb/+OOPh6vIlH4jKoVnIm5THEhjpTBjb6z0vTU8/IJCPDybi3KUZkeIKaxYzb5nt3NKSJ5q3Ri1viUXjnWt1Ehft5RyqMqaqnQ+UhhnIYSPtLdXRC1RUjYH+04vkUBElstmFSlmsZ6RpAZa7MG2P+Y4j1b6XsbM1wKla86E672UKEEtMFZGBPjgeDzwFE4oJSDkkdSRI/a8EUgAAAqxcyJMGACEYnxo27Zt6pQ4jjUCAaMsUDbLGhU16J39/ceWjnrGNWtcBLFdKXVGFiciggKSRDPe+K+PPcYVwEjULAYAkErVtrW0VKxF+vNPfHpYEdJXZU1VOh+FkdZZuefAtm2j0qfbt2+PW6Z5oc5Ita4DeSqlV6r1OSM9XAgAGoi7yKJFJ0cpl6ljjcQgbzIoJbNdBxnwQkKICRZdrX/vCr9LSYljhS5048N3nCfXb97szSuBhJTmAECOV6CplAIhBEEFg7p5HLOgmRCKM4ljdxoTFagRu25R3aJrKh0rUrmHoJRlEs23nwkrLlocR6lBQEE9AHBCcETTXPT711z7O7/TWOl627ZtkwahI9HFUqUqnQ8U7BPuu+13VxBINVddVUct87JKwM0EVOpAT0+BmpCYLaZfwVpjwiv8oNJ3dbThYkpjN8y2tyiK1g2GsaTMSlOkl5aSPKLvEY3DGabZNWPW44y9oJRpkCI7HjMMzEMAWqbNJ5J1F1AKZ6Rtq4YkQWiy9u2VjokvfuIYlXKbPhmc8xlrE17eQLCUKl/s14SAJFfpWAKwyFzctG7MiWTOPiWlrAqjKp2PVhIiMi9vH6z0fRKgRlHjAn1vhAyf+Zl77rmHUyDNVI/yz3AdpK7MUkIOdg9nXqp0rFHf8FYAqJ3N1HOdr2n3WBI5JAvjdBnQeROO7tww9wJJuu6IUjx9OuwjQghygPIUwZq6SwCoeUb8t6cQyYlScAvi0IrRz3m3FEr9GAAcvZFekEI+k88SohUDNJXGMSN8XwTPGYLEmuayeEPTxWNdK5vNPA2EFKrsqUrnG5XkCLcLhWOVvrfi8VolRK2uUAa/PadYoJ+srVmtpLQi6dDTpgATU8fo5L7/vfXr12eixx7bubMRwHwDIpIzVb4RdvAGaGrR5IGi0hNCTOQZ0vEaa3jeCSThuhkEetrcdcMwUHleIaJCLIqag7M5AYHpbprmBVI2vrnScVw5LykhDgYLNBaLjWuGT0VD0c1yCtjc1tJiunnnOBBS0AtjSxskKZCOaSF5rugGAL/Knqp0PpGWjcpMgFxFgQSwAqBYfB7dv0LIAwAAlmGuogYtt55mgNcEgkgIUSz6F+IYKxR+Wen4NZddfCuiujh4pzPp7UDE5G0tLaE8ME3DJ4Tw8fgdpRRAipOQsbvnnUDy8/lBQNIzAW0mJQkJMzLat38xLpVKzIapPAGT1VKCv6ar69lk9PuamoVd1KTPBosqmp0zU5pJMOGmRVctuuWWRYVs6kBg6egtNAAACKh12Npa0bVpMOYAqq4qi6rSeWgdASi1r0BpxUzTRH3tK0xqGBX2sZKG0bEFwADDWhZ4qGYKDUH3yARF+oj40qEHHhhVvNvW1mZSM/FGwzAXBHzhTCQ1nOJHUFe/YoWG5kxtwzAGTsfvlMIuOHiwf94JpKUbNxYIpcOnZ8KqX/h+KJBqFt1YB1AMKAaWy2wG9AJgw9KEoGHFX9u0ZGNFy4O7diuAGtIncCYXSeCyUwohlkguXrB8eUN3Z+cIQFFgRxeDYdDL4LWvra10reZLL7WF5+2ssqgqnU9ECAGFCMJ3X7jgwgsrWUgELGsTUGpUcNn5FkD28ssvN9A0GooWk5ixfa7zDMMwQHKWB1DPbLrnnlGp6Tfe+IpV1DTvLO9mS2Z97E49LJgNq1dTzcDIgRInx+vcUKI8uflmb6aeaUbTHKlpZk5r8jI+tCAWC4uuVl6wajEpFcaeCetITybgnBMAY1kCSUUEcOtA+w5QeFwXljPpskNEsCwLABAUGE2xZLLm5I4deUJUplJGkGHG12WlXDLGeylF6G49gBq4+6pQQlU6VwkRoVi3ZxwjWuZuQD0PP5xUSNYGx+q8SXpeNxYKAze///0WAVpXdFWZM+Yui+4/wzLT2cGTP6zIO311I1C6POA1M5XROx4fjLQKogsXLgzhg1469o0c5+xoJb5choNHiAcVxn1eCCQAP3U6lGwFmIF0+lRVb6JhOSWkOZr1MZuV0kqpcDIoBWLFkm9rreAKI5s2cWDe14NnGa/X03S0k1KyR5yaZuxYVxcnQvYiIiBonTCLi3N5LJlcPuY1QfQiANdbyc90IkaVqjTfLCQA8IlhVMRSS153RTMg1gZKaOCCR0SQSh0ZOXGib/ENN9QQgKQuSGZSIJWuxYHLJxce6R5VL7iltdWI1de/DwBiUsoZxfMcb9zKBAtifXLFivrg+82bt0pUZCIdYGcUsmxG39pNZzvwNK1vFWIv2bAhFEgyFmuWAMmyAP8sBvQCwNIg2KiUAqnw2je/7nXXVzToKD4nBO8wDANM05wVa620OGJCqfqt27ZxP1/oNgwDlQZWW/ptxSzjqrGux3NOh6HU0UAQzaZgr1KV5g0Jedzk9qFKX9U3NV8NhKzinJd5OQghgIT0rN+8ObO8oWEpAjbpQmSmKNiHAGAx4f+EbN48qj3Gf73musuFgmsDYaTHnGbTsoykltcqyyqDDwLEcdEXpJQCJZvRuPWMCqRMamC/QhxXIElFh3UTTypVj4iWnl4925qBbkEAAFDDWBhvaqiIAH7kSOcRk9CnZ3NhlIQwjSfocgDAbDb7jFKKBZqS3g+FxGLXto6R2JDr6TkuEY8EAmy2rc0qVWk+kELV3n9s54mK/IZYl1DDWBQinpxyoaFhGAMAAPVLFq6iQOqDfTZTgiDgZ0opUEJ0goQDlY6LNy19K6W0OZqSPpu8cBR/IJCsa4wvKONNhIyZtVvqg8TdXK57Jp9rZgVShvXCaVKPKQUnMml1hmFYOqDobE5E0OsoAgMPoOA19vDwKETtjRs3MgS5QynFZouxBxpZMpm8tDgo1hBiEbooGuSkQC+/IHFBvNJ1Vm7a5BBCOiuZ5lWq0jlLhIwsf8UbRmnz2NpqWAZZHex7PWNWCuEQ190PAGA0LlqHBm3QXWwzsdcDfmaaJijEJ2N1daMEUr7v6BJKzNfRUs65zptmc99GW7VTQhukkVgeOUaMP+5gO9lCz4w+14xKXcZ8AMLHvyOWodsqoer12qAzVaEcaYAH1DRvjiWTFaGEeDr3CCrVPxWtJSx8jfQgqbTgY3ULrm5raTGVk+sVnn+02G+MhscrpUAhLrngigXNY7+fOABKCb3DZNVCqtK5ax4piSUw5CiNvPa1y2ks9jo9yUeLnaQK2eyREhNcbRhmUneP67xhqpBm2h5UqMRxQsgo5mHWLbqCmOYNAV+Y7djRWPwQKK1RSCM916QL4yQsEEILTqEwo81BZ/Ttc9DtUpC9OgOucMOySSEom4KJCGI0s10Yq3e21QWgaZLbK7nDPrd06XGD0l9TSqcEuBoIhuDeupDS3xcRLlx6552N+x555KTk/AAhFPxSm5FQazPI4vqVy64f617e4MjzQsp0cL+qhVSlc5E03pL1c7knKh2TtGAlAN0QHK9nllFKc8Pd3Sf3tbTGUBVhc4L07IhrL/x7srGlUPgpleeZ3MuVjjFp7HZKjZpAQY7+zCYfHJXYQGlZSYkQfkoKwccpeRFqeDg9k881owLp5pvvdt1cdsdYFgAAKEAa5qy3tLRQBGiYLwtcGbG3v+qqCxZEv9sKoIRnf3cqWXZ6IZ7gPOXZ9tGxr4EL1120dsMbPvYxGyjt0C254G8KtJ4asTF7pTyzf/8RIKSvGj+q0nlBlI6cHD5xvNJX8XjdTZzzMqunpAwiStnx4qOPZhrf9Yol8URsY1EhNU/1+SkdyzkPE6Ama71oNY9OPpMZ9YwHDhxYRBOJ35k3xqYQZVlbXsHNAKJdiV8VxwnyF9x+e27eCiQAACT0xbEtJOWiVjy75YorTCBk/ggkxMYl6y67qdL3glp7CMETU2HwUkoAVIx53kPD3d0thBAWtZBKQmuhWd+4CQCACnFMMN+1LGsU2jgleA2mUhWRv5999llXMe+RYENVraMqnYsUrGvJvJcvueS6UVp6+/btccOy3kwpNQMho5Qq1f0BMNt+5u6tW1ldTWOzIuTSSDZrSFYJMkxvmDl5mUndnO+nop+vXbzwFgqw7Ezh1p12TBHLEGt8p9CPgNlxxn+AEDKjDz7jAokYdGTMWJDCjOnkTsF7LF4cI4gL58siN02zDgzrnVihvXkikeihEndMRUsKMlIs7u+Qudwvpese1jfVqYVrxAjSNQAAg93dhwBhKBBooTCiFCTQV7mmubHS/bZu3ao4Z784XbyqSlU6F8h3/ccJIaN8aauvuWw5AKw1DIMEng0hRCCYlOO6u4qbQy1EgCY9xhTsGUKII5l/kgLw6ewjBODMtsuSue677z4rVt90F1BaO18UR6Sw4r777gvbptsZOwVA3DEVbdv95YwbvDNu9hHIIWJBdzWFGj5C3gcZ9u1ZdeGFMcOgi+YT0yQAr4Kbb760gkbgc6X2TMXyKvmllRLe0KPf+MaI77EdYy1AKWUDAEDPCy/sB4CewJWgp6MSQhOo1DVj3dMy40NKqdSp46tWUpXOUbKsigWxiYUrblIAi4P9RwgpZrsphQCQiycSvQAAtXWJa/SaxMBbYRgGKMaeSJ/s/LxUyo2WikzGiiMAkLTtMqH5lje86mJCyab5IIzCInoC69/4xpvqQl5EPAfGyZoWUh6Y9wLJUmIApEjpL6tNpMNsEZrXaFkNxDQb5ppp6i4xw7RWA8E7EEf3AiHCewmkTE/t+iTt2M6xe772NU4No09vLaEvStMyLs33HV1y8x/9UQpA7YVSW2W9fopSAom6uje0jDF/uZMnjxBQT53pjJ0qVWm2KUBZAQBQUnaZJnZUUCpBUfpKSmmj7mor/U0kY0/V9fV1trTcalr19a8O9pYOqqqUQl4oPDrYMfigknJISjlpl13o/iNEsGSyzBfY2LTiVmKYl+rI3nPBA/UkLzOeWLukYXVT8F3+SHcBEL1KvFwphZwqd94LJHsg4yopM1EtoUSePTgYmq6GZdWAYc65yy5YDAGwoqLGXXCkvX6Ue2C492WFozfAuAMcpJcT0tvZeaATAIAyr10JkdPvHVpTZuwaI7bgIgCA3PDQL5RSQncllLruAgJc8+Gurgsq3XPxZZflAcm+qMCtUpXOdmGkJxdIwZ/v7f31KISGwtDQCiBwg670Be66oiDDXWTjxsJvvuIv6xTAmgq8CimlHvP9lw88/Xg/NYy+oH5xsnu/9OAF37bDk3c/8kitacV/i84jjbHII+hCgRhaSIN9fR4hZKTyCSpFpcjN9HPM+IDke3ttpTCMfUQm2n/qM58JJa5RDKI1zTXD1IFOZbHW51q7qfai6HGHhp1hoDQ/xduwI0/sdgAA3P7+5wCgW1+4muZXTy1rBQAAyxb2KymHdaBFbSyX1y1b9sYx34mofQAqV3XXVelcoSBtO9wLBh1Yv37zKKTpWDJ5LTXM64NjdQ+DEqLXz2dfBABYf911FwPi0grKKQGlCqqmZujurVuZUXKdT53L0lyvlGGR6dILV68nlnWjECLM7JsPYwsASSllWHR/54c+xIhxqpmqrjxLn3VlugcG571AOgFQIJT2jvHWqqznPSEWnKZN7pm0kErSCQihNbWLlvxm9LhNmzZxCjAloCuDqO67t25lAACDv/xlNxAyrAtDvSbAssi1AAAjg4Od0naf0ItjA4wrwzAoALwGd+60Kt3PT/f/SknVV8FKrVKVzloKM+akzCkln6p0jBmP34mIpl5jE2I7Ahzf/9RTzwIAJJoXbqYmbYpaPoQQ4L7zvDp4sKvIfN3dU9lHWhG+u2PHjpBvNC5qvoMSSERRY+beQgJKqIrpH4MQeZ33BCSVOtr+61/Pf4G0efNmQSgdDCawDDOO0rJMExpJM5zrCQmycYqLl74u09VVyZ1oT9bNAADAHfvXwWff+9CHOKHE1rPgyuBCYsmbdz/ySO3GzZsLQokXx6oYNwxjE7vkkssq3bd28do+IGSfmm1wwCpV6Qy568qsHUKGh9r3PR89brira6UkxXYyeiF66IFA7H/ky1/OtbS0UEB6CQCtrVhnQ+jLi1/96jwAAOf+81JKNXVLRnhbt24VAACtLS2xWG3jqw3TNOdLurc2xiSGUFcuIMrTvsNSFUrTm9//fm+mn2FWfJjEMNLRFwjWS9kAzJOi2GDxBkFNpRQApdfULl9+26hJA5hSUoMk6mDw/1YARYU8QgC5DlFyykqDi1du3LC6uJbFXsl5jy64wgI/StcTk94y1m0p836CiKLKzqp0Lrjr9DiqAkgdGbZHdYhtWrHsbYSQ9SEkWEkgUUoBCEFp29u3Pvmk+OPf+701pmW+Ioq+cMo1boSueWomRlSRpiQ9lM9DJXbze95xleT8CoAzg905KWFAKaGGUYbnKTkr6IJTE0jerDzDbFzUkLJbSSkQNKQBRADBhiKLrGksM3euFrzWPygJyO/cufM+q3zAVGoyz0kpBSklV8IoCw56meHtSCjTLckwsYKQBc3Ny24BAOjdtes5CnDIMIwQwkS/t2FZb9v9yCMVu8jaOb6bEEKreHZVOhcEUuB6U0qhYt7jmzeXx496enpqCJJbKKWWbvVYllVM95biWC6dfhYAoLa2cTUxjIt1HM1gXyspHKp4GDfylPINw7CL23TiVg0hBJQUvnCcUBG3mhbeBIZ5YfAuU3EFziaZJilLlPJdZiOiCoS1Bso6OBv3nxWBlOobPoqI6TAAJmXxh7OBspsbxkI6j3OTqRF/y+UXbClDwFUey012I1FKc1KIMlef68veoN+RXrNVOj6pqHkDAMCGO+/MEVBHOWdMTxMPtTli3HTxdVddUfnmfEAJ/pJSCqtxpCqdK6470zSJ79rPRL9b0tBwI1D6ej2ZKkyCIIQg4zvShw6dAAAwY3ALpbReTwtHxFKSAfTKbCHEnmtoIGlK4YRhmJPiVVJKoAYF1/fTAAAvtbU1JeI1vxGLxw29Seh82ps0XrtOLycRnOUBEMuygaXMqUL26FkjkAYGug8RQlJUY6BCSuUyXiaQDIOsms+Ln1K6AAl5ZWRLJCe7gSilgzSRKHP1uZxnKWCvvhn0bruUkJU4NFQPAOCODD9gWTE72GSmaYZWFaW0tmZB892V7l23ZEkfKPmoaZpVaVSlc0koDQOxeiKeFUoT5hsppYui3QMAAAgACoC2DXfe6e9+5JHaWG3tHdHWLtrfg0dKgqtIXVlQ8vBkn7MoDCEuJA4AACxZvfoKM5m8NfB0lIUI5svYGtaCK1paQqQaxlkaEcoUWoXKc7OFrtm4/6wIpMu2b09TQrIBoy1ZAEqKUxbSli1bDFpbs36+LvrSYjUTdcm3tmgTRBM1CyYp1AAkO1RbO5TRP1+xa1cPCv4zHXOurDEXIa/yEonrAQC62wd3KaW6TMsMF7rmOiCA5E2YyVxU2QY3dgOofJWNVelccNtRSkEy9mT22LEyAZHt6lpPzcQ7ESDqbSi6maQ8SjzvWQCAZWvWXIBILlNKlRXDAhR7LVBCOjZu3lw4dd+NTAg8NtnnjZVw8GSx5pAsbG5+u2EYCR11ZR7iTSbgiivCjgdCiIGQ0ZyKcdtuOt09GzefnaSGrVsVlIJeWstwxZkKMzZevWyZCWCsnueaGAFi3vxXf/wHlwIAtLW0mAqgcdKaksCXCFlf5u8md98tEUlZd9fgtxACgNJ6k8ItCEAu2bxphGezrUFMVV/EUkoAw7jEs6w7Kt2bd/W8ABKPVtlZlc4FgVQSGgdWbtpUlrFbt7T5rUqqJUrrK1SW5Yt45Jff+95xAICmFSteBwCNejfmEDZISi59f//oexuTjpkE6A5IUTz1rW+tNpLJNwT7V68rnFcCCbFxMUAokLiVTCGiEkLoCQ2FIz09s6Lkzlr8xs9lDwcLo+SbzQjGwuDeq265JQGIpIK5PC8WftjywTAuiC9YchcAwBMHDlCUcrHuYpuAlQWK0kKl761Y7CAoNRJNWAh83zSeuOvwzp2LCAB6nO8CpdJ69bmm3RmxRPzNiBiL3uOfvv3tbgDoDDYI53xKvV2qVKW59FaUmlMCSNkj3dyj+veDgyeWg2H+FjWoFaxzqcVnlZJZ5bo/u/NDH/KffvDBehqL3WJaVjyaOaaUAmoYgrnuE6M5pewHAG8yAiRozqcEpq58/WvfaBjGhXp7Cx22Z96MNYC1qGZ5mMhFfd83LSsX8KiSQLLdri53Nu4/a6PhOO4evc5GcH9QmmaYENC4bl0DItbO541Qen5KDXLHiQMHlq9YsMCsxPTHE2wKwLEibcUDyg8N7VFKHShrrSxlCKaqgFx84SUXXg0A0P3SsV8DF09Hzf3gbwByo/AKr47eY+vWrUr4zrellH5wrpRSO69KVZr/RCkFSggqgM4djz+5W/+usab5TQYxLg/+LxWOB4IDEUguNzj4IADAZZs2XWmY5qaALwXWUelvBQDZQjx+Inp/g/k9AGpoMs9cBHOV3CDkikRD429Tw4ifia7Y05T+ieTaprAWySDEl4zldWOBUtq740Mf4meVQLJMc1/wEpRSUJznV5JTUOZNC+uXAmLDfN4EAfMmpnlDXVP9TatvuWUhKtU4KVNbqcNgsh2VvmpYsWIIAPoC4aJbXlJKMA0jaSbq7gIA2PjGm1NK8OeVEHb03iXXwAIaS/5pS8voObXzzssA4OnZR9V62SqdTVTKSiPMdR/ffPfdYcZqZ2fnAjORvBsMoynAotSFDQAQIsSPFvX09AMAJGtrb6amuTrIcNM6yIKUkoBUzy6urR2N3+bbJ5XE4cladpQasbrmRR+N19beNp2eSmeQahoNY3Hwz8jJkw73vewpwAAAP5fv2Rrp/D3vBRKS+CAiuoF2QwjNQl9fKFXr6xvXEkLq5/vsFP3KaNQ1Nn3kius3/TkxinGviWo4lNJ+QmrHxMKihDwMAKnADWeaJujIwgrVFUMHn64HAHA6O//HMIxehNENw4qdMclr7v24M6pQ1h8eHiQAT5Xg96GKAl6ls41K+831stkHip6lIi1d2rxZodrMOaeBwqW5oxEAsm6h8AjZvFkcPHiwPl5XdzciEr3cInDxGYZBJJePBw00yyjj9VPDyE72mZVSJFlbd6HnMUt3D85jqo3XJ5cF/zzzgx/4QojjurLs5Au7Zs0Snq0LCz9fAKX6NcbdDT/+cbhSzLqaZkpJbD7PjJaQQc148lXL113wF6Zl1VfShMaSywBwZLx7FIbdx5VS6Wir8lMxLPPa5nXXXQ8A8Og//MMJ4fs/V1rDvkATLP0sVnHrPTt3Ylkx79KNGwvSd7YDgNIDuFWq0tkkkAioXzQpFWbX7dy5s8Yy4x8wTdMK3NGGYej7hyjOn67tyj0HALCyoeEVSOhGPf6qnwdKdRgUK3ozyPr1HgD0T9aqCwRe0Kl2vgskQqDGiCdCgXTP177GlSqmrQeCPlab3HvWCaT+o0e58P1cWGdDoJds3XrKzLMStUDJvJ6dWCwWTgKlFAzTTMAkwGCVVFz4zq/GO6ZuaV0KlHxBSsFLboMy/C2gtEFR+nZENO7etk06qdQPQMluXRgGbofi/+Qd113lvGKUZPSdp7nrHtB7w1SpSvORylAT9IxSJp4ka9aEbv/rNl56KyXkekQkOjix5gHgCNBGrlmfAQCSbG5+B6KKhangWmISIQQk4q5tDz308jiPdlgppSaD1BAAqM4nINXxx53EzETtkogXJ6yhlFLy2qamkbNOINVZi3yCmD/lwiuHzkEkjQBgzffNERShjpcRM9YiowYI7nt9p1m0HLnYTqlh6d0ttaAsgGm+Jd3buxIAYKC7e7/i/rOGaZ7SHEsxoZLboRaM2EfatNopAICHHv/VAcOyDoTCtZrUUKV5zBiDnxCVRMrj6HmPBcf0HDrUDFbyj4HSBbqlU1bAKeXhTEfHfwMAOL3H1xBKbjBN09BQuE/FU5XyDIBn77777nHST9lBAJC6wBxPOAX8IqhHCnjJvLQ+T2UVEzTN8pYchlEInp8CdMGQzc46geQ1x2xqGH0aYx+MrLqFAPQc54oUAMzTW1KIBxHVsehi1aBPVtY11d4JALDhxhtzAMZTSopC0HRMd/EBAEiEN932t5+4Vb/W3XffLZF7D4FStt6MsEpVmne7RgMcDVxrQoifvXvhwrDpZPOq5W+ViG+OWvqaxcNFPv9w8yWX9AIAkNpFrzVM4+pK5Q6maYICsL1C4cenEZV7AUBEratzzTIlALHyz2UogLjrHtm//9ezVmg/awJpw4YNPrGMoLpZGVpAcF9rawylXHSuu46UUjRZY5w2cWPPwYN7QKpnowIpSBE1TZMY8botHW1tTQAAR3fu/CEBsjcej5c3LAuLa2kj0NjHMZUqK+L1TpxsUwDZaG+TKlVpnu2bMBZUspLSucHBb20r9SIrdHQsiyVq/5xSSsfMdpXyZN51vwcA2NfXVxtLJn8TgJrjCMEj/adFH4gPUkr5uTrupzrqyqSOZwfECAUSUvOwjmJx1ggkAAAzljhZWmIuAIS+3/rly2sBSPN47q5zhCwgsUtOd9CmTZs4NYyOSvD2hBBgjAEQcsPSTde8CQDg8ltv7ePZ7NehVKgXLKYyS4nS26Gu7h36tU7s2zdCFX9KCFkVSFWa90IpRDrw3YcLv/hFGEg3Fy9+n1DyoqCYvMJaRiXEo4uWLz8EAFCr/FcoQu6IQnTpVoHk/Lvr168/XUsFCQAsuj/PQWp6y333JTRBdSoZzTAys+1Tmk3KQzFfPQvghhO5ZtWGOCGTh+A5CzUOQxHjpgkdnMs9AIiDldx2pWvVxpPJ3woKcwf7TjypPO8ApRT1nkoAQQo4EEXpp+zhrpXBtTbefTcTvrifUuJUWV6V5ivpWHRKiK5CKvOt9aVmcMMdHZfFE/HfJdSoi7qqNS/BSd9xvk8IUa2trUbtoiV/YJYa4lUSRgDgISGHJvBoUinlR5/zXHPdUYLLay69tFHjY6FViATdWb33rL6ZECmllCeFZCxTCLWPPM8uJFDshXSua+oUYDFie/x0xx157rmDCDAAJcFSEiqh+6IIZR+7w8kOXw0AsMaHLiXEY0op1FPAy5qSGcaKROPyP9Hv4+ZyLxJQzxLND65DClX7JlVpLkmHzyqtzSd6stlnAAC2f/GL8QWrVn4YDPNqfa0G8dASjp1USrW97557ngUAeNutt15JrfhmADBDvDrtHiUB1maa+Z2nV6/zMSx1udYtrXONh5mx2PJVF69p0gSSX4rjcTdXGJrNe8+uQMrlTlCAfkT0864dSlasqWkyLHPBuahdVKANAOuuOu1Bd97pA+f/F7RGZHpKaokaEonae7Zs2WKQTZu4MzT0AAh2SG/0VQYUiWhSk/4hd/OvDS+wYsUQMvY0UUpIKSFIjDBNs5roUKV5I5AQEQmBE+mTJz+9ceNGBgCw+d3vvg0IfVsUZSHMyANAKcSIPTT05W3btkkAIGZD3TsUwDrf9yEoDNdJSemhlD8nZOFpi15tSk1C5nft5IxYqIa1SNUsCGPfKEQeUaGSMjcyNDCrQM2zK5BGRo4CpSOo0HOHcmFmho/GAjDNpvOiQJPSVZzT6yZyqBRiBwD0lLSSUe4LAABFrbd88z+/eA0AQOMFF7xAufw5KukEsSalFFiWdQqQUsFSM1bzmYGBgRCfSgwMtSpUfaZpgmEYUIbkW40tVWmuhVJxHRLh+d9bcvHFxwAABnbsWBarr/sINYwlQewoQDUpNtVDIAAEpfxh2vf3AgC46b61YMXfDsWkqtDjoP8GQlKsUHhoQpaDdBqiDUXPJa+C5mGpFb4fWkh2oeCjkJISOuik3BNnrUAiGzb4AJChhpHpzOdDDcQ0yAIAsM4TxGliEL4eS8jm49Gzn//8IcWLPZIYY6PcC0opMC1zSaJx4QcQ0QAAzPcMfV0KOSKFwFgsFm40HaMLKL1x0aLGvwju89w3v3mEEviJ5/uoA7QGG7tKVZqzzUIImIaByvMeyvf0fJUAYFtbm7ngyiv+SJFiN9ig3ii6PwxCejhj/71+/XqvpaWFGlbtu6lhXCSlpHp7l+A+SimgAE8nFyyYULO5eCL5CoikRJ9rYx+0PlKcLww+zwwPcy64MGPWkW2P/7h7Np/hTICaHQNC2JLcLnbKaDBqzqdNRql1K0B+0emO27x1qxC+36akLASV3XqvpFC7A/JWOzN4JQBAF7ePGYitQACDOFDQVTbA6AIAMAzr/X6h8IrgPoWhvq/EDNql91WqpoNXaT4wRSVlyhkc/JfmDRu6AQA2XXrhpcSK/3Exy5uUxUkDZQqVAsX5A//0r//6NADAX73nPZcbiZr3Bt4Gznl5ISwASim54N73CZkgYoyZuBEAzWin2XNxzyiAFcHfiXjcJ0Ck8P3hrTrazlkqkB4liPu+tyMVZmooKWLni3tISgkKjMsKaWf5RI63Dx/+KQIc0rXAgAzDAM45mFZsaTxe/14AIBs3bmTcTn/DJLTdsqwy1IagjUVRMOFFsUTsb/p2764FAKj7yjf2Ixf/ZRgG0wVR1UKq0pl2E+lI9wCgRD7/lX9dt+45AIBjO3c2Jhct3WpQuiJwtYUo/HoDPoDjheHhL23dulVhSwutWbnyXUDIhQEeZSwWO5X8UFTyiGVZe7kiL07oOXfeZykkV0wCOeysnIuQ11AIFWiC6BFCHCLE4dl+hlkXSISQB9K7dt177733nnpZ01zMOVdQvqDO4Q0nahPxmgsncvzCTZuySoif6NqXDvUT/Kbx+G/nOjouBQBINK84yF33G0pKoWcSBVYPpbS4GQ3rtxdectE7AYpdfbM9PfdLwfcqJVHHuBur+r1KVZpRLby01oIYJhY1uF/19vR8OWhvsHbDht8FQt+oSkpTsE7DJnfF9elTIb7euGrVYQCAwh//8eVgmr9BKSVBca3ec6wE4SOVUj+rqak5OZFnZevfugEA1wT74VzdE4FCi1I2QEn6ZgoD3Z7rtNqO88BZL5AAAJpvvDFHCFEAAFu2bDFisdilhmGcF86hkqVDwYr9dmvrlglBJSk/930ANVRJOAQbmVK6Mrl06UdaSph1I0eOfBOUfM40jbL2FaG3oRQfisWSH8b8yEYAgEUXX3zSc9y/Q4WFYjPOasFslc4s8wsERNGdoAaHOrs/v37jxn4AgGxf3w2kpuZvDNOs0eF6dMFEKAWQcoeXTv8gdDHV1Wyhpnml53lEx3rUM1CVlN2U29+f8D5uXHgdNcyL5n2DvWlSaFHGk2Gvust+/MuBk3v2fuILX/7ysXPuhbds2WJw2/6OEAI9z8MieO65S0KI0m++r3PPUwsmZlW1UOn7/1dKWTY+pZojlFKilBIR5ZCTSoWYdXZv79u576c558g5RyFEeKwQAhljiIgopfhpJpMJn8XLpT7lu3a2/NpYdt8qVWm29gfnHBERfcf5jw984AMWAEBHW1uTYP5PERF930fOebj+lVLh/1JK23ec3wn3Tip1NWN+n+/74bWDdR2ey5hCzr4zYS8HAEHO/6m4d+Q5ux+CcZVSSi+X+8ZcyIcz3qlt27ZtUgqxC+AUCq6O7nuumcNhdg+QpSsu2/iKiZ2zVSnmPAhKDUmpyjRD3Y2GSJrNmuSf7mttjQEAHNm79+cU8QHTNDGAEgqODbS6oh+dvKm+3vootrWZAAADLz/7lZhh/LzaSbZKc+G2M00TFGMHCx0dX/3a177GAQBWvvKVf64QXhu4nvUyiMANTQgBZOzxWHf3gwAA2NZmqrq6PzMMc2nQf0jPxgsz7CiVQvj3T/ghM5kFQOnrdVfhuToXJQxB5Er98rxZhIXBE8sl8/+XM66imk/wcy5pgMH7cO7fO2GtrKXFlJz/jyzGhUZZSoElI6UoOJlMiFnXu2vXWuR8V6AdBtZR8L/neej7PkrB8+g47wzOSx07tkZ47jOVLKKqhVSl2dLIERGZ7/d3HTh8V7AWnZHB3xVC2AFvCNZx1EKRjJ10h9Jh0TfPDN8hhRiUUoVrPtgngccAEVEK8RPEngln+tqZzCYhhKi0D84lfhWOqxAPDA8PN5wXFhIAQN2SdX3+0PBHTIP+PCz4LEHf6BA455KfHBGBEnglIjZN6LytW4VE9gUAcANEbz2NO5xAatTG6+r+LN/fvxQAYMV113WyQuErQvB8EBPSEyMsyyoCsRpmnbCsf3JyqVsAABZeeGGXyGU+qwQfFqX7CSHKMqCqyQ1Vmo72HZQl6IkMAADo+f/7/P98/6clheqyWG39Jw3DqCEaaolu6XPOQUjpg1I/TjQ3PQcAkNm3byGtafhLIKQZsRz9PoihFq+jMijlDwlZOWE8x5rGmtcjIq1UNznf40nj7dsg61Av+VBKHXPz+X9obm7OnXeLFLGwXAr2Y5TSYyXtPdCCzhWSUoaxG0TM2Xbm+omOT+uWLQZ3nK8UrSuOjLEyrU8pVbR2pJSsUPg4lLJiBlpb67hrfwellIGFpmtxgdWEqFBK+ZKbGbgojCflUx+SUuaEECqI81W6RpWqNBlijIWWShATQkSUvv9Q3+7dSwAAOnfuvZC57o91S0hfc0EcVCmFUoif9ra3Lw6Zq+d8RAjhB9cO9olSKrx3UfkXP+/o6EhMdA92dT2bRCmeOlv50lj7NpgH13VPxfGkPBjUKp63ZJ88uQqleEAiimDxBKb6ueS2KwkBIdzcPZMZH55Ov04KPhwINj1AGwR8pZTIfb/DTw+Ei8ke6r1OCnFUynIBVu7uK20w5rdm9u1bCFDsVcVd598Y84UuiKoCqUrT3QOBwqm5hl4ePnHicgCAgw8+WC989sOoMNHXnO/7gXKX4pnMHaeScoYvRyl3K6XCRKnAZRe46UrrniHnvzkppZllbxCCDwTC9FxSEALeUaLDLJu9CaoE4KR61iBn30dELxikc4UJhpuvOPEKUba1b98en+jY7LzvAxZn7nf1DRmMT7BBXNcNdv3PenY+HPrG3aGhPxWCC92fHoypHmNyHEei7/47luCNunfsWCTcQqtCha7rVgVSlaZNgYUfMELmef3Dx4/fAQCwb9++GHfdfxZSKs/zKu5/pVSwzjly/o+tra1GcC5z3W8WZV5RgQquIaXEINuuuD/Yw11dXcnJ8CbPc/4aEdW5kl1XlqVYVAqkFKKd2WxTVRLplpJtr0Dm/VfAvANmebYzwsAiCTeFlCe8bPclkxkbNtR7HSL26OMSCBjdBSc484Sb+9PgvM7OzgVSsG1SCMm5CF0ZwXgGLpBT1pv958G5QwdfvkT67guB8KoKpCpN13UdChUp7ezJk3+5BcAAAPDSI38lOE8HwkpnnLoCVbrQE7lDh5pDV52Tf0fAYPVyB73MQQiBKOUAd/Ovm8y+y/UcahbMf+RcSV6IekiE4FIKvpdlszfMFzlA58uD1NbW9to9fZ8Cz/lvQPT1lGU9QHf2xcnKwVGB0hVm7ZItk7nGZ75030uKef8VFAdyzsNEiSAJhBACQGhc0vin0XFuAgBYu3Ztmp/o+hRI+WvTNECHPQnODdLDKSUGicU/7TuF9wIALL7s6sNOLvPXiKo9ivVVTW6o0unWfPT/IBnBisXA87yvPvnSS1/bBiALvb1vpMnav0WAJtM0TxXJRs43DANAqT5u23/XcOmlwwAA+b6+JUa85oNR4NSg/XmQTFEqiP3R089//snJvIdVs3SjYZibg4Sis3ndhwkk2r4nhBwVXuF9scbGHdVVOwYNdR5cgZx9jzEWBtQDzadSwebZqLVIwR6cTNopAEAmk7kIpfx14PaoVDQb+sylfBpzuVCLxJGRNwjBBn3fV7rrLqo1lZ6uCxFDTbKQzd4pBDuuu/0qzUWVqqS756Lp1qK0Xpjr/uj573ynAQAg1zt4q5RyT+COLiuSLSUnhLEbKfOiUPjr8vgO+ygi+nqMVLfIwjRvKU/mhnsvmyQLJ9LO/1PwPrpH4myzTH3fD+NFgbdDCtE+HxMY6Hx7oMVrL+t1evs+ZkixzTSNMDUxgLQ4m1IuxyRCNwMsuGYypzQ1NR3lXv7/GYbhBmmwoyazlNotEV8pLOtvWkrzu+0Xv3gchPh3paQYr/i1+DldraT4Gkt13gIAUNfYuN3JpD5KCBkOztOx8qpUpUrWkN7mARHBoBSY6z7Wd6Trr258z3tymaGh62qXLPwqEHKl53kQFLLq1wAopiRTQhgotS3Tu++rYXw0nV6vDPoBGKMdRAgWXPQgfO3nv3y6fTLvkT1wcCHGE28O9lUUiutss4wCC7UEZbZXFgrvjtfV7a6u2AnS4IGdy9Fz7pNSSl3jOheCikW/tvcJnECPpDLr8eDBesnYo4HmEx0PvQgWERkK/z3BuV2tzyal4/yXFELomuhov7JAxjmi5IfYYNdrwsSTkZHfFUIMuK6LeuC5SlWKru+gPCHwbChU6Dvuc717D18GAJDuGbxW+P4OPTakZ8WVZcpxjtzznreHhlboe0G47p9yzoWeMRq1+oveCL5jeHh41aQZuZN9n5TSGyvj72yykMo9GvKQn05fU5UwU6Bce/ti9OzvIiLmcrmyRIdzIOtuf+rYscbJjgnPZu8UQuQruSmCTRxuUiEOFgYGloVaZVfXRUKI3aK8NmrU84VmPXNfdAaLlhIAgJ/J/K4UIltkOFqiRpWqFGGCgVBCRHTzheeGDh7dBACQHhh4hRDiZcG5ozPL4PhAoPnF5pGIUhxFJ3dLmbDYty+GUj453h4TxfXvCsd516SFUUdbQgr2v4Gb8WzmO4HLrvgP7rUzmWo23bRMzuH2Bsm97xYKtjyXsu6kFC4vZN802fFoa2szJedfLq41WRHmJ0zpFpyjlP+sW2K8kH2T67qDY1mbwfgGDEEy92WWHbk5ON/LpX8Lpey27YKqxpGqNNYaCixw7jg7h44WhdHA8eNXo5TPBUw+msEphEDXdQNLXSLisHCcUQlAaGc2SSF6xxcSCjnn38Z9+ybd4ZXZmesRZV+0CP1sVQ5su4CI2I75/BVViTID1Ld79xJm534QmPY62u/ZbCVxxr6LpXqKyZDneZdKKY/rJnnUXaHVG3Si718VnNva2mp42eG/lEI4eo2U7sKL1jmh5O083x8mOtjp4bcHiQ7B+fr9q3T+CJ6I1V9mNbv5/M7Msa5XAgAMdnRcI4X4NSJyHT0hijCvWflCcr4VEUftD+Z5f42IblRglFn9Up7Mp1JXTYXfSO5+OuotmO/rOpoeX+7SlwdZJvPKqiSZQep98cXF3C78wHEcKUqDnc/nz0rBdOp5ZZczxepo3ym8l3PuV6psj2bOuW7hD8o0zNZWA33nS0UkFREWLVYay1PMhndxL/e20P1XKLwRpTju+77S4wZVN975Q0G8R3e5Be4hVnAe7ty//woAgN7Ozk0oxDOB+0h3gekupbJiWCn/DRFH5YC3tbSY3PO+qQvA4JzA1SeEkIJ5n5yS8nv06BJEefBsnI8AONlxHL1G8aBftYxmh47t2bOU2blvCW1BjxULme8CKWDc3Le3TsmV2dNTI5n3P7K0qaOYc7qGJDn/DkYSKHK5nmYp2TYhhQyCyAHiQyVk8SLDYb3Mtv841FQzw9ej7z4jtfudDz2uqlReZhAIAt/30fM8wVy3tXPn3gsBAAqDg3cKxvboZQM6rp0QAh3HKQqzklIkff+rOAbeHDrOGpRij9CwHEdZXIz9tL39+SmhVQvfeZ+Ugp2Nc6IrlyU6xKoxo9mPKSHzvu247lkdbAzBJSXf1dd3dMmUrKT04DWS8yN6zYfuO9b+f7kSZEqqp2cNomzTA7djWUla1lTBcwqf2rev2IMp19txmVvIPyQ49z3PQ7+0GarIDueHhVQUKiUXL/PzPJ//P20PPNAEAJDr6b9L+KxDcC4F5yo4J1DGgtqjQJGRUkrfcVqH29vHFCaO47wKEZnuLgyew/c8ZIwNo21fN5X91PXss0kh2I+VOjtBVMt4oZSH/Hz+qqrEOAOU6dyzQHr2Nzk/5TI4G4ONpQI17ru5P5zqWAi/8PuIyALgVV0YaG6RIW9oqCJckZvJXIBS7tKhVyoVIAfarOd5yDlD6WS/5PZ3XgAAsPPhh2t82/4MIhai3TmrdO5SuF6EEJLxI9mu7t9vgVvNjvvvT4h8/iOuXexCHEX41l1zjDG0bbt4QeY+7Bw7tmb8hIP8B/VnCFzNUkpEKXO+W/ijqe4l7hXuRJTpszVZR0M1P4K+f21VUpzhRAc3l/2+NglnnUAKnltI8VhbW1tiKuPQs3NnDXOdVsaLzQ4r4dUJITyRz48JV4T5/FWu47yop41XEkiB0PN9H5nvC5T+E3am9zqAYqsMP5t6n2DsUFToVgXTueGiq1RioJRCwdgvRk6cuBkA4KUH2pq47X5ecG4zTbmJJiNFs+u8QuFX3vDwuGgKLS0tFKX8ZXC9KKYjSvlV7JkcAkq4BxBNKeUDZ6t1rzUzPFpIp6vCaC4o33d0iWRuK6JUweLUmfLZsrkRMS185+6pjkMhPXgNSnkkFBZagkGYdcP9z4+buZcbulQwtlt39+mFtnrhbDDGJa3smMhnfmfnffdZAACprq4rhe8/hFL6XIsxBIqDHsyuCqr5uzajcxNYOXr3YcZYVnL+pYGOjmUAAN0HDmwQrrs9WEOVAIADiyayR3+F6F1+unW+r62tTgjREVxLT5AQnB90ukdWTzkU4GRvEkJ4Z0OSVCDE9QLk0pgcQduuZtPNJQ2fbF8l/cIPpZRKX/Dz3WqKZsIJ4T86WWj8MtedU3gPZ8wtww/TLSXOn+h46aWmcTdlIX2tEOJlqQWsw2r7CPKy3jDQcZxhUch8Yvcjj9SWrLZmL5P6O855AbHYHsN13VENBqt1TGePNV901WqIKVLudTKZ0OoePtb+eq9QeFZ37+pKh/4ZYyysN0LEvX7BnxBygJ9KXS2lGAivV1rrzPdT6Hm/OdW909raakjGvh/1XMxX0hJI9DTvg8yupnbPC7KHT66SQvxESunovu2A8c/XgLCu6XDOXc+bfKFsKEzaWky/kPuiEKca+ZVrqOKEXyicduN7ueHLheC7ohAwlTLvAo25aAH5UjL/R9nu7g2h5ZZKvVkwttvzPKkHwfXrVOnssJo8z0NVdC/nmW1/t//QoasAAB6+774aN5P5ExT8BGIx9biSG123ako9uJC77lOYy10+4TUu/N8XgvOy9S2Ej1J+ejr8g7v52wRnvZWSg+Yr79DHQHB+vJpNN9+y71x3HSL+BFH6ugY+H7UdXViUudUk+0V7e3t86oJ5eJUs1XvovY5KjF8i4tsncp1crvdyIfhTlbrN6tZd4MY5pT0LZK77kp8f3BIAu3a99NJKL5f7JPf9I3o8Knrdamfa+Wm961aOFGK/n82+u/Vf/zUJAOAe7ryA5+1vIGKOcy4D12w0DqknMITX4/5zuY6OCSNwI7YanPN/1dcQKoXc876L09gziO1xRP79QJE9G6wk3QPEfP+oX40ZzVOhZNurUIqfMOb5ug97vgqlwAcebmApC8LJbJnOGGR6OzdJwdv1dvDB+3Pf3drS0jIh2OJ0X986KcXPpODc89wxC2/1WFXYTp2zglso/NtI95HQp9939MBGL536T5TClqV3rwqk+SmM9Hhh6f9Byfn9A0eOXAQAsK+lJeYNDv6GFOKFIMvVLZVhjIUYoscShec94vb3XzApZcu2V0khntSeCVGI592+vvXT2S9uPnM7Z4xF46TzWSBpltyRqaa4V+kMkeu6F6GUP/cZk/riGgsCZC4YoG5h6K6rEsbdU4jYOJ0xyA4MvUdylpYlF5nneYGG+wwiTjgLaXh4eBVK+UNeyuDTLbsyRGUNMiZw7xTvx3e5mcwbg+vtvO++msLAwPuY5zwmOJdCc4/oNWVlTKfq3ptV108pMaVMcJT1FfL9H7uZzOv17FbuFP6dM5aLJrwE5wUF1tF25IiIwvcfzBw+fMGklU3EGznntlb02WXb9o3TUmDb2kwpxY+CNTwfraNAcdWVhdJz7vELhapldFbElGx7JSI+wjkXOrxJpYU2HzTyiGXAfSf/7um8fxGA1d/qeZ7SWpQj57xneHh45aSEW3f3IinltzzPFQHjGquAVnen+L6PnuuhFGJA+vbnhg8fDu/bfeDAIlYofAwRj3LOVRB3CM7TtfSzHdxyvlk/UYGkj3GIsI3IBGMvu5nMn3Q+9dQCAIC2++9POIODWyTnzzpucS1Ucrvq2W8BggMrXZcz9r0gI2+yxGz7Q+H6YizjFArvmbZHJZ/eLKUcms9z5nleGTxTSbE8PlWcvirNEWUymQsQ8adSSh5smvkKaxN1VUkp9g+eOLB8Ou/f9eyzSSefv0+3YDjnLJUa/I3JXquvr69Wutl/kIIPBEIjCqQZzQJyHKcstZf73jN+fmTL9i9+MfT39+7atZa79r2SsxellEz34UeTIKoZeTO7xgLLKJyfU+P8EgrxoYF9pwRH9sCBDX4+/9VKgiy6n/R5CpMbpHQl51/s6OhomlqcByn3vadLz6r8fP6fpwJKXHbNoaF6KcTP5rP1rScOafOzaz52eq3SxNx36xDlTwTnvr5B5tsCHNVGXErJmPf3033/Q21tzU4h98vg3UuX/uxUrtXR0ZYQbuEPXddNy4hmXcmFF8QLAsFUErRpZtvf8QcGyjbU8OHDl7mZzL8IzlOccxFohnorjGjqeZWmtr6irrlSRioXQhxjjvP3XjZ7cagwvPjiYnckc4/kfC9KKfV44VitTwLrOXDbSSGGUIi/ad++fcqJB9nBwYsZY5nS9R/E4eGG6e4NL5e7SwjB57Oyo+NIljbQ0XwqdWWVs5/F5DjOGkRs45yLgKnNN6FUCRAVUfYyOzPtgOVQT8elrp3fqd3ukdZpaJfoeW8RnO1lrOgOrSSQQmyxkqsmqEEKFALG/BxznE8Mn2wv6+SZOnbsSu66/0cw9iJnzNNrncZjhFWaeKKCznx93+eC8+eY533IPtwVulTv+8AHLG9w8E4U4umAIeoJOGOheWj3UIwxxTxvLxYKb5zuGha2/SeI6CPnPxieAWHUc+hQs/D95+d7J+rAqyOFUFKIl/1C4eoqRz8HKJ1Or0OUP9HdDfNVIJXVDnH+HUQg096ABw5cK7nfhYjIGTtwsr191XSu5xf8a5H5D+ruQF0gBUIk+lsvthVFxM3nmJ354EDHvrK4QvrEofUsl/sASrkPEZ2JuIqqNPHYESK6yNjDfqHwe9HW4NmTJ2/kjvN1wdhAMOZBAaZeJK3PeTTjspQB93Cup+fSmdi/UsovIuKLtm2vmonrMc/7C0Tk48VC54vLrjTWe/x8vmoZnUuExUSHNs7LoDbmlXYUbJDAukDElJdL//aMJHpks2/xPa9XcJbGQuaOaY9n/7GlyPm/Cc6Go4Je3+hRN5uO9FASkEJw72V0C3+EnZ0L9HsMnjiw3B7ofbtg7EEp+EHOudTdeXp2mN4OYaxmgfMhw3K6Sks0HqT/BBZpMPZhQktxjWcl57tQym85qdSr+3bvrg3GuQWAskzmem7bX5dSjkTRFcaKRekuJcYYKimR+X5Ocv6vqWPHGmdq7+b7+jbak0zGGYtyQx2XSs72Bmt2vrSvCa0hLdsPERVKubdqGZ2zllLfein97ToDnU+4d3o/IS2j5hlnpHv1TLy/7zjvkVI6QrA/mTFBL8R7fM85IqUIrRi9R02lsS2r9ygd59gOSsHa/GzqfQeffrpev0dby/2JkaMHNnrZ7EeE5z3HfF9Ehbiedq67ZqMuprOt5ilqDUYtaX0dB5mKkXRhTwqx3S9kfz998OA6fVx33rfTyp04cbn0/f+QnHdG5ycae4qOuZ4sVBrnQ04q+575uv/b2tpMzryvIUqhW/bzZZ5d140mMOz1PO/yKuc+l4VSX8c6KcXjUkpPT1GeL4tSz14rLUzFff/fWqeZVRQKJdd9v/D935vJMfWy2YtRyv9lzHf1FhaVY2OjM/ICLVsVLaaC4GyncPMfdFI9o1oR5Hp7F7sDA29Ax/maFOJ5wdlAVKPX66VOhwhxNgBpVrKQ9JqtMuR4IRClHJKM/Qxt+8+y/f03du3bt7BMidi+Pc5SuVskY99ijPUx31fB+FUal7Gs3DAuKITv5vP/mzsNWvdck5fL3SWltMNx0rIL55r0fRNgBVb7GZ0n5LruekRs04Eg55NbJpp8IaXIetnUm2fUhRnpIDtdam3dYvi59B9IIdp1t53OLCsx/2iMSRfIUrBdzPP+Lt/ffyXA6Fjavp//fKGTGryVOYW/l767XQoxpGvw0fk9m+NOupWiZ2SWGBlDKU8K120VjH0C3fxtOx9+eFQB9PPbtzd42eybuet+m3leJoj3TSS4X6loVgiBvuOcdG37zwKoqI62tsRU07tnNbkplVqLKHcH76y7eOehJfySNwmMvyrNI5ooFE4FhrwWpXyC+76YL3EkHdhRB1AsffBkb2/v4vk+H5lM5kLp2j+Qgud01yiLdJLVNW6dIepxtOB8wfkJ7tlfy/R03pHp6lpYcT47OprsbPYGJ5V6FwrWKhH3o5TDQgipM9Bott58TG6pZA2VC3Ge4Yz3SSn3Sdf9gp1O32UPDb1y6ODB+lFuqpYWM9vdfQnLZj8qhdghhRjUx0JrIzJuskj0mbjv28z1H84c6woRplk2ezNK+YjneW+fZ8uScM/5D4lSBRmDQY3PfNn7Qgh0HQcl54fR96dkGWFbm1mVCHMeF+pY5zjZ9w0M7KubgqV0kZTyGX1RRDOI5rJeRBdUxaw7/58RpyaAz6iScOutpp/PvIt73t5Kae06NFA0VTxay6Rr5VJKLgX/FSsU/sbtOnJRoJVXou4dOxY5AwOvRsY+wT3vu9L3n5JCDKhILCYce0SUkeeslNo8luCYaOr1eIkVUQtEK5TOohDPSsZaJedfEYz9qTc0dGl6HEukffv2Bq9QuJN73n9JKfui7jbdaoy6NKMJDbo1hogoGDvICs7Hju3c2QgA0PfII7XC9v4Ci6gHv0LEZfNpPfJC9k1CCKnDdeljMZduWN19KKXcNxXLCIeGVgjmfXK6uH7zQnM4218AcaBOqeb7lOScZQc+Vbt4be+kTHlnZHU83vj/AOB1QiiTlEbEMIohG0rpHL8fln4DUJC9npN9X7K++fH5Nw9IckPdFyHGsGnp0qMAAL2HD1/WvHbt31HTeJthmDWMMTBNExARhBAAAGBZFhBCxn3/YAyUUkApBSklmJQcBgpP80LmwUJ/+qXmSy7pGesaWwCM1mPHmvny5ZeglMtRqNXxZGwTxBOXSClXAmIcAAwAiBmmaUXPV0qBUgoIIeF6CJ4p+JsQAoQQbb5KnwEAEAIQ/A0AChGo9s5SSkUI4UoplxDiG4aRA6VOKsd5zlfqCAUYVLZ94PjTT/dtvPtuNtZ7LBAa0wAArGFJREFUdnV1JReZ5uXx5uY3AuLriWFcQQ2jORhDfZzHGnMpJRBCwvdFRKCUgu/7YBpGVvj+Dx3b/lrz8uU7AACy3d2X1C5Z8llCyOsppS5Q+nuEkJ/Nl3VpDw+vjDfW/RDBuMEwjHHX2pmiYIyDeTFNEwDgGDD2dhKPvzypfed5lyjT+Do1zEEAeBchxKsKpDlnhv5VoIyfASUd+bz9iYaGhqcn6V9ek2xsvB8JeS0iAmMMYrFYyGTmmoQQQCkFSikoJXamuo++bfHay3rn2zwwz/tbKx7fAr773yOF4W83N6/paWtrM6+78vK31tQ3fZAYxk1ISEJJCZTSkNnpTDIYb52x64IhOE9j8D5FeZh73g+pFW/38/mna5ubewFAjbtmAEj62LEGVPGGeA1ZbBqxVfGa+Eqoja9Tii4BQmpBQT0QrAEpF4JhNIFp1oGUcYUYN03ztJqKQgRA5VCALABwUOgqBVkgmEcAl1DqUkL6pPRPGj7rZo5/KJ/NDntCuCsvuyxHCOHjWqIA9K87O5cZzc03moiXkUTiDoV4LQDUmqZJAsY3EUGkC1ddGIWCTMpfYD7/udvf/vYnnnzySQEAkOsdeHtt88LPUsvcAAAIUn6EmOa/zyMlyQSlvgSU3sM5B9M058V+DhQyQgiYpgm+73fE4/RuQmI7J3OdQiZzR7K+/j8ppatAiN8klvXzqoU0PxYeBRB/D2D+LQC0C9//lJVIPDipazjOakgmv8uZf6NhxmKcnxJKc714A8YihIR43BSCsX/7x89+7hNbt25V88o1wvnbTNP8EmdePQHYA773fx+7/9s/vvNDH/J7X3xxcdPate9NNjX+CVDjwkDQBhQIpkoWSOQeYBhGaLXE43FQSiEhhDDf8y3TekkhHia+89hw78Bzsq6uf+XKlc6kXI4AdMUHPmDccdPvGgteubgm3tCwMNHYuEjE4wuVUo1ASA1RKqaUigGlRlG+QfjAqJQESgVFFJJSlyqepr7IWogpN8ccRxTSJ9ra3B/fc4/cehrBGaWenTtrauvrlyUWNl5pNS16AxByLQBeQg2zKRhTQggYhgGyJPgnuoaDtaZbEsrzXuacP5AetL+y/KLlgwDFHldLLr7kD6249UFiGM1KKTAAns/2FO5sWtuUni/r0bNzd8Vr6r8vhEjMtXUUrGdCCHDOgVIaeGGOCM+7x0om2yalRGez70vW1t4LhKwVUn7DtKx7CCEKqjQ/KHXsWKMUYjvnzGeelxWu/UHEfbFJLpplKGVbwbZ5tBJ9rtKEK/WV4Zy7wvffNx/ddoKJj0kpPCklSiFsydj9XjZ7SXDMwJEjF/n57Od812mXSpbFNCqlZ+sUJHkENTdlxZ9iVMGzKwTvF0LsRO5/1c9mf58xdlO+/9jS1i1bjLNkWZPsgR2LuJvf7GcL75W2/X9QykellCekFFltkZTF4PRapcmu1zCOynkXLxT+Y2DXvov05ymMZN7IbGe3XuAshbC5x39rPg2cl8tdKjg/HGQRzmXNUXROwjiWlJ3I2M2Tea+uZ59NeoXcx4UQaaUUSs5fzJ48eXFVAsxPS+k2zrnjuS5yxlzk7mdxkskOiLgWEX+KiGK+1K2Up4CH6dQnfH/+9UMZGBiok0I8rTfgE5wdEY7z8aGDB0OYmuGTJ29gdv4bUggvmgU3Xgac3tBQx7rTkyD0poRCh4aRMiV97ynO2Pckl18QvvNeNjR03bE9e5a23X9/Yi7HbV9ra6x7x4FF/kD6FegV3iy5fy/zvO9I338UUaaCsi09a1BPOIjWJkUTEsZbU2Wp3Iz1c9/7spPL3ao/39DBXSukbf+j4NzR5woRUXrs6zNVJzczfGCgTkrxwyL6Fi9vgjlHAikqjBhjncj5bZN5r4NPP1jv53P/whljQeGzUyi871zi4eRcE0rMc/7esOItAEARFRqG+YBt239WV1fXP9FrDA8Pr1ywYMH9UsrbScnO14PWQcLD3LvI2BN+Kv2O+mXLBubVHDD2akrINiBkWRC0ZcwH07D2ikLmM7se/cXDN999t9vW1mZefeGFr6pvbn4PWNZvGIaxLHBvBD9B7AygGEMK4zNKha67aOxJTy4AQgC1Y8rcNkoVFKILAClQslP5zjHJ+FGJtIMJzMVr4gKVsjlAptEw8pBKseGTjnBpWkjfx4N79uCS/QmVP9yLTwDAikv6yKuW306G1tk0XltL1jc20mVr1lCorbVcSmtlMtlAjUQtUX5cKpWgYNRbRK23kvELlBm7ECldQwCaKCF1QGl91OWjv9dY7qfgOKVUWSKDnqAQjJ/+nVLqGCj1U2ck/43Pf+WLB7Zu3SoAAFpubTE/8oN7Xl+7uPn/UGpcrUoxpsDlpJQ6yHK5O5MLFpyYF8IIgAjX/jSNJT4JpSzM4N3PdEw4cLXr8xWMNfW8d5Ha2h0TvVZ/f//SxU2Nn+dAfpdSaliWBYr73+965rk/WL95s3eu8O9zTiBhX98StXjx/1DDuC1gYJTC08DcD5J43YQzWGzbXpVIxP+TUuPNSily6lp0zjPvAoZSfA71nf37f/iHGzeOnX01FyQY+zhQ+hlENIJAeTweByFFHoR8EAvpL8eal4cbcvD48dcsWL78D5HSt1mxWEM0jiSlDJlKMblDhfNQicno50YZUlnCBCFlGW8aw/c45zHDMHIUYBiUSoFUeYnKBQSuAKVCFBSoAFAIQBWAogDUAFQmUGICgEmBxgglNdQ0GsEwFoFSjUBpHABMGCdtfawYmv5OYzFBAChTmoLPKKVhgoySEq1YjADnx4SUP0Hf/36sqekF/VrdL798SfNFF30kHou9w5eyIbiGUgpisRgoKbPCZe9PNNQ+MG/WneO8l8TjXyKE1Efn/EzHkJRSYRyPUhok4pwA1303qal5ZqLXGenru2LhkiWfF0q9MYjxmZSe8G37NxINDQeqvrF5TraduZ5zNlLCh1JCCGS+34no/fZkEApse2gFSvkkCu5IqcoK6ea6oDLAvUNEhUL8bTGxYx4pBl2YlEI8pDRImjKXmuDd0nH+HR0nhAfquP/+RK6391a/UPhPKeURKQQXJVecjvygu4zGgwSq9FMpTqXD70SLdKc7z2r0vKloLyn9PtPBWKtUVBt9xxI+YgGl3OkXCn+UGx6+PKqY9r744mJWcD7OfP+oPm86ZBAiInfdz8ynYkzmODch4kkdumocxPMzQgG8Umlue9B1J+Wm47n0XVKIPYiIrusqz/OQc678dPoPqpz+LCLJ3X8IgB9t2ylV//uDKMSndu7caU3cH+2sRikfllI4lQLvc1nVfwrJQY4IpzDvQC1ZNnsDY6w32JC+7xdbWmvFicz3+5nj/HW0Q+7gi/sv9rPZf5Ce9+tovCj40RnlZAVSNJCvF0iOxdj1GFcUqy+KnVdJYEYTD8ZaR2OhlZ9OCOlxI50pawWth6Xvb/NTqff0PXIK7VsXRG7e/qDw/WeFEMgjY62/q+95O2aiN9FMUb6/fylK8YKemDHXAilYsyXqRO5unuj7tLS0UOF5fyU4G9aAcosIE477032trbEqlz+LKN/fv5T53s+Dfi62bQeby0Mpv4rpdNPEhRIuR8QfMsZElCnNF5gh3/N60PfnVZIDIhJh23+OQmSklCoQSMH4+b6PnucV0aI5380c56+69+4tQzZ3jhxZ7aRS75GM/QgRB6SUQmqCJdqCYiqKQrR1hY4kEQ1MV7KwogKg0rG6BTYWeOlYFf2nE0ThvSKJDiVxOyh9/1mWz3/QT6ev6aiQvJE6fnytnUr9uRT8Wc4504FW9WB8LpcrfibEALru7fNlnQ0NDdVLzu7XUfJP13rkTFDQNVdwfhwZe81E36ejrS2BUn5WCOGOSsoQ4oQ/mL6myuHPQmLZ4RuFEEOBlqgDdwrmP4roTRid2C72U3qEc650xjLXQkkXTFLKXyPikvk0B+3bt8cl598U4hTYqW7xRPtSCcEOc9vemu/r2xgVbn0vvbSOZfMfFr7/pOQ8rQkTVYmxR2CHxmT+0SaDlSB8piLkppoaXGlNjYX2rY8fY0wF8EcoxGHJ+f18KPW24eefr2jJZDo7L2CFwl9LIQ4EY6jjD0Z/ikjiwhWM/eV8WV8tLS1U+u6ndfipSnBAsy2QxhKAUsp29P0J9zNKd3Q0Sc6/G4y5rsAJIQRznL+ucvazmJB5fyeKFCIbB/16JMoDnPMJo2iXLKUf6zGc09XOnOEaB4WI27Ld3Yvm0xykeo6t8Vxnl562HW3oF2XEgrNj3Pf+r93Xd31bW7lW371jxyIvlXqLk8r8jXCcnwkhchg0ZCrdI+jRo1sqUWtqrFqv2Z5DvS4mKkAruf105WMsrEUhREEK0Scd58u+6/6Bn0pd2dLSMiq+g62thn9y4Grp+v9Hcr47ilVXyVWp35u77nd23nefNW/2t5PfIgVPB2M6Vg+u2d6D0dKDEu0ppNMT9lrYQ50rmOv+N5bWqq60ISIKx/l5+69eXFzl6mcx5XK5xYisTamithH2cDmFQD0iBPvYRItosVBYLqX8qZSCB0zOdd05Q4+uGENwC/+G7e3x+TQPnp19q5RywPO8cA70ZnJjxXgE53nJ3IecTGZLpf5I2NWVzHQNXMRGRu5BKR+SXBxERL+SO66SVVGpkZ+qALI6kb5KExVs0USDUUxfc9NoAfEyge37vhCc90rOd0nO78dM5o3pvr71OEY9UKazc4Gdzb5Fet53OWMZ3XIcS8jpz1V6jk4vl5s3PY/cTOaNkvOTUWE+V4WvAX9BRPQ97wT6/ism7M2xhzYhL8bugiaXeoKN73kD2eHhG6sc/Rwg7uZv55wPBxu9UChgEFtCRPQ8jyP6/4TYUzOhjeC666WUDyKir3csnQ/tDEr9k3LMK3xiqq05ZoucQu5vA+EdWDBj9UgKxjTwwyulUDBvp++7X3AHet7wbGtrMnr97V/8YrzQ3X0Nc90/4bb9WemzRxBxmHMuOeeoNGalb/axOsrOBtKGji5RSTCF/4f3VyW5IZFz7iLn+9D1vs889peYz782v3v3mC7afa2tMa+7e4PwnI9JIR7hnBeUUigqZBRWKhwNPmeMIWcs6zvO786bGHEqdZXg/KgeN9IVnLlIYNAQGNqRsVdP2Mrj/C1CsMM60nqgtIWNBF33H+fbfq7SNEhK+QUpJQ82oeu6yBhDXWNHxB/Ztr1qgu67xYj4mJRSBi7AuRZIei8hz/OY8JyP4zxaxMPtzzegYD+SUvAyCJUxqtp1y0V3wzDmDwjm/4IVCh9jmcx1Xc+OFk4AAJhON+WGc5flBlO3snT6L1GIh4QQLwvOjwvGRkb5/UuZgIHAmAkLqdKPJgiUEEKpUjqC9jQSpRxAKfdIKZ9Bzr8k0tn3ZwdGbnb70uvat28f0/ptu/VW081kLvLz+XegEA9KIboE51IX9ME7RtuAROejLHuQ88/hDDd1nIZldIEUYrf+TtNNmZ+u0qEJoy50nJsmyEOSwnM+wTnP6UrYKBe2kM/39PQ0V7n4uRRLynYvkpz/KtDOdbed7j5CxJd9v3D1BBfUEkT8iRBCzZeW2IG5X8KSywnX/uP5VCuSz+evQCn3R5MHoinUeovpgHnqVtWpmhqeEa6zjXnep9x8+rZDbW3jbtz2559vyLS3X8iz2Tcx5v2173n/l7nud4TnP41S9srSheVpMtzGsn5UKF5OnyXHOVeIaKOQ7cLxH+Meu5/7/N+FEB/GkdyrBg8cWN5WIQ4Upd2PPFLrDQ9fJjzvo9Lz/guF6KqUrq6nzetuQD1OMUZg/hHMZudFXBJd9wKU8qlgDehYdWNZemeqvxFnrBNd944JvUc+vxQl+5oQXAUp3aUao1BpkMUJYtz23nK+8GlyPgklXsjcQZN130eERUX0bBEiGwdV1aUq6A5Q/IPESmyfAINdWldX899KwW1ReBIhxBmHvA8q/IN3UUrZoMTfmLHEF+dNPCmXvstI1H4DCFkQhbIZD31BPy4Ko4OIgEqNUIB24eR2MN//JZdkf2Mu10M2bPDHe56O+9sSza9Z0wgLFiyJJxKNRJFaJUQzolpimLHlpmWsAMtoAEqXK6UaUaEFADEgAFC0GmgR9IGQYucqEECIAABlGAYDgBwADIDLurjgPRLUgAJIxygtuEo5llL9fld25OhzPy9suucefrrxa2lpoX/9wQ8uI0qti9XX3kriiTsA4QJqGGsqrQUdqeB00EMBqkMAkUUQ9/lp+3cSzXOPCOCMjKyONzXdTyl9nVIKoTTkUSSG2URlCFBHgjEMfpSUndL33xGrrX3+9BbewIWx+gX/Rqn1GwBA9TUdImkoBaZpKhDiS2A+/VFCNouqQDoXhZLvfRko/dMAmcUwjBB2P4DqL/XcGaaU/vMTTzzxb5s3j78YbNteVVNTc79S6nYdvwoAguZbZ1aLLG1IearvUJ5K9jdPPPP8V073LmeC2lpazFs+/tFPYSz5N5TQmA4DpMMDTZSCVhSnYJ0U50IRAtBvIu7gQv3aImJ39sjxFx799Kdzd2/bJqc0rq2txv7LL0/GWCyZIBhDw4/XxOpjBqgYodRApaSjwEtK5eYcn7tgc8I5sxMJb9OmTXw643XNli0NtWvXXkes+NUE8CJqmTcrgIsBIBH2iAKYFiMO+vRIKcEyTTBM0xH5zLushgUPzrkwSqXWJhsbvwKUvilo36A1tztjpAsMIQTEYjGglJ6EfP7dpKHhV6flP27+djOWuBeo+aoo3qCuPEBRtznEC4W3Jhobj1QtpHOUvKGhS0lD/ZMGNZaoyILWu5OWFokEgC/R4eG/JUuXFsbdMI6zNhmPf18qeR01zHjQHXUugVj1ZmtCCCdmkBZixj4/H+ZhaGiofuHChV+nlN7NOS8D/5zMmOkgrFJK0JvSEQJgGCZIIYEQHESEE4SQQWqQfdLxOtB1jzue10UNI5PmHfk1a25259QdhWhms9mGOECTSczLzdrElWAYy5WUFyDiEkLIGmoYS6MWjT5207UMAiVGKsWJUvfu3rPnX6YjTGeC7M7OFYlVq7YppW4OlBUp5Zwpe8F6tSwLhBCdJufvJTU14wojBCAgnHdJtP7ZMM3lwTUCgGBdmRBCgGkYDF3/o2Z97ZfOJ/583gkkAABm5z5gJWq/qAASutsuMJlPuQAAlJRomMajhqE+TEji4LiLzrZXQE3imwD0NqWUFSBSz3VjsOAdhRAYI/gJsPb9GyFzy2QAigjGTQ0ND5mx2A3BZ6dz2Y3lotQViWD+gmZ+gTYdfCel9I0iZ8OSOy2nmN8pfLZbEeM4NUiBWtaASqX6HaUyZGgoO9jd7Wy4805/OlbOsmten1yxYWEMaxc21jTXLySx2DIiVDMXos4Etdw0jQ2QSF4CAOuUlEkgBCmlVmAFBu8RRfHWBcl0LaRgzQrG/uOBdz/04bu33S3nco3khoYurW9u/i8AuCmwTgLhK4QAyzqzJVFlCg/iCfC8d5wOtRsR6wHgXinlHxiG0RhY9IF3JphHzjlYlgVccCAIT1iZzFtOpwhXBdI5QOn0S00N9Vd8kxrW2wKmFWz6oNNm4M5jjEE8Hgcp5R7DMP6MEPL0+IvPXQ+Q+DoAvDYQBBUHfppCajw0aBJBr0ZE8H0fYrEYMOb7SYt+Dg4f+yzZuHHOEcKdVOqWZEP9D3ypVppFoQnxeHxS4xB1ewSM1TRN4JwDIkIsFitj3MF5gYZawUWYBymHpFJ5QMwCIQUAYIQYngLlU6BMgRKUUgZKCaCUKqUoABBKqaGUsihAHACSQKiJSsYUYg0FsAihTZTSBWDQxVA8pqIbUkfnDtxEwefRFuMz0VohbF0h+c/Sx0+8o3nDhtxcrg0/n7qKxGu+ZVnxVyilQgUjUBzPdEdnRCgpdxQAsJ367A9JTc1T456Tzy+BmpovAqXvEEKEHoux+AIigkFIN/f9u2M1Nc9Blc4PclIDr/Z9P60XoOkAmHoTuCADBlF2IOLvT2BjBzBDolK677QRpCtAx4xV6BjNJCy+E0Pk7ucQh+rnw1z4mZHfFZxnoineUdSAidb8RDLERhXejlcjdCYzJUvPoqKFsRN5v7GAYKcCdaOdr1DKZ9B11835/hwZuFlwvl8vZ9ChpipBPJ2JBpml5zk2kaJX9P2rUIqfF4d1dNlAFIC3iIIvlfT5vVUOfR6S5PyziKj0xR5tQxBl+lJKF1F8eAKa/1opxY91yH4dzmYmMOwYY+iWUkV1gaMXW1ZElw4qLSX/TnYepPO2AFDmeX/n+z7yUmpyCO80R6m8M1UIO5+fU4e7KT3rcX8SuGuz5sEY6n+d4Gy/rlBMBlNwJsY9EBA63FixrIIfQtu+fgJK6RsQcQ8iCg3pYkzlIlznQr6Qa++twgOdj9Rz6FCzYP7j+iLWLQsdQFUXSpwzhohfRcRx4fcdZ2S1FP52wf18UFEeoEPMxGbxPA9PdHQ4nutmdbQI13VPgchGECROaZaInPmeYP7DiO4Fcz0XO3futLjvfgGllMHzR2F8ziZBNN8Fku4JUMWatQHP8946p4pJC1CRTf8+CtGrSs+oWyhnusi8XKmTKKVoR98/LdK28P0/EkL065iXeu3XWJYuZ6zA53gOqjTH5BYKd0gps3rPl0AQVQKYjLhWfoyIl4+rKTnOGkR8gHPuRaHxp8qwdK3x5PHjL+x5/vnfZ553pIhiwEa1DYiCTZYhIXAmmOe+jMx+5VzPxXB7ewN3nG9Escl010aVZk6AButRCJEVvv/OuZz7rmefTQrm/a0UPFPC6hsTY28scOGZXh+RQuLDyNim8a2ijgQK8QkhuAj2nr7/oqjyEYuOSc6/iBMohK7SOUytra0Gd5yvBZsgEEaVYG2iYJ0hvDyyG05jvi+SUj4QLMIQSWGKWp8OwMkYS3cdPPiGviMdm4XvH5ZSouM4IQ7cWNp6AG0fdHRlvncSPfu3cI4TXVI7dzZ6hdx/c86VX2KYmkupSjMcF5FSMmbbH5rLOR8cPLGcMe8+WQLFreQqHwv0NYroPpPCSNufB08XM8pms4s4974khRBSilHPM5ZlFCKOSLHfSaXWVjlylcDNDFyIkr8gpVABmGfgMx5rMwfN5nzfV4jyGCK+eXyhlFmA3P8iIrq6BTDVVtUB/JEQEqWUz+RyvYuHOjuvE773nO6SGa+/ThRuhfleQXL/c319fbVzyqBOHFjOXfdbwYbVwUirNKNuO1sUCn+Fc9h9tDDYfY3vOs/p+yraBiMKfBuFl5rOXjrN+CgpZRt64/dN833/CkR8JHh+fe9Fe1xFBSvnXAkhbPS8t1c5cZU0v2/h96SUjtQy0ybiNjvVh0gOI4qPI+KYEAO4e3etYN6nENEXY7Q8qKQ9jQek6jgOIkrl5tLfvv/+lsTg0aMXc99/ThQX+pgdTqNuyIARCCmV5Pz7OMfa2nBX10rhOg8GykG0Hfhctfs4GykIzkctfynl1zo6OhJzt+f8d0rBD0ddtGNlt+ktOUpKSm54oP+w7/tC9zqMtW9Gx1HLM2DLOrMiCkS8HwuF5adxyd9SSl4IrxO99lixxtIzK5TyG4gYr3LhKoXU0dGREML/UbBQJsLsKnT4zKKUX0fExafZiL8jOD/g+wwZC6wYMcqVN94z6NZP8Tl4Pp8a/gsAgHRHxzrpO48Hmyya5FCJuUf63iCieBERb5vLObGHT65C3/1hMB86w4hqz1Ua370rhAjbrnDGcoj4zeH24Ya5mNf0Sy81Mcf5hJSSocIx3XLRNRpYHvlCAX3f60Mh7j6+Z89fcMacICYWRYYfK31bXz/BeZqbrlMw7y/G6ymGiBRR/D4idkd5wUT6YYXJTVLu8QYHN1Q5cJVGLzLbfiVnfq/gTE00bhGtMSrVcvwIEcdtY4HZ7AbJ2E/0NG6ltNjOOO2s9QCpnowhBe/OdnfcBADgjHSvRub+JLpJojUclX5CbRVll2DsL+ay2V9hoGOZdJ2HRBFSfczswSqNn1EXWJml1fNNRGycE/d4X986ZN63ioUHElWF5J5oqreeIKAQUTC/h9v2b7ds2RJjnvfzgMFPJJYUrfuJWkbS855HZOOmde/bty+GiPcKwdN62vxEhZGWoCMEYx+oct4qjW29MO/DiMgnG0gPFprneYhSCinl08jHh6Lv2bmzBoX4pO/5w0IodF0PGRMopUIhJHoew/EeQbd2QkbteU927du3EAAAM10LkbEHOCsK2ErNBCsJI8/ztNRyV3LP+bo91LlizhSFvqNLpOf+t96CYjJ1KVWXXZA1KlMo5de756DFPSJSz869HVHu1xN7xrNi9H3l+z4y31fS93/NU6nfaIEW6uaz93LOuV5DeLrYb3DdoL4oFE6MDUnO/zXXO34NEObzSxDxm7rbPFrrNxHltXTcjxAxUeW6VRonyDq4HFH8fKqFhsFCL/nquz2vvJdJT09PTc+hnWU9e/LpoddJwX6BpSwj1/VRKSxZTGpMYRRtrKZKJ3Hufzq4dvbAgUV+Pv+fKEQ+2gCs0ibSay983y/1aGGIKJ/irvvauZqXTOeeBdxzvoIonTNdqX+2u+xKzNNFlJ/BOUhY6T+2ZylK+c+IWNCLxKMCKVovV5byX1K2hg4e3AQA0Hv8+Gt8z+0NrhNt1DfeWOjdXWXRtfGyNzLypjJLrr/zgnRHR1PZGhwYuAilfAxLxa6VGjeezr1/yvMhTjLbrrYkr9LpidnZGzljg7oveiLFebo/WgsejwjGPoFdXcliXGR4pZTsv5AV/s7LDYc1TO3PP9/gZUY+LjhrL2qQHKXEkmAaVbNQ5toINm3xnlKhlBkvl74rdDG0tsb8bPYfheCFICA8loshmjSgvwvnLI3IPpnJZBbOTZyvLcFd918R0R2r+n069V3nigCKvr/v+yPoeZ9oP8OuV2xpoejZb+GlzE89YzKIbVZad1FXnRBCSc7/x+nuXg0A0PXSsyt9z3vyVKE6H7MeqVJSQZBJi1L2Ss/7z6HOovXf0tJC/XT6WkT+FSnF846TCvtLOSP9N0nBd5WsKxXttjteAkO5W770mRAfrXLaKk18MzGvJeoaG6s2aawgbKC5IUpfMu++gY59yxCAMDvzZ4hiN6L4leTuVm+wOwxq5vv6NjLHuU8KkS9Wq6uy2qhT1xw7poSIyHx/f6azM0RgaN3SarBc7h4pRZceAA60RR0uqdJ7hXh4QkjG/F8ic26Zi3lpbW2NCcY+yjnP6u8RzZQ6X4VS2VwKoVDKXm7bvz0XngbJ/X9inHt6TDSa2RYt3g6+c103qJETkvPvpF96KbRW/Hz208UQ1Ngxo2iH3CDOVPyco+86Dzm51GuCa3onTlwuff8rKOURRMwjys8h7rQAALiXe5vgxRq/yZC+p/S6JsnEY327d9dWuWyVJpHgMLQChXiu3Ac/sayuaGaQ53kKpfSk7zziDQ1dgoim9O1/lFIOI+IwSvG88LwP9ba/uBgAoK2lzfTS6bcz199fqWq8EsPV3RGB5SAd579aW8prTHh25E7huXt1N0e0Kr7SdYP2ykFwXAjej0J8MlOKV53xWJ8Q75CCnwgYm+M4ZYLzfMy+CyzfYikAIiIe5oXCnWd03wAQN5/eLKV4NqogjBe3DObOdd1TgoqxPCLeOzAwUBcKDtt+qxBiKGoZRdesrqjoyprg7Biz7b/c/cgzSwAATpw4sdzLpj6EQjzHGXMk5xnJ+ffz+fzSlpYWyjzvr6SUPWMpgqcTSFGQZkQccvPu66sctkqTJu55vy2EyAfMbaKad3SzhWnXUvoo5R6/r2sjAAC3859GxBFEzEgpUyjFI24h84bg/see27OUOYW/lYId1oXSWDVS0ep2wTnzC4VR6OTuiRPrJWPbEJFxzqWM1ERV2liBr9627ZK2Wapb8p3tyPmcbDDMjtwsff/XXNOGfd9H27bPW3ed7/uBQH7udFA3M01OKrUWJf+C1HDcxoP1qeRV4JwjK1p3x9Fx3lUWa+3ruwKlPKIrUWMJJF3ZKm3eDPe8bw20t19YuhwppFK/IYV4XEphCykdz3X7WS739wAAz3/nOw2+bf+rEMKdDnSV7tmQUkrJ+dYqZ63SlKitrc2UzLtPzwqarOatJxL4noeCcyEFP2Rns29t3bLFKKTTvyelOC6lZIhYQCk6pORfdvtPudvyfX0b3UL+R4IzN7BWKoGm6gV3jDEspei1I+Klo5h5JrMQmfd3vu8Ne54/qvh0LGHn+34oYINaikI+n0OUXy4MDCw703PkpFJrEPF/i8kgLvJx6lDO5ZhRGePn/Hto26vO1Bzs27cvJnznHULw3cGaD/aLnm5eCXhWd0OHmaJSPskymbLU6/bt2+PS8+7XE1oqJeeUKVfBZ0Lszfb3v7urtTUJANB5cNcKbuc/i0L0Silt3/M5Z4yxbPZjAAAnD+25ys1nHxRCCM/zlH6/qVhIGszYrwuDg8urnLVKU6bsyaMXS852TgXAURcOtm1radecoZTD2eGB9wMAMMe5RUrxJEqZRcR+ROxCyfcKZv8lljJ9WlpaTCeTeqfnubui6ON6zMp13bJMPyEECt97EseoyOeFwh1SiP0BFFKld4y2swi0Tz1BgjOGgrPdvlN435n2j+POnRYifqGQz6U911XnoyAqscBhFOJv951BKCDu5m+Xvv/jaLsTPa26ElpI1JovCaas5PxfMKLY7Lxvp8V9/14pJddT/ytdO3ST+z5y3x/w7fxnOnftCkoWqJ/Nvh99fwciZpjvFxzb9hljvW4m80EAgOxA983cdQ7q7m+9n9hk679C97mUWe55b6py1CrNQIKD+ycohVupGnsijCPaoyhcsFwMuNmRe3fe9wGrs3PPAuZ5X0NEj3PuSMQcStGFUvyEe4U7sQUoAEC6r289d+3Pc8YKiIie76OQApngKJSsWPwnhEDB2MfHer/8yMhGlOKhAGxVf+ZKuGK6+yJaByWldIXwH/QKI29qaWmhZ9TFaufuQikOVarBOVuhhqJzoffrKotpSrEXeXmJwWxSvq9vo+T8CyhlXzDOUUFZSXCOakgXgovKPuH7v1cxQSI1+BsoZSaKvRit6wmTJ4TIMtd9KHvyZBg/69u//wruOP+GiDkpRJYx3ykOm+hw8vnfBQAY6ep6g+TsUBE+bOIo4mOBv576XCEifg8Ra6rctErTF0jYkRBCPCiEQL8Uq5iKtaRbMbZtI2NMMt9jUrr/ExTkMc/7kJQy4/u+Yox5iDiMiD0o+VdZduTm4JnSfX2vFcz9qcd8z+dMOX7RXRVojxWyzUYQxd1jveNwe3sDuu69QohhxliZj368uo5KmYWMMXRs20Xk30BmXwdnEEE8O3jyYuk7/ymFTAshywBkz6ZGf9FEhcDiDSxuIQQyztFxHR8Rf4AjI6vPxPh6udyl3HU/Jzjr1pUS3S03lvtKzzzTM1eZ627HQqFinyE/lboapdgT7bisF6R6nldyI3NEKffkBgf/oOfhh2sAAAYGBpaxQuETUohjQgjJGMNCoaA4Y0z47o9TAwNXAwBkhobehVL2+74v9SSmydZ7Rd3bxWcWO9x0el2Vk1Zpxsj38xt93+0SEQy5qbhZAqFUjHs4SgjhCSF+Mdzbe1lRAOJ7pZSDQgghpcwzznOI6CKKHsn9zwyfbF8FANB2//0J3y2833cLJ7g8FcStFA/yPA8584+gm7lwfCvDfjsKsUt3OZyuF03UtaczG891UijlF/xU6sozJZhaoIVyz3uL5PwFnWHORpuCM2EhRRsvhsWgnPeg778fxwH0nSly0+n1grG/k1J2BmMaDdr///beO0yuq7wff8+5d8o2rVa9S7Zs2ZbkhmUMso1tmsEYU2UgX0IJNXQSIBDKYkqSXxISasAh4FBMYE01oGBMWHCR28qS5VVbabXa3man33LKe97fHzN3dHc8K+2uVrJs38/z7CNpNXPLOe95ezmeQAp3wA6sKa11mhD/P+rurtnGKNPTMx8R/1dKSa7rTu5MP7kAnRAxJ4rFr6UHB9cAlGvvstnXodZ/ICKBWhfC7j7p+98f6upaDAA8Ozr6XtR6otzde8auuRO4U30txDsiDhphjq0kYlr6nzpR/cNMmEyoTkEjklJSPjref+g6AADlOy/XSu4hIimVzCulfF/4aUTME8kO8p3XEJXSYUdHe9e7xdxXpRT5QKuuLpqtMGStf0lEdcd913R6DaH6plLKDffWO17hX7Vm+IQANuJR9Nyv+Pn8xtO1Z+O9vSsQ8YtKylTVqO6nlIUUrmcpCwBBqH5EhcJFp3gJmeM4l6tC7ouo1JGwlVNteR6vdU64BqjC7FHfpbzCC45z3jgJ73NCCFOrk/ex/o1aSN/9fXp4+MZtABYAgD82doN23V8R0TgRke95plAskut5pJXKa63/vqOjI5bdc29Ldnj4y1rKrJISA8/AiWoOpyuMylL315R6cprYRniaozjaswy1aA+ntJ5M8aIMuf+klAbRkFayW+RG3ggAMNLXd6FW8lEiKvhS5D3hk+t7uugUtdbaQdQ/9zLD1wYB27GjR2/0CvnflgtjK0kKQQ1R+ZBprf1PT4cZEanXKuk/rrXG6symqboC1Cp6DPcX00oNEqp/KY72X3y69s3LjF+HqO/CoPvtU2TMeLXVWaI7fVBL769PceICd3O556ISX1VSZqufIxwzrOWWruWmDtF+gRD/3U0f64IwhaX+SilEOig1CCcWeOXEFe37jxfGxj7Qceet9QAA2d7e9apY/DetMa2kksL3dZDk4/s+oZQplcm8GgAgPTS0Vnvuzwm153meCQu8kxFGYbcwIh6Vrvu8iHNGOGWQ+fQ1JStl9qMPwtp6uF5JayQhfYVKjDvpob8GAEgNDW2U0rsdCYu+8D0hJbm+RwWnaMr9yQ4p3/3P7FDf5QAAD/385wuzqbHPSCGGwl2QA1de+bDllOddPy1mns2ejYhfJsTR8IGrxdBrxZNqpeiWFGQ1SCh/KJ3ss4n66k65hZvtbdHSeycRdaHWypjJc5bOpFY/1e2hykzSR6X+28/nLzhVa5Tq6prnpNM3oZK3K6VGiYhMjQGJtXrOVSeNhJMYjr2Hvkd53vXU1mYdN07l++cT0T5E1OFiWcdxyPc8UlIOFtPpz6SP7F0LANCza9d87RY/pqV8nIgcrTUG35FCoNZIvlO8rzAy8iIAgLEjR67RQjxCRFpKiSY0Ay04MzOliXCheVnhROnk3xNxzAinlrEBMVLiC1prHR4YNhfB8mPFgdIQKk/kRj/X3XF3c1tba1wp5wtaqzGNKusrgQWnSL4UJKRUqGWWSO6Xxfzfp7oeXAUAkO7uvkhJ/4eBtRJomCXhYAgRDxG5a6b73srzriMtf1++htE1GNVUzL1WplXIYhJSuL8TnvcOGh8/5R3FKT+0mJT6vPDdnlAsY1IG2IkGvZ0sJrV4CnUUCCyAyv+XngURsUMXCq/vuPXW2KlYk1x//7nSyb9HC//+JzznCXq1VTcYrdm4F7EPlfpceopY0aT9GR5uIMKfB2sTWg+DiJ5XKPxmvLv78sCS8x3nJu15dwrfV0pKEaxdKWYqNSE6Ssr/GTxwYFHJWh57h+c4XeUao2NziebItVrhBaUmrFF7oAinQSgVx5ZrJR6qlQZ9MggPoisRtXY9t/DT3t49ZwMASFn8qNZqFIkKvhBGakVF1yHX90gpkSXSKdTqfmd06LV9O3bUAQDTnvM+KfwBXW5mqZQKBrUZQvWT8fH9TdN97/zg4CIt5d+g1vu0OqZZhn38J3J31GobUxEKWu9Bz/nH4ujoJTtKz3/q9jCTuZSE969a68FJXQJOQ9uh6qy06ga5QbwFtR7TUn6G3OkrDtNFpqdnvjc+8gIU4huo1H4qTUidpDTUqh+aSiAFgjVs4WlEQUQ/lo5z+XSfS0v/44ioAgUqSGZQvv9wPpN6W3dHR3OgcKHjfJcQx7VS0vM8HT5DQgithMyh530pk8nMbwXg0nU/RVrntNYKEU34mU8WQaPY8hyxMfK8F0ScMsJpFErplyFiARHDvcPmzH0T/rtWhQddtzR4z8mnXouo9ymlhJCSfClIGyShJHm+R0IIg6gGpef+Kjt45MUAAB0d7YvSI0Of0UoNBBl3ruua0mHUM3YruOmhtYT4LSn8obAmG7gHZxKjCZhfuB2SUiqnhbhLes570yP9F936znfGTtU++uPj55FS/66kGAzSfcNB7an25GQRro+qCPNg7o+UBVLq+2JiYvNcvmvrNdfYopi+WEv/o1qph4goV63l1wzMH2fvwvVQVckAjwnX/YvOzs5px7pUMXcDIo4GyQUBLeRSqX/qaG9fBAAw8Pjjq/18/u+k53Uhoh+416qy+BC1LmRHR98PANB9993NynX/TUnpKaXD48NPSTYkKvV5OI2lDhEiAAAAKvXN6oN5Mgi3Wqm4QIwhpaVHJPc6+fxrAQDy+fyViLgfDZInfPKlIE/4JFXpIBeLRYOEApXf7+cyX+vdtWsTAMDE6MDW/MT43VIILMWTNBFRL5H73Nm8vyrmbkApfi2EwHB9yFQp1rWYXHXdVLWFopU8LKX8qfByf5Xt7T2bTlGxrcznr0LP/TIhDhyvPc1cM69wzYuS0kPp36Z8/+XU0TEnQphaW/lYf/+52nHehVrfoZXsq6xtqLPCTGvqahVPl62/FCJ+jjzv7Bk9p5/bQFo9FO4b6ebzdxcymWsBgP2urW1BbmjozcrzdiKiVFI64blKgcuznPjR7aZzbwIAGDxw4HxRLPxMKSVlqDlwcJ+5OLfhmWSI+hEaHl4ScccIpx1+bmwDoX78ePUXsxFKk0aOI5JCJF8Kg4gpr5h/GwBAMTN6CWrv51qrglDCFF2HXM+tJC4Ui8WyG0WhFO6h7Ojg+3a1/2J+6zXXJJ308Hs9p9Bb0ooVoVY7HMeZVfyGhocbtBCv11o9hHhMoFQXD09V9R5OJQ4PBgz+Hfj4lVJaKzWo3cIv/WLxY47jPJsKI0vnek/He3tXaN//CBHdq5TyAqYVnlQ7V67ZUFuZCVLqdlUoPJ+IrJN9h5729qQQ4lI/l/sASe+3Wqt+XdY+wi1xjtd5ZDqTTye100F0CdV/STc3Y+UmlxtYSIg/Ra38cobo3mIq9bb2225LAgAf6+9/qSjk/oSILpbjQ2HLKKjRQkRC4f85Nzq6tRQvGn+Bcp3diFqE97BW/7y5cMMSUdp3nFdEnDHCkwbtee/QWvvTsQZm2iqmok0jkkZN5ULZjHLSXxo+vHvJ9u1fSXiF3D8o5aeIiLxyxXpw+IJ0b0Qk33O18pw/9+zd9UoAgO7HOi6UrvNbKUTZVyY/czLr4PT1rSQpPy2EOKKVwnCiQJgB1CqgrB6sVyubr9pyQtQpVOJ+Qvw34Rbf1H/48Lltc5gKXTx6dLmW8r3o+z/QWqdq9U6rtgKnyjqs7hYfGqNdIKl+oIrFG082YaGvs3NBfqjvGq31x7WQv0TUo5PiOaEYVdhNWL3O1dmjtd5h8j6gJMLfaCHeMLx7dtNoieR7iUih1ke8QuGfux57bBUAwOMPPnixW8jfppUcMyVlxRwbf3LMqi4Wi2TQkPS8n+bGx88DAMilx25E1H1CCKO1NoELsHr/ZlvcXmu/EfE/xsfHmyKuGOFJw2DHnfXoO7cHxB4EN+eyTU2VS9AQoae9/K+zo73rAQC8/MS7CeV+LMcgglYq4WarjuOQ7/skhXDcdPpnffsfu7D1//2/eSNHu96olddJpA+OzkG3bi+TOUv7bqvWqjfMCMONW8OM8URtlqrTx2tptVopX0k5gIj3o/D+STnOK0mIzdnePS0n+z5d27cn/FTqAp3LvAW1vlsrNRFYNkF9TLhotVZ6f/WAR62xSFL+RObzV8/WNUf5/GJRLF6ipfceImpDxE4l/MFaludUjU2n6rQR7FuwZ0HWWlUj1yIh/l45zmtTJ1H4SdTKURS/SVLcOT4+eD4AwNi+fcsLo6Ofk75/NGw9B7QdWNGh+jrl5wrfKifygJvJ/C0RDgaKWdilNldx3rDLtbxeneSkVkYcMcKTDpnLPUdLORoWRnNddFmryJC03umOjl5ZioGkr/Jd53Hf80yhUKAgMBxolMHh1YikpETfKwwOHTn8mdv/tXXRkf0Pn5fPjn5pYGD/eXO1JiTlcwnxNqVUpjoWU2No2Qmz8aYqwA13mK5KlMiRFncrIb6qtf4ISXk1jY+v6Nq+fdZjvPt27KhTRe965XnfI9TjYXdNLeEa7opuiAiVyqLv/04L/ZaZxMK6tm9POKnUKvIKL9Ja/w0K9VVU4gEicqstmqrCzJOy0MPPHxKwiIjtpPU7hoeHTzqtmYhY12MPrmrbts3a/pWvzJsYHv6YFt6+0qMcK1kIniWwloUUgQsuLV33Ix233horHD68ROSz/x7MMKpOHJmr2F+NwnhJQvy/iBNGOCNA1G6jEv8W9s2fTPuRExXUlq9tUCP5njukM2N/BVDKGNPCvSuIvQTWUbhjQjnluzyd09VesfDwkc497/rVt7895/EYam+3RaFwoXbdv0PEHtRahmtvjpcufyKBNJW2Gm66WYV+QtyDiPehX/wPmU2/rzgxcUNmbOxZ5DiriGgBjY42tgKcUFDsvuuuBnd09CqZT38ctXgQEad02ZbTlwX67u+d8ZGbsnueaLURAKPBwfpcLrcwOzp6Tn509EoxMfZ68gt/S4i/QMQOJeV+rdV4dVZcEGMLu99OptdisHbVHTYIsai1vkcL8Xqi7JxOCW4F4MOHDl1XmEj9UgqhTPndHMeZRCfBexUKhVIszPO63Gz2DQAAY90DG1Dr3xKRr7U2geCopNDPkVAKu5wra6/Uf/X1nfri7mcCotTEOUI227egsWHJrxiPXVXW/IAxBpzzkxR2BERUuQ4RAQAAIgJjrHQPMI6Wxa/c909fbr3snW+YX7d43T8CsL8gYJV294gI8XgcjDHAOQciAmMMMMbAIGoU4h4y5mv//MpX/uaWP/9Zz7lwyo6cjcl5b2R2/GVK60ssy4oDAFhW7Rg+Y2za62OMAcuyABEnrZlt25X1qt4HIgKtNVqW5XHOCwAwBsYMgta9yFi/xXkRAIpg0SgUU32Qd/O5zGgxv2/A6967V113yy0aAOD7//IvDa94y1v+vXHBgrfxqpsopSAWi4FfyHce3Hn/X3t5dWjVqlVLW5YtW96wdOli1HqlMSbJABZyyzqHx+0lAHwpACw0xtQZY8C27VKsUuvKO2itJ61bQGvBe4bfGRGnXONaaxlefyICRqbLEOw1Qtxm79//O7Zli5pLuuju6LhwzcaNb2ex2Fss256nta7c3xgDsVgMEDH8/qSVAgvgfj+T+VjzqlUPpPuGrmleufTrROZcYygRnIvgZyoaONkzyRgDYqxLF4vbEk1NeyIuGAmkMwq+k7vJTjT81BgTi8ViFcYxXeZ6ogMQHNTgkGmtKwyLCPMGsa1vT+dHMjt3upe8+Q1/r8n+aCyeaAiYYzwenyTIlFJg2zZIKcG2Y8A5uGTw58rPfat+3tL7T8UaOY6zMm5ZV9i2/TZNdLVt25OCwIGQrCWYwmtQvT4BAwv+DIR48H/B76uFXvB7zvkTrmuMIQ6QAjI5Q+QCMBeIfAIgACDGeYEzNiqlPN+Ox69m5QsE1wn2yOIsh0r3AgNijCdtzlvA5gsAuF1rjYLnD54r/GyB0A0Lm2r6CP4v/O+ZKD2ICBZjuwDVD4HY72Fo6DA76yx/Lumgr7NzwZJ1a95nxRKvs+PxjWUriAXPEKbz4NnQGLAtC4zSvxzvOfI3y88/vyc/NPra+kUtXyLOVwMRC74TVuCq6WCuBBIRAWj9ITuZ/ErE/SKccejq6kqgkrdqrc3xJkyeytiSFv7vnFT/FQAAbnr0L4XvpcqFsJM6GVe7d8JZbFKKPKL4hu/nNpwyN2cXJeT4+BZU6luo9e7SeI3JSRDhtjrViRDVDT5PRbPUWm4eM4trTIpvTdH7b6qf2dBDdSyoOpW+4t4rF4hWXE9aDaDWd2kt359KdZ2SDtXt7a22yudfi1rfX71GU02SDZ5VSekq3//v7ru7m3va25Mil7tFSzl+Mn0lZ1vUXM70fICyc+u+jBBhTpHL5TYoKQ+G40mnujlnmMmUpJLc7+dHXgkA4IwOvcZ3nW4iItd1SwWHrjspMyzMBAJBUC5K7dLS/5ts9uSz1Y5rWebGNmjhvk5J/3tENB4WNOGU8XDxbI0BhKcctTLWqnvznUi4TZX1djLpx9VdL8Lp2+F2SOE+ecEze56nfdc9gkJ8nqRzRU97e/JU7XMxM3qJUvLHqLVXXXNXq1t8oEAREQnfz7jj4x/d/v6vJNrb2hpRiX9VWqNUypxOYXRsQi9mlO/cFHG8CGc8RCH7F1JKM1dFdzMRSEIIQmNIa5UOug0Xhns3Ecr/9YWvfd8nIUQlLbwWc9Vah9PXBaJ+0PdzNxJ1xE7lunV2tsXzQ6kLSHj/iFo/pKQcCWeP+b6YZNkdzwqdyxTf6SRXnAldwmtlH1ZnqZWZqotKHUYl/5u84vVUKJzSzgKF4cNLpPQ/JoQ/GjD0gL6O1x+v0srJF735gaF3AwDkewbP1553B6LWwZDLU7H+Uz2bUoq0UgZRfZuIopBHhDMfo6OjjVqK/61V9HmqEWjDwvcJtZboFT6X2r59XmFkZClJ7wdaqYqlFHbdVRd7hkdmKykJUecJ1a3kpFadjjUcvuuuBioUrtVSfkQWiz/XpTojUe2OqnarzbbgcaYusem6CU/WjTgTawox5K4Lfaac6WdI6/3o+1/VQrye8vkLWk9RG6YA27dvT2jhvUML/4GgWWpYeapW2KrdjCU3ot6Z6R8uD61UL1Wed0BKIaSU+nRN/61ed9R6rxPVHEV4KoGc3HMIdd9Urom5ZIzh34Xrj0qWkEvoFX+YHhpa297aaju59Ae1UsXwfKRw3VSYWYSZSIXpaX2AtH5XJpOZf9rWcseOOn8st0GMj78RpfgFat2tpCzW6qA9VZfqUzWMb6573M30p7pWKFQsrAhxgIgeIKW+4KbTz6OJidUnmkU0J/vV2sq9bOqFqOXPELUKuw9rKUHVtIeIJIUg1Pq+7MjI2QAAXj7/LkQ9XKuTx6naj2pBWV5rSVq/JeJwEZ5ykL7/YUTEcIHeXB2Yqa4T7goQdmch4kPpkZELAQDcQuH1RJTDUO1OmJnXauMTbgVUvtPvlee96FRr2dVo29Zmpbq6VpFwb0bEf1CedztptVtrbcLPPVVrnPB4j+O1/JnJXs2GKR7vftVxoCdo6MHvnrD3aoi03o5KfVNL+X5RKFzYceed9adzf3zyL0Cl/oWI8tVWe9jVWqsNT6VgWpY6L/Q/9tiq9tbbkiJXuIUQ1UzGm8x13DDUeui/Kao5ivBURLa3twVR/yloqDmbzsono2WH3W+lTCrscNPp5wEAeNmJ67XvHwniRWGhVGtiaTVDLzOQLKL6TyJ/w5O1xj233Zb0hofP8orFl/iZzIcR8Zda616t1ATWiHZXZ3FVt/6p7t12vO9WxzyOZ5XVsgKqLZ1qgXO89kqodRa17ieiB9DxPu/n868WxeKzahXeng7kcgMLSfofRdRHgmTE6qnItWi/OkFFCqGcdPaf7/qXf2novvvuZj+T+6bwfT3XHdenk0kX9haUPQb9fj6/MeJsEZ6y8IrFFxPiWEDkUzG7UymYjnU6ViiFPygK6f8HUB65IMXeYKZTkGFXy5VSw3VR+r1BQtQjWstWcpwn3a/e3t5u93V2LigODj6LPO+9hPgNLeUvte8/ikoNaa0xzCyDfQniZWEXZS3hXp0uX8tdFnZP1cpkrBZEiEiGTDCU74lWr5QDJNVeLcQflFJfJ60/oXK5l43t27e87xQPMjzhere22lqIN6DWu8INWMPrONXI+yqFyRDihDeRfXd7a2syOz5+mXacX6tyFl2YLk9nRmVor4WWXjSS/BQjyhI51f70jo4YXHrxFxDgwwx4bK46OMwExhiQUkIymQTf9yAei2fRzf7zF1/+mn/5xO23r8fGxu/WzZu3tVLIaVmTni9cXFghnHJBqdYIlsXAlN6rg6H+phVPfo8xhmfKHuxoa6vbeMUVy2PNDYusWN0aMma5DXyVnYidbzjfQETNjPMkGRMnAJszxgHABsbYqdsnKhe/kmGMSSBSiEYBA8firBeUvh+NOUqMZeJER8HR6dxY/8T8zZvTZ8q6FjMDlyQaFn7ItpI3A4c6KWWlUDco6A0XKdeiS2MMcMbB4mxEeN7bko2N27PDqWc3Lpr/NWZbzwJjbIDJHSjmorh1Wi53KcG27eA9fsM5fyNjLBdxtUggPeVdd80rV/waLPvK032oAoESFiYlZoCGg/luKp37sH9oYN7SSzf8o51IvoEIYuG2K5OIpcYzB4eWMRa0eKF4PP4z7uX/gTW27DqjlYXOznhu1aoGlcvVGcnqOaPmeH1sady2V8QSiRarcV4jcGgAgCZjTB0YE4eSsOIAECOAGBiwAAwzRJwzRoYAOOMawBDjHKnUbkExxiQAaM45GmMQAAocMatcd1x5ql8pPQqJugmunVzTCnQYW+OdsVa/552TtPk7NLC3MsYXBR0qgu4SQfeQoHNGtTJTfQb8QvGPxbH0R5ecu25XMZV6c6yx8QuWZS0CxhKBghRuf3Q6zo5SqnIGLMZGwfdfyRoaHoy4WSSQnhYQhcLN8cbG7xljknPVwmQ2Aimw0BCx1JIG4DfO6OG3du38s7v52td90ErW/Z0VizebUIuhauYSvmZ1r7QKswHqBzK3i3zxP+oXLux/up2bbQD8he98J1+d2MTrnjWPNUnJZUsLCcchL58nOHwYiiMj+uY77sCny0t3trXFz3/1y/+SQeyj3LLO01pXaCnokxgWGLUs6wp9lGgPhOv/YPTA0Y9/97ILRj6aSn0q1tj4UWNMQzyRYEEvwOrWTqfj7CDisfsS3WLFYp+NuFiEpw26tm9PKN+9lQhFtU+8OlB+ugorg9iH7xYfcUb6nwMAkBsderP0/dEgEaM6pTo8IK1Wp4BwXKSckXdEe8570unu5ogKnqK029WV8IqpF2vh363Kk2eruz7UqgsLDwcMinPDoziUJ760/SvbE0c79i2Xnv9j4fumuqbsdJ2FcHwwoPMyUben+vqimqMITz/kBgY2IOrD4Vk5p2JMxXQPYZBdh4ikhd+TT/W/FgAgPTBwo+86j4azA6uD1LVGPNSapCqlJEJ0COWvVTH3ssgqf2qhMDG8CYX/ddRqolpJmSrzLSycwl0jKt8VckSkMm8FAOjpOHC+7/p/CI8lOd2dL8IlAIHQLGcyZlTRf2lEBRGetpCe877SyHM9qenlk9F+JpxeXMrwUkNuPvvJtm3brOH9+9ehlr8Op+YGAiY8n6YWwszKdd1jjV+VShHij6R0Lo8o4QwXRCMjS7Xv/q1Sqr+aBk407beW9R/qvLCv2Df0EgCAfN/gK6XrdgR9Fo933dPlMaiqOfp6RAkRntagbLaFUP9fcPiCP5+Mgxh2sVUEidbk5bNf3tX+i/mpVGqedNz/0lr54VTv6Y5nDzf0DKdUK+kPkJafpsLI0ogizix0dHTEhOvejFo9UmLUk8sVKo13j9OnMVCuwr0GDSJJ173LCzovZFJvk647Fihlwc+TdQ7CdWklGpW73HR6TUQREZ72UIXCCwlxtHoS5uk+hL7vl/relZmB4zjl50AX/cJdxYGBSwGAZUZG3oFSjgb1SmHXTS2XTfXo6HAbopIWioSoNaJ6TBSyb+jqmv1Y8QhzBiaz2S3o+z9ExHwgdKpHmodrsI7X6DegKyIi6Xm+l87+dGjnzrUEwNx8/tNENFJpE1Rud3W6x0iEnzsQhmUBmhOu+7qIJCI8Y4BKfS449Keri0Mt11o1wwkXeaLWh/JjY1cDAIz19r5OS3E0PCo8HCOYatxCWJuuxcykFAKVd7vMp6+JqOLJgT8+fr7yvH/XWuWrGXV472oVt041iiPYYyVlLjc09MUHf7B93q729vnScf5Lay2wPAK8unj2yXLVhYSRRqV+RB2ntrN9hAhnFPKDBxahlr8JDnMQm3myfOjVQqrimpHewexgzxsAAHKjA1uJsCssvAKm4nneCec/1WojU2IChrQSI0r4XyNyooym04SBffsWinz+7UqKgydywx0v5hIeohhY0Vpr0kql3PGJjwKAlers2iiLxV+6rothujkToLWmYrEY0O4oCXFRRB0RnnGQbu65hLgv7Ap5MrTEqWJLlT5jSrnF1Ngn229rTQ73HtrkFQp/QkQTMJXqBq0zEUiB69CUNWatVa/2vLdnenrmRxRyajDYcWe9dgt/QVo86LmuCU9nnY3yEt7LSoYaYk9uPH0TAECuv/8K7Xm7A1dveM/PFIFUFo4Z7XnvjigkwjMWysm/RinpyCdhAuo0DugxF4xWLkr3Oz27ds3vbG9f5uTzPyYicso98MIxqZk2sQy7eWQp+cGg1r9X2dQLIUoTn1PkhvuvIKV+InxfhPv4zWa6cbj7drhJrV90H3ay2csAADKDg69CrffrsrCq1CKdpp6O07H0Ks2Chfh1Z3t7Y0QlEZ6xIACm/eLfa63dUzm3ZyZMprpBaOhHo9a/7u/qWtX2pS/VebncF4TvFYmoMoF2pkwm3KA00K6D4lspRE4J7yv+wJHzIko5OWSGe9ah8P6RUI8GjNj3/Ulut5laSNXD9rSSrp8v3j60c+/a1m3b4m4q/QmtVIGISIWKqms1pH0yBFHIskPU+qhIFy6MKCXCMx7j++9r0n7x7xDRqS4wfbKKBKuD2EKI8ggLIq3Ug6M9By8BADbW3f12zylOhLPrZquhBswxrEkTEaEUB/xC7kPp7o6o28MM0drayt1C9g1a+ruq51uFYz+zsVjC4zKISDsTE5/raLu7eWDfvoXCLX5TCuGEhV24SPbJtJCe4B5HPEC+/4qIWiJECCyltjZLu9k3oJadYVdWYHlUu7ZOtaCqVX0fHvqnveLjXmr4rwCAp3oOv1q6bjkwrkw4QSP8M5X1V6vjQ1hYle6vlZJyTzGTektPFF+ahiACnhnufz5qcYdW2gnP+DleUevxlJRq4VWJIQox4IyOvv/WW2+NjXR3L0Up71RVQm8m95uNpXO8/6u2/o7RFI4T0bdzA+ORBR4hQi2IwsiFyvN+gmgqFklQ03GiKvnToVlOHmmOWb9Y/BQA8EzPwUuE67SHixyDdPZqpjbTHmNVDBG1FP+nvMx1EbXUxmjX4+uV53wJtcyGraKTGXIXKBkBTQZ1Q8r3eyZ6em4AABg5cOAiLeUftdY6XK92Kltj1Xqf6pqpsHJToUel7vEKhRdBFKOMEOEE1tLwcIP2in8lfX+3CgWAq90fp9vnXh3zKR94KR3n2+P33de0Z8+eFlXIf8f3XR3WyANhOtMYWXWhZZCZVYpbqBEU7ldGeg+eHVFMCd3d3c3Syf81atVpQtbAdKzUEyWehDuLlOJ9glDK32V7e7cAAIjx9F9oKQ8Hwiu877NJmDjZRqnh2GcgRMt1b4dJyg8Xe3qWRRQTIcIMkD9wYBH5xY9KKXrDHQ+qJ5GezoNePbq7EvcpZH/t9fWd09baGi+ODb5dS3kwXIFfndo+nWevVbMUNIWtaMJKHpCO8+H84OCiZzCpMCeTeZVW4h4icqrbQs1GGahVc3Ss56EW6Lrf6t2zp6W99bakcpwvailT1XVsx+vqcKqz5gLlpWKdoR4lxK9F7YAiRDhJOKnUs5Xvf18pVQw0z+q2/6fjoIfb84d/Spqo1Ki83V4h9SIAgFwqdYX2nHu11qiUnHY86URuo+Ddfd8Px9WMVuJePzf20ra2bdYziTZSPT0XKCH+Qwo/G7jIwjG82SSZVAuvsPsVtc7IdPYTHW1tzb337VzhF4tfJyItQxZUOM4Ujn2eLhoN18MppfLKc37kZTLPp9ZWHnGTCBHmAO3t7baXGX++luJ/fc/1wym3tVq5nCoLqdpaChfHlkdNZHQx9+Zb33lZrPuBPyz1i/nPoFapWgHyWn38whbYVJl/gVCqTlPXWhWU63zbzw087YPUQ12PLpa++wml1EiI+U6yJqfqNxemkeONEAl/riyMev10/hUAAH07dqwUheIvwy66SSNHQtbS6UrhrmpXpbVS9yrff1XbtmeWkhIhwmnD/v33NelC9vWEeHeQJh52y4QZQ5hxn0o3XvWgNq1VFt30v2d6ds0HAFCFzAtUsfgj1KoPtVYYet5aQ96qY0fVAqla8Ibft+SdkfsI8Zbhw4eXPN32v2v79oSTSb1WitIMoerBclP1FaweolftBg3iPWF6KbvnHCLqR8/7/4QQFwIAFDKZFwjf30FzkCwxU+uneu/DHegDQ5oQ92jPe09+aGhxxDEiRDgNSHd3NwvP+ytC3BfOggoXmc5kVMQcFBdOZo5KKdT6f7O9vesBAHa0tdWNdXdvcEYGbkLhf1UL8QihzpqQO666kr/aGpvKEgw3xwyyuxCRPLf4sHBzb+ppb08+HfbcTY89TzrF27XWXvDe1enYtdL1g3XVWlf6zCmlyNSwYnRJYRhCrXcg4s8pW9g2vr9UmLwNwHInJt5ARD2mRlzxdCYshDuFh+h7kIT4AhWLUcJChAhPBgrDw5tQ+d9UUo4FGm+l7X94Hs1p0GDDRbTHpm6qR5zs+GXVz5167LFVyndeIX3/08r3fkhEh8PB8FqB8Vouw7B2HPwZxJrKIzUMKnm7dN2rnqp7PNF7aBN6zj9rJQeJiGQoqSWcwVg9Rjxg2gFNlARXuLOCymmtpfTcTpLiTlLin0jrt1E+f834ffc1hZ8hu2dPiyoU/pkQc+FantOZrBDe5yor2kGlvu84zhURR4gQ4UlG27ZtVnFs4FL03a+i1iNhqyE86fNUCqUwUwzcKK7rlqbGOsUeEoVtUz0/dbbFvUzmrHw6fZXIZN5BWv5CK7VfKZWeqotEtasonF0VrplRSpFGTVLKEaX8b+RTQxufMu65B7fPc7Lp92slu8JutGBkSbXLtLo0oGI1TU7hzkspuxDxdyKbfYM7MfFccpwVNDhYP9VzjPf2rkCtfx64gAuFQkXpOdXKTa3xFqEJxDki/I3M568hIjviBBEinGGQ6dGrUMo2KWUhrMWebOrvTFx2gUAK3HC+75OSokBa/u1034N2724gz3shIt6ihfgZod6ltfarBVM1Q67usRbUL0kpSy4qJY9K3/3UGd5NnPu59I3ad++Swp8kiGrNsDpeSj0iCkK1B7X8FRF+gUi9ZiYp8vlU6gJCvD9wpQZZnmFrtTp2eaoEUkgxyZOSPyYn/+rBjo766NRHiHAGY/fu3Q3SdbdKN/9xrfVuRJ09XmPMWplV1cyvOkYxVXZfLY02NDFWaC0/NTw83DCT9xm8s6OeHGeVdN3nubncm1DK/9JKHUatx7TWqlYdSrhdTNhiCCwn1LLdz03c0H7bbWdUfGno8P7LpOf8QKvSsLxql2U4HlSxfCdnGxYRcRARf0fS/4jnFV5AjrOKZrjmAADexOj1WqkD4RjliUalTCVIasUAp0pcmeLaGrUeJMTvkutuHd+/vyk66U8/RG0znubIHxhcVLe66Xk8XrcViM7nDNYisKWWbS8GACAiUEpBLBYDIgIiAs45GGOA81LZBiIeU905B845EFGJgFiJhIJ/T7JyytcLPqe1BsZIWdzezi3xHsYahmb7Xnv27GlZv3jxuYnFC5/HDJzHgc4Cbl2AQCs4t8AQAWcMlFLAOAeL8/L9GRhjIJFIAAAII8QdRcf5ZvPChTuezH1KHTy4snH1yjfF4ol3c8teAwAghADbtsEYU1n7YF8YA+TcsnzPc2K2NcqA7QLL6uVaP5IeH79/Yo87tuGGDWI2z9La2so//cmPv5tx+9PcspcZYybtY/BT07Itf05rDQAAlmUBIgLnHCzLqtAEY6xCV+F3VEoFewOoVL8FsN9Y1ggnesQbG/t13fLlfYwxik52JJAiPMUx2t7euOTSjcu0NW8VcXOpxfmlxrIuI4A1McuygPO6gJEbYyqCKmA0YeETCKtpu+CIwBgDjAEQAXBmfs+1+BBLzts/F++W7exc0HzWWecis9cZLTZYsdgVZNuXaK0XWpaV5GVmyDgHMqbyfolkEgzqkRjj3y2Mj3953ooV46dzTzo6Ouov2XT+61ks8QFu2RcbY0AIAbFYDCzLAmMMWJZVXkMDiEZwzsdBqR2kdadlWTtAFQdhJDPENmzIn+zz9LS3J9c873mf5Zy/1xjTqJSCeDx+jGEwdsJ9DmglLHgYYxWaqXEN0loXGWOOxeBxVPLPaKCHER2JZTKH2KpVE9HpjQRShKc5qK3Nyr7oRU31Uq6LNyaebeINVwOYsznja8DiSwF4jABAK1XRZMMIW1EnQkkYlSwWy7LAtm1AJXZagO9l8YaH5vrd+nbsqEssX95cl7A21M9fcDXY8UuI8CI0sCSRTM4DAB4IpfJB8G2Ld6Pyvy8LE99vXHrWyKlc+67t2xNrrrnmetu2389s6xrOrZhSCrhlAS8zc6WUiVl8AIANAecDnPMB8P1f58bF7jF/zNmwYXYW0JT0UCgsFbb9b3Ys9oYwbwgE4nShlALGWMU6qrauAQBB64whGiGAfsbYLu447R7iwZyU6eXLlzvR6YwQIQK43d1raGJiq3YL/085zj9p3/0dIY5Xx2qq4xvTCESXaoM8r5yGHNRK6YOk1E2n+r1ufec7Y/7Q0EYier6XL75DFos/kEIcFlJqCmJexpDrOoRK/bkwMXwznQKFra2tzfLT6VcoKX+iS0Wnpew3KdH3famkHNOe9zPlOP+ohXgdSXlF4TQU+Pr5/Pmk5e+1VuT7vgmPpZ8qOaa66W517CeUeIFEVCDU9ynH+ZLwvLeqTOZaf2zs3L4dO+qiUxchQoTpuflGRxv98fHzVD7/KkL8qtZ6Byp1gFCnwgW31Q1fa7UaCtoMTU6eQEKtcyTlB9va2k5bixdqa7Mon1+c6e9/vvK8f0WNO1CpXiWlEZ5HhOgqKX/s5HJXbJuj1jNSultRyt8SoiynLee1Ut2o9Z9QqS8WR0evdycmVp/uQl5J9DxE7AzXkFVn8tVKWAl3gQiSK8qJDx5pvV9rvYMQ/0fl869JDQ1d8AxvgBshQoRT4Wryx/rPJb/4Mi3lB9D3v45CPCSE8JRSqJWSU/UYmypF3HVdklIq7fuf6uxsiz8Z79Xxzltjcnz8MiJ6u3Ld76CUjxJRkQgzKPyvuu7su0T7vr8RlfovIpogoh5U6l5U4l+J6LVUSF/4ZDaE1UL8pZKyL6gxCme7Vc/ACmcqojFkQlmURDSKQvxc+/6nSOv/JzJjzxq8884oJTtChAinD62trdxJpVbJbPZykZ24mZT8idb6YdT6KGr9BOFU3YkhqFPSWpPjOIjS/U8imvdkvlPbtm0W5XILhShcqD3vrUTqS76Tfw3M0oVHUl5JRP9GRG8norMonX7SR7FTR0dM++4ntNaFsNAJjzUPp5bLkNtOa53VSnVppe5Hz/uCymZfJAqFTTQ62hidiAgngyipIcKc01TXgw82rV216uz4ymVbtdQXMGPOtuKxiw3wlUHKuFKqnCLMAKCUjRWLxYAMutyy/yDy+Y8mm5u7ouU8BcIo1TXPNKxshXjyb8Lp2UH2G+ccEBGIqJTIYkwRlDqiAfbYicQ+LcQB/8CB+w9qndmyZYuKVjRChAhPGaQ7OppFMX1xPpV6tchnv4Rad/i+PyJ83wnnSlTGYitFWqu9Ti73nGj15hau664mop8Soqk1yVUrJbXWw0TUSVL+QBSLb3Xz+SvdwcE17a2tUXueCJGFFOHphR1tO+rOurBlacuiRZfEFizYahAXA+JmZlnnMMuaT0SgpEAOrMdi6ot2XfP3ACAqhjxJaLfwOitR/3ltzBrOWMIQAbdtbXz/COdWP7etA8D5EZkZvfvI6OGjIyN3e9ddd4uOVi5ChAjPKPQ/9tgqkvLKYjr9Zt9x/puIBrSUE4RYJMJ/JKJEtEqzQ0dHR0xr/29Ka0lFRMwr399Bwvu87/svo0LhovyBA1EGXIQIESJUoxWADx44sMjP5V5ORP9KRP9JRJdHKzM7uENDa1Gp/ySiXyLiF/Kp1AWRgI8QIUKECBEiRIgQ4ZmEW2+9NTbe23vcOT8RIkSIECHCKUNheHiJ1vrTWog2Jf0OlPKnRPJpMUm0tbWVjx8+fJn2im8jog+S779yfDwawxAhQoQIZyTDJsRvPnHkG97V2dkZfyq/GxExx3E+IHwxRFq5nueR1spFpT5PRFa0+xEiRIhwBqF3z54W3/P2BBNiK1NitTqcz6cueCq/W35oaDERHfR9QZ7nVabgEuE+ct010e5HeDqAR0sQ4emCcSmLsVhsNJFIgNYaLMsC3/OADDki4+Se0gLJGGO0zsXsYwPvpJSISGdDXV3ktosQIUKEMw1eNnu9EOJw1Qjzd8z2etu/8pUEzFEB+a3vfGesrbV11q5DN5v+CynEkNa60tWCUP8i29vbEu18hAgRIpyBKGYyl5BSP1FK9Uvfv32wo2PGmXZdXV0J6Th/rbX+rZTij0T0H042O6taqPHe3hXaLf69lOJuLeX/EeJ/E4lNs7mW8rxrEbFL+L7QWh90J3Jbox2PECFChDMY1NZmUSo1b7bWjSgUbiZEz3Nd8n0/sLQ6/fz4+TN6DiLmFZwvBqMa0BhSUmoivYuIls/m2QYHBxdNjI5eOdLbe3a00xEiRIjwdBdoQnxFl6emSinJ8zwiQq21/suZXKdt2zbLKxT+u3Id3yff90lJ6Uspnx2tdIQIxxAlNUSIUANKOocs2watNTDGgHMOBgAty3Jncp2b77gDgbEJzjkYY4ABlK5nWfFYLOZEKx0hQiSQIkQ4LlLDqZ8YVHeV5zdhPB4HQPOgm0o9MNNroZR/BKLhRCJxbO4Q0f/l8/mRaKUjRDiGaPxEhAhTINvXtyDR3PTKeH3d5dLzH3ek/tWiRYsGZ3qdzrbO+OprV6+zLP28mM3XG2OOFLX57eLFi4eiVY4QIUKECBEiRIgQIUKECBEiRIgQIUKECBEiRIgQIUKECBEiRIgQIUKECBEiRIgQIUKECBEiRIgQIUKECBEiRIgQIUKECBEiRIgQIcLM8VRrHcR6drU3a7uhqc5O1NvxxoQBSFiWFSObyOJcCmMVueum07t35zbffLOc6Q2IWjkMvTP5p//8T3ndLbfomp9pa7PuAAC44w7YtnEj3bFvH7v5jjsMANBsXoqIGADEIZWKQ7Go2Fln+cH/tQLwFbfeal3Z0sLGF+811153C7Jj9wnvHz0ZG9L14IPzlq9bXFdwWZJblsUtbQMRxewGFWvivjo05N/9D/9QuPmOO/A00fNpXYe2tjbr5ptvxjPxsFAutxD6+wts82Y5J++6bZt1MnT+TEZPe3uy7oILVixbtuzIqb7XYEdHfXJZ80IO9iI7kWyJWVa94lxYHF3jQZHxxvHBzJ8nNmy4QUQCaRa49/bbWy59xY3P5QQ3MUObbJs32om6JFh2EwAsAADLGINEpCzLKhgthlHKI4bZHehk/9SweMUj0xQMDcbIz3BiZ2mFLiIWkOgw59yAMUs5tzkwauCMzQdGBgAMAEcwhgHnAohcYiwLnKeYMWmSzvAvv/TVR26+5ZbjMoRUV9e8lrWrP8ct6zyD2lfKDALAABHNYwAtABDnNq8HADRERQbgAeOcE8SAAzMAyIk8IsoDs9I8Fktbxh2aONrTvWjDxQNzfrgeal+2+rKrr0bpXwXGbIwnEvPBtm0AXmcA5oExgnMOAMYBLSeE1Id4LLE3pv1H/vfbtz1ywwc/OKcHYfdddzVs2Lr13TGLrTMAmgxk7VhsACxLIGIdY6wBjElYFqvjxBQACCzRvl3aQ5BAVLQsKweWJaGY6d558I4DW7a8Sx3vvumRkQsb5817P7NYloiNc9vOAkABEdGyLBsAYhaABQCAAL5lWQoR7fK5SwCiZcXjHgA4ZSafUEodjcfjj5zsmjiZ8VfWN7V81qC+f3Dnox9Zs3WrN9trtba28k9+/ONvN6gvIUMu53xf3LZHATSBleDAWLOScqkxptEYA8xiDRaz7ozX198/IwHaQ0m5qPgKsPllYMAlgJxt20WwLGmMSXBjGg1AE3BQYMADzuv9fP4X8xYt2gcAQMPDDbBo/lawkwsRESwAG0sNpBERWdyyLLCAACxV2hIgAGCIaFsAhJP5oYWIMav0ZWlZIMGKgzFmuKur66HNMxDyRBQH438RIP5arfwPx5INvzwVfHL48O4lC1ee9yoO5uVWMrFeK7MEGGvijFmI6DPOiXPOOcCQ0WIXt6zfjfUP/XbpWWdFTX6nKzCL46N/qYW4X/h+gUJAxBQh7ia3eDdJv50Q+7VSGhEJ0ZSnO2tSUgxJ3/mOPz5+3olu1tfXV0dKfZuIiuF7GWNoJkBEIkQftRrQUraJQvrC4923s7MzTr7/KkI8QicJrTUpKX1CPaqk3I2IvyTpvc8fG9twsgrI7rvuapDF/CeU7z/q+74+9sIkiOgoET1CWt1DRAeJKKe1nrRwSoiUluKXxfTYja1z2Gm+p709iZ73RSIaopJgrqzFDOERkUNad6PWfyKi97W2tk75nGNjY8tJyg8Q4u7QPSUR+USEZAwZg1ReBEVELiL65b+XfqmUQa19InLLxLOdiGInsx79jz22SkvZUzoLuqCF+KuTuV5rayuXrvv3RORqrUkKYQjRIdQOovZrrGM/+cUbZ3qfdHd3sxbiV9M9e6jUn3Mlui4L4cwriTBXOYPl70spJ11HKUVaa8TSh0z5T9RaGyyj/HcyxhAiaq2Ui4hF1Pox8rLrZ/JeXiH7QiJ0fc9HQv2w66bXzjWjFLnMW1GpnYiog/dWUma0Ur2IeFBJOaiVKgjha611hUcq3721u7ujORI1J8D4eO8K9N3/8F1XEFF5QJohVOoQCu+LxdGeS0Y7Oxs7OjpiRGQPHTmyVmbH36ml+J2S0jfl70ilysSJR4rZ7Eumoc0kyC28HpXaGT4QiEiqfC0lJSrf7/ddb5fw/Iel6z6mhMj5QpDWmqSUkw8B6l1edvSERExCbNJK3aeVImMMCSGoxFRK00a1Uo5wvWHhuuPS94ek63crzzughRwgpFxwCImocn9EpBIRqlHfdb9Nnrd+NvuRGR4+C6X3YyIiExC8UkYrda/2nL9OHzmytou6EkRkj+8fb8ofPXqlUuJfUcoDiEhSytLEVETSSuWdiYnP9+xqnz+nrorBwUX58fFXKClHKsK5vJblvcsp339M+eIR5Yn9yhdDWkqXiMj3fRJCkFIqrFh42iu+dToasCgUPo9ai2APtNaVPdRKKS3ksNY6raUcUUKM+o6bFp7nBvcSQpQ+q9WO0c7OxpNZBz+f/1RAN+WHedBJ9a08WdekymZfJDzv58L3RWl9DGldeV+FSu0gpT7r53IbZu1mzNNiQvqs8v0HXdf1QwKksp9KqpQsOB/o6upKhPbAEr7/VVOmfSkl+Z6nisWiyefzxvc8HShIxhgyxlToMfx3pRQ5jmNcx1ElnnNMuRFCECH2kxCXzmTdEPFORE1CCEPGkJby74hoThQy6upK+MXcRwmxEFJIPS1lW+bo0Wd1dXUt7uvsWzB8+PASZ3zgJpTiDq1kvsQXBGkpC76TuymSOMfB6JHHL5bC/7+AUWitqaRF4u2UTl98XGujvb1RZAtvIK0OhBmz8H0ixAEnk3n1dJ4hNzz8ci1lMSDeQCgQEWkhfpU+cuR5fTs7zzn4hx0rezs61qtC4Vrfcb6HiCZgbFLKgMEhofpRe3urfaL7Dh04cLmScpyIyHXdYwJJqZGJo4MfG9i/f2thZOQF+aODV6a7uy+a2Htok+wbfjZ56oVE9FpRcL6Avn+f1loEz1Bidn4gHPeRUi+byX64E6NbUeudWmsMGINWKo2e89mR7u6lx9UO+/rOQSG+qLUuBgdeKUVSCKWFaBvq6lo8x+TDi5ncj0JCqKQYIBpRLH5jaOfetUf/3LE833V0ozsw8lyVz79Kue63pBC+67omEJ6BMkCoHyPqSZ7QXbJ37ybfcXoChhe8q1bK9fL5f5WjE1cS0QtJqetVJvN8KhZfTEq9lDTdXMwVviWlzBMRaaX+vKNtR91sX37f3XcvFK7brsq0V6ZZ5eXz75mLxX3oN79ZVpiYeDQ4W4GQIK37Uz09F8xhbHKjVqUzHOyhlJK0UuhMTHweqizsvr6+OiL6PyEE+p6XdrP5vyOlbiSim4joJlLqRlLqpmI2/yklxNGKcnTsT+Nl8/9NRK8iopuU77+SiF6ltf5LL5P7gva9xxGRUOsiEb1w2q7T1PAVUooRKUVJURSCEPVRL5M5ay7WSTqFDxNiIbDotNZePpX65K2XXVbTyu7a/pWEn0+9GpXcr7UmpTW5xeJHIqkzldnef+RiJf3dgVVUPlSChPuNvr7pH1RKDW0kre/xy5qnlDLQdMaL2ez1J7TQDvScr3y/O8xgygTp5UdHX1vrOx233lovCoV/Rq1lIIxUxUKjtFLFl07HTYlaPxJobYEQlL7feejPf149rXcfHm7IjY29VPn+zkD79jyPfN8nLDHnIpF6/rQIPp++BrU+EmYMwvfH3fHxv5iRJqfUK7XWI47jVCwWIiKZz/1P7557W+bSzesVi18JWyllq1UUJyZuqOmSAuB+ofC30vcLSikjpawwKyVl0cumXnSim+5/4IF1nuPsNGWNvqJZSzkwtGf/luO6xAB4IVf4IBEJQrw31dU1b7YvX0ilXohSjiilKhaf1ppQiXu6uh6cd7KL23rNNXZ2fPy7YXrQiIS+vzs3MLBwrjaxtRW41voX4fNXcjGJ3FhP/xPOUSaTmU9EnUTka8d53/HoQ/r+DwL6CCl8Tt/jBy6f0j3b1XUpar2v7NZ9ybRoHoApIT5HVHr+QDlWUggU4rMnu0aum78Ktc6Ez1NmfPxj03HNl891f1nQvzeSPDVdLh31vufdr7Um3/cpMJlRy59le/fMmGlJKS9DxLGwhVMiPrk/c/TocTWUVFfXKuX7j4QPhDGGUOt8emjomikFamf3GtT6vrAGWXbdaSL6xHSeGxF/GzDSirtQioPZvkPnzCjIeejQJq3UAyFfeElAlkydfSdyI7oTE6ullF3BM5Tdlan82NjbZ+Xn9ry3IyK5rksB0ydjSDmFL7a1bbPmio6U530hYDhhV4wuZF83pUbe1ZXQQvwCy+sesi60lvKEGuT+nTtXCM+7J+wSKh/28czAwAldPEf27l2rpTxERH8kolmvhXAK/0CE6PsehWMpiOgp33/Fya7tNgCrkE1/J2CCFeGr9R4qFJbMJT9AxB8GLrvA/a2lGkz1DjzBQikUhpcQ0Rih/nM2m11wPIGkpPx+2BVXtvgLqaNHN57ANfsNIioQ0Yum8/zFsbHlqHUHop7kFizth36sODq6bLZrs3379gQqdRsiqsB6lK63J9Xfv2raSiLivxORIk1vOFNkwBk1wnzp4os+aNv2VsYY2LYNiUQCjMF0diLzb/PXXpSZ6fXi8fhO7Xm3l5kpMMbAGAOG4PzGpUuPqxUwVs9YKVWsWusB20roqb63YPP6PiD6AyKKYFy1MQaglG01rXRZzjkrHwDQWgNjDBjjCTvZ3DST919+7rl7VTb7CQ4wGlyPMQZKo8Ut64J404J3lFPOn4D29na7bv78TzPGzjXGACKWvg9wz5e+8Y3vz8r6zWb/BwD+lEwmwRgDvu8DGgM8Wff+V77s25fOHVVzBACwLCtgJMA512DHpoxZbdiwQSjX/RUY4zHGAoYIaAy3YrHEiW65ILHAcMYtAACtS+RR3vdkMpFYcKLvn71pU59y3X/x8vnvMcZmlUaeGR5eZyfrXgXAOUCJ7gIa4pwnGedv7tvRV3cyS7sRgCwr5jPGYBJ9MxYD1jin/IRzbhMRWJZVoT8CsrnNnpClWWwExxjTAQQ/bG5unpJX3HrrrTYYSAR0EVwfGHPseLz+BJrODwHgIQCY1tTg5Pym1wBjFyulAREr9CiEAM6tTcmFLa+e7do858LzzyfASxnjtuM4EIvFwKC+d+GqVdOeaKx9588AgFqLXCSQqpAd7TuHwLzOsm0IGEKJK5hdw+Pjs06DlVLexhmk7NB1bdsGO5l8YyYz9qwpYx91kzSjyYqSZevj+o0zmT8iohViSqVrIE439bbIGAsYaVkgMaOqHmQ6qFu8+E9ayv9CROKcAyKCbVvlzeevFyJf0+p67uWXvxg438YYB2NMwHykyrvfuuUEaexTCsjlyx3l+19jZaZfV1dXFv68iduJj7e3t9tzQUuMMR0WwIwxKGW78uNaHs5Y9iEyJh2su23bAMYo9OTRE92zPomGMTAAALFYLHgOYMCMZmw654zq5s//z/rm5u/N9r2bWlrezLm1TktZjMViyhg0Af0opcCKxV68/PLF15zM2m7ato1xzpPB+xFRicY5t6BhztlCjIgAEYFzHpxDZtu2eQJtseVOcXj4L6FY/Clj7PjnhJf+3xhTuS4DaE7E6o6fTBKrewjAfxfAn7pOHDJIzbNiyXcZY1QsFgPLtiv0aJf+bgHBe/P5/KxiqPMWLj7P4rHztNZQX19fEni2LU/47mEmI/FPgOpDtu8/EAmkasbZ1HIZ49YFIaZSInijfr35JAr7Hj9w4BAqdU+gyZWJAQBgybz6htdO9b1m3xdgyA8ztvL3yFjmuM8jhRCccz8QRowBkTGHivn8H6ervJQ1RAgZaVYsHp9V2nYxm/0vzvlw+JqICMD5WuPT5TW0yFgskbgRAOZzXjpAZWLp7+8b23VSikf3wG6N2GNZFhhjKvsM3L7ivBUrzp0jspZhGgp+aU7gW2dc80DzR8Tg+dKWNA+dkAGZegofp4BmgAEDferPjzsxsZrFYq8CAE8Ui7d4+fynbNsSRERlgQwA0MC59fqTctlt3Ei8VLsFgRVapg8Nc18wKwJ6DX4YY8ayrJr1Yc2rVk2w+fOP60lpaWkxwErPGbpmSfUFVjyBomMYq+tm7LoT7+j8ppcAwDm2bfv5ifEPC8f5SZi3ERFYdmxjXdy6ejYLY+zEcuA8yRhUrC9DNCPrt6WlJcvs+LdOtGbPOIHU1rbNEsJ/rmXZ8YCJc87BGCMMwkMnc+2tW7d6PFZ3X7lwNmztMG4nr5qq5sNMSAQGtQifbNs+bsFkc3PzCgCoD5iSMcSA2E+aFix4fLr0FhBu+L6zLU6Zv2zZAJfynuB5AjcgAECiru5VO3ZMThZ5y7ZtF3AGNyBiSXCV90MJ+ehgbvCkiPebF513lNv2wcB9ETBvy7aXLFmz5oVzQ1HGeYJgKPnMj6tINK9YcRXnvCUQRpZlAbesP0Bz8oTV9cViEaoZcpnWDCJOV5GYdZ1YXXPz1ZzzjUqIvqGBgR8Pdnb+1He8Q0TEwnTPeexGL5s9e7b3uWPfPlZNmCFv9lwLJKzhpSAgMrO94N69e4kDiJqueJvmRHWgrq4EMP5yAEgqTzz8/f/5yTdFduLnRqvhQDEOFE07lnxLR0fHbI52hXcjIoAxhgCemz86tBGewjgjBNJFZ7+nJW7bzw77dcubNhqrrx87afYk8w8BwKht2zA5lkRngZQ1NzCVdzUAq8XAiAQd18dv19e/ybIsHvinyZj24mjxy9N/YPMEgUREoKSc1YFnjGllzH3BIQhbDty2n7N++fJJhXHKgovBstcETCD4Uyl9/3XXXXdSh/YWAMORdgMABe6S8uvGybK2ELWePE1y7kOICQcaMBA5U31lsKOjnsXj1wLn9UopSCQSgFI+Dr5/C2PshAywIVlvIGQ5VGjMGJssflx6oWy2RbvuzX19fclZMUCihCFzIwDEgPOhlONMTDz88DBjbI9lWRC4vUprjfPjDQ1vmu3SLt64kUG5+8RUwmOuBdLkcwB4ovN3XPq75RYDAF61oGMlQTcn7yBXrNgEwK8s//OBdDqtxg4d2UHAJsIxMWMMGIDnXrTxoq2z2PMRAJBEBMlkEqTWLBaPX1C/cvH/SN//m3w+v2iuXODPOIE0v2nFvET9vHMC333wJ6AegpHu4slef2T33t1ANBgmbiICxvkqtKzn1PpOxhtSwKC2Rh2vrQkSEdO+/yFtzEu01hSPx8Ggvs/4/rubVzVPTH9XDNZQnU9OA43FHgdj0oGboiL4Aeobm5rWhD+asPjFiNoEcbfg0NbPa+yai/3OTmTuMcYUqpkN52yTO/G25Sd7fQtA1WIuiDClYFm0ceM2btuvQkRIJpOASu2yhXg3q6s7PJ17FiAPBowJ6xS2bYNlcTRKTZkUQZnMfGhq+jpLJN5eV1c3KwaicrmLuB17GQB4HOC3W7du9bb+7d964Ps/AmOKnHOIxWLlWIxlcc5voEJh6awVvNpZgKfCQlLVNMIYaLLwZHvzeVVWFwBjJMXsLa9JxzdhvQI4XweIfSD939xyyy1mw3XXDXKAh8P8p6x0L7IS1sumSi6a2iRP79FKDmBJ6QHLshgwZqMxF1mx2L8mk4m9V299zk88J/9uKbOXp/oOroSnAM4IgWTFYjEkaDqWURZkOen+x/Z0Oyd7/TVbt3qclaydwGcc8h3XbJsx1mMjgxrefyIGUj5h3To6OuoB8DNWIvFFblnJWCzGhC9+zJV+U7K5eaaMfIqDoWbt0jFjY6NgTE/w7pV1ADBxG+ZXXq+zLW7H4+czxlkQTC5r+x4AFOZE7VXeISCSwV5X3LQWX1W/cPXJ1yRZFgLnLHz4AcBizNTMoqJC4fnxePzzAJDgnAMY8zsLcRtrbt4x3Vs26gbDq/at7C6MNy5quaLMsVlraysf3r27Yf/+/U3pkfSFMG/eN4DoVQCQ/frXvz4rWrcaGt4JAA0AMJjv7/9hRbFYuPB3wPnjnHMTeAbKscOLdDJ55azW9tprgZezAqpc4OYUsAZTU++z7ZO0ZLh6gkAigljs5AVSPp9fZNvJvyhf894v/vv8IOZKMpf7ERpjlFIl70BJcTEc6NUAzoxSwA8NTxziln1vMpGgcngDAICVrS9mDC2x4slXxxL1X7esht/MX7r2DlTqdiL6tHScyzvb2uJnokA6M0w6xhiRMaFMmtIOMiv3i+uv9+bkHpz7UHWIygyr5hrc8MEbJL5HuWEhFjBOVf5iW1ubdf31158dN+aaWH39mxHhSsYMIyJPS/lfE3s7P75yyxZ3FsdQAp8c/wDGOLOsWRORKSVZYLnTZOh9yIKEVRG8I3pDbJmVWM855+FYU1kg+XOxFfH586VG5BbAJAvMGFjA+cnnaiGiKge+E0ECh2VZAJxXBBK57lptzCawrOeZWOxNjPPlppSq/52RPaMfW37J8hkJB0JDDI4JwCBpA4Al4/HYW5WTWwZWfN5nOSQN44sWGlhtiBql1o22ZREn6ii7k2YEUSxezDl/ARhjPE/874L163Nhq7qYyXyroaVlC2OMW5YVpKQnbJu/bXBw8HcrV66cEX0uHh/nBkwsaKsesl4smPtmzXZYcARZdvHpZS2eUA0PXGeWZZVNu/hJP39TffJNAGY9GMBCOvfLW245JlSVlI8liR5itv1cY0ypNT0RB8taL6V1IwB8e7r32bx5s/RzuS8mGhuulhrPDqzygPaCWDEAWJxbS3jcXgIAz0VEJNv+6KbXvOaQX8zfyYj9LNHU1BlZSJMOs41AxAONuULkRPKWOdK8TKmyDsJpsOXfT5UKXNMFQQDG0loAALzsRS961bzGxl8lmpu/DZZ1FRExpRRoIe7t6e396KyEUZkzP/FpDI/B7A8iq6tjwLkd0gHK6a7MoLIq3X59ohhw3hgc2IqCUHIpzEnxKhEZblkYXDtIcDDG8DliagRl63aSUA/ca+n0RRCP/5TX1f0abPtjBLC8/AB/3Lv3jg/PVBgBAGQhC1RFLwGdoaHVdv28t0Mi+Xph2CtdT1zl+d5aAFjo+35CKQWu4+yflXBPJl8AnC8Dzh0w8LMaKvvdWohO27ZBCFFxJxqk61a0tFw24/s1NjJeoz7vFAmkWtfj7GQFEoCByUopMABgTJ3U81NfXx0w6xoAzgCgxyTsSVm181auTPmO858Ak0MBxhiIx5NvGey4s34m90s2Nx/yC6l3xS1rnx2LhVPKwbZtMMaAlBKMMaCUAqkUMMYsAGgCzp9lJ+s/a9fXbdfS/cjJFGM//QRSzBhWg8aJ0ZxZcJxziwGAMSVCrKQycz4jfzRjjDzXLamZyWSzEOKcXDZrjmXUGYolEvMhnU6cxIrwsNunfGeuS8Q0u5ONWM8ZqwsOIWMMYrEYMM4LOc9LB59rWbiQl0x+M+n+jPMGAEjOyX4TGc4Yhi3i8vq5AKBO3mNnPcHyJSKAsiIByBYjmQ2olWeMYQFTAIBlSxqvnVX7m/nHvJ5hSw0syyIi6jPGdBhj7rUYeyCeSOxPJusOx2KxvPB9IYTwOdHMZ3eNjjYaY64FgDpE9ed9XfueUK/XsHbtCBrzP2CMCdficcuqM4nEW2a5gfaTyUvitbP8ZsL0KBB1tWXr7KCWLXuWAXi2QQStdVutAt2hQ/1/NIid4b0o0Z45f8VlL71upvesm7/sD5l8/qUgxFcZQD9jTAYKnmVZxrZtE2T1WZxXMmy11mWLClYDj/0ToHoPnAE4IwSSicexlOPPJjNhooU97e1zwgSNMbFyQVBQuR5s2oyzxpLJ0iNZSf9niXj8nvktLVwpBUQEsViMIeqL1ly0+d0nIT2tGroit2Oz1wxVIrEcGFsSCKRQev3QkiVLKgkXuWyWGAPFOZuUAMI5jwNA/VzshZdKxTgAhuJ4wBgDi1kD4PsnXROBiHEoF1WGtWDgpaytxkXzH7S49RtjqI5zDkopUEoRs+1LW5Y3z+5gzi/Vm03axhJjKGYGhj9yz/e/f83nPve559s7djzvV7/61WVHOjuvmRgaev2Clpbt85qbgdclZpzM4TY2ns9jsSvAGA0G7ttSwyJnjJE3MfEIokmHs7uICIDoGvL9GdV+nXvOORC2lEOywT5NFtLJ8wKA2FxfmgCYxdj1SqklxmDBJtpRq0h1/ZbN/WDMAyFFubyGfIHR8Eaizhm75RcsWNBn1dV9MNfbexWg+gAY82Wj5B8AIIVaMyztNwax43AHk9IZYRYCe2Pvnj0tT7YsOCMEUoKIOOcYSgEu+wDYqkXnn3/SDSHbW1ttIooH2nPJOmIAAAIRR49zGFgN7d7CcgEaYy3ZidTIP6HWA7FYLOQGpEQsUff3pNRL5vAgMq3t2depxOPLoVxjE1YwjZT3MsYqVokYGHA5t1IAzISzHgEAlCvOm4v9rmtsbAQA+wkuO1SHYHx8eA4spAQA8ODAVbo1lNz2wBhz3EzmYxZjjwQdGTjnjIwBbtt/Tcq7nmiGHCsLQDRZIKHWYBCV1mLvdW99q3/LLbdodt11+uabb/YuuOyyoSWrV/9vemjoC0brLOf2S9tmGGiut6yXkTFLpFIZP5utuPyotZVTW5tF5VlOgweOHtGecxARIR6PV5IbuGWtQ9t+5Uzu2Z9K8TDfCNf1wWka+HnS42+NSVRcl2ZucjFy2WwLt+1XxGIxDgDDqaNHj0xxrik/NnyfViof6iJSKq1icBWoDZfM9hkWrF/fx+z4rcyyPlwcG3+9MebGGMBrYkZ9hAPdbozpsy2r4sYLlHJEBCBYtWjNmnOfbFlwRiQ1kOMYQJ1j3GoK93zitr2ycdn8k9bKF197bdJirFROXraOylbCgHach08kGGrEISr/WLRs1R+cbPb2+ubmvwssD8Y5I6JmsPkXKJ/fyebNG5+NolDVIQJse3Zpta2trZwZfT5RjE/qjgCAxpi7wp/dcMMNQgl/J7djl5T0hGNWTCzGn0vU+lXGbjmpU2wBrAfOG9lk1xYAYyNszZqTTmJBxHgQ2A1pgkaFYjwNixYNepnMJ+Ox2O8453bIal4IdvLr4KVfCLCgd9oahFVgACU/fLBvpf5iSLFYbMr1WrJu3aOo1C+IaNkqWDVtl+yOHTvqIJF4vVYKuGUtqFvQ8jH0vGsAIG4YqweCOL/pRiE++lGPCOutRN35ARMKin4BwCKiNxPRdxlj0ypLWL1qFSiAWv1p5ir+V2V4POFAUnwWLbSeSII1/fGzdok32PZWANhsjCHbspfPX7v6E9r3HwOAJkbUYojiZd4wYMhcwFjJ/R3Uh5XOt73KkH49ADx8sgvXvGrVBABMAEDFjZvpGV7XsLT5TfFE4sPGmPlBV5KykK6LJ6xoUB8AQO+997ag59wTdMg+1hGXCjKfv/pkry8ymUsIdU/Q/VgIEXRA/l1bW1tNImwF4KjUT8JjDModwzPpkZFJE2CHjh7dqKXsEkJU5rZUBrVJ+ZmZu+jx+xQaY1Dusj3i5ia2zub9x/fvb9K+d1/QsTs0OPAxct0njLQQhcLrwvcPTV7dE1iaJ8VltP44IZpg6Fm5C7ImKT8wF/SkpfxodddtRMRiOj2pILSjoyOmhbwzeNdgREAZ/z4jDXnfvoUo1J/C9FLevLGJvr7Nx/vu6OhoIxHNaIqo8grXEeKw8P1Sp+fyzLzy/ERNRKI8uVah1r6SUgWD68KD6UrDkrzrp713g4P12vO2mydOdB0golVzyReI6DvV+6iV7BPpkQtPSmFR6lvh8Rnl6dIFmUpdMetnVeo75emzpKVUVJqbpMLDb8uHSWHpp8KLgncr48Dg4GD9qeS32vPeUyJ5FaJVLCjfeVVkIQHAd//wh9zfX3pJZxzg6kBil11LjQbM8wHg3pO5fnz+/KuNMWuM1mBZViXdE8DcdfPNN9esadjW1mbXYr5ExFRVls+Kdev2iWLxC/GGhluVUslwfY0Vi72fSD3AWOzuGRhIPPAvh/z0Rik5q/oLq7HxLOLWZRRqyyR8X8c4v82ur++voSl2KSlTlm0tCrS3cgrpuSKT2QwAj852Lzo7O+PKmOfFYjEG5bZElmWBVmpwbGjo13NBT4i4wIrFKu6YwFqiqozNLVu2KJEufppZ/CIiWhtYDmXaezdpsYvZiWl1Nrfq6mIEJhbar2AryeDx45RLly4tAsC0C8Cprc0ydvINBigJQFkO8GcWs1MAUFe2KlQpVAI2AMS5ZREQOcDZFcCtTagUD+IJxhjDY7G3AcBd07n3CB9ny6xF1hS8ZE4tJGOMNZdJB2GWUIPmSZe9KDOFnxs/Dxh7HmpNZMwwKPw1NNTFACD4MVDK+rTAsiwOYAxijIzZalnW8nJ2aeAeP3vF0kVvAIDvnOi+Pe3tyf/+05/kTMsFsk7/D1vss25mjF1ToVUDnNmJp1xnh1PnF/a8dweaaniUNGp5d9u22c/KoY6OGPr+9yozfcpzXKSUA57nrZtSa23vbNRC/G8NCymbyWSeMCqhs60t7hcK3wmPHD82Uhx/S0TT1nqI6KdUpYEqKfsyg0efNYslYMJ1v4JlDS1YA631Y2NHjy6fitBRyh8Fw/1CY6SNlv4nT0rrLaYvRimOVAYeltdIuO6X54iUmHDdr4U14GANi5nMO2p9wcvn34mIfviZyt95fLqWi9s9uEb5/sNhjb78DMM9+3vWzeVZ8bLZs8vWqlSe96XBO6eXLlwYH3+BkrLf930KD6jTWo8QiWlZHTQ62khS/KH6PYlolIhWz+V7EtEPwmegYiGNnJSFVJmHNMlCQizKdPqaWT7nh4jIIa2zIp3+y2nzvGz206i1FwzzrHiGpPxfGh1tPME9m1Gpf9Rav24Wj8z9YvGbk6ZhK5lSXvH608HrqbWVDxx6fHVm+OjzR6tmvE2pfnR3dzRn+w6dkx/qWgynIfnBGRl5UEvZzcpB5mNzVqzLXvj1Lz931hfetGkVT8Suq8ROShoscoD/qKurOzrV1zLgJ8saZ/Vycm7ME36/+eabpRjN/hMQdQWZW7yUZkmozUuV8t43ExdwDQJUIu/NOCVaFXM32PHYm1BrBgCl52LkGmM+sGTdupoJBGddd51vlPqZMcaxQ23zLctiROyle+6d9YRXpljiasP4unBsTEmZl77/nbmgo/bWVgsRGwONs9KdAAAsm9XM2Ew2NX2btNkV9HzTWpeezZhNWonW9tYT9wSTMYyzkOYdspI0oyfO75lS2x7LbcilcldMZW0QEbPqk68AgAsAccx43vdX3nTTtOrdDv785/dwzh+Lx+PBtYKsq6XG2G8IkiCObwpaHMpzimrEVdn0mfhoo+/7ryzQcYf6xYLnPPY9YBBXs+ZHrQCMjKkU3IbfAcvJDjMTRoWlYMwbAaBeIe70CoXfTHuvXfdnwFghKEGpNF6Nxa7Uzc0nClVs4bb9Icuy3jbTGqLBjo4kt/gKAAApZdkTw7O5TL5/rvl6T3t70k0PrhEifWExnf5LVcj/M3zm0/+38pzNO+ctXv6ZluYFi6clkOrq5sUTjfUvqWtZ8XUl/e8pJb6BiJ8nog8T6deTk3p2cezo8rl68C+fddYeDnCXVa6sD81Bmde8YMmbpor1TMPwfzEAXxXOuLIY22ch/uh430rUo127EzgzNMX4ieZzVh/CYvHfAFEc6x3GGeOcWVbio1LKZ0/zoRvKLotJjM1znBkJpMzw8Dqy418Exufzcu1BIpEAMPCtWCx23/G+u/fQod8BwK7KqIry83DbumT9xRe/YDY78eD27U3csl5n2zYLsv0458AAftj42GP754KOEps2xRhj9cHzVvoiAoDB2g1AGWPkOYWvWZYlgyxMIgKpNTFuv/HaT111wwlVTsTYFC5wo6WetqvVmpd8X+P8hn+fyqIeGRmpt6zYW8EYBpbVGX/ssb3TvfaWd71LofQfgHI267GO64aA6LXw2c+esN9ZrjRMKwFQVaIxY3fcgo8kEok7GqFx4xSCgwdF61X3sDzfmm3je9i0bRubgu8xpfWMhxeiB9cAwIVgjEItfzl/7dpply1MiINHACBDRCasOBljmrjN33Y8noeIawAgCQYXQ3F00UyeecGmTUti8fhlQb/FkrJmPfzH++47eLLnL93d3Szd/NVE9Nda69ZVz33ObYmmhb+J202/a2hp+b7d2PQeABYHxH/klnp9vHnh9GcxEVGSiNaTEG8mUj8ioqNEJInQJcQxLCUKPEyk7yA3/3Enk3qt4+SuIKK1lO1bMNN+Sd7o6Hrp+4+GXEQlt4JWWc/J//WMfbv51AVKye7wtbRSY34ud9OJvtv/WNcq5fk7q10/WutcLpd7zvE0AlLqx6i1NqFx2GUfyV0DA/tOWHhJiI8SEfm+XzHjpRD79z766LTTMp3UyHNQ64eC5/c8r+SeQPwWDdO02vOQUs/3PS+vta4Ew8tB/72um14zYys4nXqfktJDRArcRqj1vYU5HH191113NTjZ/G8DF0/YFeLmclOOIu/t7W3xnMJvpJQU3rfS2Hq1x8+NHXft80ePblS+f6iGy25w/67903LZ9fT0JBFxJxENE9GS2mdSvxe1EoiafNf925mujzsy8lyttT/ZtazLCTj+h0/0/Xw+v5iIDgeunnJg3hCiQ0RnTecZRrq7L9RKHiSiHJG8qtZnbmttTWqt7wzOQbAXSorhbG/vltnSR1tra1z6/u2By7Kyx4i+lxp96wxddZwIf4moi6j18HhPz/kzFmhC/EOYZkJu7PFcanjKJAst5QcQERF1jrS4eUZ80S3+HSKSX04oklLKzOjotKfXDnZ01BPlFvp+boOXzb5YF/NvJ1LfQMQHlZSHlJSpcmKNV06sGSWknYTqWySdK4jSc5PNR2l3LRG9mxBvJcLdROQSIRKRQtQ+aiUJdZEIewjVfUr6P5BSfoZI/wXJia3OeO+KE7VEHzp8+DKt1MFynKdCMFrrPuX7L5vus5YODv5BSkGVa0mR0cXcm6fz/bHDh89VnnewKpOIEHU+nx87rjk91t29QQnZX4nZlLO3lFIoffcTJ3Jraa13BhmHSilSSpP0/Wx64OiNJ/ruWHf3Bi3l3xDq3uAwCyFKsSDE74+ewDddDeG6b0ati4FQ9zyvJOAK+e29O3eumO51xoeHr1NajwbCSEpJwvMO5AbGNsyli+DOO++sd3K5u8MCqbx/Jp9Otx6X9noOXoCoD2qtMVgzKWUp9lbKuJzSo1AYGblQ+f6RMHNRSpHwRXGsu3damaIjvYMvQsQJIuqpJZDu+v73G6Twfk2oUUt5eKira8bTRgc7OuqVEA+F4ycVxQdxr5PqO66V5DjOSiJKVRS8cgam1trxPO+cE92/s729sZiZ+DKi9pXvP96/93BNQb+rvX2+knJnoEz4vl+OIamhkZ6u55yUQBKiLWD+FUGnlHTGR945k2uljnZt1EodLcVA/W/O5nlEoXAhaj2mtTbBnnieV2Y2asprSt//mxKd+kr5/p5Cf/dF01JI3Pw1iNgthG+wTKfC9+8/3kym4tGjy0mpFxLRW7WUH0Mp7iDSDxFRLxFp4XskhZCIaEq8ThARHkSlvklEHyTpPBtONYiclSTlFj+f/xi6zn8S4k7Uagi1zmmtyZSZcXllpdZyBFE/Toj3ENHPiegLSnkv9nPj5zmp1Kqu7dsr/tvevXtv9n0vHTCFQMvVWo9q6b3/eAG/zs7OuChmLiWiPwkhjOu6gSQZ0sXcW2iaM0JkOn2V8v2x4NCFtBdXa/eNJ9CcmF8ofICI/OD7QojyeugJ0npKjWb48OHNpHVfoKVXAu1aGy+f/d7g4YOvSvX2vjg7OvqS4ujo9cWJ0evzqdSrZD7zMUT9M63UXgxZZaWUcXHEy+ffTePjTTP2ube2cieX+7AUIhscXtd1A+Ha7qRSz249juu3d8+eluz4+Hu01sOBRq6kItK6Q2bHt8w1Xfbu2rVJOM7esDJQZjzaz+e/ekKXVCbzFq01Bs8aaOdEZEj6rVPFWTIDA5cq3x8K6L5Cs0rJwtjYh8uWxYJ8Pr+IiBYR0VLP885xUqnnZEdHX5IfGXmn8v1dSkqSQuzt6+tb8IR7jIy8SgmRdl2XpPD2FtLp2QT3uZPL/bBaWaqUQij1g+Hh4Skt6EI6faHWWgbfD0oclNaek8t9uDAxsZmIlhHRQiJaXP5ZXigUNmeGh5+vnMKtSkmXiMh3vHvu2b79CUK1/bbbkhP9/e/USg0GZRTBD2pdzI0OzXqe091tbc3CdbeHS0zKe6X8zMRHps3/2tttv5j/e9TaM0Tk5vPfnU1YwRnvXaGVeMgYU6G1ilcF9bjyijWL61WxeCNqPS6EMIiotZI7yU1f097eWpO/tbe32p7nvZAIHw8UpmDPC+n0+wAAtgFY2WzfgkKhsEm47s1E+J9a6x2o9X4iSmvEimZe4muKhPB8rWSvUuoICfErmc9/nJS6jojWwZOJrq6uhBgdvVhr/WFU8scoVacKTnJFMBGpktYfcmfpAhEdUk7hO04u92E/M/rq/Q/c95re7kN7AhdRoDW4nkdKKQeFt8Mr5D6rlHolkXo+SfdqRf7LpOe8n5T8n7LLoyTMpCRCvd3LjE+rT1Sqq2uecvKvIiV3a60xLBTKbitJiI9oId5cLBanjKGN33dfk3Sc/wmeo8KMS4Q2qorZ62taR1K2TtIIQwJNCKE9z8PA6ikUCqZQKJDneeH6GfJK62RQqZ3adz/hzMEsFCc1fIV03d8G7yOlLLndUE94udw/EdGrcyMjz+3Zu/fSdF/f8/yJiRuKmcxHle8/RkQmsFJR65yS8nujoz3L5pL+BnsOnO8W838nivkd4UMdFuxaqT1eMf82knLK0Qv33Xdfk1so/oJCClVwLc9xhHaLn6EajCc/OPw2QiyEarYqNWnK9wtayS5CPECo92ulerRSQ0rKvO/7KmBEgWZcmMjc8+D27fOgnCiw54EHlhbS6fcp4fe6rkuO45DjOKSk3Cd9/+/HiaaraLDc+PDLiWhMCmGC9wpoLLCUUKnvTiWU3PHxjwWZsAFDC5iplJK0Uo5WakgrdYQIu7VS3aj1uOd5vut5yvf9ynsqqW5rbZ3MQPOpoY1ePvs9IkyL8roESmXwPbdY2O95zl+LwsSm6U5bHTxwYFExPXajl8vcLj3PCd41EMa+55FwnUPSyb9LyvxVw7t3N9RWNtttN59/nvTd72qtUr7vk+f7JIRfUJ7zLzOxBtpb223pu39HRK7v+yY4V8FeaK190vKwcCdu7qjKpBwfOHKelOIAEVGhUCClFCLqQSXc/yBSLyeilxPRS7XWb5SO8yHpOT/wPc/ViOQ4TjjDEoXr3pEZG/mQn8veSlrtJCIfQ4QcnKOQG9pHre9Dpf6LiD5HjvNs6ulJwpkMb3R0PRFd6xcKHxLp9M9QqYelkhmllAi/aFAcVma6hlBlpO9lioWCHxCj1pqKxWKF8CtSWimHECcQ9QgRThARqfI6KqVI+X53PpX6JPX0zJ/ucxcmJt5AiA8QUb9WalgpNaaUSiul8kKIImqdIaQUInqI+vd+Pn/BlNcaHt6EiA8RUQYRx7VSGSlljhBzqNVeUsUbqz6/GbU6qJUqaKWzWusx1HqcELNSiIIQIu/7vuO6ruN7XsEpFv1ioeC6rutIITJSyh7tu/+HTuHbvuO82ssMz6mW0rtnT4uW/t9oJXeh1m7AtDUiaqV8JcSo5zgHpO8PSd/PHasGJFJSSu15fy6Ojd3Qceedc174lxke/hgRDSFiRik1obXOSimHlVJjUspRJdUgIg4S0RBp7BeeeNuUysTg+PmI+HtEzGmtc0KIvJSy4Pv+CKHuJ60/1ArHLKXOts64zGa/Q0RFKWUGETNa6xRqTAshBqWUE6h1nhDziJgv7a8qKCkLwvcdz/M84fuu67ouIuay6ewnA21727ZtVnpk5JPl73q+52Vdx/FyudwIahwlogIifm5abuxU5rWo1UEiKiop80oqR0oZ/LhSSk8rNUFEOeG63+zr7Ky20hhK+W2ttS+EcLTWOSKaQI053/cL5fecUFJmtVIFRCyg1gXUmPNLQqDoum5eSjmKiDu9bOEJI+uV53yhXNSbEb6flVLmlVLjSsp9WusBrXVGKZUnomHUaqebz08rVbuQTn8AtRohIk9K6Xme52ql8oiYQ8ScFCJXin1gClH3OIXcB2qVm7jZ9F8QYRcRuVrrYc/1cuX3GSGkcULsJq2n1cdSCPdmRD2KiHnh+66UsiilLEohilLKolYqRYiDqNVDuXT6TbfddlvyGM21xYvZ7EtQ+Q/5vo++71eUWCIsIGJBKZnVWolKaYUQFRd+IPi0Uuj7vhbCL39GTopdIyJKIRyl1FGU8kfa8/6aiK4+njJ+Mjgtvaeorc06evnlsRbOV8QSiYuTixdfAUTnAdEFxNgGXh6mppQCxjmg1hCPx0GXC1nDcz4AoNKxNhaLlbPxDHDOKv8nfG8kZsdu7d+//wcbtmzpnmGgMgHl1iIj3SON3PK5pWzbTsTiCnVsXnOdLRXjjc11iyEG5xVTufuali17/HjB8gWJRFwhJiyi5Lz6Bb7itDTG9CLXy2fql616iJU7sWT7OhfYsYVbgQhVUYwggc9jCVeTl4jbdhPj3DYADVoIZnGugMhwu84jyyAzpthcXz8GCxe6wBiyuZ/eOSn4Pj8ef8n8xYtfoY25lHF+jhWLPUGjVFJKBtABjPrl+MRPxrq6/ves667zTwmNEcVHRkZilmXNi/t+AwouZKMlLCEsAACDSdPQANDY1BRTCpYKzxdNyxfuhSnWqW9HX11yCVtlmExaZMdJGMNj9njdgjrKSSnvu+++dFBUTUDMOdq7jBKJhZ6Lsr4pXvA8j2nXxIExxuoYa4DGOtSygXFmAQCRRQZAAePcQmPioIG4DZ7w/bRIJofWhFoojY+PN83n/Eol0C0Kp8CQcw1KJOoW5JMxfZZHpBYuWfIAMHbcPadhaihC+izDVCMZg8yYPEfL1hbG41YypkGxZCLhxW27uShEvLez86HN111XnOxSHl6yoCm5QoEEVMqzKel4AGBpy07WMc4ZzUMID0JkXCkytm0bIEUxm3Ssrm4IGhrSrDQ0k55w/gqF9UrKeX5BZKWdKCbjqNNCyHrfr4/V1zckmpoM4zwe5zwL9fUTjLET0tTo6OiyJZa1TiFyNCbpaT3BjSkajGlIENkA9THbVty26+LxOPjFolO3fHnPE5SV3t4Vi+bPXwdEEkx8zBeCO362TrGkX29ZdiKZ4DLBJpqamibYCfYjl8stxJyzyWiVlMr3wViOMcLYVhJj9TEjhSCyrKLNG6WKLc7df/8dAgBg283bTMAzurZ/JbHmmr/6hp1I/hUAY0HmajBcM+gPGu4sHhRFA0Cl2W7QMKB0VnAEGHsYAEbJ8x6wXLwPFs8bgc9+1mG33GJOpaw4LQJpaisqe05ySfOFKMR6xti1YNtbEHFJzLYZhBuAVi3o5JTVyugAsG0blFIwdPTIn0Z6Dn+kZcnKkWwq5V/xohel4RQy6GcyBh5+ePXSjRs32g0NCwCAI2ICALRlWUoL4R269957N77oRRPRSkWIMAeKV0dH7ECDn5zPF29cvGbps1i8aaOW8jnE4DLLslkwWiIej4fHpFeGcgYlDZUBgaVRcRizrE6j9Z08Hj8MSnWxePzhJ+P92Jmy0D09PclFixY124gXJRvqrjaMXcWZtUojnmvHYmDK7ZfDwilY/EArKLe3AQBQZIxDAMoC6le+e9AY1gWMHbJse6AuFhsAp3+cLdqQj0g8QoQIZxp233VXw5oLz11kA6uXVv3qmAXLOcH6unnNlxO3zmUA84FBHQAkOeNcTR6pM6mTOWMMWHkeUlmBd4zBo5zxLi7lr4TWDyWIxllz85OuOLIzeVOoUNgEdXXP01pvti1rMzK4gHNrcbiIrPIioc7OQfVxqbuADdxiwIAFnb7znPOjBtUAt2KdAHgkNzz0aM/B7kOH/vQn9+ZbbpHRcYgQIcLpwLZt26y3v/3lyQ1Lzl3csnTl+c1Llm0EFluqpH8uAJ3DLKvRjsXnGWMWMsaBsWNeovAE7HDX8Hg8DuGpCVrrHAfYA8bs5Za1HyyrF1KpR9jixUNn2nqwp8i+Mcr2tYjkkoVYKGyKJ+uvZHWJKxnAWjRmcSwWiwFUGrJOnqkUGkoWCK2gNRFqDQCEAGzMEOUsix+STvGAEv4RBKuLx2mAFdPpkceOFDbccIOIjk+ECBFmi74dO+pWb97cWABYnGBsMxGdl2iqv9QgbCAy8wCgiXHexMuTHRFLo8djMRvKCQYs3HA5EEq2bZNlWYFGDsaYfiJKMw3tyi/ey+rrD8fj/iCw5jQ7w0MX7Km6uR233hq77KabzoNly640Ul/ILbZFaL3ejsUW8XK37eqBf2ErKtjQIO4ERBArJ1KUg4ECyGRJ61401MM4H7Bisf2WRX3e0NjB+pUr+6IjFiFChKlQHBtb3tDSsglse63R+izUeqMVs9cSsLUAsBAAgvgOBYldAX8KfsIDMgOeFuotGfx9FLQeMkR7eCzWrfL53+/58Y8f3fKud6mn2pqxp83mj44ua1iyZJFwxLqYRVsgFrvKEG1gAAu4ZTWEBZIxx8aYW5ZVaYQaNEWtDFd7YvIEcoA8GjNqcZ4GMPuV7zzsI98vpUwtXLhwGGCvy9jmyO0XIcIzAIODg/UrVqxoFIXCIq3UajsePz/R2HgZIq5ljC3hHJYA8PlQLh4PrJrAzRZM8a0WOmHFOTwkUyslGON5BtADKB8jrR8x8eRjsXx+6LNf+9rQLac4Cy4SSLO1oDo6YucvXLgwsWDxpXZjw3MMqnOBsfOA87M45y3BhgNAZfR44MoL/19ARAGxBP8fmM5aazAGybJsx7KsQ0b5PYb4QTsefxQAcpAb64GB8T62ORJSESI8pXnKrbfGLnvDq9dD0/wVAPbZRuqLuMUuQKD1xtBqxpg9aQprGURUSbgKJ2QZYyBowhwg4EXJ5KQ60zEj5WPctgfQl4+42XS7l7EHlm5eWny6rTF7phATQSv3Bt6xsm7lytXoeecygK2QSDyLiNYygGZuWfFwoFApVYk/8fJIjIBwgoBh2IQOtJmgey6iVhbjRQAaMgQD3LImANTDIOW9EG/oBwAXACRjTEVHPUKEM4hXUJsFcE2d4zQ0NiSsC4DFnm0Y2wQAy8CYtcDZEs6t+YGyiogU+Nu01hCLxSq8AREr9ZJBHBsRK3wCiIAH9T/GGM65Y4xRHOBxFOKPVl3dbgAYgeHhHrZixfjTfe3ZM5nwBjs66huXLVuVbG58lp1suIKILgRgFzCLrwh8uyVl5pgZHfhtAwILBFjY1xvOfgnDGKO11oqIkHOejsWsnWD0QdRwmDg/aow/Ep8YHmMrNoxHbCFChFOPbG9vS3NLy3JoSjZJT59rcXO2xa1zIBbfjEjrjMEGy7IZ59wCAB4+40GNT7gOMvz/wd+DzwSKbIU3EIFSyljc6gYGvdyyjoLrbs8p9efmgYHiM9GrwiKSPIbd37+rYeMrnrM5Nm/e2dp1n8Vs6wri1mbOeUuQABF0jwib48FP8Pvg30HWH0CpzjcgzOBaiAZisUorrxQYzBrCo0B8EDjPcxIdwkk/5OfMeLO/2mEbWJTpFyHCbKyezs54wbbn6YaGlQ0tDRfHG1rOMtosA8LzOGdrDOONnPMlAFCZ1VVdXhKc67AFFI79VKdiV2LQgQel5OYvAMAYoNoHwP8IljUoJgqdnT/7n8NPxSSESCCdVtOdGkU+v4IhXGE3JC8nzi8hoqXc4ss5t5pClk/FtWdZViVhIiBaVtV1IjDdgwK28P8HsanS98hDJBcAXMuyhsGo/ShFB4HdZSeTg5Dqyxzt/GP6rOve6ke7FSFCOc7zF69YAI3NjUpZSwjxAs7hfDue3ArGrEciiwE0cMuqr/JeVIRItWcjOMdhaygQRoErP5QRdywFGwyBgRFDNAIAY1zr/3N9/0/G83obly3LMRYpmJFAOgnc+s53xl73uU+ubl664lIAe5kW4mLbtp+tic7hnFemvPJjFdEVwRMQbWDWB4IqEF7V6Z1VlhbFYjZj7Fj/KcYoxQ32GmJHweKHOZn9Kpc63Nc/fqhr6M+5G274YETsEZ72yA0MLKxbMG9zrK5+A4C1UgtxLrdgPef2IgNsFec8caKptsGZDc5kYBmFf1dtDVXGjZcVT6UU2bbNjDGSATxmlNphJ5PdyvMec0ZH98w/66wci9qXRQLpVKIVgH+2UFjkIl9TH4PLIJl8sTbmQs55i9Z6UTx+bGBu2A0QdueFLaKwhVR9CMLposfiWACWxYNTJQAgbwDyRJS2SB9yc/mHjBXrJMsagWJxvKm4O882RAW+EZ5inoqOjhisX98A85MLXdcsthCXJxoS1xgev4oQGy2LLQLgjcaYRHB+wucurORV//043pGKQKoWaCGFU5Ixg4yxNEfcoYV7j0nU74/H46OMsVS0c5FAetLXk/r6WmD58q1g25cZrRcBwEXE2EbLshah1toQ2YFWFY4phVPKw38PW0rhuoSwoAofsvCBJAAwJcE3wo3qMcYMGLAO23GrW2t/tDg4sLcwlB5Zs3WrF21dhDNC+AAwv+/Q+uTyVWeDnVwJgGtAm3OBw3LgsXUAsBYRjWVZsWorJ+xWC1s7tVzn1UIr7LkIny3OORgiiNl2+d+QAqR7gbFO1LpPjYz8ce9jj41suekmN9q9SCCd+Qcsn18ETU0rZLG4kVvWC8m2n8cYW8AA5jHLivGq6uuwtTSVLzvsRghcC9UFdeFrBLGq8OeMQcegGWKl3n7DXIkdvu92MGl6E8lkBiZ2FthZ10WxqQin5ly0tVmZF17WWFe3cBEpszLO4+daDQ1XGMTNADSfW3x5uaA0LDgIAFjQvTpwhYdjPLUKS6cSSGHBE47n8tIIHG2MyViW5XJjHlC+385isSN2MjkyNjZ2dOnSp18NUCSQnoFIdXXNa2xsXJlYvvxKY8zlhLjYYmw9cH42cN4YtnrCQiksiML+6+rDVe0CnKodSagPVvj/kXPuG9RDoESnNuwQ4/wos7HXNnIARocG2JrN6WgXI8wEg4Md9SsWbliruL2Qk7UOCM9mBs7i8di5xrIvMFovCOr6pvIKBHGdak9CWNAEgqVauQu8EOE5QE9wzQEAM2YCtT7IuH2QM9oj8/l2r1Do23XkSOG6667T0U5GAulpj862tviml7zkHKhrWonaP8fi/GJj29cS0WoASFrlIFG1LztIMw+7KoJDWu03Dx/Yao0xXE91jCmUJqUcE3yQAWNyhmAUGB/mHHplZrzDcdzH43E22jDupKNOFBGIWnku9+FmJouL5yWTm6Gp5TID/DwwuJgDrADOGstWT7L0+ZKTrpaVE7ZWplKuwopVOJEobCmFW4SFBBUZY1wAUJzzfaD1g2DMo8BYd7G/v6dp/frRaDcjgRShjGw222I7zlkNLQtfgHH7cgtgCTB2MXA+v1pzDBB0lwhn7IUnR07SBqumSNZyC4aFVLVWWT75LhojgYFrgXlUC3+v4dYh4zqDHPz+oT1HBs+67rpstJtPT4zvv69p0YrzVnixxJI4i60nMOvseOxsA/xyY2gtA4hZlXYEky2S6hhPNWpZMWGBVO1uC75Tfe2w1WUQBQc4Aox1G2MOc8/7s+84jxVtO7V48eJCtKORQIowXc2zs28BbFp9MQp1ocXhauT8YsuylgNAPQDwsOUT1jZrufamm21Uq3/fMe0UgHMGhgh49T0MFgzKEQKrlxgb4px6ue/ucdKZQwWRHx7M6syWLVuidklPEbS1tVnbrr46KSxrRaKx8VmQSFyqjVnDySzgnK0EZi0HzhcGnw9b5wHdhOOcJ6K7WoIoLMiC64Q9AWHrKNRJhYDzCY74uBbiAZZIPG65+jHY+cAhFrnfIoEUYa7cIhQvFovzGxHXYcy6giXrriVD64BoMbOslbx8OkuCiYPWCqobPk6lmZ6IOdRy+YX/v9Z1EdEAkGSMOQCsyDmNGN/pVlJ1WHbdEdu2jxYzAyO99+zMbL755sjt92TRVcetMVjx8vnQUt/sC1gHROvsOF/Pk3WXEfHzgKjJ4jxpAGKc80mWj5QSLMualBgQtlxmIoSqBVHYRRdWlgLLvVLPJ2WOMTbIOB/hjD0KjnO/ADiQkHKILVoUTYaOBFKE0+c+2d/U3LzoPL6oeQtDOh84bVEEl9q2lWDAgIekUbW2Ws0AjpcaGxY4YZdf4BoM+/iDjhXh1Nua1zZm2Bh1lAwNMG4f4trp9XO5I0NjQ4/3Tfi5666LMv3mGq2trfabXn5Vw+q1m86NtSzaYoitMYSrbcbWAuctwO1zACBpDAHnrKaQqKWchIVQdVJBrd6OU7nlwllyYZqsihVpznkvKPEIAt9vMbYvffToQ18999zBWwBMtMuRQIpwpmi72ewCqKtbia77bKuh4TpjWZuJaIFlWUsAIFGtddZy49UaChb20wPApEBx9efDqbTVjCaM6niBQW0AIEMERcb5BOdmv/KKu5SiLtuw/rjKjQ717cmt3BLVfZyQDnbsqCusXdDQtOK8Fq9QWB5nbJWVjG8G277SIC0FoAXc4i0Aky2e6tq2ams4vMfVtT7Hq/eppfDUimWGBU+gDxljhoEozxk7BEJ0aMQHtG0fSWazY2z5cifa7UggRXiK7PH+++5rPPuCC9bGm5ufY4guAmPWIcBzGOeLw3HnWskOtSZWHodxnJAhHc8988TvleJVx35vcij8PjB0hJh1kMViPRbRkJwY7jlyuO/oBVdd9YwNTre3ttrPfe87zk40zT8LY/FzSJsLGJnlAGaJseLnxWKxxcfW3EDQhmq6FvJ0XGvB96fjtgunYocbE2vUBoBxIErbjO0Hxh4Gzo9CofCHzPj4YEtfnxPFgCKBFOFphHR3d3PLqlXrtNZn2Ra70NixFwDj55IxDZZtNwefk1JOqnuKxWJPYCbVw8hmrMVP0Weslusm3OYfAADRaIuBb8ikiCDNOE9z6e5yCt49YNv9zJhU/cjI+NMpJZ1aW3n+Ha9rAVi8yE5iS8yOXWQ1zbsagJ8LRAs5g8XAreZa6xx0qp9pcsFs9zT4M0i9DgunsCJjEPNE5DPOu7nWj6IxO61k8jEoFgdYU9NYdGIjgRThGYSenp7kImOak4sWXWY3Nl5rkNZxTucqQxfHYjFmEMGUtdiwAKmZDj6HDO14Lp5J6b4AwCfXqJBBVLbFewD1o4bYYTRmMAaiW+YKYwOPH+hd/6IX5c54q+e225LPffG16xItzUsx3nA2IZxFqJdZMft8YtaFxpgmzrlVSymoFgrBWtayXOZ678KNg8MKRGUcAwCgUgMW53sN0RHuybu8QnZXwbbTUQeESCBFiPAE989zPvzhdcnm5gtErnCJnYxfZTh/NmfMAqCkZcdi4SSGMLObqctuNlZUmKlWp7aHtfLAGqiMm5eiwDmbIOBDjPMRzs0+Xcju9B19yHHdVP7gweyGG56c5rOUTjdn/Oz8ZLJxTV39vMtMLHYZIa5kDFYBgwXcshYAlDIMDFFlxk51gXR4Dk94XELY9TpX1lGtfQl+h8aAfWwSqmOMERxYFyi9h4DdZ1nQCYcOHWKbN0cCKEIkkCLMgPF0dsb9RYtWAVlrki1NV6JtXwaIK4mxC+1YrK5aO54LzftEIwOqGWCQ0VedaFErQ6sKRUQky2IZ9L1dWuldhttH6uK8G4wah4IcYXNYONne3mpf++z3L4XYvFVItNYYvZghnWsn4lcZbq3nANwANJQnlFYQvF+4A3U4qSCcAl29hrWSE+ZCIIVbXFWtrTFaHybG+ixiu3U2/ztt5NG01sMrV66MklEiRAIpwtzSTbq7e3XLmjUbEfF8xthWHo8/yxizjojQsqx4NeMKM9Kp0oVrMdNarWOqrx1OKa9uPjt54CGb8nvhz1DpYIyAwYwhMwBkHeU29UI+v8d38535ieL4kk2bXMbYcdOLBzs66psXLpzX0NxwLsxbcDEwttEQLecMVgGwFYbz5XyKM3g8S/NEgqf6M8dbv1rXrZU5WWu9ylYZlT+T4gQHAM2f0WJ79Fh2b+evjx7a8q6oCDpCJJAinEZ0dnbGV69e3USuWl8XszbZydillKy7BIxZYFl8DXDeVGbykxIigjhDdaZfWIidSCDNmRUYSmefsmbGGMeURlAXOMAeVGIPanOUGMuBRRI0ADC7HoxaGUtYF4OVuIKMWQoASc55I6uRkVg99O10IjzpNGxxcs4r8Z/gmYLYDxEBIxpHY0bA0IDx1K+EcrsaGxoOQ11dulQAHSFCJJAinEFo27bNetnn/nVpfM2irdyOPwsIL+OJ2KUAfHFYCFUPKgwLo7Bb6FQlUISFYPW/w/GZsKVwoiLPWu8QfD483v7JEEK13rM6zlTVUV4jomHAukHjI2Tzxy2iXYWe8T2/++QH0zffcQdG1B4hEkgRnlJIdXXNa1y2bKXN2LOsuH0R2PHLDcFqIrPEsu15YcYY7iYx1biNuWbM1a6osMVQ7coKnqfa/VidNBA8b3XPtVrvcSqSQaYjMEvPTJW6JIOmQESDlm1J0PoRFGKH5Hx/nTFH4ZFHxqMaoAiRQIrwtEPHrbfGljz72iXL1y/fwuvqLgei84ixrZZtr4BS6xc+lQV1OiyHWp0qqif2huNTtQqKa3U8CI9YqLZUTpVAmir5wAAYDsABTAGQ7jOM7eFaP+5nsw/278wNbLhhQzTuPkIkkCI880A7+urgsqXnIOJGQtxi19VdZBjbTMY0cctqqjW8rTpjbKqGrzMRROHr1XK71bpedWul8N/DQuFEGW7T7fU2G6sv9Bw5AHKAWA/48mFN9HC8se4ApFLdLBrDECESSBEi1Lagzr7xxuWNdXXrYvPmXaeJzucA53DbPh8AGsOMPpwwMVXa91QMPmDyT2YsZzoIEhBs237CewUuzvBQu0kuTjTdxtAeiFmHjevem5uYeLSAOHHWWWdFjWsjRAIpQoRZWVHZ7Nk6mTyfFJ4XS8SeZSzrEjJmHTBmE1Ey3BGg2iIJOpJXF4+e6QKp2nUYuDBrtW4yxhAQ5YGxFAd4EJXaBYz1WRTvhH/80yF2SxT/iRAJpAgR5p5Rt7VZ+a1b5ydte4XV3Hw5WNYNwNhiy7bPBYDlFCLuMBMHgEoHh/BIjTNBINUqBg4EaHjyb1U8TYIxewxAD0fcpfJeu0T/6NHx8fTmaKx8hEggRYjw5CC7p7el+cI1F6NSF1nGbAHb3gSWtQ4RWxhjLHBlBencSj1xeOGkw3GKhVR15/RqN2I4iQIAQGttbNtGADgMiPvAmAcgxg6Bp3az+vq+iAIiRAIpQoQz0YLq6Ihl169vsAWticdoY3zevAvBtq8CxBWGsbN5yMw4Xsfx0yWMwtbQpEGIiGMA0MktKwW+f7cSYnesubkPDh3KsQ1RFlyECBEiPCXR3tpq+7ncBiJ6OwrxDUJ8EBHziKioClprMsZM+jkejDGEiJP+rbUmIiJEfML3g39LKasv5RLRAVL4XSL6CHnquuHduxui3YsQWUgRIjyNaZ/y+YUQjy/QPp3FOD6LJZOXc4udbwAWc84XBR8MEgjCI9mDmE51ejcAgFKqkg0XHtkR/FkZwYBIQDTEOB/iwPeh7z9i2cl7IQ7jsHNnim2J+sBFiBAhwjMSHbfeGht6tGuxKhSuJdKfRl/+mBD7lVKB1aSJiEzZ6gl+lFKVP8PWVGAxaUTCsgWFiC5pfT8qdStp/SEaz53X1tYWj1Y/QoTIQooQYUoM37W7Ydk1568Gy1ohit6WRH1ii7GsZxHRQsu25wOUZhMFh6jGMMEcAOQ5wBHQeg8QvxsSdj8Ui8OsqWk0WuEIESKBFCHCrJHt61vA7eSFTUsWXK2JzuPGrAJuLeeMNQDjaLQe4DY/CsCP6qxzn+OkH25evTrDGKNo9SJEiARShAinDPmursVNy9cuB87iKgaghoeHGtauHYpWJkKEmeP/BwTJH358mYyAAAAAAElFTkSuQmCC" alt="Ordo Realitas" class="emblema">';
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
      const AT = ["agi", "for", "int", "pre", "vig"];
      const PER = [
        ["Acrobacia", "agi", 1],
        ["Adestramento", "pre", 2],
        ["Artes", "pre", 2],
        ["Atletismo", "for", 0],
        ["Atualidades", "int", 0],
        ["Ciências", "int", 2],
        ["Crime", "agi", 3],
        ["Diplomacia", "pre", 0],
        ["Enganação", "pre", 0],
        ["Fortitude", "vig", 0],
        ["Furtividade", "agi", 1],
        ["Iniciativa", "agi", 0],
        ["Intimidação", "pre", 0],
        ["Intuição", "pre", 0],
        ["Investigação", "int", 0],
        ["Luta", "for", 0],
        ["Medicina", "int", 0],
        ["Ocultismo", "int", 2],
        ["Percepção", "pre", 0],
        ["Pilotagem", "agi", 2],
        ["Pontaria", "agi", 0],
        ["Profissão", "int", 2],
        ["Reflexos", "agi", 0],
        ["Religião", "pre", 2],
        ["Sobrevivência", "int", 0],
        ["Tática", "int", 2],
        ["Tecnologia", "int", 2],
        ["Vontade", "pre", 0],
      ];
      let A,
        timerA,
        filaA = Promise.resolve();
      const get = (o, p) => p.split(".").reduce((a, k) => a?.[k], o);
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
      onhashchange = rota;
      rota();
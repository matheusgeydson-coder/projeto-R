// Adaptador de persistencia: Supabase remoto ou implementacao local para desenvolvimento.
// Use somente a chave publica anon/publishable; politicas RLS devem proteger os dados remotos.
      const URL_SB = "https://SEU-PROJETO.supabase.co",
        KEY = "SUA_CHAVE_ANON";
      export const LOCAL = URL_SB.includes("SEU-PROJETO") || KEY === "SUA_CHAVE_ANON";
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
            ["Transtornados", "◉", "#a3222b"],
            ["Ordem", "▣", "#8d8d8d"],
            ["Luzidios", "☀", "#ffffff"],
            ["Bastidores do Anfitrião", "☾", "#6c5a9c"],
            ["Seita das Mascaras", "✠", "#a8803a"],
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

// Cliente compartilhado pelas telas; o seletor facilita localizar os elementos do HTML.
export const sb = LOCAL ? bancoLocal() : supabase.createClient(URL_SB, KEY);
export const $ = (seletor) => document.querySelector(seletor);
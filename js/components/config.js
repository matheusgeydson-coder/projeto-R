// Configurações declarativas dos formulários e fichas; mantidas fora da lógica das telas.
const f = (k, n, t = "text", o) => ({ k, n, t, o });
const textos = (a) => a.map(([k, n]) => f(k, n, "area"));
      export const ST = {
        rascunho: "Rascunho",
        pendente: "Aguardando análise",
        aprovado: "Aprovado",
        rejeitado: "Rejeitado",
        arquivado: "Arquivado",
      };
      export const AM = ["Baixo", "Moderado", "Alto", "Crítico", "Extremo"];
      export const E = [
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
      export const ATR = ["agi", "for", "int", "pre", "vig"];
      export const PER = [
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
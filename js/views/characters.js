import { escapeHtml } from "./html.js";

// Cartões e listas agrupadas por status para as telas de personagens.
export function characterCardTemplate({ person, group, statusLabel, portrait }) {
  return `<a class="card" style="--c:${escapeHtml(group.cor)}" href="#ficha/${person.id}">${portrait}<h3>${escapeHtml(person.dados.nome || "Sem nome")}</h3>${escapeHtml(person.dados.codinome)}<br>${escapeHtml(group.simbolo)} ${escapeHtml(group.nome)}<br>${escapeHtml(person.numero)}<br><b>${escapeHtml(statusLabel)}</b></a>`;
}

export function characterListTemplate({ title, sections }) {
  return `<h1>${escapeHtml(title)}</h1>${sections
    .map(
      ({ label, count, cards }) =>
        `<h2>${escapeHtml(label)} (${count})</h2><div class="grade">${cards}</div>`,
    )
    .join("")}`;
}

// Um campo é configurado por metadados, mas o HTML fica fora do controlador.
export function characterFieldTemplate({ field, value, groups }) {
  const { k, n, t, o } = field;
  const safe = escapeHtml(value);
  let control;
  if (t === "area") {
    control = `<textarea data-k="${k}">${safe}</textarea>`;
  } else if (t === "select" || t === "grupo") {
    const options =
      t === "grupo"
        ? groups.map((group) => [group.id, `${group.simbolo} ${group.nome}: ${group.descricao}`])
        : o.map((option) => [option, option]);
    control = `<select data-k="${k}"><option value="">Selecione</option>${options
      .map(
        ([optionValue, label]) =>
          `<option value="${escapeHtml(optionValue)}" ${optionValue == value ? "selected" : ""}>${escapeHtml(label)}</option>`,
      )
      .join("")}</select>`;
  } else if (t.startsWith("foto")) {
    control = `<input type="file" accept="image/png,image/jpeg,image/webp" ${t === "fotos" ? "multiple" : ""} onchange="envia(this,'${k}')"><small>${[].concat(value || []).length} imagem(ns) anexada(s)</small>`;
  } else {
    control = `<input type="${t}" data-k="${k}" value="${safe}">`;
  }
  return `<label>${escapeHtml(n)}${control}</label>`;
}

export function characterEditorTemplate({ person, step, steps, body, operator, canSubmit }) {
  const finalStep = step === steps.length;
  return `<h1>Registro ${escapeHtml(person.numero)}</h1>${[
    ...steps,
    "Revisão",
  ]
    .map(
      (name, index) =>
        `<button class="${index === step ? "on" : ""}" onclick="ir(${index})">${index + 1}. ${escapeHtml(name)}</button>`,
    )
    .join("")}<small id="salvo"></small><div id="corpo" class="${finalStep ? "" : "form"}">${body}</div>${step ? `<button onclick="ir(${step - 1})">Voltar</button>` : ""}${finalStep ? `<button onclick="salvarSair()">${operator ? "Salvar" : "Salvar sem enviar"}</button>${person.status !== "pendente" && canSubmit ? '<button onclick="enviar()">Enviar para registro</button>' : ""}` : `<button onclick="ir(${step + 1})">Avançar</button>`}`;
}

// Documento de personagem (visualização e exportação para impressão/PDF).
export function characterDocumentTemplate({
  person,
  group,
  threatLevels,
  statuses,
  sections,
  portrait,
  gallery,
}) {
  const data = person.dados;
  const level = threatLevels.indexOf(person.ameaca) + 1;
  const datum = (label, value) =>
    value ? `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>` : "";
  const sectionHtml = sections
    .map(({ title, fields }) => {
      const content = fields
        .filter(({ key }) => data[key])
        .map(
          ({ key, label }) =>
            `<h4>${escapeHtml(label)}</h4><p>${escapeHtml(data[key])}</p>`,
        )
        .join("");
      return content ? `<section><h3>${escapeHtml(title)}</h3>${content}</section>` : "";
    })
    .join("");

  return `<article class="doc" style="--g:${escapeHtml(group.cor)}">
<header><span>${escapeHtml(group.simbolo)} ${escapeHtml(group.nome)}</span><span>${escapeHtml(person.numero)}</span></header>
<div class="topo"><figure>${portrait || "<div>Sem retrato</div>"}</figure>
<div><div class="selo">Confidencial</div><h2>${escapeHtml(data.nome || "Indivíduo não identificado")}</h2>${data.codinome ? `<p class="apelido">“${escapeHtml(data.codinome)}”</p>` : ""}
<dl>${datum("Idade", data.idade)}${datum("Origem", data.origem)}${datum("Altura", data.altura)}${datum("Classe", data.classe)}${datum("Elemento", data.elemento)}${datum("NEX", data.nex && `${data.nex}%`)}${datum("Classificação", data.classificacao)}${datum("Paradeiro", data.paradeiro)}${datum("Status", statuses[person.status])}</dl></div></div>
<div class="ameaca">Ameaça: <b>${escapeHtml(person.ameaca || "não avaliada")}</b><div>${threatLevels.map((_, index) => `<i class="${index < level ? "cheio" : ""}"></i>`).join("")}</div></div>
${sectionHtml}${gallery ? `<section><h3>Evidências fotográficas</h3><div class="grade">${gallery}</div></section>` : ""}${person.agente ? `<div class="rodape">Relatório redigido por<br><b>${escapeHtml(person.agente)}</b></div>` : ""}</article>`;
}

export function groupCardsTemplate(groups) {
  const labels = { nome: "Nome", simbolo: "Símbolo", cor: "Cor", descricao: "Descrição" };
  return `<h1>Grupos</h1><div class="grade">${groups
    .map(
      (group) =>
        `<div class="card" style="--c:${escapeHtml(group.cor)}">${Object.entries(labels)
          .map(
            ([key, label]) =>
              `<label>${label}<input id="${key}${group.id}" type="${key === "cor" ? "color" : "text"}" value="${escapeHtml(group[key])}"></label>`,
          )
          .join("")}<button onclick="salvaGrupo(${group.id})">Salvar grupo</button></div>`,
    )
    .join("")}</div>`;
}

export function characterAdminTemplate({ person, user, observations }) {
  return `<section class="adm"><h2>Administração</h2><label>Agente redator do relatório<input id="agente" maxlength="80" value="${escapeHtml(person.agente)}"></label><button onclick="salvaAgente('${person.id}')">Salvar agente</button><p>Conta responsável: <a href="#usuario/${user.id}">${escapeHtml(user.nome || user.email)}</a></p>${["aprovado", "rejeitado", "arquivado"]
    .map(
      (status) =>
        `<button onclick="status('${person.id}','${status}')">${{ aprovado: "Aprovar", rejeitado: "Rejeitar", arquivado: "Arquivar" }[status]}</button>`,
    )
    .join("")}${observations.map((item) => `<p>${escapeHtml(item.texto)}</p>`).join("")}<label>Observação administrativa (visível só a operadores)<textarea id="obs"></textarea></label><button onclick="anotar('${person.id}')">Adicionar observação</button></section>`;
}

export function characterActionsTemplate({ person, canEdit }) {
  return `<button onclick="print()">Exportar PDF</button>${canEdit ? `<button onclick="etapa=0;location.hash='editar/${person.id}'">Editar</button><button onclick="excluir('${person.id}')">Excluir</button>` : ""}`;
}

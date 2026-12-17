import { escapeHtml } from "./html.js";

export function agentInputTemplate({
  path,
  type = "text",
  placeholder = "",
  value,
}) {
  return `<input data-p="${path}" type="${type}" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}">`;
}

export function agentLabelTemplate({ label, input, className = "" }) {
  return `<label class="${className}">${escapeHtml(label)}${input}</label>`;
}

export function agentRowsTemplate(rows) {
  return rows
    .map(
      (row) =>
        `<div class="lin" style="--c:${row.length}">${row.join("")}</div>`,
    )
    .join("");
}

export function agentStepTemplate({ path, input }) {
  return `<div class="passo"><button type="button" aria-label="Diminuir" onclick="mexe('${path}',-1)">−</button>${input}<button type="button" aria-label="Aumentar" onclick="mexe('${path}',1)">+</button></div>`;
}

export function agentAttributeTemplate({ name, step }) {
  return `<div class="atr">${escapeHtml(name.toUpperCase())}${step}</div>`;
}

export function agentStatusTemplate({ entries, step }) {
  return entries
    .map(
      ([label, key]) =>
        `<div>${escapeHtml(label)} (atual / máx.)<div class="lin" style="--c:2">${step(key)}${step(key + "m")}</div></div>`,
    )
    .join("");
}

export function agentDefenseTemplate({
  equipment,
  other,
  protection,
  resistance,
}) {
  return `<div>Defesa <b id="def"></b> = 10 + AGI + <div class="lin" style="--c:2">${equipment}${other}</div></div>${protection}${resistance}`;
}

export function agentInventoryTemplate({ statistics, rows }) {
  return `<div class="g3">${statistics}</div>${rows}`;
}

export function agentDescriptionTemplate(fields) {
  return fields
    .map(
      ({ key, label, value }) =>
        `<label>${escapeHtml(label)}<textarea data-p="${key}">${escapeHtml(value)}</textarea></label>`,
    )
    .join("");
}

export function agentTabsTemplate(groups, active, labels) {
  return groups
    .map(
      (group, index) =>
        `<button class="${index === active ? "on" : ""}" onclick="aba(${index})">${group.length > 1 ? "Ficha" : escapeHtml(labels[group[0]])}</button>`,
    )
    .join("");
}

export function skillRowTemplate({
  name,
  attribute,
  flags,
  trained,
  otherInput,
}) {
  return `<div class="per" data-r="${name},${attribute}"><span>${escapeHtml(name)}${flags & 2 ? "*" : ""}${flags & 1 ? "+" : ""}</span><b>${escapeHtml(attribute.toUpperCase())}</b><select data-p="pericias.${name}.t">${[
    "Destreinado",
    "Treinado +5",
    "Veterano +10",
    "Expert +15",
  ]
    .map(
      (label, index) =>
        `<option value="${index * 5}" ${trained == index * 5 ? "selected" : ""}>${label}</option>`,
    )
    .join("")}</select>${otherInput}<output></output></div>`;
}

// Cartões de agentes, com separação entre NPCs e personagens de jogadores.
export function agentListTemplate({ agents, operator, profiles }) {
  const profileName = (id) =>
    profiles.find((profile) => profile.id === id)?.nome || "?";
  const card = (agent) =>
    `<a class="card" href="#agente/${agent.id}"><h3>${escapeHtml(agent.dados.nome || "Sem nome")}</h3>${escapeHtml(agent.dados.classe || "Classe não definida")} ${agent.dados.nex ? `${escapeHtml(agent.dados.nex)}%` : ""}<br>${escapeHtml(agent.numero)}${operator && agent.tipo === "player" ? `<br>Jogador: ${escapeHtml(profileName(agent.dono))}` : ""}</a>`;
  const section = (title, items) =>
    `<h2>${title} (${items.length})</h2><div class="grade">${items.map(card).join("")}</div>`;

  return `<h1>Agentes</h1><button onclick="novoAgente()">Novo agente${operator ? " catalogado" : ""}</button>${
    operator
      ? section(
          "Agentes catalogados",
          agents.filter((agent) => agent.tipo === "npc"),
        ) +
        section(
          "Agentes dos players",
          agents.filter((agent) => agent.tipo === "player"),
        )
      : section("Meus agentes", agents)
  }`;
}

// Esqueleto HTML da ficha; os campos repetidos são preparados pelo módulo de domínio.
export function agentSheetTemplate({
  agent,
  character,
  attributes,
  status,
  defense,
  skills,
  attacks,
  rituals,
  inventory,
  description,
}) {
  return `<h1>${agent.tipo === "npc" ? "Agente catalogado" : "Agente de player"} ${escapeHtml(agent.numero)}</h1><small id="salvo"></small><div class="abas" id="abas"></div><div class="ag">
<section><div class="barra">Personagem</div><div class="g3">${character}</div></section>
<section><div class="barra">Atributos</div><div class="g5">${attributes}</div></section>
<section><div class="barra">Status</div><div class="g3">${status}</div><div class="g3">${defense}</div></section>
<section><div class="barra">Perícias</div>${skills}<small>+ penalidade de carga · * somente treinada · 2↓ = rola 2d20 e fica o pior</small></section>
<section><div class="barra">Ataques</div>${attacks}</section>
<section><div class="barra">Habilidades e rituais</div>${rituals}</section>
<section><div class="barra">Inventário</div>${inventory}</section>
<section><div class="barra">Descrição</div>${description}</section></div>
<div class="rodapeab"><button onclick="aba(ab-1)">‹ Anterior</button><button onclick="aba(ab+1)">Próxima ›</button></div><button onclick="print()">Exportar PDF</button><button onclick="excluirAgente('${agent.id}')">Excluir</button>`;
}

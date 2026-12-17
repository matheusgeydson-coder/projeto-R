import { escapeHtml } from "./html.js";

export const loadingTemplate = () =>
  '<p>Digitalizando arquivos…</p><div class="scan"></div>';

export function historyItemTemplate({ date, number, action, author }) {
  return `<p>${escapeHtml(date)}: ${escapeHtml(number)}, ${escapeHtml(action)} (${escapeHtml(author)})</p>`;
}

// Elementos comuns ao redor das telas autenticadas.
export function navigationTemplate({ operator, local }) {
  return `<a href="#">Terminal</a><a href="#novo">Criar personagem</a><a href="#registros">Meus registros</a><a href="#agentes">Agentes</a>${operator ? '<a href="#central">Central de Inteligência</a><a href="#usuarios">Usuários</a><a href="#grupos">Grupos</a>' : ""}${local ? '<a href="javascript:trocar()">Trocar perfil</a>' : ""}`;
}

export function terminalTemplate({ user, operator }) {
  return `<div class="selo">Acesso autorizado</div><h1>Terminal de catalogação</h1><p>${escapeHtml(user.nome || user.email)}, credencial de ${escapeHtml(user.role)}, código ${escapeHtml(user.id.slice(0, 8))}. Todo indivíduo ligado ao ocultismo deve ser registrado.</p><div class="grade"><a class="card" href="#novo">Catalogar indivíduo</a><a class="card" href="#registros">Consultar meus registros</a><a class="card" href="#agentes">Fichas de agentes</a>${operator ? '<a class="card" href="#central">Abrir Central de Inteligência</a>' : ""}</div>`;
}

export function usersTemplate(users) {
  return `<h1>Usuários</h1>${users
    .map(
      (user) =>
        `<p><a href="#usuario/${user.id}">${escapeHtml(user.nome || user.email)}</a> (código ${escapeHtml(user.id.slice(0, 8))}, ${escapeHtml(user.role)})</p>`,
    )
    .join("")}`;
}

// Painel do operador: filtros, resultados e histórico de alterações.
export function intelligenceCenterTemplate({ groups, threats, statuses, users, history }) {
  const optionList = (id, label, options) =>
    `<select id="${id}" aria-label="${label}"><option value="">${label}</option>${options
      .map(([value, text]) => `<option value="${escapeHtml(value)}">${escapeHtml(text)}</option>`)
      .join("")}</select>`;
  return `<h1>Central de Inteligência</h1><input id="b" placeholder="Nome, codinome ou número">${optionList("fg", "Todos os grupos", groups)}${optionList("fa", "Todas as ameaças", threats)}${optionList("fs", "Todos os status", statuses)}${optionList("fu", "Todos os usuários", users)}<div id="res" class="grade"></div><h2>Histórico de alterações</h2>${history}`;
}

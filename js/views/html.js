// Funções comuns de apresentação usadas pelos módulos de telas.
export const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) =>
    `&#${character.charCodeAt(0)};`,
  );

export const imageTemplate = (source, alt = "") =>
  source ? `<img src="${escapeHtml(source)}" alt="${escapeHtml(alt)}">` : "";

export const renderSelect = (id, label, options, escape = escapeHtml) =>
  `<select id="${id}" aria-label="${label}"><option value="">${label}</option>${options
    .map(([value, text]) => `<option value="${escape(value)}">${escape(text)}</option>`)
    .join("")}</select>`;

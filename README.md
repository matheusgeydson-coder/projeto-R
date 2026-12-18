# Arquivo Paranormal

Aplicação web para catalogar personagens e agentes de um arquivo paranormal. A interface é uma SPA leve, escrita em HTML, CSS e JavaScript nativo, sem etapa de build.

## Começar a desenvolver

1. Abra o terminal na pasta do projeto.
2. Inicie um servidor HTTP local: `python -m http.server 8000`.
3. Acesse `http://localhost:8000` no navegador.

Sirva os arquivos por HTTP em vez de abrir `index.html` diretamente: os módulos JavaScript e alguns recursos do navegador não funcionam corretamente com `file://`.

## Estrutura

```text
.
├── index.html                 # Documento de entrada da SPA
├── css/
│   ├── style.css              # Manifesto: importa os módulos de estilo
│   ├── global.css             # Tipografia, navegação, layout e controles
│   ├── components.css         # Componentes compartilhados
│   ├── characters.css         # Fichas e formulários de personagens
│   ├── agents.css             # Ficha de agente e responsividade
│   ├── auth.css               # Tela de autenticação
│   └── print.css              # Regras de impressão/PDF
├── imgs/                      # Imagens estáticas
└── js/
    ├── app.js                 # Inicialização, estado e roteamento da SPA
    ├── config/
    │   └── schema.js          # Campos, etapas, status e perícias
    ├── services/
    │   └── backend.js         # Adaptador Supabase e modo local
    └── views/                 # Templates HTML das áreas da interface
```

## Dados e configuração

Sem credenciais reais, o adaptador inicia em **modo local** e salva os dados em `localStorage` (`arquivo`). Esse modo é útil para desenvolvimento em um único navegador; não sincroniza entre dispositivos nem substitui autenticação ou permissões de produção.

Para conectar um projeto Supabase, configure `URL_SB` e `KEY` em `js/services/backend.js` com a URL e a chave pública `anon`/`publishable` do projeto. Nunca coloque uma chave `service_role` no navegador. A aplicação também carrega a biblioteca Supabase pelo CDN em `index.html`.

O backend remoto precisa disponibilizar as tabelas e políticas usadas pela interface (`profiles`, `grupos`, `personagens`, `agentes`, `observacoes`, `historico`), o bucket `fotos` e a função RPC `virar_mestre`. Configure e revise as políticas de acesso no Supabase antes de usar dados reais; a chave pública não substitui essas políticas.

## Organização do código

- **`app.js`** coordena a sessão, o roteamento por hash e as ações das telas. As regras de apresentação ficam em `views/`; as opções dos formulários ficam em `config/schema.js`; o acesso a dados fica em `services/backend.js`.
- O script de entrada continua sendo clássico (não `type="module"`) porque os templates atuais chamam ações por atributos `onclick`/`onchange`. Ele carrega os módulos internos com `import()` e essas ações dependem de funções expostas no escopo global. Ao migrar para módulos estritos ou listeners explícitos, converta os templates e os respectivos eventos juntos.
- Os templates recebem dados e retornam HTML. Valores dinâmicos devem passar por `escapeHtml` (`views/html.js`) antes de entrar em conteúdo HTML.
- Mantenha arquivos de texto em UTF-8 e comentários voltados ao **porquê**, às regras de negócio e às dependências entre módulos — evite comentários que apenas repetem a linha de código.
- CSS novo deve entrar no módulo da área responsável; atualize `css/style.css` somente para incluir um novo módulo global.

## Rotas principais

A aplicação usa fragmentos de URL: `#` (terminal), `#novo`, `#registros`, `#agentes`, `#central`, `#grupos`, `#editar/<id>`, `#ficha/<id>` e `#agente/<id>`. O acesso a algumas rotas depende do perfil e das políticas do backend.

## Estado do projeto

Não há bundler, gerenciador de dependências, suíte de testes ou pipeline de lint configurados. O Supabase é carregado via CDN. Ao adicionar tooling, faça-o de forma incremental e documente os comandos de desenvolvimento e validação aqui.

Como próxima etapa de evolução, extraia do controlador principal os fluxos de personagens e agentes para módulos próprios. Faça isso junto da migração dos handlers HTML inline para listeners explícitos; essa dependência está documentada para evitar uma divisão que quebre os botões existentes.

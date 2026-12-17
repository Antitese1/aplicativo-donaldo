# Shape 12 · Aplicativo Donaldo

O aluno consulta o treino do dia, registra séries e cargas e faz a avaliação de movimento.
O personal prepara rotinas, acompanha a frequência e revisa avaliações.

Esta edição pública reúne a aplicação web de Donaldo Monteiro e uma demonstração com dados
fictícios. A cópia tem histórico próprio e não contém as configurações do ambiente original,
o banco, as migrações ou as anotações internas. O código das funções de servidor está em
`supabase/functions/`. Não há binários nativos nesta edição.

## Planejamento

Consulte o [roadmap para web, Android e iOS](ROADMAP.md) e a [prévia de interface](prototypes/preview.png). Para interagir, abra `prototypes/preview.html` localmente após clonar a pasta. A proposta está separada das telas atuais.

## Experimentar no computador

Com Python 3.10 ou superior, na raiz desta pasta, execute

```sh
python3 scripts/demo.py
```

Abra o [app do aluno](http://127.0.0.1:8091/treinos/aluno.html) ou o
[painel do personal](http://127.0.0.1:8091/treinos/). A barra da demonstração permite
alternar os perfis no mesmo navegador. Recarregue a outra aba se estiver usando duas.

Abra o [seletor da demonstração](http://127.0.0.1:8091/_demo/). Se a porta estiver ocupada,
passe `--port 8092` e abra o endereço exibido pelo script. Use Ctrl+C para encerrar.
Reinicie após alterar o código. A demonstração usa uma pasta temporária e substitui o
cliente Supabase por uma simulação. Não precisa de conta, npm ou chave.

Use somente dados fictícios. Os registros ficam neste navegador. Para recomeçar, use
o link no fim do seletor. A simulação cobre dados, acesso e respostas do assistente.
Fontes, MediaPipe e vídeos externos podem exigir internet. Os atalhos sociais abrem
serviços externos. A demonstração não valida a entrega de convites nem as permissões do banco.

| Área                   | Rota na demonstração                 |
| ---------------------- | ------------------------------------ |
| Aluno                  | `/treinos/aluno.html`                |
| Personal               | `/treinos/`                          |
| Avaliação em andamento | `/?a=demojuliana3`                   |
| Avaliação concluída    | `/?a=demolucas0`                     |
| Revisão do professor   | `/painel.html`                       |
| Inscrição em desafio   | `/treinos/cadastro.html?c=desafio30` |

## Ambiente próprio

Para integrar um backend compatível fora da demonstração, copie `config.example.js` para
`config.js` e `treinos/app-config.example.js` para `treinos/app-config.js`. Configure a URL
e a chave pública do seu Supabase, o nome do produto e os canais de suporte. Esses arquivos
locais são ignorados pelo Git. Não coloque segredos em arquivos enviados ao navegador.

No ambiente das funções Deno, configure `APP_ORIGIN` com a origem HTTPS do site sem caminho,
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e, para o assistente, `ANTHROPIC_API_KEY`.
É preciso provisionar separadamente tabelas, procedimentos, políticas de acesso, arquivos
privados e redirecionamentos de autenticação. A cópia sozinha não cria esse ambiente.
Sirva o front na raiz do domínio e mantenha os arquivos internos fora do site.

## Verificações

Use Node.js 22.13+ ou 24+ e npm para as ferramentas locais.

```sh
npm ci
npm run check
```

`npm run lint:fix` e `npm run format` aplicam correções. O ESLint verifica os módulos JS
e o Prettier preserva os arquivos legados listados em `.prettierignore` durante a migração.
No VS Code, instale as extensões ESLint e Prettier para usar a configuração ao salvar.

Para conferir a demonstração, inicie um treino, altere uma carga, marque a série e recarregue.
Verifique se ambas persistiram. No painel de avaliação, busque Lucas, abra a ficha e compare
o estado com o link de avaliação concluída.

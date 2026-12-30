# Cruzadas EDU

Transforme uma lista de perguntas e respostas em palavras cruzadas prontas para imprimir. O gerador monta grades de até 10 × 10, marca os limites entre respostas vizinhas e reserva uma casa numerada para cada pista. Funciona localmente, sem dependências externas.

<p align="center"><img width="332" src="examples/grade.svg" alt="Gabarito da atividade de astronomia com nove palavras cruzadas"></p>

## Experimente

Baixe o projeto e abra [a atividade de astronomia](examples/astronomia.html) no navegador. Imprima com o gabarito fechado para distribuir o exercício. Para imprimir as respostas em uma página separada, abra o gabarito antes de imprimir. O HTML contém a solução e serve para estudo, inclusive offline.

Com Node.js 20 ou superior, execute na raiz do projeto.

```sh
node cli.mjs examples/astronomia.json --html > atividade.html
node cli.mjs examples/astronomia.json > grades.json
node cli.mjs examples/astronomia.json --sem-barras --html > tradicional.html
node --test tests/*.test.mjs
```

Para ler da entrada padrão, use `-` como nome do arquivo. A opção `--sem-barras` exige espaço entre letras vizinhas sem ligação, o que pode gerar mais grades. Erros saem em stderr com código 1.

## Crie uma atividade

Use uma lista JSON em UTF-8 com identificadores únicos. Cada item precisa de uma resposta e de uma pista. Uma lista mínima cabe em duas linhas de dados.

```json
[
  {"id": "a", "answer": "Água", "clue": "Substância que forma os oceanos."},
  {"id": "b", "answer": "Gelo", "clue": "Estado sólido da água."}
]
```

As letras entram na grade em maiúsculas, sem acentos, espaços ou pontuação. O gabarito por extenso conserva a grafia original. Cada resposta precisa ter de 1 a 9 caracteres após a normalização para A–Z e 0–9.

## Use a biblioteca

```js
import {generate, validate, renderHTML, renderSVG} from './src/index.mjs';

const groups = generate([
  {id: 'a', answer: 'Água', clue: 'Substância que forma os oceanos.'},
  {id: 'b', answer: 'Gelo', clue: 'Estado sólido da água.'}
]);

const [{board, entries}] = groups;
console.log(validate(board, entries)); // []
const answerKey = renderSVG(groups[0], {answers: true});
const worksheet = renderHTML(groups);
```

| Função | Retorno |
| --- | --- |
| `generate(entries, options?)` | Lista de grupos. Cada grupo tem as entradas, a grade `board` e uma representação por eixos em `layout`. |
| `validate(board, entries)` | Lista de falhas geométricas para grades na estrutura retornada pelo gerador. Vazia se os testes passam. |
| `normalize(text)` | Texto usado para posicionar as letras. |
| `renderSVG(group, {answers})` | Uma grade em SVG. A opção de respostas vem desativada. |
| `renderHTML(groups)` | Atividade HTML com pistas numeradas e gabaritos recolhíveis. |

As coordenadas começam em zero no canto superior esquerdo. Em `board`, `placements` lista os caminhos, `cells` distingue letras e pistas, e `bars` marca os limites à direita ou abaixo de uma casa. O JSON traz as respostas e preserva os campos extras de cada entrada. Revise os dados antes de compartilhá-lo.

## Como o encaixe funciona

1. O algoritmo começa pelas palavras mais compridas e procura letras comuns para os cruzamentos.
2. Ele favorece cruzamentos e penaliza a expansão da grade. Os empates seguem a ordem de entrada.
3. Se sobrar uma palavra, tenta trazer uma parceira de uma grade anterior sem desconectá-la.
4. A saída precisa cobrir todos os identificadores uma única vez. Se não achar uma solução, o gerador indica o problema e interrompe a montagem.

O método é heurístico. Uma falha de encaixe pode ser resolvida mudando a ordem das palavras de mesmo tamanho ou incluindo uma palavra de ligação. O algoritmo não garante o menor número de grades. Para listas grandes, `{window: 50}` limita a busca inicial, com exceção de uma grade ainda sem par. Use `{conventionalOnly: true}` para o modo sem barras.

## Origem e verificação

A geometria veio do Estudo Quest, aplicativo de estudo em português desenvolvido com assistência de IA. Na extração do módulo, uma comparação local com a implementação original produziu resultados idênticos em 215 conjuntos que totalizam 2.355 entradas. Essa comparação usa uma coleção privada. O exemplo, os testes e os dados de astronomia incluídos aqui são independentes dessa coleção. O projeto público começa nesta versão.

## Contribuições

Para relatar uma falha, inclua uma pequena lista inventada que a reproduza, a versão do Node e o resultado esperado. Para alterar a geometria, acrescente um teste e confira os cenários com e sem barras. Rode `node examples/build.mjs` para atualizar as saídas do exemplo. Use apenas conteúdo próprio ou autorizado.

## Licença

[MIT](LICENSE).

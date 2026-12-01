# vão arquitetura

Site conceitual de um estúdio de arquitetura fictício, feito para portfólio.

A página conta a visita a uma casa guiada pelo scroll:

1. **Fachada** da Casa Ipê, ilustrada em SVG.
2. **Zoom** pela janela da sala: o `viewBox` do SVG é interpolado em escala logarítmica, então a imagem nunca perde nitidez.
3. **Tour pelos cômodos** (sala, cozinha, suíte, área gourmet) em uma faixa horizontal fixa na tela, com parallax em camadas e pausa em cada ambiente.
4. **Planta baixa** que se desenha linha por linha (`stroke-dashoffset` + `pathLength="1"`).
5. Estúdio, processo, projetos e contato.

## Stack

HTML, CSS e JavaScript puro. Sem dependências e sem build.

```
index.html      estrutura e todas as ilustrações SVG
css/style.css   estilos
js/main.js      animações guiadas pelo scroll, planta, projetos e formulário
assets/logo.svg logotipo
```

## Rodar localmente

Abra o `index.html` no navegador, ou sirva a pasta:

```bash
python3 -m http.server 8000
```

## Como funciona o scroll

Cada seção animada é alta (ex.: `900vh`) e tem um filho `position: sticky` de `100vh`. O script calcula o progresso de 0 a 1 da seção e suaviza com interpolação linear a cada frame. Com `prefers-reduced-motion`, a suavização é desligada.

## Publicar no GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → branch `main`, pasta `/ (root)`.

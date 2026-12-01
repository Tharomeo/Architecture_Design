# vão arquitetura

Site conceitual de um estúdio de arquitetura fictício, feito para portfólio.

A página é o anúncio de venda de uma casa, contado como uma visita guiada pelo scroll:

1. **Fachada** da Casa Ipê em tela cheia, com aproximação lenta.
2. **Entrada** na casa com uma luz quente, como quem atravessa o vidro.
3. **Tour pelos ambientes** (sala, cozinha, suíte, piscina) com cruzamentos longos e aproximação contínua em cada foto.
4. **Planta baixa** que se desenha linha por linha (`stroke-dashoffset` + `pathLength="1"`).
5. Ficha técnica, preço e agendamento de visita.

Rolagem suave com [Lenis](https://github.com/darkroomengineering/lenis). Fotos do [Unsplash](https://unsplash.com), com créditos no rodapé.

## Stack

HTML, CSS e JavaScript puro, sem build. Única dependência: Lenis via CDN (opcional; sem ele a rolagem é nativa).

```
index.html      estrutura e planta em SVG
css/style.css   estilos
js/main.js      tour guiado pelo scroll, planta, ficha e formulário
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

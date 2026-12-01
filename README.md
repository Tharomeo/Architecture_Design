# vão arquitetura

Site conceitual de um estúdio de arquitetura fictício, feito para portfólio.

A página é o anúncio de venda de uma casa, contado como uma visita em 3D guiada pelo scroll:

1. **Fachada** ao entardecer, vista da rua.
2. **Caminhada até a entrada** pelo caminho de pisantes.
3. **A porta pivotante abre** e a câmera entra.
4. **Sala de estar**, mobiliada e iluminada.
5. Ficha técnica, planta que se desenha e agendamento de visita.

A casa é modelada em código com [Three.js](https://threejs.org): texturas procedurais (carvalho, nogueira, travertino, concreto), sol baixo com sombras, céu de fim de tarde, luzes internas quentes, reflexos e bloom. Rolagem suave com [Lenis](https://github.com/darkroomengineering/lenis).

## Stack

HTML, CSS e JavaScript puro, sem build. Three.js e Lenis via CDN.

```
index.html      estrutura e planta em SVG
js/house3d.js   a casa em 3D e a câmera guiada pelo scroll
css/style.css   estilos
js/main.js      ficha, planta, rolagem suave e formulário
assets/logo.svg logotipo
```

## Rodar localmente

Sirva a pasta (módulos ES não carregam via `file://`):

```bash
python3 -m http.server 8000
```

## Como funciona o scroll

Cada seção animada é alta (ex.: `900vh`) e tem um filho `position: sticky` de `100vh`. O script calcula o progresso de 0 a 1 da seção e suaviza com interpolação linear a cada frame. Com `prefers-reduced-motion`, a suavização é desligada.

## Publicar no GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → branch `main`, pasta `/ (root)`.

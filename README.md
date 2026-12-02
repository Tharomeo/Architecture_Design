# vão arquitetura

Site conceitual de um estúdio de arquitetura fictício, feito para portfólio.

A página é o anúncio de venda de uma casa, contado como uma visita em 3D guiada pelo scroll:

1. **Fachada** ao entardecer, vista da rua, e caminhada até a entrada.
2. **Porta pivotante** de nogueira abre e a câmera entra na **sala**.
3. Porta de giro para a **cozinha** (ilha em quartzito, marcenaria até o teto, mesa de jantar).
4. Porta de giro para a **suíte master** (cabeceira estofada, armário, cortinas de linho).
5. Porta de vidro de correr para a **varanda gourmet** com pergolado e **piscina**, de frente para o pôr do sol.
6. Ficha técnica, planta que se desenha e agendamento de visita.

A casa é modelada em código com [Three.js](https://threejs.org): texturas procedurais com relevo (carvalho, nogueira, travertino, mármore Calacatta, bouclé, linho, couro, concreto), estofados estufados, roupa de cama drapeada, árvores com milhares de folhas, água com ondulação, sol baixo com sombras, oclusão ambiente (GTAO), céu de fim de tarde, luzes internas quentes e bloom. Em aparelhos lentos a qualidade é reduzida automaticamente. Rolagem suave com [Lenis](https://github.com/darkroomengineering/lenis).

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

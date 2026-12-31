# Conceptos & Argumentos

Sitio personal de Brian Barrera: ensayos, reseñas, notas y monografías, casi siempre entre la psicología y la filosofía.

**Leer el sitio: [barreracardona.github.io](https://barreracardona.github.io/)**

> «*No estudiamos temas, sino problemas*; y los problemas pueden atravesar los límites de cualquier objeto de estudio o disciplina».
>
> Karl R. Popper, *Conjeturas y refutaciones*

## Escritos

**Monografías**

- [Tras la tranquilidad: Éticas de la creencia y terapias filosóficas de Sexto Empírico y William James](https://barreracardona.github.io/monographs/2024-after-tranquility/) (2024)
- [Los cambios conceptuales: elementos, procesos e implicaciones](https://barreracardona.github.io/monographs/2021-conceptual-change/) (2021)

**Ensayos y reseñas**

- [Desacuerdos constructivos y receptividad a opiniones contrarias](https://barreracardona.github.io/articles/2026-constructive-disagreements/) (2026)
- [Las muchas caras del conductismo](https://barreracardona.github.io/articles/2023-many-faces-of-behaviorism/) (2023)
- [El giro cognitivo en psicología](https://barreracardona.github.io/articles/2022-cognitive-turn/) (2022)
- [La ética de Kant y el totalitarismo nazi](https://barreracardona.github.io/articles/2021-kanthian-ethics-and-nazi-totalitarism/) (2021)
- [Naturalismo metafísico y fiabilidad de las creencias teístas](https://barreracardona.github.io/articles/2020-naturalism-and-theistic-beliefs/) (2020)

**Notas**

- [Lo que está mal con la enseñanza y el uso obligatorio de las «normas APA»](https://barreracardona.github.io/articles/2020-teaching-apa/) (2020)
- [Tres dificultades en la investigación psicológica](https://barreracardona.github.io/articles/2019-three-challenges/) (2019)

Los temas en los que trabajo ahora están en [Proyectos](https://barreracardona.github.io/addendum/projects/).

## Diseño

El sitio se inspira en los libros de Edward Tufte: una columna de texto con un margen amplio, donde van las notas, las figuras y sus leyendas. Está compuesto en [Alegreya](https://htfonts.com/en/fonts/alegreya/).

- **Notas al margen.** En pantallas anchas acompañan al texto; en tabletas y teléfonos se abren al tocar su número.
- **Tres temas:** claro, sepia y oscuro. Por defecto se sigue la preferencia del sistema.
- **Impresión.** Una hoja de estilos propia para imprimir o guardar como PDF.
- **Citas** según el *Manual de estilo de Chicago*, con notas y bibliografía.

## Estructura del repositorio

```
index.html      Portada con la lista de publicaciones
tufte.css       Estilos de todo el sitio, con índice de secciones al comienzo
tufte.js        Notas al margen, temas, e imprimir y compartir
articles/       Ensayos, reseñas y notas
  mwe/          Página de ejemplo con los componentes del diseño
monographs/     Monografías
addendum/       Páginas complementarias, como Proyectos
```

Cada escrito tiene su propia carpeta, con un `index.html` y sus imágenes.

## Verlo en local

Es HTML, CSS y JavaScript sin dependencias que instalar ni paso de compilación. Las tipografías y KaTeX (para las fórmulas) se cargan desde internet. Desde la carpeta del repositorio:

```
python -m http.server
```

Luego, abrir <http://localhost:8000>.

## Derechos

© 2026 Brian Barrera. Las imágenes de terceros pertenecen a sus respectivos titulares, según se indica en cada página.

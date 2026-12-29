# 25 meses — un poquito de nosotros

Experiencia interactiva en HTML, CSS y JavaScript vanilla, pensada para recorrerse en una sola mano (especialmente en iPhone).

## Cómo abrirla

- Abrí `index.html` directamente en el navegador, **o**
- subí la carpeta completa a GitHub Pages / cualquier hosting estático.

No requiere build, servidor ni dependencias de JavaScript. Las tipografías se cargan desde Google Fonts y tienen respaldo local si no hay conexión.

## Estructura

| Archivo | Qué hace |
| --- | --- |
| `index.html` | Las 8 etapas de la historia y las ilustraciones en SVG |
| `styles.css` | Paleta, textura de papel, tipografías, layout y animaciones |
| `navigation.js` | Navegación entre etapas, revelación progresiva, celebración y reinicio |
| `puzzle.js` | Rompecabezas de 6 piezas con Pointer Events |
| `assets/recuerdo-25-meses.svg` | Composición romántica personalizada (sin personas inventadas) |

## Cómo cambiar la imagen del rompecabezas por una foto de pareja

Abrí `styles.css` y reemplazá **una sola línea** al principio del archivo:

```css
:root {
  --puzzle-image: url('assets/recuerdo-25-meses.svg');
}
```

Por ejemplo, si guardás tu foto en `assets/nosotros.jpg`:

```css
  --puzzle-image: url('assets/nosotros.jpg');
```

Las seis piezas, las posiciones de destino, el fantasma guía y la pista se recortan automáticamente de esa imagen (conveniente usar una foto horizontal 3:2 o cuadrada; el recorte se ajusta solo). No hace falta tocar ningún JavaScript.

## Detalles de la experiencia

- Cada etapa se desbloquea con una interacción; los textos aparecen progresivamente sin alterar ni un carácter.
- El rompecabezas usa **Pointer Events** (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`) con `setPointerCapture` y `touch-action: none`: funciona igual con mouse y con el dedo.
- Las piezas nunca se salen del área del rompecabezas; se puede arrastrar o tocar una pieza y luego tocar su hueco.
- Incluye guía tenue en los destinos y un botón «Ver pista» que muestra la imagen completa por unos segundos.
- No se reproduce música automáticamente.
- Respeta `prefers-reduced-motion`.
- El botón discreto «Empezar de nuevo» reinicia toda la historia y vuelve a mezclar el rompecabezas.

# ig-feeding

Empareja el tono de tus fotos y mira cómo queda tu feed antes de publicar.

- Sube varias fotos y todas quedan con el mismo blanco, los mismos negros y los mismos colores.
- Míralas en un perfil simulado, con cuadrícula y publicaciones.
- Compara con las originales, ordénalas arrastrando y retoca cada una.
- Guárdalas en el teléfono o bájalas en un ZIP.

Las fotos no salen del dispositivo: todo se procesa en el navegador.

## Usarla en local

```
npm run dev
npm test
```

No hay paso de compilación. La app está en `public/`.

## Publicarla en Cloudflare

En Cloudflare: Workers & Pages, crear, importar este repositorio y desplegar. `wrangler.jsonc` ya indica qué carpeta servir. También se puede con `npm run deploy`.

## Cómo funciona

`public/js/color.js` mide el fondo claro de cada foto (luz y tinte), calcula una tabla de color 3D en Lab que lo lleva al tono elegido y la aplica a la imagen.

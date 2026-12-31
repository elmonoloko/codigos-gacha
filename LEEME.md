# Códigos gacha

Página con los códigos de 11 gachas, publicada en Vercel. Cada 2 horas GitHub busca códigos nuevos, los guarda y avisa en Discord. Vercel publica el cambio solo.

El horario va en GitHub porque el plan gratis de Vercel solo permite una tarea programada al día.

## Instalación (una sola vez)

1. **Crea el repositorio.** En github.com: New repository, nombre `codigos-gacha`, **Public**, Create repository. Tiene que ser público: en uno privado, el plan gratis de Vercel bloquea los cambios que guarda GitHub.
2. **Sube los archivos.** "uploading an existing file". Arrastra **todo lo que hay dentro** de esta carpeta, incluida `.github`, y pulsa Commit changes.
3. **Publica en Vercel.** Add New > Project, elige `codigos-gacha` y pulsa Deploy sin cambiar nada. Copia la dirección que te da.
4. **Crea el webhook en Discord.** Ajustes del canal > Integraciones > Webhooks > Nuevo webhook > Copiar URL.
5. **Guárdalo en GitHub.** Settings > Secrets and variables > Actions > pestaña Secrets > New repository secret. Nombre: `DISCORD_WEBHOOKS`. Valor: la URL. Para varios servidores, pon una URL por línea.
6. **Guarda la dirección de tu página.** En la misma pantalla, pestaña Variables > New repository variable. Nombre: `PAGINA`. Valor: la dirección de Vercel, con `https://`. Sirve para que el aviso de Discord enlace a tu página.
7. **Pruébalo.** Pestaña Actions > Códigos gacha > Run workflow > Probar Discord. Luego otra vez con "Buscar códigos nuevos".

La URL del webhook va solo en el secreto. Quien la tenga puede escribir en tu canal.

## Uso

Actions > Códigos gacha > Run workflow te deja elegir:

- Buscar códigos nuevos
- Agregar un código
- Quitar un código
- Probar Discord

## Si algo falla

La ejecución sale en rojo solo si ninguna fuente respondió. Dentro, en "Buscar códigos y avisar en Discord", dice qué fuente falló en cada juego. Los códigos que ya tenías no se borran.

## Archivos

- `sitio/`: la página (HTML, CSS, JS), los juegos y los códigos
- `servidor/`: búsqueda de códigos y avisos de Discord
- `.github/workflows/actualizar.yml`: el horario
- `vercel.json`: le dice a Vercel que publique la carpeta `sitio`

# Un solo contenedor: sirve el menú, los clientes de cada juego y el WebSocket
# desde el mismo origen. Pensado para caer en una máquina que ya está prendida.

FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /app

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY apps/portal/package.json apps/portal/
COPY apps/servidor/package.json apps/servidor/
COPY juegos/asado/core/package.json juegos/asado/core/
COPY juegos/asado/tv/package.json juegos/asado/tv/
COPY juegos/asado/control/package.json juegos/asado/control/
COPY juegos/avalancha/core/package.json juegos/avalancha/core/
COPY juegos/avalancha/tv/package.json juegos/avalancha/tv/
COPY juegos/avalancha/control/package.json juegos/avalancha/control/
COPY juegos/bondi/core/package.json juegos/bondi/core/
COPY juegos/bondi/tv/package.json juegos/bondi/tv/
COPY juegos/bondi/control/package.json juegos/bondi/control/
COPY juegos/carpinchos/core/package.json juegos/carpinchos/core/
COPY juegos/carpinchos/tv/package.json juegos/carpinchos/tv/
COPY juegos/carpinchos/control/package.json juegos/carpinchos/control/
COPY juegos/colado/core/package.json juegos/colado/core/
COPY juegos/colado/tv/package.json juegos/colado/tv/
COPY juegos/colado/control/package.json juegos/colado/control/
COPY juegos/empujones/core/package.json juegos/empujones/core/
COPY juegos/empujones/tv/package.json juegos/empujones/tv/
COPY juegos/empujones/control/package.json juegos/empujones/control/
COPY juegos/naval/core/package.json juegos/naval/core/
COPY juegos/naval/tv/package.json juegos/naval/tv/
COPY juegos/naval/control/package.json juegos/naval/control/
COPY juegos/rebote/core/package.json juegos/rebote/core/
COPY juegos/rebote/tv/package.json juegos/rebote/tv/
COPY juegos/rebote/control/package.json juegos/rebote/control/
COPY juegos/salvese/core/package.json juegos/salvese/core/
COPY juegos/salvese/tv/package.json juegos/salvese/tv/
COPY juegos/salvese/control/package.json juegos/salvese/control/
COPY juegos/unamas/core/package.json juegos/unamas/core/
COPY juegos/unamas/tv/package.json juegos/unamas/tv/
COPY juegos/unamas/control/package.json juegos/unamas/control/
RUN pnpm install --frozen-lockfile

COPY . .
# Construye el menú y los clientes de todos los juegos.
RUN pnpm -r build

FROM node:22-alpine
RUN corepack enable
WORKDIR /app
ENV NODE_ENV=production PUERTO=8787

COPY --from=build /app ./

EXPOSE 8787
# El servidor detecta los `dist` y los monta solo. Ver apps/servidor/src/juegos.ts
#
# Corre tsx directo, sin pnpm de por medio: `pnpm start` dispara a Corepack, que en
# un contenedor recién creado no tiene el binario de pnpm cacheado y lo baja de
# npm en cada arranque. Eso mete una dependencia de red en el camino crítico de
# arranque — justo lo que este contenedor de un solo servicio quiere evitar — y
# cuando la descarga tarda o falla, el servidor tarda en aceptar conexiones y los
# clientes que ya están conectando quedan colgados sin poder recuperarse solos.
CMD ["apps/servidor/node_modules/.bin/tsx", "apps/servidor/src/index.ts"]

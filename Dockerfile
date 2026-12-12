FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src ./src
RUN npm run build

FROM nginx:stable-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
COPY --from=build /app/node_modules/@fontsource/courier-prime/LICENSE /usr/share/nginx/html/font-license.txt
COPY --from=build /app/node_modules/@fontsource/rajdhani/LICENSE /usr/share/nginx/html/rajdhani-license.txt
EXPOSE 80

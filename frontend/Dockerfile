FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Leave VITE_API_URL unset so browser requests go via the nginx proxy
RUN npm run build

FROM nginx:alpine
# Install gettext for envsubst
RUN apk add --no-cache gettext

COPY --from=builder /app/dist /usr/share/nginx/html
# Copy the nginx config template
COPY nginx.conf /etc/nginx/nginx.conf.template

EXPOSE 8080
# IMPORTANT: use 'envsubst '$BACKEND_URL'' (single-quoted) so ONLY $BACKEND_URL is
# substituted and nginx's own $proxy_host, $remote_addr, etc. are left intact.
CMD ["/bin/sh", "-c", \
    "envsubst '$BACKEND_URL' < /etc/nginx/nginx.conf.template > /etc/nginx/conf.d/default.conf && nginx -g 'daemon off;'"]

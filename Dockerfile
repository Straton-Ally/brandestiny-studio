# syntax=docker/dockerfile:1

FROM node:20-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Vite reads VITE_* values at build time and embeds them into the static bundle.
ARG VITE_EMAILJS_PUBLIC_KEY
ARG VITE_EMAILJS_SERVICE_ID
ARG VITE_EMAILJS_BOOKING_OWNER_TEMPLATE_ID
ARG VITE_EMAILJS_BOOKING_CUSTOMER_TEMPLATE_ID
ARG VITE_BOOKING_OWNER_EMAIL
ARG VITE_BOOKING_MEETING_LINK
ARG VITE_EMAILJS_BRIEF_TEMPLATE_ID
ARG VITE_EMAILJS_BRIEF_CUSTOMER_TEMPLATE_ID

ENV VITE_EMAILJS_PUBLIC_KEY=$VITE_EMAILJS_PUBLIC_KEY
ENV VITE_EMAILJS_SERVICE_ID=$VITE_EMAILJS_SERVICE_ID
ENV VITE_EMAILJS_BOOKING_OWNER_TEMPLATE_ID=$VITE_EMAILJS_BOOKING_OWNER_TEMPLATE_ID
ENV VITE_EMAILJS_BOOKING_CUSTOMER_TEMPLATE_ID=$VITE_EMAILJS_BOOKING_CUSTOMER_TEMPLATE_ID
ENV VITE_BOOKING_OWNER_EMAIL=$VITE_BOOKING_OWNER_EMAIL
ENV VITE_BOOKING_MEETING_LINK=$VITE_BOOKING_MEETING_LINK
ENV VITE_EMAILJS_BRIEF_TEMPLATE_ID=$VITE_EMAILJS_BRIEF_TEMPLATE_ID
ENV VITE_EMAILJS_BRIEF_CUSTOMER_TEMPLATE_ID=$VITE_EMAILJS_BRIEF_CUSTOMER_TEMPLATE_ID

RUN npm run build

# Runtime: nginx serves the site and proxies /api to the client-briefs API (Node + built-in SQLite).
# Both come from the same Alpine base so their versions always match.
FROM node:24-alpine AS production

RUN apk add --no-cache nginx \
  && rm -f /etc/nginx/http.d/default.conf \
  && mkdir -p /usr/share/nginx/html /run/nginx \
  && ln -sf /dev/stdout /var/log/nginx/access.log \
  && ln -sf /dev/stderr /var/log/nginx/error.log

COPY nginx.conf /etc/nginx/http.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
COPY server /app/server
COPY docker/start.sh /usr/local/bin/start.sh
RUN sed -i 's/\r$//' /usr/local/bin/start.sh && chmod +x /usr/local/bin/start.sh

# Submissions and form definitions live in SQLite here: mount a persistent volume.
# Runtime env: ADMIN_PASSWORD (required for /admin), SESSION_SECRET (optional).
# Flow app delivery (runtime only, never build args or VITE_): FLOW_INTAKE_URL, FLOW_INTAKE_SECRET, PUBLIC_SITE_URL.
ENV NODE_ENV=production \
  DATA_DIR=/data
VOLUME /data

EXPOSE 80 8080 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/ >/dev/null && wget -qO- http://127.0.0.1:8080/api/health >/dev/null || exit 1

CMD ["/usr/local/bin/start.sh"]

# CompactCV production image.
# Includes Chromium (via Playwright) because PDF export renders server-side.

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json prisma ./
RUN npm ci

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate && npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
# Chromium + fonts for the PDF renderer (documented PDF runtime dependency).
RUN npx -y playwright@1.49.1 install --with-deps chromium \
  && rm -rf /root/.npm
COPY --from=build /app/.next ./.next
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/public ./public
EXPOSE 3000
# Migrations run on boot so the container is self-sufficient.
CMD ["sh", "-c", "npx prisma migrate deploy && npm run start"]

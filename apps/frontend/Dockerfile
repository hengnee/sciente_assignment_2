FROM node:21-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx nx build frontend --prod

FROM node:21-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/dist/apps/frontend/.next/standalone ./
COPY --from=builder /app/dist/apps/frontend/.next/static ./dist/apps/frontend/.next/static
COPY --from=builder /app/dist/apps/frontend/public ./apps/frontend/public

EXPOSE 3000
CMD ["node", "apps/frontend/server.js"]

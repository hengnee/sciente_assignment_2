FROM node:21-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx nx build backend --prod

FROM node:21-alpine AS runner

WORKDIR /app
COPY --from=builder /app/package.json /app/package-lock.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist/apps/backend ./

EXPOSE 3001
CMD ["node", "main.js"]

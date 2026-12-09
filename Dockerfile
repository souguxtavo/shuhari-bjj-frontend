# syntax=docker/dockerfile:1

FROM node:22-alpine AS dev
WORKDIR /app

# Necessário para ferramentas Expo/watch no Alpine
RUN apk add --no-cache bash git

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ENV EXPO_DEVTOOLS_LISTEN_ADDRESS=0.0.0.0
ENV EXPO_NO_TELEMETRY=1

EXPOSE 8081 19000 19001 19002

CMD ["npx", "expo", "start", "--host", "lan", "--port", "8081"]

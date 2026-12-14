FROM node:20-slim

WORKDIR /app

# Install dependencies first (the vendored bots tarball is a local file: dependency).
COPY package.json package-lock.json ./
COPY vendor ./vendor
RUN npm ci --omit=dev

COPY . .

EXPOSE 1337
CMD ["node", "server.js"]

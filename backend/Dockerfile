# Backend image: Node.js LTS on a small Alpine Linux base.
FROM node:24-alpine
WORKDIR /app

# Install dependencies first, so Docker can cache this layer
# and skip it when only the source code changes.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src

ENV NODE_ENV=production
EXPOSE 5001
# Run as the unprivileged "node" user, not root.
USER node
CMD ["node", "src/server.js"]

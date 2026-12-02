FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app/backend

COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src

# The upload volume inherits this ownership, so the app does not need to run as root.
RUN mkdir -p /data/uploads && chown -R node:node /data
USER node

EXPOSE 5000
CMD ["node", "src/server.js"]

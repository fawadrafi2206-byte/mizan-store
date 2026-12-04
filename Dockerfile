FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY server ./server
COPY public ./public
# Orders live in /data — mount a persistent volume there on your host.
RUN mkdir -p /data /app/data && chown -R node:node /data /app/data
ENV HOST=0.0.0.0 DB_FILE=/data/mizan.db NODE_ENV=production
EXPOSE 3100
USER node
CMD ["node", "--disable-warning=ExperimentalWarning", "server/server.js"]

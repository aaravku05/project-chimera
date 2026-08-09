FROM node:20-alpine

WORKDIR /app

COPY backend/whatsapp-sidecar/package*.json ./
RUN npm ci --only=production

COPY backend/whatsapp-sidecar/src ./src

# Create auth_info directory for volume persistence
RUN mkdir -p /app/auth_info

EXPOSE 3001

ENV NODE_ENV=production
ENV SIDECAR_PORT=3001

CMD ["npm", "start"]

# Stage 1: Build static assets
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm ci

# Copy source code and build production bundle
COPY . .
RUN npm run build

# Stage 2: Serve static assets with Nginx + DIG DataLayer Gateway
FROM node:20-alpine

RUN apk add --no-cache nginx

WORKDIR /app

# Copy server files, initial datastores, and built static assets
COPY server ./server
COPY data ./data
COPY nginx.conf /etc/nginx/http.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80 3001

CMD ["sh", "-c", "node server/server.js & nginx -g 'daemon off;'"]

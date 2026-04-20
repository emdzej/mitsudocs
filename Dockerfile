# Build stage
FROM node:22-alpine AS build

RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# Copy workspace config
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/viewer/package.json apps/viewer/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source (data is excluded via .dockerignore)
COPY apps/viewer/ apps/viewer/

# Remove the data symlink so the build doesn't try to follow it
RUN rm -f apps/viewer/static/data

# Build
RUN pnpm run build

# Production stage — nginx serves static files
FROM nginx:alpine

# Copy built SPA
COPY --from=build /app/apps/viewer/build /usr/share/nginx/html

# Data will be mounted at /usr/share/nginx/html/data
RUN mkdir -p /usr/share/nginx/html/data

# Custom nginx config for SPA fallback
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

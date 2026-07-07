# Step 1: Build stage
FROM node:20-alpine AS build

# Set working directory
WORKDIR /app

# Copy root configs
COPY package.json package-lock.json ./

# Copy package descriptors for caching layer
COPY client/package.json client/package-lock.json ./client/
COPY server/package.json server/package-lock.json ./server/

# Install dependencies for client and server
RUN npm install
RUN npm install --prefix client
RUN npm install --prefix server

# Copy application source
COPY client ./client
COPY server ./server

# Build production assets (Vite React Client and TypeScript Server)
RUN npm run build

# Step 2: Runtime stage
FROM node:20-alpine

# Set environment variable defaults
ENV NODE_ENV=production
ENV PORT=5000

# Set running directory
WORKDIR /app

# Copy root runner config
COPY package.json package-lock.json ./

# Copy compiled folders from build stage
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/server/package.json ./server/package.json
COPY --from=build /app/client/dist ./client/dist

# Install server production dependencies
RUN npm install --only=production --prefix server

# Create persistable volume directory
RUN mkdir -p /app/data

# Expose server port
EXPOSE 5000

# Start command
CMD ["npm", "start"]

FROM oven/bun:1.1
WORKDIR /app
COPY package.json bun.lockb* ./
COPY apps/api/package.json ./apps/api/package.json
RUN bun install
COPY apps/api ./apps/api
WORKDIR /app/apps/api
EXPOSE 3001
CMD ["bun", "run", "start"]

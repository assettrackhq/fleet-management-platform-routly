# Frontend Dockerfile - Multi-stage build for Vite SPA with monorepo support

# Stage 1: Build the frontend inside the real workspace
#
# This file used to rebuild a partial workspace by hand: each package the
# frontend imports was copied, built and injected into node_modules by name,
# with the workspace entries stripped from package.json before install. It
# broke the same way every time the frontend gained a workspace dependency —
# @routly/mocks, @routly/tokens and @routly/ui each in turn, and then
# @routly/sdk and @routly/auth, which the image never received.
#
# Now the install is pnpm's own: the workspace manifest, the lockfile and the
# packages, installed for the frontend and everything it depends on
# (`--filter @routly/frontend...`), then those dependencies built in graph
# order (`^...`) and the frontend last. A new workspace dependency needs no
# edit here. The apps the frontend does not need (backend, admin, mobile) are
# not copied; pnpm installs from the lockfile without them.
#
# --ignore-scripts: the root `prepare` script points git at .githooks, and
# there is no git in the image.
FROM node:26-alpine AS builder
RUN apk add --no-cache libc6-compat
WORKDIR /app

RUN npm install -g pnpm@9.15.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages ./packages
COPY apps/frontend ./apps/frontend

RUN pnpm install --frozen-lockfile --filter "@routly/frontend..." --ignore-scripts
RUN pnpm --filter "@routly/frontend^..." build

ENV NODE_ENV=production

# Accept build arguments for Vite env vars (inlined at build time)
ARG VITE_API_URL

ENV VITE_API_URL=$VITE_API_URL

RUN pnpm --filter @routly/frontend build

# Stage 4: Serve with nginx
FROM nginx:alpine AS runner

# Copy built static files
COPY --from=builder /app/apps/frontend/dist /usr/share/nginx/html

# nginx config for SPA routing
RUN cat > /etc/nginx/conf.d/default.conf << 'EOF'
server {
    listen 3000;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml text/javascript image/svg+xml;

    # Cache static assets. Safe to keep forever: every filename carries a hash
    # of its contents, so a changed file is a different URL.
    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # index.html is the opposite case and must never be cached. It is the list
    # of which hashed chunks make up the current build, so a stale copy asks for
    # filenames the new build no longer contains — which the user sees as
    # "Failed to fetch dynamically imported module" on any lazily loaded page.
    # Sending no header at all is not neutral: browsers then apply heuristic
    # caching and keep it for a tenth of its age, so this broke on every deploy.
    location = /index.html {
        add_header Cache-Control "no-cache, must-revalidate";
    }

    # Serve docs as static files
    location /docs/ {
        try_files $uri $uri/ =404;
    }

    # SPA fallback - serve index.html for all non-file routes
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Health check endpoint
    location = /health {
        access_log off;
        return 200 'ok';
        add_header Content-Type text/plain;
    }
}
EOF

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]

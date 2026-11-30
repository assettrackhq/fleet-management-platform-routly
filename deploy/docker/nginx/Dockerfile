# 1.31 is the current line; Dependabot moves it from here.
FROM nginx:1.31-alpine

RUN rm /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/

EXPOSE 80

# `/nginx-health` is answered by this container alone. Probing `/` instead
# would report the proxy unhealthy whenever the frontend is, which is what
# `depends_on` is for.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q --spider http://localhost/nginx-health || exit 1

CMD ["nginx", "-g", "daemon off;"]

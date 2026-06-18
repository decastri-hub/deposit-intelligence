FROM nginx:alpine

# Set default port
ENV PORT 8080

# Copy nginx config template for environment variable substitution
COPY default.conf.template /etc/nginx/templates/default.conf.template

# Copy static assets to Nginx html directory
COPY index.html /usr/share/nginx/html/index.html
COPY styles.css /usr/share/nginx/html/styles.css
COPY app.js /usr/share/nginx/html/app.js

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]

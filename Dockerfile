FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG VITE_API_BASE_URL="https://truebillapi.trustiqtech.com/api"
ARG VITE_BACKEND_ORIGIN="https://truebillapi.trustiqtech.com/api"
ARG VITE_API_URL="https://truebillapi.trustiqtech.com"

RUN export VITE_API_BASE_URL="${VITE_API_BASE_URL:-https://truebillapi.trustiqtech.com/api}" \
 && export VITE_BACKEND_ORIGIN="${VITE_BACKEND_ORIGIN:-https://truebillapi.trustiqtech.com/api}" \
 && export VITE_API_URL="${VITE_API_URL:-https://truebillapi.trustiqtech.com}" \
 && npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80

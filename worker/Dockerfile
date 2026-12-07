FROM node:22-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev=false
COPY . .
CMD ["npm","start"]

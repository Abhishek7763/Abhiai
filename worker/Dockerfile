FROM node:22-alpine
WORKDIR /app
COPY package.json ./
RUN npm install
COPY worker/package.json ./worker/package.json
RUN cd worker && npm install
COPY . .
CMD ["npm","start","--prefix","worker"]

FROM node:26-alpine

ENV NODE_ENV=production
RUN npm install --global --omit=dev nefit-easy-http-server

ENV NEFIT_IP="127.0.0.1"
ENV NEFIT_PORT=3000

CMD exec easy-server --host="$NEFIT_IP" --port="$NEFIT_PORT"

'use strict';
const Promise    = require('bluebird');
const express    = require('express');

module.exports = (client, opts) => {
  return new Promise((resolve, reject) => {
    // Set up Express server to handle requests.
    let app    = express();
    let server = app.listen(opts['--port'], opts['--host'])
                    .on('close',     resolve)
                    .on('error',     reject)
                    .on('listening', () => {
                      let addr = server.address();
                      console.log('HTTP server listening on http://%s:%s', addr.address, addr.port);
                    });

    // Setup middleware.
    app.use(require('cors')());
    app.use(require('morgan')('combined'));
    app.use(express.json());

    // Bridge (HTTP <-> XMPP) routing.
    let bridgeRouter = express.Router();
    bridgeRouter.route('/{*path}').get(async (req, res) => {
      res.json(await client.get(req.url));
    }).post(async (req, res) => {
      res.json(await client.put(req.url, JSON.stringify(req.body ?? {})));
    });
    app.use('/bridge', bridgeRouter);

    // API routing.
    let apiRouter = express.Router();
    apiRouter.get('/:command', async (req, res, next) => {
      let command = req.params.command;
      if (! client[command]) return next();
      res.json(await client[command]());
    });
    app.use('/api', apiRouter);

    // Error handler.
    app.use((err, req, res, next) => {
      if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Invalid JSON body' });
      }
      if (err.message === 'MAX_RETRIES_REACHED') {
        return res.status(504).json({ error: 'Thermostat response timed out' });
      }
      console.log(err.stack);
      res.statusCode    = 500;
      res.statusMessage = err.message || 'Internal Server Error';
      return res.send(err.stack);
    });
  });
};

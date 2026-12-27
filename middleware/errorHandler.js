const { writeError } = require('../utils/logger')

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  // A malformed id (e.g. /api/product/abc) is the client's mistake, not a server error
  if (err.name === 'CastError') {
    return res.status(400).json({ message: `Invalid ${err.path}` })
  }
  console.error(err.stack)
  writeError(`${err.name}: ${err.message}\t${req.method}\t${req.url}\t${req.headers.origin}`)
  res.status(500).json({ message: err.message })
}

module.exports = errorHandler
require('dotenv').config()
const express = require('express')
const app = express()
const errorHandler = require('./middleware/errorHandler')
const cookieParser = require('cookie-parser')
const cors = require('cors')
const connectDB = require('./config/connectDB')
const PORT = process.env.PORT || 3500

app.use(cors())

app.use(express.json())

app.use(cookieParser())

app.get('/api/hello', (req, res) =>
  res.json({ message: 'Hello iansucode.eshop.backend-nodejs!' })
)

app.use('/api/auth', require('./routes/authRoute'))
app.use('/api/user', require('./routes/userRoute'))
app.use('/api/product', require('./routes/productRoute'))
app.use('/api/category', require('./routes/categoryRoute'))
app.use('/api/cart', require('./routes/cartRoute'))
app.use('/api/order', require('./routes/orderRoute'))
app.use('/api/admin', require('./routes/adminRoute'))

// Express 5 passes errors from async handlers to errorHandler by itself
app.use((req, res) => res.status(404).json({ message: '404 Not Found' }))

app.use(errorHandler)

if (require.main === module) {
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is not set. Copy .env.example to .env first.')
    process.exit(1)
  }
  connectDB(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`))
  })
}

module.exports = app

const Product = require('../models/Product')

const getProducts = async (req, res) => {
  // Only allow filtering by category; never pass the raw query string to MongoDB
  const filter = {}
  if (typeof req.query.categoryId === 'string') filter.categoryId = req.query.categoryId
  const products = await Product.find(filter)

  if (!products?.length) {
    return res.status(400).json({ message: 'No products found' })
  }

  return res.json(products)
}

const getProductById = async (req, res) => {
  const product = await Product.findById(req.params.id)
  if (!product) {
    return res.status(400).json({ message: 'Product not found' })
  }
  res.json(product)
}

module.exports = {
  getProducts,
  getProductById
}

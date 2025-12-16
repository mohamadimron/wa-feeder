const express = require('express');
const router = express.Router();
const User = require('../models/User');

// Mendapatkan semua users dengan pagination dan search
router.get('/users', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';

    const result = await User.getAll(page, limit, search);

    res.json(result);
  } catch (error) {
    console.error('Error in GET /users:', error);
    res.status(500).json({ error: error.message });
  }
});

// Mendapatkan user berdasarkan ID
router.get('/users/:id', async (req, res) => {
  try {
    const user = await User.getById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    console.error('Error in GET /users/:id:', error);
    res.status(500).json({ error: error.message });
  }
});

// Membuat user baru
router.post('/users', async (req, res) => {
  try {
    const { name, email, role } = req.body;

    // Validasi sederhana
    if (!name || !email) {
      return res.status(400).json({
        error: 'Name and email are required',
        details: { name: !name ? 'Name is required' : undefined, email: !email ? 'Email is required' : undefined }
      });
    }

    const newUser = await User.create({ name, email, role });
    res.status(201).json(newUser);
  } catch (error) {
    console.error('Error in POST /users:', error);
    res.status(500).json({ error: error.message });
  }
});

// Memperbarui user
router.put('/users/:id', async (req, res) => {
  try {
    const { name, email, role } = req.body;

    // Validasi sederhana
    if (!name || !email) {
      return res.status(400).json({
        error: 'Name and email are required',
        details: { name: !name ? 'Name is required' : undefined, email: !email ? 'Email is required' : undefined }
      });
    }

    const updatedUser = await User.update(req.params.id, { name, email, role });
    if (!updatedUser) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(updatedUser);
  } catch (error) {
    console.error('Error in PUT /users/:id:', error);
    res.status(500).json({ error: error.message });
  }
});

// Menghapus user
router.delete('/users/:id', async (req, res) => {
  try {
    const deletedUser = await User.delete(req.params.id);
    if (!deletedUser) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error in DELETE /users/:id:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
const db = require('../config/db');

const Users = {
  // Mendapatkan semua users dengan pagination dan search
  getAll: async (page = 1, limit = 10, search = '') => {
    const offset = (page - 1) * limit;

    // Cek struktur tabel terlebih dahulu untuk menentukan query yang benar
    try {
      const tableInfo = await db.checkTableStructure();

      let selectClause = '';
      let whereClause = '';
      let searchParams = [];

      if (tableInfo.hasExpectedStructure) {
        // Struktur tabel sesuai ekspektasi dasar
        selectClause = 'SELECT id, name, email, role, created_at FROM users WHERE 1=1';
        whereClause = 'WHERE 1=1';

        if (search) {
          selectClause += ` AND (name ILIKE $1 OR email ILIKE $2)`;
          searchParams.push(`%${search}%`, `%${search}%`);
        }
      } else if (tableInfo.hasAlternativeStructure) {
        // Struktur tabel seperti yang ditemukan sebelumnya (username, lastname, city)
        selectClause = 'SELECT id, username, email, lastname, city, created_at FROM users WHERE 1=1';

        if (search) {
          selectClause += ` AND (username ILIKE $1 OR email ILIKE $2 OR lastname ILIKE $3)`;
          searchParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }
      } else {
        // Jika struktur tidak dikenal, coba struktur umum
        selectClause = 'SELECT id, username as name, email, city as role, created_at FROM users WHERE 1=1';

        if (search) {
          selectClause += ` AND (username ILIKE $1 OR email ILIKE $2)`;
          searchParams.push(`%${search}%`, `%${search}%`);
        }
      }

            // Bangun query lengkap
      let query = '';
      let countQuery = 'SELECT COUNT(*) FROM users';

      if (search) {
        if (tableInfo.hasExpectedStructure) {
          query = `SELECT id, name, email, role, created_at FROM users WHERE (name ILIKE $1 OR email ILIKE $2)`;
          countQuery = `SELECT COUNT(*) FROM users WHERE (name ILIKE $1 OR email ILIKE $2)`;
        } else if (tableInfo.hasAlternativeStructure) {
          query = `SELECT id, username, email, lastname, city, created_at FROM users WHERE (username ILIKE $1 OR email ILIKE $2 OR lastname ILIKE $3)`;
          countQuery = `SELECT COUNT(*) FROM users WHERE (username ILIKE $1 OR email ILIKE $2 OR lastname ILIKE $3)`;
        } else {
          query = `SELECT id, username as name, email, city as role, created_at FROM users WHERE (username ILIKE $1 OR email ILIKE $2)`;
          countQuery = `SELECT COUNT(*) FROM users WHERE (username ILIKE $1 OR email ILIKE $2)`;
        }
      } else {
        // Jika tidak ada search, gunakan query dasar
        if (tableInfo.hasExpectedStructure) {
          query = 'SELECT id, name, email, role, created_at FROM users';
        } else if (tableInfo.hasAlternativeStructure) {
          query = 'SELECT id, username, email, lastname, city, created_at FROM users';
        } else {
          query = 'SELECT id, username as name, email, city as role, created_at FROM users';
        }
      }

      const totalParams = [...searchParams];
      const paginationParams = [limit, offset];
      const allParams = [...totalParams, ...paginationParams];

      query += ` ORDER BY created_at DESC LIMIT $${totalParams.length + 1} OFFSET $${totalParams.length + 2}`;

      const result = await db.query(query, allParams);
      const countResult = await db.query(countQuery, totalParams);
      const total = parseInt(countResult.rows[0].count);
      const pages = Math.ceil(total / limit);

      // Normalisasi data berdasarkan struktur tabel
      let normalizedData = [];

      if (tableInfo.hasExpectedStructure) {
        normalizedData = result.rows.map(row => ({
          id: row.id,
          name: row.name,
          email: row.email,
          role: row.role || 'User',
          created_at: row.created_at
        }));
      } else if (tableInfo.hasAlternativeStructure) {
        normalizedData = result.rows.map(row => ({
          id: row.id,
          name: `${row.username} ${row.lastname || ''}`.trim(),
          email: row.email,
          role: row.city || 'User',
          created_at: row.created_at
        }));
      } else {
        // Struktur umum
        normalizedData = result.rows.map(row => ({
          id: row.id,
          name: row.name || row.username,
          email: row.email,
          role: row.role || row.city || 'User',
          created_at: row.created_at
        }));
      }

      return {
        data: normalizedData,
        pagination: {
          current_page: parseInt(page),
          total_pages: pages,
          total_records: total,
          per_page: parseInt(limit)
        }
      };
    } catch (error) {
      console.error('Error in getAll:', error);
      throw error;
    }
  },

  // Mendapatkan user berdasarkan ID
  getById: async (id) => {
    try {
      const tableInfo = await db.checkTableStructure();

      let query = '';
      if (tableInfo.hasExpectedStructure) {
        query = 'SELECT id, name, email, role, created_at FROM users WHERE id = $1';
      } else if (tableInfo.hasAlternativeStructure) {
        query = 'SELECT id, username, email, lastname, city, created_at FROM users WHERE id = $1';
      } else {
        query = 'SELECT id, username as name, email, city as role, created_at FROM users WHERE id = $1';
      }

      const result = await db.query(query, [id]);
      const row = result.rows[0];

      if (!row) return null;

      if (tableInfo.hasExpectedStructure) {
        return {
          id: row.id,
          name: row.name,
          email: row.email,
          role: row.role || 'User',
          created_at: row.created_at,
          updated_at: row.created_at
        };
      } else if (tableInfo.hasAlternativeStructure) {
        return {
          id: row.id,
          name: `${row.username} ${row.lastname || ''}`.trim(),
          email: row.email,
          role: row.city || 'User',
          created_at: row.created_at,
          updated_at: row.created_at
        };
      } else {
        return {
          id: row.id,
          name: row.name || row.username,
          email: row.email,
          role: row.role || row.city || 'User',
          created_at: row.created_at,
          updated_at: row.created_at
        };
      }
    } catch (error) {
      console.error('Error in getById:', error);
      throw error;
    }
  },

  // Membuat user baru
  create: async (userData) => {
    try {
      const tableInfo = await db.checkTableStructure();
      const { name, email, role } = userData;

      let result;
      if (tableInfo.hasExpectedStructure) {
        // Gunakan struktur standar
        result = await db.query(
          'INSERT INTO users (name, email, role) VALUES ($1, $2, $3) RETURNING *',
          [name, email, role]
        );
      } else if (tableInfo.hasAlternativeStructure) {
        // Ekstrak username dan lastname dari nama lengkap
        const nameParts = name.split(' ');
        const username = nameParts[0];
        const lastname = nameParts.slice(1).join(' ') || null;
        const city = role || 'Unknown';

        result = await db.query(
          'INSERT INTO users (username, email, lastname, city) VALUES ($1, $2, $3, $4) RETURNING *',
          [username, email, lastname, city]
        );
      } else {
        // Struktur umum - coba dengan username
        const nameParts = name.split(' ');
        const username = nameParts[0];
        const city = role || 'Unknown';

        result = await db.query(
          'INSERT INTO users (username, email, city) VALUES ($1, $2, $3) RETURNING *',
          [username, email, city]
        );
      }

      const newRow = result.rows[0];

      // Return dengan format yang seragam
      if (tableInfo.hasExpectedStructure) {
        return {
          id: newRow.id,
          name: newRow.name,
          email: newRow.email,
          role: newRow.role || 'User',
          created_at: newRow.created_at
        };
      } else if (tableInfo.hasAlternativeStructure) {
        return {
          id: newRow.id,
          name: `${newRow.username} ${newRow.lastname || ''}`.trim(),
          email: newRow.email,
          role: newRow.city || 'User',
          created_at: newRow.created_at
        };
      } else {
        return {
          id: newRow.id,
          name: newRow.username || newRow.name,
          email: newRow.email,
          role: newRow.city || newRow.role || 'User',
          created_at: newRow.created_at
        };
      }
    } catch (error) {
      console.error('Error in create:', error);
      throw error;
    }
  },

  // Memperbarui user
  update: async (id, userData) => {
    try {
      const tableInfo = await db.checkTableStructure();
      const { name, email, role } = userData;

      let result;
      if (tableInfo.hasExpectedStructure) {
        // Gunakan struktur standar
        result = await db.query(
          'UPDATE users SET name = $1, email = $2, role = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4 RETURNING *',
          [name, email, role, id]
        );
      } else if (tableInfo.hasAlternativeStructure) {
        // Ekstrak username dan lastname dari nama lengkap
        const nameParts = name.split(' ');
        const username = nameParts[0];
        const lastname = nameParts.slice(1).join(' ') || null;
        const city = role || 'Unknown';

        result = await db.query(
          'UPDATE users SET username = $1, email = $2, lastname = $3, city = $4, updated_at = CURRENT_TIMESTAMP WHERE id = $5 RETURNING *',
          [username, email, lastname, city, id]
        );
      } else {
        // Struktur umum
        const nameParts = name.split(' ');
        const username = nameParts[0];
        const city = role || 'Unknown';

        result = await db.query(
          'UPDATE users SET username = $1, email = $2, city = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4 RETURNING *',
          [username, email, city, id]
        );
      }

      const updatedRow = result.rows[0];
      if (!updatedRow) return null;

      // Return dengan format yang seragam
      if (tableInfo.hasExpectedStructure) {
        return {
          id: updatedRow.id,
          name: updatedRow.name,
          email: updatedRow.email,
          role: updatedRow.role || 'User',
          created_at: updatedRow.created_at
        };
      } else if (tableInfo.hasAlternativeStructure) {
        return {
          id: updatedRow.id,
          name: `${updatedRow.username} ${updatedRow.lastname || ''}`.trim(),
          email: updatedRow.email,
          role: updatedRow.city || 'User',
          created_at: updatedRow.created_at
        };
      } else {
        return {
          id: updatedRow.id,
          name: updatedRow.username || updatedRow.name,
          email: updatedRow.email,
          role: updatedRow.city || updatedRow.role || 'User',
          created_at: updatedRow.created_at
        };
      }
    } catch (error) {
      console.error('Error in update:', error);
      throw error;
    }
  },

  // Menghapus user
  delete: async (id) => {
    try {
      const result = await db.query('SELECT * FROM users WHERE id = $1', [id]);
      if (result.rows.length === 0) return null;

      await db.query('DELETE FROM users WHERE id = $1', [id]);
      return result.rows[0]; // Return user yang dihapus sebelum dihapus
    } catch (error) {
      console.error('Error in delete:', error);
      throw error;
    }
  }
};

module.exports = Users;
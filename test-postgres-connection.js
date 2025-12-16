// Contoh implementasi koneksi PostgreSQL dengan parameter yang diminta
// File: test-postgres-connection.js

// Ini adalah contoh kode yang akan bekerja di lingkungan dengan akses ke PostgreSQL

const { Pool } = require('pg');

// Parameter sesuai dengan yang diminta
const pool = new Pool({
  user: 'appuser',
  host: 'localhost',  // Atau IP server PostgreSQL
  database: 'postgres',
  password: 'strongpassword',
  port: 5432,
});

async function testConnection() {
  try {
    console.log('Mencoba terhubung ke database PostgreSQL...');
    
    // Uji koneksi
    const client = await pool.connect();
    console.log('Terhubung ke PostgreSQL berhasil!');
    
    // Uji query SELECT * FROM users
    const result = await client.query('SELECT * FROM users LIMIT 5;');
    console.log('Query berhasil dieksekusi');
    console.log('Jumlah baris ditemukan:', result.rows.length);
    
    if (result.rows.length > 0) {
      console.log('Contoh data:');
      console.log(result.rows[0]);  // Menampilkan baris pertama sebagai contoh
    } else {
      console.log('Tabel users kosong atau tidak ditemukan');
    }
    
    client.release();  // Lepaskan koneksi
  } catch (err) {
    console.error('Error dalam koneksi atau query:', err.message);
  } finally {
    // Tutup pool koneksi
    await pool.end();
    console.log('Koneksi ke PostgreSQL ditutup');
  }
}

// Hanya jalankan jika file ini dijalankan langsung, bukan di-require
if (require.main === module) {
  testConnection();
}

module.exports = pool;
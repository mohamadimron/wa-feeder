// Konfigurasi database dengan fallback untuk berbagai skema tabel
const { Pool } = require('pg');

// Konfigurasi sesuai dengan parameter yang bekerja
const pool = new Pool({
  user: 'appuser',
  host: 'localhost',
  database: 'postgres',
  password: 'strongpassword',
  port: 5432,
});

// Fungsi untuk mengecek struktur tabel
async function checkTableStructure() {
  try {
    // Cek apakah tabel users ada dan struktur kolomnya
    const result = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'users'
    `);
    
    const columns = result.rows.map(row => row.column_name);
    console.log('Struktur tabel users:', columns);
    
    // Cek apakah tabel memiliki struktur yang saya harapkan
    const expectedColumns = ['id', 'name', 'email', 'role', 'created_at'];
    const hasExpectedStructure = expectedColumns.every(col => columns.includes(col));
    
    if (!hasExpectedStructure) {
      console.log('Struktur tabel tidak sesuai ekspektasi. Mencoba struktur alternatif...');
    }
    
    // Juga cek struktur yang ditemukan sebelumnya
    const alternativeColumns = ['id', 'username', 'lastname', 'email', 'city', 'created_at'];
    const hasAlternativeStructure = alternativeColumns.every(col => columns.includes(col));
    
    if (hasAlternativeStructure) {
      console.log('Menggunakan struktur tabel alternatif (username, lastname, city)');
    }
    
    return {
      columns,
      hasExpectedStructure,
      hasAlternativeStructure
    };
  } catch (error) {
    console.error('Error saat mengecek struktur tabel:', error.message);
    return { columns: [], hasExpectedStructure: false, hasAlternativeStructure: false };
  }
}

module.exports = {
  query: (text, params) => pool.query(text, params),
  checkTableStructure
};
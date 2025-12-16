// File: public/js/users.js
let currentPage = 1;
const limit = 10;
let currentSearch = '';

// Fungsi untuk memuat data users
async function loadUsers(page = 1, search = '') {
  try {
    const response = await fetch(`/api/users?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}`);
    const data = await response.json();

    displayUsers(data.data);
    updatePagination(data.pagination);
  } catch (error) {
    console.error('Error loading users:', error);
    // Tampilkan pesan error ke pengguna
    const tbody = document.querySelector('#users-table tbody');
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-danger">Error loading users data</td></tr>';
  }
}

// Fungsi untuk menampilkan users di tabel
function displayUsers(users) {
  const tbody = document.querySelector('#users-table tbody');

  if (users.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center">No users found</td></tr>';
    return;
  }

  tbody.innerHTML = users.map(user => `
    <tr>
      <td>${user.id}</td>
      <td>
        <div class="d-flex py-1 align-items-center">
          <span class="avatar me-2" style="background-image: url(https://picsum.photos/seed/user${user.id}/100/100)"></span>
          <div class="flex-fill">
            <div class="font-weight-medium">${escapeHtml(user.name || user.username)}</div>
          </div>
        </div>
      </td>
      <td>${escapeHtml(user.lastname || user.name.split(' ').slice(1).join(' ') || '')}</td>
      <td>${escapeHtml(user.email)}</td>
      <td>
        <span class="badge bg-blue-lt">${escapeHtml(user.role || user.city || 'User')}</span>
      </td>
      <td>${new Date(user.created_at).toLocaleDateString()}</td>
      <td>
        <div class="btn-list flex-nowrap">
          <a href="#" class="btn btn-outline-primary btn-sm" onclick="openEditModal(${user.id}); return false;">Edit</a>
          <a href="#" class="btn btn-outline-danger btn-sm" onclick="deleteUser(${user.id}); return false;">Delete</a>
        </div>
      </td>
    </tr>
  `).join('');
}

// Fungsi untuk memperbarui pagination
function updatePagination(pagination) {
  document.getElementById('current-page').textContent = pagination.current_page;
  document.getElementById('total-entries').textContent = pagination.total_records;

  const startEntry = (pagination.current_page - 1) * pagination.per_page + 1;
  const endEntry = Math.min(pagination.current_page * pagination.per_page, pagination.total_records);
  document.getElementById('start-entry').textContent = startEntry;
  document.getElementById('end-entry').textContent = endEntry;

  // Update tombol pagination
  const prevBtn = document.getElementById('prev-page');
  const nextBtn = document.getElementById('next-page');

  prevBtn.className = 'page-item';
  nextBtn.className = 'page-item';

  if (pagination.current_page === 1) {
    prevBtn.classList.add('disabled');
    prevBtn.innerHTML = `<a class="page-link" href="#" tabindex="-1" aria-disabled="true">
      <svg xmlns="http://www.w3.org/2000/svg" class="icon" width="24" height="24" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><polyline points="15 6 9 12 15 18" /></svg>
      prev
    </a>`;
  } else {
    prevBtn.classList.remove('disabled');
    prevBtn.innerHTML = `<a class="page-link" href="#" onclick="changePage(${pagination.current_page - 1}); return false;">
      <svg xmlns="http://www.w3.org/2000/svg" class="icon" width="24" height="24" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><polyline points="15 6 9 12 15 18" /></svg>
      prev
    </a>`;
  }

  if (pagination.current_page === pagination.total_pages || pagination.total_pages === 0) {
    nextBtn.classList.add('disabled');
    nextBtn.innerHTML = `<a class="page-link" href="#" aria-disabled="true">next
      <svg xmlns="http://www.w3.org/2000/svg" class="icon" width="24" height="24" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><polyline points="9 6 15 12 9 18" /></svg>
    </a>`;
  } else {
    nextBtn.classList.remove('disabled');
    nextBtn.innerHTML = `<a class="page-link" href="#" onclick="changePage(${pagination.current_page + 1}); return false;">next
      <svg xmlns="http://www.w3.org/2000/svg" class="icon" width="24" height="24" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><polyline points="9 6 15 12 9 18" /></svg>
    </a>`;
  }
}

// Fungsi untuk mengganti halaman
function changePage(page) {
  if (page < 1) page = 1;
  loadUsers(page, currentSearch);
  currentPage = page;
}

// Fungsi untuk pencarian
document.getElementById('user-search').addEventListener('input', function(e) {
  currentSearch = e.target.value.trim();
  currentPage = 1;
  loadUsers(currentPage, currentSearch);
});

// Fungsi untuk membuka modal create
function openCreateModal() {
  document.getElementById('userModalLabel').textContent = 'Create User';
  document.getElementById('userForm').reset();
  document.getElementById('userId').value = '';
  // Set default values
  document.getElementById('userCity').value = 'Unknown';
}

// Fungsi untuk membuka modal edit
async function openEditModal(id) {
  try {
    const response = await fetch(`/api/users/${id}`);
    const user = await response.json();

    document.getElementById('userModalLabel').textContent = 'Edit User';
    document.getElementById('userId').value = user.id;
    document.getElementById('userName').value = user.username || user.name.split(' ')[0];
    document.getElementById('userLastName').value = user.lastname || user.name.split(' ').slice(1).join(' ') || '';
    document.getElementById('userEmail').value = user.email;
    document.getElementById('userCity').value = user.city || user.role || 'Unknown';

    // Tampilkan modal - cek apakah bootstrap dan Modal tersedia
    if (window.bootstrap && window.bootstrap.Modal) {
      const modalElement = document.getElementById('userModal');
      const modal = new window.bootstrap.Modal(modalElement);
      modal.show();
    } else {
      // Fallback jika bootstrap tidak tersedia - tampilkan form secara langsung
      document.getElementById('userModal').classList.add('show');
      document.getElementById('userModal').style.display = 'block';
      document.body.classList.add('modal-open');
    }
  } catch (error) {
    console.error('Error fetching user:', error);
    alert('Error fetching user data');
  }
}

// Fungsi untuk submit form (create/update)
document.getElementById('userForm').addEventListener('submit', async function(e) {
  e.preventDefault();

  const userId = document.getElementById('userId').value;
  const username = document.getElementById('userName').value;
  const lastName = document.getElementById('userLastName').value;
  const email = document.getElementById('userEmail').value;
  const city = document.getElementById('userCity').value;

  try {
    let response;
    if (userId) {
      // Update existing user
      response = await fetch(`/api/users/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: `${username} ${lastName}`.trim(),
          username: username,
          lastname: lastName,
          email: email,
          role: city,
          city: city
        })
      });
    } else {
      // Create new user
      response = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: `${username} ${lastName}`.trim(),
          username: username,
          lastname: lastName,
          email: email,
          role: city,
          city: city
        })
      });
    }

    if (response.ok) {
      // Tutup modal
      if (window.bootstrap && window.bootstrap.Modal) {
        const modalElement = document.getElementById('userModal');
        const modal = new window.bootstrap.Modal(modalElement);
        modal.hide();
      } else {
        // Fallback jika bootstrap tidak tersedia
        document.getElementById('userModal').classList.remove('show');
        document.getElementById('userModal').style.display = 'none';
        document.body.classList.remove('modal-open');
      }

      // Muat ulang data
      loadUsers(currentPage, currentSearch);
    } else {
      const error = await response.json();
      alert(`Error: ${error.error}`);
    }
  } catch (error) {
    console.error('Error saving user:', error);
    alert('Error saving user');
  }
});

// Fungsi untuk hapus user
async function deleteUser(id) {
  if (confirm('Are you sure you want to delete this user?')) {
    try {
      const response = await fetch(`/api/users/${id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        // Muat ulang data
        loadUsers(currentPage, currentSearch);
      } else {
        const error = await response.json();
        alert(`Error: ${error.error}`);
      }
    } catch (error) {
      console.error('Error deleting user:', error);
      alert('Error deleting user');
    }
  }
}

// Fungsi untuk escape HTML (untuk keamanan)
function escapeHtml(unsafe) {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Muat data saat halaman dimuat
document.addEventListener('DOMContentLoaded', function() {
  // Cek apakah ini halaman users
  if (document.getElementById('users-table')) {
    loadUsers(currentPage, currentSearch);
  }

  // Tambahkan event listener untuk input pencarian jika ada di halaman
  const searchInput = document.getElementById('user-search');
  if (searchInput) {
    searchInput.addEventListener('input', function(e) {
      currentSearch = e.target.value.trim();
      currentPage = 1;
      loadUsers(currentPage, currentSearch);
    });
  }
});
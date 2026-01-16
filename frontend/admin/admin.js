document.addEventListener('DOMContentLoaded', () => {
    const mainContent = document.getElementById('main-content');
    const sidebarLinks = document.querySelectorAll('.sidebar nav a');
    const logoutButton = document.getElementById('logout-button');
    const loginForm = document.getElementById('login-form');

    const pageRenderers = {
        dashboard: renderDashboard,
        media: renderMediaManager,
        playlists: renderPlaylistManager,
        status: renderDeviceStatus,
        logs: renderLogs,
        schedule: renderSchedule
    };

    async function renderPage(page) {
        if (mainContent) {
            // Clear previous content
            mainContent.innerHTML = '';
            
            // Set active link
            sidebarLinks.forEach(link => {
                link.classList.remove('active');
                if (link.dataset.page === page) {
                    link.classList.add('active');
                }
            });

            // Render page content
            const renderer = pageRenderers[page] || renderNotFound;
            await renderer(mainContent);
        }
    }

    function renderNotFound(container) {
        container.innerHTML = '<h2>404 - Page Not Found</h2>';
    }

    function renderDashboard(container) {
        container.innerHTML = `
            <div class="page-header">
                <h1>Dashboard</h1>
            </div>
            <div class="card">
                <h2>Welcome</h2>
                <p>Welcome to the Smart Advertisement System admin panel.</p>
            </div>
            <div class="card">
                <h2>System Actions</h2>
                <p>Use this button to immediately force all connected display screens to reload their content. This is useful for pushing urgent updates.</p>
                <button id="force-refresh-button">Force Refresh All Displays</button>
            </div>
        `;

        container.querySelector('#force-refresh-button').addEventListener('click', async () => {
            if (confirm('Are you sure you want to refresh all displays?')) {
                try {
                    await forceRefreshDisplays();
                    alert('Refresh signal sent successfully.');
                } catch (error) {
                    alert('Error sending refresh signal: ' + error.message);
                }
            }
        });
    }

    async function renderMediaManager(container) {
        container.innerHTML = `
            <div class="page-header">
                <h1>Media Manager</h1>
                <button id="add-media-button">Add Media</button>
            </div>
            <div id="media-grid"></div>
        `;
        
        const mediaGrid = container.querySelector('#media-grid');
        
        try {
            const mediaItems = await getMedia();
            mediaGrid.innerHTML = mediaItems.map(item => `
                <div class="card">
                    <p>${item.content}</p>
                    <p>Type: ${item.type}</p>
                    <button class="delete-media-button" data-id="${item.id}">Delete</button>
                </div>
            `).join('');

            container.querySelectorAll('.delete-media-button').forEach(button => {
                button.addEventListener('click', async (e) => {
                    const id = e.target.dataset.id;
                    if (confirm('Are you sure you want to delete this media item?')) {
                        try {
                            await deleteMedia(id);
                            renderMediaManager(container); // Re-render the media manager
                        } catch (error) {
                            alert('Error deleting media: ' + error.message);
                        }
                    }
                });
            });

        } catch (error) {
            mediaGrid.innerHTML = '<p>Error loading media.</p>';
        }

        container.querySelector('#add-media-button').addEventListener('click', () => {
            // Simple file upload for now
            const uploadInput = document.createElement('input');
            uploadInput.type = 'file';
            uploadInput.onchange = async () => {
                if (uploadInput.files.length > 0) {
                    const file = uploadInput.files[0];
                    try {
                        await uploadMedia(file);
                        renderMediaManager(container); // Re-render
                    } catch (error) {
                        alert('Error uploading media: ' + error.message);
                    }
                }
            };
            uploadInput.click();
        });
    }

    async function renderPlaylistManager(container) {
        container.innerHTML = `
            <div class="page-header">
                <h1>Playlist Manager</h1>
                <button id="add-playlist-button">Add Playlist</button>
            </div>
            <div id="playlist-list"></div>
        `;

        const playlistList = container.querySelector('#playlist-list');

        try {
            const playlists = await getPlaylists();
            playlistList.innerHTML = playlists.map(playlist => `
                <div class="card">
                    <p>${playlist.name}</p>
                    <button class="edit-playlist-button" data-id="${playlist.id}">Edit</button>
                    <button class="delete-playlist-button" data-id="${playlist.id}">Delete</button>
                </div>
            `).join('');

            container.querySelectorAll('.delete-playlist-button').forEach(button => {
                button.addEventListener('click', async (e) => {
                    const id = e.target.dataset.id;
                    if (confirm('Are you sure you want to delete this playlist?')) {
                        try {
                            await deletePlaylist(id);
                            renderPlaylistManager(container); // Re-render
                        } catch (error) {
                            alert('Error deleting playlist: ' + error.message);
                        }
                    }
                });
            });

            container.querySelectorAll('.edit-playlist-button').forEach(button => {
                button.addEventListener('click', async (e) => {
                    const id = e.target.dataset.id;
                    const playlist = playlists.find(p => p.id == id);
                    renderPlaylistForm(container, playlist);
                });
            });

        } catch (error) {
            playlistList.innerHTML = '<p>Error loading playlists.</p>';
        }

        container.querySelector('#add-playlist-button').addEventListener('click', () => {
            renderPlaylistForm(container);
        });
    }

    async function renderPlaylistForm(container, playlist = null) {
        const mediaItems = await getMedia();
        const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        
        container.innerHTML = `
            <div class="page-header">
                <h1>${playlist ? 'Edit' : 'Add'} Playlist</h1>
            </div>
            <form id="playlist-form">
                <input type="hidden" name="id" value="${playlist ? playlist.id : ''}">
                
                <div class="card">
                    <h2>General</h2>
                    <div class="form-group">
                        <label for="name">Playlist Name</label>
                        <input type="text" name="name" value="${playlist ? playlist.name : ''}" required>
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" name="is_enabled" ${playlist && playlist.is_enabled ? 'checked' : ''}>
                            Enabled
                        </label>
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" name="is_default" ${playlist && playlist.is_default ? 'checked' : ''}>
                            Default Fallback Playlist
                        </label>
                    </div>
                </div>

                <div class="card">
                    <h2>Scheduling</h2>
                    <div class="form-group">
                        <label for="start_time">Start Time</label>
                        <input type="time" name="start_time" value="${playlist ? playlist.start_time : ''}">
                    </div>
                    <div class="form-group">
                        <label for="end_time">End Time</label>
                        <input type="time" name="end_time" value="${playlist ? playlist.end_time : ''}">
                    </div>
                    <div class="form-group">
                        <label>Days of the Week</label>
                        <div class="day-selector">
                            ${days.map((day, index) => `
                                <label>
                                    <input type="checkbox" name="days_of_week" value="${index}" ${playlist && playlist.days_of_week && playlist.days_of_week.includes(index) ? 'checked' : ''}>
                                    ${day}
                                </label>
                            `).join('')}
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="priority">Priority</label>
                        <input type="number" name="priority" value="${playlist ? playlist.priority : 0}" min="0">
                        <small>Higher numbers run first if schedules overlap.</small>
                    </div>
                </div>

                <div class="card">
                    <h2>Media Items</h2>
                    <div class="form-group">
                        ${mediaItems.map(item => `
                            <div>
                                <input type="checkbox" name="media" value="${item.id}" ${playlist && playlist.items.some(m => m.id === item.id) ? 'checked' : ''}>
                                <label>${item.content}</label>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <button type="submit">Save Playlist</button>
            </form>
        `;

        container.querySelector('#playlist-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            
            const selectedMediaIds = new Set(Array.from(formData.getAll('media')).map(id => parseInt(id)));
            const selectedMediaItems = mediaItems.filter(item => selectedMediaIds.has(item.id));

            const playlistData = {
                id: formData.get('id') ? parseInt(formData.get('id')) : null,
                name: formData.get('name'),
                is_enabled: formData.get('is_enabled') === 'on',
                is_default: formData.get('is_default') === 'on',
                start_time: formData.get('start_time') || null,
                end_time: formData.get('end_time') || null,
                days_of_week: Array.from(formData.getAll('days_of_week')).map(d => parseInt(d)),
                priority: parseInt(formData.get('priority')) || 0,
                items: selectedMediaItems.map(item => ({
                    id: item.id,
                    type: item.type,
                    content: item.content,
                    duration: item.duration,
                    order: item.order || 0,
                    remote_url: item.remote_url
                }))
            };

            try {
                await savePlaylist(playlistData);
                renderPlaylistManager(container);
            } catch (error) {
                alert('Error saving playlist: ' + error.message);
            }
        });
    }

    function renderDeviceStatus(container) {
        container.innerHTML = '<h2>Device Status</h2>';
    }

    function renderLogs(container) {
        container.innerHTML = '<h2>Logs</h2>';
    }

    function renderSchedule(container) {
        container.innerHTML = '<h2>Schedule</h2>';
    }


    function handleRouting() {
        const page = window.location.hash.substring(1) || 'dashboard';
        renderPage(page);
    }
    
    if (window.location.pathname.endsWith('dashboard.html')) {
        if (!isLoggedIn()) {
            window.location.href = 'login.html';
            return;
        }

        window.addEventListener('hashchange', handleRouting);
        handleRouting(); // Initial page load

        sidebarLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const page = e.target.dataset.page;
                window.location.hash = page;
            });
        });

        if (logoutButton) {
            logoutButton.addEventListener('click', () => {
                setToken(null);
                window.location.href = 'login.html';
            });
        }
    }

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = e.target.username.value;
            const password = e.target.password.value;
            const errorMessage = document.getElementById('error-message');

            try {
                const data = await login(username, password);
                if (data.access_token) {
                    setToken(data.access_token);
                    window.location.href = 'dashboard.html';
                }
            } catch (error) {
                errorMessage.textContent = error.message;
                errorMessage.style.display = 'block';
            }
        });
    }
});

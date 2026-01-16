document.addEventListener('DOMContentLoaded', () => {
    const playerContainer = document.getElementById('player-container');
    const loader = document.getElementById('loader');
    const offlineBadge = document.getElementById('offline-badge');

    let currentPlaylist = [];
    let currentMediaIndex = 0;
    let isOnline = navigator.onLine;

    function updateOnlineStatus() {
        isOnline = navigator.onLine;
        offlineBadge.style.display = isOnline ? 'none' : 'block';
    }

    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    updateOnlineStatus();

    function showLoader() {
        loader.style.display = 'block';
    }

    function hideLoader() {
        loader.style.display = 'none';
    }

    const CACHED_PLAYLIST_KEY = 'smart-ad-playlist';

    function loadPlaylist(playlist) {
        if (playlist && playlist.items && playlist.items.length > 0) {
            currentPlaylist = playlist.items;
            currentMediaIndex = 0;
            // Save to cache
            if (isOnline) {
                localStorage.setItem(CACHED_PLAYLIST_KEY, JSON.stringify(playlist));
            }
            playNextMedia();
        } else {
            console.error('No active playlist or media items found.');
            playerContainer.innerHTML = '<p>No active playlist available.</p>';
        }
    }

    async function fetchActivePlaylist() {
        showLoader();
        if (isOnline) {
            console.log('Online: Fetching playlist from network...');
            try {
                const playlist = await getActivePlaylist();
                loadPlaylist(playlist);
            } catch (error) {
                console.error('Error fetching playlist from network, trying cache.', error);
                // If network fails, try to use the cached version
                const cachedPlaylist = JSON.parse(localStorage.getItem(CACHED_PLAYLIST_KEY));
                if (cachedPlaylist) {
                    console.log('Using cached playlist due to network error.');
                    loadPlaylist(cachedPlaylist);
                } else {
                    playerContainer.innerHTML = '<p>Error loading playlist and no cache available.</p>';
                }
            } finally {
                hideLoader();
            }
        } else {
            console.log('Offline: Loading playlist from cache...');
            const cachedPlaylist = JSON.parse(localStorage.getItem(CACHED_PLAYLIST_KEY));
            if (cachedPlaylist) {
                loadPlaylist(cachedPlaylist);
            } else {
                console.error('Offline and no cached playlist found.');
                playerContainer.innerHTML = '<p>Offline: No cached playlist available.</p>';
            }
            hideLoader();
        }
    }

    function playNextMedia() {
        if (currentPlaylist.length === 0) {
            return;
        }

        const mediaItem = currentPlaylist[currentMediaIndex];
        playerContainer.innerHTML = '';

        if (mediaItem.type === 'image') {
            const img = document.createElement('img');
            img.src = mediaItem.url;
            playerContainer.appendChild(img);
            logPlayback(mediaItem.id);
        } else if (mediaItem.type === 'video') {
            const video = document.createElement('video');
            video.src = mediaItem.url;
            video.autoplay = true;
            video.muted = true; // Autoplay often requires video to be muted
            video.loop = false;
            video.onended = () => {
                moveToNextMedia();
            };
            playerContainer.appendChild(video);
            logPlayback(mediaItem.id);
        } else if (mediaItem.type === 'text') {
            const textDiv = document.createElement('div');
            textDiv.classList.add('text-content');
            textDiv.innerHTML = mediaItem.content;
            playerContainer.appendChild(textDiv);
            logPlayback(mediaItem.id);
        }

        if (mediaItem.type !== 'video') {
            setTimeout(moveToNextMedia, (mediaItem.duration || 10) * 1000);
        }
    }

    function moveToNextMedia() {
        currentMediaIndex = (currentMediaIndex + 1) % currentPlaylist.length;
        playNextMedia();
    }
    
    function handleWebSocketMessage(message) {
        if (message.type === 'playlist_update' || message.type === 'refresh_displays') {
            console.log('Playlist update received via WebSocket. Reloading...');
            fetchActivePlaylist();
        }
    }
    
    // Initial load
    fetchActivePlaylist();
    // Initialize WebSocket
    initializeWebSocket(handleWebSocketMessage);
});

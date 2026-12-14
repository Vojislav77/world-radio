let allCountries = [];
let cachedCountryStations = [];
let lastSelectedCountryName = "";
let favoriteStations = JSON.parse(localStorage.getItem('radio_favorites')) || [];
let excludedStations = JSON.parse(localStorage.getItem('radio_excluded')) || [];
let recentStations = JSON.parse(localStorage.getItem('radio_recents')) || [];
let currentTab = 'explore';
let currentContinent = 'all';
let baseApiUrl = 'https://de1.api.radio-browser.info/json';
let currentSelectedStation = null;
let selectedGenre = "";
const GENRE_PAGE_SIZE = 60;
let genreOffset = 0;
let accumulatedGenreStations = [];
const COUNTRY_PAGE_SIZE = 80;
let countryOffset = 0;
let accumulatedCountryStations = [];
let loadMoreSource = null;
let activeCountry = "";
let lastNonZeroVolume = 0.8;

const continentMapping = {
    "Africa": ["AO","BF","BI","BJ","BW","CD","CF","CG","CI","CM","CV","DJ","DZ","EG","ER","ET","GA","GH","GM","GN","GQ","GW","KE","KM","LR","LS","LY","MA","MG","ML","MR","MU","MW","MZ","NA","NE","NG","RE","RW","SC","SD","SL","SN","SO","SS","ST","SZ","TD","TG","TN","TZ","UG","YT","ZA","ZM","ZW"],
    "Asia": ["AE","AF","AM","AZ","BD","BH","BN","BT","CC","CN","CX","CY","GE","HK","ID","IL","IN","IO","IQ","IR","JO","JP","KG","KH","KP","KR","KW","KZ","LA","LB","LK","MM","MN","MO","MV","MY","NP","OM","PH","PK","PS","QA","SA","SG","SY","TH","TJ","TL","TM","TR","TW","UZ","VN","YE"],
    "Europe": ["AD","AL","AT","AX","BA","BE","BG","BY","CH","CZ","DE","DK","EE","ES","FI","FO","FR","GB","GG","GI","GR","HR","HU","IE","IM","IS","IT","JE","LI","LT","LU","LV","MC","MD","ME","MK","MT","NL","NO","PL","PT","RO","RS","RU","SE","SI","SJ","SK","SM","VA","UA","XK"],
    "North America": ["AG","AI","AW","BB","BL","BM","BS","BZ","CA","CR","CU","CW","DM","DO","GD","GL","GP","GT","HN","HT","JM","KN","KY","LC","MF","MQ","MS","MX","NI","PA","PM","PR","SV","TC","TT","US","VC","VG","VI"],
    "Oceania": ["AS","AU","CK","FJ","FM","GU","KI","MH","MP","NC","NF","NU","NZ","PF","PG","PN","PW","SB","TK","TL","TO","TV","UM","VU","WF","WS"],
    "South America": ["AR","BO","BR","CL","CO","EC","FK","GF","GY","PE","PY","SR","UY","VE"]
};

const audio = document.getElementById('audio-element');
const playPauseBtn = document.getElementById('play-pause-btn');
const recoveryBtn = document.getElementById('recovery-btn');
const volumeSlider = document.getElementById('volume-slider');
const muteBtn = document.getElementById('mute-btn');
const stationsGrid = document.getElementById('stations-grid');
const countryList = document.getElementById('country-list');
const countrySearch = document.getElementById('country-search');
const stationSearch = document.getElementById('station-search');
const viewTitle = document.getElementById('current-view-title');
const stationCountBadge = document.getElementById('station-count-badge');
const clearRecentBtn = document.getElementById('clear-recent-btn');
const streamStatus = document.getElementById('stream-status');
const playerFavBtn = document.getElementById('player-fav-btn');
const installBtn = document.getElementById('install-btn');
const themeToggleBtn = document.getElementById('theme-toggle-btn');
let deferredPrompt;

function setStreamStatus(text, state = 'idle') {
    if (!streamStatus) return;
    streamStatus.textContent = text;
    streamStatus.classList.remove('is-live', 'is-error');
    if (state === 'live') streamStatus.classList.add('is-live');
    if (state === 'error') streamStatus.classList.add('is-error');
}

function updateStationCount(count) {
    if (!stationCountBadge) return;
    if (typeof count === 'number' && count > 0) {
        stationCountBadge.textContent = `${count} ${count === 1 ? 'station' : 'stations'}`;
        stationCountBadge.classList.remove('hidden');
    } else {
        stationCountBadge.classList.add('hidden');
    }
}

function applyTheme(theme) {
    const isDark = theme === 'dark';
    if (isDark) {
        document.documentElement.setAttribute('data-theme', 'dark');
    } else {
        document.documentElement.removeAttribute('data-theme');
    }
    try {
        localStorage.setItem('radio_theme', isDark ? 'dark' : 'light');
    } catch (e) {}

    if (themeToggleBtn) {
        themeToggleBtn.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
        themeToggleBtn.innerHTML = isDark
            ? '<i data-lucide="sun" id="theme-icon"></i>'
            : '<i data-lucide="moon" id="theme-icon"></i>';
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    if (window.worldRadioApi?.setThemeBackground) {
        window.worldRadioApi.setThemeBackground(isDark ? 'dark' : 'light').catch(() => {});
    }
}

function updateVolumeIcon(vol) {
    if (!muteBtn) return;
    let iconName = 'volume-2';
    if (vol <= 0.001) iconName = 'volume-x';
    else if (vol < 0.5) iconName = 'volume-1';
    muteBtn.innerHTML = `<i data-lucide="${iconName}" id="volume-icon"></i>`;
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function syncPlayingCardHighlight() {
    const activeId = currentSelectedStation ? currentSelectedStation.stationuuid : null;
    document.querySelectorAll('.station-card').forEach(card => {
        if (activeId && card.dataset.uuid === activeId) {
            card.classList.add('is-playing');
        } else {
            card.classList.remove('is-playing');
        }
    });
}

async function resolveApiServer() {
    try {
        const response = await fetch('https://public.radio-browser.info/json/servers');
        const servers = await response.json();
        if (servers && servers.length > 0) baseApiUrl = `https://${servers[0].name}/json`;
    } catch (err) { console.warn("API Server fallback utilized", err); }
}

async function init() {
    const savedTheme = localStorage.getItem('radio_theme') === 'dark' ? 'dark' : 'light';
    applyTheme(savedTheme);
    if (typeof lucide !== 'undefined') lucide.createIcons();
    setupAudioListeners();
    setupEventListeners();
    await resolveApiServer();
    await loadCountries();
}

async function loadCountries() {
    if (!countryList) return;
    try {
        const res = await fetch(`${baseApiUrl}/countries`);
        allCountries = await res.json();
        allCountries = allCountries.filter(c => c.name.trim() !== '' && c.iso_3166_1);
        allCountries.sort((a, b) => a.name.localeCompare(b.name));
        renderCountriesList();
    } catch (error) {
        countryList.innerHTML = `<li class="loading-text">Error loading countries.</li>`;
    }
}

function renderCountriesList() {
    if (!countryList || !countrySearch) return;
    const searchFilter = countrySearch.value.toLowerCase();
    countryList.innerHTML = '';

    const sortedCountries = allCountries.filter(country => {
        const matchesSearch = country.name.toLowerCase().includes(searchFilter);
        if (currentContinent === 'all') return matchesSearch;

        const allowedCodes = continentMapping[currentContinent] || [];
        return matchesSearch && allowedCodes.includes(country.iso_3166_1.toUpperCase());
    });

    if (sortedCountries.length === 0) {
        countryList.innerHTML = '<li class="loading-text">No matching countries.</li>';
        return;
    }

    sortedCountries.forEach(country => {
        const li = document.createElement('li');
        li.textContent = `${country.name}`;

        if (lastSelectedCountryName === country.name) {
            li.classList.add('active');
        }

        li.addEventListener('click', () => {
            clearGenreSelection();
            document.querySelectorAll('#country-list li').forEach(el => el.classList.remove('active'));
            li.classList.add('active');
            lastSelectedCountryName = country.name;
            if (currentTab !== 'explore') {
                setActiveTab('explore');
            }
            if (viewTitle) viewTitle.textContent = `Stations: ${country.name}`;
            fetchStationsByCountry(country.name);
        });
        countryList.appendChild(li);
    });
}

async function fetchStationsByCountry(countryName) {
    if (!stationsGrid) return;
    activeCountry = countryName;
    loadMoreSource = 'country';
    countryOffset = 0;
    accumulatedCountryStations = [];
    updateStationCount(0);
    stationsGrid.innerHTML = '<div class="empty-state">Loading streams...</div>';
    try {
        const response = await fetch(`${baseApiUrl}/stations/bycountry/${encodeURIComponent(countryName)}?limit=${COUNTRY_PAGE_SIZE}&hidebroken=true`);
        const data = await response.json();
        accumulatedCountryStations = data;
        cachedCountryStations = data;
        if (currentTab === 'explore') {
            renderStationsGrid(data);
            setLoadMore(data.length >= COUNTRY_PAGE_SIZE);
        }
    } catch (error) {
        stationsGrid.innerHTML = '<div class="empty-state">Error collecting directory feeds.</div>';
    }
}

function loadMoreCountryStations() {
    if (!activeCountry) return;
    countryOffset += COUNTRY_PAGE_SIZE;
    const btn = document.getElementById('load-more-btn');
    if (btn) { btn.disabled = true; btn.textContent = "Loading more..."; }
    fetch(`${baseApiUrl}/stations/bycountry/${encodeURIComponent(activeCountry)}?limit=${COUNTRY_PAGE_SIZE}&offset=${countryOffset}&hidebroken=true`)
        .then(res => res.json())
        .then(data => {
            const fresh = data.filter(s => !accumulatedCountryStations.some(a => a.stationuuid === s.stationuuid));
            accumulatedCountryStations = accumulatedCountryStations.concat(fresh);
            cachedCountryStations = accumulatedCountryStations;
            appendCards(fresh);
            updateStationCount(stationsGrid.querySelectorAll('.station-card').length);
            setLoadMore(data.length >= COUNTRY_PAGE_SIZE);
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i data-lucide="plus"></i><span>Load More Stations</span>';
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        })
        .catch(() => {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i data-lucide="plus"></i><span>Load More Stations</span>';
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        });
}

async function searchStations(query) {
    if (!query.trim() || !stationsGrid) return;
    clearGenreSelection();
    if (currentTab !== 'explore') {
        setActiveTab('explore');
    }
    updateStationCount(0);
    stationsGrid.innerHTML = '<div class="empty-state">Searching stations...</div>';
    try {
        const response = await fetch(`${baseApiUrl}/stations/byname/${encodeURIComponent(query)}?limit=60&hidebroken=true`);
        const data = await response.json();
        cachedCountryStations = data;
        if (viewTitle) viewTitle.textContent = `Search: "${query}"`;
        if (currentTab === 'explore') renderStationsGrid(data);
    } catch (error) {
        stationsGrid.innerHTML = '<div class="empty-state">Search network timeout error.</div>';
    }
}

async function searchByGenreTag(genre) {
    if (!stationsGrid) return;
    if (stationSearch) stationSearch.value = "";
    if (currentTab !== 'explore') {
        setActiveTab('explore');
    }
    updateStationCount(0);
    stationsGrid.innerHTML = `<div class="empty-state">Loading ${genre} stations...</div>`;
    hideLoadMore();
    loadMoreSource = 'genre';
    genreOffset = 0;
    accumulatedGenreStations = [];
    try {
        const response = await fetch(`${baseApiUrl}/stations/bytagexact/${encodeURIComponent(genre)}?limit=${GENRE_PAGE_SIZE}&hidebroken=true`);
        const data = await response.json();
        accumulatedGenreStations = data;
        if (viewTitle) viewTitle.textContent = `Genre: ${genre.charAt(0).toUpperCase() + genre.slice(1)}`;
        if (currentTab === 'explore') {
            renderStationsGrid(data);
            setLoadMore(data.length >= GENRE_PAGE_SIZE);
        }
    } catch (error) {
        stationsGrid.innerHTML = '<div class="empty-state">Genre filter network error.</div>';
    }
}

function loadMoreGenreStations() {
    if (!selectedGenre) return;
    genreOffset += GENRE_PAGE_SIZE;
    const btn = document.getElementById('load-more-btn');
    if (btn) { btn.disabled = true; btn.textContent = "Loading more..."; }
    fetch(`${baseApiUrl}/stations/bytagexact/${encodeURIComponent(selectedGenre)}?limit=${GENRE_PAGE_SIZE}&offset=${genreOffset}&hidebroken=true`)
        .then(res => res.json())
        .then(data => {
            const fresh = data.filter(s => !accumulatedGenreStations.some(a => a.stationuuid === s.stationuuid));
            accumulatedGenreStations = accumulatedGenreStations.concat(fresh);
            appendCards(fresh);
            updateStationCount(stationsGrid.querySelectorAll('.station-card').length);
            setLoadMore(data.length >= GENRE_PAGE_SIZE);
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i data-lucide="plus"></i><span>Load More Stations</span>';
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        })
        .catch(() => {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i data-lucide="plus"></i><span>Load More Stations</span>';
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        });
}

function handleLoadMore() {
    if (loadMoreSource === 'country') {
        loadMoreCountryStations();
    } else {
        loadMoreGenreStations();
    }
}

function clearGenreSelection() {
    selectedGenre = "";
    document.querySelectorAll('.genre-tag').forEach(tag => tag.classList.remove('active'));
}

function renderStationsGrid(stations) {
    if (!stationsGrid) return;
    stationsGrid.innerHTML = '';
    hideLoadMore();
    const visible = stations.filter(s => !excludedStations.includes(s.stationuuid));
    buildCards(visible);
    updateStationCount(visible.length);
}

function appendCards(stations) {
    if (!stationsGrid) return;
    const visible = stations.filter(s => !excludedStations.includes(s.stationuuid));
    buildCards(visible, true);
}

function setLoadMore(show) {
    const container = document.getElementById('load-more-container');
    if (container) {
        if (show) container.classList.remove('hidden');
        else container.classList.add('hidden');
    }
}

function hideLoadMore() {
    setLoadMore(false);
}

function buildCards(stations, append) {
    if (stations.length === 0) {
        if (!append) stationsGrid.innerHTML = '<div class="empty-state">No stations found here.</div>';
        return;
    }

    const activeId = currentSelectedStation ? currentSelectedStation.stationuuid : null;

    stations.forEach(station => {
        const isFav = favoriteStations.includes(station.stationuuid);
        const isPlaying = activeId === station.stationuuid;
        const card = document.createElement('div');
        card.className = `station-card${isFav ? ' is-fav' : ''}${isPlaying ? ' is-playing' : ''}`;
        card.dataset.uuid = station.stationuuid;

        const info = document.createElement('div');
        info.className = 'card-info';

        const nameEl = document.createElement('h4');
        nameEl.textContent = (station.name || '').trim() || 'Untitled Station';

        const tagEl = document.createElement('p');
        tagEl.textContent = station.tags ? station.tags.split(',').slice(0, 3).join(', ') : 'Global Stream';

        info.appendChild(nameEl);
        info.appendChild(tagEl);

        const actions = document.createElement('div');
        actions.className = 'card-actions';
        actions.innerHTML = `
            <button type="button" class="card-btn fav" title="Favorite"><i data-lucide="heart" ${isFav ? 'fill="#E62E7B" stroke="#E62E7B"' : ''}></i></button>
            <button type="button" class="card-btn exclude" title="Exclude"><i data-lucide="eye-off"></i></button>
            ${currentTab === 'recent' ? '<button type="button" class="card-btn remove-recent" title="Remove from Recent"><i data-lucide="trash-2"></i></button>' : ''}
        `;

        card.appendChild(info);
        card.appendChild(actions);

        info.addEventListener('click', () => playStation(station));

        card.querySelector('.fav').addEventListener('click', (e) => {
            e.stopPropagation();
            toggleFavorite(station.stationuuid);
            if (currentSelectedStation && currentSelectedStation.stationuuid === station.stationuuid) {
                updatePlayerFavIcon();
            }
            if (currentTab === 'favorites') {
                card.remove();
                updateStationCount(stationsGrid.querySelectorAll('.station-card').length);
            } else {
                const nowFav = favoriteStations.includes(station.stationuuid);
                card.classList.toggle('is-fav', nowFav);
                const favBtn = card.querySelector('.fav');
                favBtn.innerHTML = `<i data-lucide="heart" ${nowFav ? 'fill="#E62E7B" stroke="#E62E7B"' : ''}></i>`;
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        });

        card.querySelector('.exclude').addEventListener('click', (e) => {
            e.stopPropagation();
            excludeStation(station.stationuuid);
            card.remove();
            updateStationCount(stationsGrid.querySelectorAll('.station-card').length);
        });

        const removeRecentBtn = card.querySelector('.remove-recent');
        if (removeRecentBtn) {
            removeRecentBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                removeFromRecent(station.stationuuid);
                card.remove();
                const remaining = stationsGrid.querySelectorAll('.station-card').length;
                updateStationCount(remaining);
                if (remaining === 0 && clearRecentBtn) {
                    clearRecentBtn.classList.add('hidden');
                    stationsGrid.innerHTML = '<div class="empty-state">No streams opened recently.</div>';
                }
            });
        }

        stationsGrid.appendChild(card);
    });
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function addToRecentHistory(station) {
    recentStations = recentStations.filter(s => s.stationuuid !== station.stationuuid);
    recentStations.unshift(station);
    if (recentStations.length > 30) recentStations.pop();
    localStorage.setItem('radio_recents', JSON.stringify(recentStations));
}

function removeFromRecent(stationId) {
    recentStations = recentStations.filter(s => s.stationuuid !== stationId);
    localStorage.setItem('radio_recents', JSON.stringify(recentStations));
}

function clearRecent() {
    recentStations = [];
    localStorage.setItem('radio_recents', JSON.stringify(recentStations));
}

function playStation(station) {
    if (!audio || !playPauseBtn) return;
    currentSelectedStation = station;
    audio.src = station.url_resolved || station.url;

    addToRecentHistory(station);
    syncPlayingCardHighlight();

    const pName = document.getElementById('player-name');
    const pLoc = document.getElementById('player-location');
    if (pName) pName.textContent = (station.name || '').trim() || 'Untitled Station';
    if (pLoc) pLoc.textContent = station.country || "Global Radio";

    playPauseBtn.disabled = false;
    if (recoveryBtn) recoveryBtn.disabled = false;
    if (playerFavBtn) playerFavBtn.disabled = false;

    updatePlayerFavIcon();
    setStreamStatus("Connecting", 'idle');

    audio.play()
        .then(() => {
            setStreamStatus("Playing", 'live');
            updatesPlayIcon(true);
        })
        .catch(() => {
            setStreamStatus("Error", 'error');
            updatesPlayIcon(false);
        });
}

function updatesPlayIcon(isPlaying) {
    if (!playPauseBtn) return;
    playPauseBtn.innerHTML = isPlaying ? '<i data-lucide="pause" id="play-icon"></i>' : '<i data-lucide="play" id="play-icon"></i>';
    if (typeof lucide !== 'undefined') lucide.createIcons();

    const visualizer = document.getElementById('visualizer');
    if (visualizer) {
        if (isPlaying) {
            visualizer.classList.remove('hidden');
            visualizer.classList.add('playing');
        } else {
            visualizer.classList.remove('playing');
            visualizer.classList.add('hidden');
        }
    }
}

function updatePlayerFavIcon() {
    if (!currentSelectedStation || !playerFavBtn) return;
    const isFav = favoriteStations.includes(currentSelectedStation.stationuuid);
    playerFavBtn.innerHTML = `<i data-lucide="heart" ${isFav ? 'fill="#FF4D94" stroke="#FF4D94"' : ''}></i>`;
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function setupAudioListeners() {
    if (!playPauseBtn || !audio) return;

    playPauseBtn.addEventListener('click', () => {
        if (audio.paused) {
            setStreamStatus("Connecting", 'idle');
            audio.play()
                .then(() => {
                    updatesPlayIcon(true);
                    setStreamStatus("Playing", 'live');
                })
                .catch(() => {
                    setStreamStatus("Error", 'error');
                    updatesPlayIcon(false);
                });
        } else {
            audio.pause();
            updatesPlayIcon(false);
            setStreamStatus("Paused", 'idle');
        }
    });

    if (recoveryBtn) {
        recoveryBtn.addEventListener('click', () => {
            if (!currentSelectedStation) return;
            setStreamStatus("Recovering", 'idle');
            audio.pause();
            const baseSrc = currentSelectedStation.url_resolved || currentSelectedStation.url;
            audio.src = baseSrc + (baseSrc.includes('?') ? '&' : '?') + '_nocache=' + Date.now();
            audio.load();
            audio.play()
                .then(() => {
                    updatesPlayIcon(true);
                    setStreamStatus("Playing", 'live');
                })
                .catch(() => {
                    setStreamStatus("Failed", 'error');
                    updatesPlayIcon(false);
                });
        });
    }

    if (volumeSlider) {
        const initVol = parseFloat(volumeSlider.value);
        audio.volume = initVol;
        lastNonZeroVolume = initVol > 0 ? initVol : 0.8;
        updateVolumeIcon(initVol);

        volumeSlider.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            audio.volume = val;
            if (val > 0) lastNonZeroVolume = val;
            updateVolumeIcon(val);
        });
    }

    if (muteBtn && volumeSlider) {
        muteBtn.addEventListener('click', () => {
            if (audio.volume > 0.001) {
                lastNonZeroVolume = audio.volume;
                audio.volume = 0;
                volumeSlider.value = "0";
                updateVolumeIcon(0);
            } else {
                const restore = lastNonZeroVolume || 0.8;
                audio.volume = restore;
                volumeSlider.value = String(restore);
                updateVolumeIcon(restore);
            }
        });
    }

    audio.addEventListener('error', () => {
        setStreamStatus("Error", 'error');
        updatesPlayIcon(false);
    });

    if (playerFavBtn) {
        playerFavBtn.addEventListener('click', () => {
            if (!currentSelectedStation) return;
            toggleFavorite(currentSelectedStation.stationuuid);
            updatePlayerFavIcon();
            // Also sync visible card if present
            const card = stationsGrid?.querySelector(`.station-card[data-uuid="${CSS.escape(currentSelectedStation.stationuuid)}"]`);
            if (card) {
                const nowFav = favoriteStations.includes(currentSelectedStation.stationuuid);
                card.classList.toggle('is-fav', nowFav);
                const favBtn = card.querySelector('.fav');
                if (favBtn) {
                    favBtn.innerHTML = `<i data-lucide="heart" ${nowFav ? 'fill="#E62E7B" stroke="#E62E7B"' : ''}></i>`;
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                }
            }
        });
    }
}

function toggleFavorite(id) {
    if (favoriteStations.includes(id)) {
        favoriteStations = favoriteStations.filter(i => i !== id);
    } else {
        favoriteStations.push(id);
    }
    localStorage.setItem('radio_favorites', JSON.stringify(favoriteStations));
}

function excludeStation(id) {
    if (!excludedStations.includes(id)) {
        excludedStations.push(id);
        localStorage.setItem('radio_excluded', JSON.stringify(excludedStations));
    }
}

function setActiveTab(tabName) {
    currentTab = tabName;
    document.querySelectorAll('.tab').forEach(t => {
        const isTarget = t.id === `tab-${tabName}`;
        t.classList.toggle('active', isTarget);
        t.setAttribute('aria-selected', isTarget ? 'true' : 'false');
    });
    if (tabName !== 'recent' && clearRecentBtn) {
        clearRecentBtn.classList.add('hidden');
    }
}

function setupEventListeners() {
    if (countrySearch) countrySearch.addEventListener('input', renderCountriesList);
    if (stationSearch) {
        stationSearch.addEventListener('keypress', (e) => { if (e.key === 'Enter') searchStations(e.target.value); });
    }

    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
            const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
            applyTheme(isDark ? 'light' : 'dark');
        });
    }

    document.querySelectorAll('.genre-tag').forEach(tag => {
        tag.addEventListener('click', (e) => {
            const genre = e.currentTarget.dataset.genre;
            if (selectedGenre === genre) {
                clearGenreSelection();
                if (viewTitle) viewTitle.textContent = lastSelectedCountryName ? `Stations: ${lastSelectedCountryName}` : "All Stations";
                renderStationsGrid(cachedCountryStations);
            } else {
                clearGenreSelection();
                e.currentTarget.classList.add('active');
                selectedGenre = genre;
                searchByGenreTag(genre);
            }
        });
    });

    const loadMoreBtn = document.getElementById('load-more-btn');
    if (loadMoreBtn) {
        loadMoreBtn.addEventListener('click', handleLoadMore);
    }

    const tExplore = document.getElementById('tab-explore');
    const tRecent = document.getElementById('tab-recent');
    const tFavs = document.getElementById('tab-favorites');

    if (tExplore) {
        tExplore.addEventListener('click', () => {
            setActiveTab('explore');
            if (viewTitle) viewTitle.textContent = lastSelectedCountryName ? `Stations: ${lastSelectedCountryName}` : "All Stations";
            renderStationsGrid(cachedCountryStations);
        });
    }

    if (tRecent) {
        tRecent.addEventListener('click', () => {
            setActiveTab('recent');
            if (viewTitle) viewTitle.textContent = "Recently Played";

            if (recentStations.length === 0) {
                if (clearRecentBtn) clearRecentBtn.classList.add('hidden');
                updateStationCount(0);
                if (stationsGrid) stationsGrid.innerHTML = '<div class="empty-state">No streams opened recently.</div>';
                return;
            }
            if (clearRecentBtn) clearRecentBtn.classList.remove('hidden');
            renderStationsGrid(recentStations);
        });
    }

    if (clearRecentBtn) {
        clearRecentBtn.addEventListener('click', () => {
            clearRecent();
            clearRecentBtn.classList.add('hidden');
            updateStationCount(0);
            if (stationsGrid) stationsGrid.innerHTML = '<div class="empty-state">No streams opened recently.</div>';
            if (viewTitle) viewTitle.textContent = "Recently Played";
        });
    }

    if (tFavs) {
        tFavs.addEventListener('click', async () => {
            setActiveTab('favorites');
            if (viewTitle) viewTitle.textContent = "Your Saved Favorites";

            if (favoriteStations.length === 0) {
                updateStationCount(0);
                if (stationsGrid) stationsGrid.innerHTML = '<div class="empty-state">No favorites saved yet.</div>';
                return;
            }

            updateStationCount(0);
            if (stationsGrid) stationsGrid.innerHTML = '<div class="empty-state">Loading favorites...</div>';
            try {
                const response = await fetch(`${baseApiUrl}/stations/byuuid?uuids=${favoriteStations.join(',')}`);
                const stations = await response.json();
                renderStationsGrid(stations);
            } catch (err) {
                if (stationsGrid) stationsGrid.innerHTML = '<div class="empty-state">Error loading saved favorites.</div>';
            }
        });
    }

    document.querySelectorAll('#continent-list li').forEach(item => {
        item.addEventListener('click', () => {
            document.querySelectorAll('#continent-list li').forEach(el => el.classList.remove('active'));
            item.classList.add('active');
            currentContinent = item.dataset.continent;
            if (countrySearch) countrySearch.value = '';
            renderCountriesList();
        });
    });

    if (installBtn) {
        installBtn.addEventListener('click', async () => {
            if (!deferredPrompt) return;
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            if (outcome === 'accepted') installBtn.classList.add('hidden');
            deferredPrompt = null;
        });
    }
}

window.addEventListener('DOMContentLoaded', init);

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn) installBtn.classList.remove('hidden');
});

if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(err => console.error('SW Error', err));
    });
}

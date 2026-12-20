/*
 * Home dashboard: BVG departures and the weather.
 *
 * Two pages share this script: index.html shows departures in columns,
 * board.html (body class "layout-board") shows a departure board with one
 * row per line and big minutes, for reading from across the room.
 *
 * The page is laid out to fit one landscape screen. Each column gets as many
 * departures as fit its height; rows that would be cut off are hidden.
 *
 * Written in plain ES5 (var, function, XMLHttpRequest, indexOf) so it runs on
 * old browsers such as Safari on the iPad 4 and Silk on the Kindle Fire HDX,
 * which do not support fetch, arrow functions, template literals or
 * String.prototype.includes.
 */
(function () {
    'use strict';

    var API = 'https://v6.vbb.transport.rest';
    var REFRESH_MS = 60 * 1000;
    var IS_BOARD = (' ' + document.body.className + ' ').indexOf(' layout-board ') !== -1;
    var MAX_PER_COLUMN = IS_BOARD ? 3 : 4;
    // Minutes ahead to ask for. The API's default (10) often leaves columns empty.
    var DURATION_MIN = 45;
    var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var lastRefresh = new Date().getTime();

    // Each stop is fetched once. Its departures are shared between the
    // columns. A column keeps one line, and optionally only some directions
    // (or all but some, with "exclude"). Rows show only the minutes and the
    // time, never the destination, so every row is the same size.
    var STOPS = [
        {
            id: '900012104', // Lindenstraße
            results: 40,
            columns: [
                { el: 'v-u', line: '248', directions: ['Alexanderplatz'] },
                { el: 'h-l', line: 'M29', directions: ['Wittenbergplatz', 'Roseneck'] },
                { el: 'v-d', line: '248', directions: ['Südkreuz'] },
                { el: 'h-r', line: 'M29', directions: ['Hermannplatz'] }
            ]
        },
        {
            id: '900012102', // Checkpoint Charlie (Kochstraße)
            results: 40,
            columns: [
                { el: 'u6-north', line: 'U6', exclude: ['Alt-Mariendorf'] },
                { el: 'u6-south', line: 'U6', directions: ['Alt-Mariendorf'] }
            ]
        }
    ];

    // Last good departures per stop, so rows can be re-fitted on rotation.
    var lastDepartures = {};

    function getJSON(url, onSuccess, onError) {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.timeout = 15000;
        xhr.onload = function () {
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    onSuccess(JSON.parse(xhr.responseText));
                } catch (e) {
                    onError(e);
                }
            } else {
                onError(new Error('HTTP ' + xhr.status));
            }
        };
        xhr.onerror = function () { onError(new Error('Network error')); };
        xhr.ontimeout = function () { onError(new Error('Timeout')); };
        xhr.send();
    }

    function pad(n) {
        return n < 10 ? '0' + n : String(n);
    }

    function formatTime(date) {
        return pad(date.getHours()) + ':' + pad(date.getMinutes());
    }

    function containsAny(text, words) {
        for (var i = 0; i < words.length; i++) {
            if (text.indexOf(words[i]) !== -1) {
                return true;
            }
        }
        return false;
    }

    function matchesColumn(dep, column) {
        if (!dep.line || dep.line.name !== column.line) {
            return false;
        }
        var direction = dep.direction || '';
        if (column.exclude && containsAny(direction, column.exclude)) {
            return false;
        }
        if (column.directions && !containsAny(direction, column.directions)) {
            return false;
        }
        return true;
    }

    // Minutes until departure, its clock time, and its CSS class.
    function departureInfo(dep, now) {
        // Cancelled trips have no "when", only "plannedWhen".
        var cancelled = !!dep.cancelled || !dep.when;
        var when = new Date(dep.when || dep.plannedWhen);
        var minutes = Math.round((when - now) / 60000);
        return {
            minutes: minutes,
            time: formatTime(when),
            className: cancelled ? 'dep-cancelled' : (minutes <= 2 ? 'dep-soon' : '')
        };
    }

    // index.html: one list row, "11 min   23:10"
    function departureRow(dep, now) {
        var info = departureInfo(dep, now);
        var label = info.minutes <= 0 ? 'now' : info.minutes + ' min';
        return '<li class="' + info.className + '">' +
            '<span class="dep-in">' + label + '</span>' +
            '<span class="dep-time">' + info.time + '</span>' +
            '</li>';
    }

    // board.html: one cell, big "11 min" with the clock time small underneath
    function departureCell(dep, now) {
        var info = departureInfo(dep, now);
        var label = info.minutes <= 0 ? 'now' :
            info.minutes + '<span class="cell-unit">min</span>';
        return '<div class="cell ' + info.className + '">' +
            '<div class="cell-in">' + label + '</div>' +
            '<div class="cell-time">' + info.time + '</div>' +
            '</div>';
    }

    function renderColumn(column, departures, now) {
        var el = document.getElementById(column.el);
        if (!el) {
            return;
        }

        var html = '';
        var count = 0;
        for (var i = 0; i < departures.length && count < MAX_PER_COLUMN; i++) {
            if (matchesColumn(departures[i], column)) {
                html += IS_BOARD ? departureCell(departures[i], now) : departureRow(departures[i], now);
                count++;
            }
        }

        if (IS_BOARD) {
            if (!html) {
                html = '<div class="cell-none">no departures soon</div>';
            }
            // Empty cells keep the columns lined up when a line has fewer trips
            for (; count > 0 && count < MAX_PER_COLUMN; count++) {
                html += '<div class="cell"></div>';
            }
            el.innerHTML = html;
            return;
        }

        el.innerHTML = html || '<li class="dep-empty">No departures soon</li>';
        fitRows(el);
    }

    // Hide rows from the bottom until the list fits its column (always keep one).
    function fitRows(el) {
        var rows = el.getElementsByTagName('li');
        for (var i = rows.length - 1; i > 0; i--) {
            if (el.scrollHeight <= el.clientHeight + 1) {
                break;
            }
            rows[i].style.display = 'none';
        }
    }

    function renderStop(stop, now) {
        var departures = lastDepartures[stop.id];
        if (!departures) {
            return;
        }
        for (var i = 0; i < stop.columns.length; i++) {
            renderColumn(stop.columns[i], departures, now);
        }
    }

    function renderError(stop) {
        for (var i = 0; i < stop.columns.length; i++) {
            var el = document.getElementById(stop.columns[i].el);
            // Keep the last good data on screen if there is any.
            if (el && !el.innerHTML) {
                el.innerHTML = IS_BOARD ?
                    '<div class="cell-none">could not load departures</div>' :
                    '<li class="dep-empty">Could not load departures</li>';
            }
        }
    }

    function loadStop(stop) {
        var url = API + '/stops/' + stop.id + '/departures?results=' + stop.results +
            '&duration=' + DURATION_MIN;
        getJSON(url, function (data) {
            var now = new Date();
            lastDepartures[stop.id] = (data && data.departures) || [];
            renderStop(stop, now);
            document.getElementById('updated').innerHTML = 'updated ' + formatTime(now);
        }, function (error) {
            if (window.console) {
                console.log('Stop ' + stop.id + ': ' + error.message);
            }
            renderError(stop);
        });
    }

    function refresh() {
        lastRefresh = new Date().getTime();
        for (var i = 0; i < STOPS.length; i++) {
            loadStop(STOPS[i]);
        }
    }

    function tick() {
        var now = new Date();
        document.getElementById('clock').innerHTML = formatTime(now);
        document.getElementById('date').innerHTML =
            DAYS[now.getDay()] + ' ' + now.getDate() + ' ' + MONTHS[now.getMonth()];

        var progress = (now.getTime() - lastRefresh) / REFRESH_MS;
        document.getElementById('refresh-bar').style.width =
            Math.min(100, Math.max(0, progress * 100)) + '%';
    }

    /* Weather (Open-Meteo): today's high, low, highest chance of rain, and
       the hours when rain is likely. */

    var WEATHER_URL = 'https://api.open-meteo.com/v1/forecast' +
        '?latitude=52.5244&longitude=13.4105' +
        '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
        '&hourly=precipitation_probability' +
        '&forecast_days=1&timezone=Europe%2FBerlin';
    // An hour counts as "rainy" from this chance of rain upwards.
    var RAIN_HOUR_MIN_CHANCE = 30;
    var WEATHER_REFRESH_MS = 15 * 60 * 1000;

    function formatDegrees(value) {
        var rounded = Math.round(value);
        return (rounded === 0 ? 0 : rounded) + '\u00b0'; // avoid "-0°"
    }

    function firstValue(list) {
        return list && typeof list[0] === 'number' ? list[0] : null;
    }

    // From the first to the end of the last hour with a real chance of rain,
    // e.g. "14-18". Hourly times look like "2026-12-20T14:00" (local time).
    function rainHours(hourly) {
        var times = (hourly && hourly.time) || [];
        var chances = (hourly && hourly.precipitation_probability) || [];
        var first = null, last = null;
        for (var i = 0; i < times.length; i++) {
            if (chances[i] !== null && chances[i] >= RAIN_HOUR_MIN_CHANCE) {
                var hour = parseInt(String(times[i]).substr(11, 2), 10);
                if (first === null) {
                    first = hour;
                }
                last = hour;
            }
        }
        if (!times.length) {
            return '--';
        }
        return first === null ? 'none' : first + '-' + (last + 1);
    }

    function loadWeather() {
        getJSON(WEATHER_URL, function (data) {
            var daily = (data && data.daily) || {};
            var high = firstValue(daily.temperature_2m_max);
            var low = firstValue(daily.temperature_2m_min);
            var rain = firstValue(daily.precipitation_probability_max);
            document.getElementById('wx-high').innerHTML = high === null ? '--' : formatDegrees(high);
            document.getElementById('wx-low').innerHTML = low === null ? '--' : formatDegrees(low);
            document.getElementById('wx-rain').innerHTML = rain === null ? '--' : Math.round(rain) + '%';
            document.getElementById('wx-rain-hours').innerHTML = rainHours(data && data.hourly);
        }, function (error) {
            // Keep the last values on screen; they're still today's.
            if (window.console) {
                console.log('Weather: ' + error.message);
            }
        });
    }

    // Make the dashboard exactly as tall as the visible screen. 100vh includes
    // the browser bars on old iOS, so measure instead. After a rotation,
    // re-fit the departure rows to the new size.
    var resizeTimer = null;

    // Line the loading bar up under the first departures column (or, on the
    // board, under the line names): same width, same left edge.
    function alignLoader() {
        var loader = document.getElementById('loader');
        var column = loader && document.getElementById(loader.getAttribute('data-align') || 'v-u');
        if (!loader || !column) {
            return;
        }
        loader.style.marginLeft = '0px';
        var start = loader.getBoundingClientRect().left;
        var target = column.getBoundingClientRect();
        loader.style.width = Math.round(target.width) + 'px';
        loader.style.marginLeft = Math.round(target.left - start) + 'px';
    }

    function fitScreen() {
        document.getElementById('app').style.height = window.innerHeight + 'px';
        alignLoader();
        var now = new Date();
        for (var i = 0; i < STOPS.length; i++) {
            renderStop(STOPS[i], now);
        }
    }

    function onResize() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(fitScreen, 200);
    }

    window.addEventListener('resize', onResize);
    window.addEventListener('load', alignLoader); // once the fonts have loaded
    window.addEventListener('orientationchange', onResize);

    fitScreen();
    refresh();
    loadWeather();
    tick();
    setInterval(loadWeather, WEATHER_REFRESH_MS);
    setInterval(tick, 1000);
    setInterval(refresh, REFRESH_MS);
})();

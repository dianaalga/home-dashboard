/*
 * Home dashboard: BVG departures.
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
    var MAX_PER_COLUMN = 4;
    var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var lastRefresh = new Date().getTime();

    // Each stop is fetched once. Its departures are shared between the
    // columns, each column keeping one line and (optionally) some directions.
    var STOPS = [
        {
            id: '900012104', // Lindenstraße
            results: 20,
            columns: [
                { el: 'v-u', line: '248', directions: ['Alexanderplatz'] },
                { el: 'h-l', line: 'M29', directions: ['Wittenbergplatz', 'Roseneck'] },
                { el: 'v-d', line: '248', directions: ['Südkreuz'] },
                { el: 'h-r', line: 'M29', directions: ['Hermannplatz'] }
            ]
        },
        {
            id: '900012102', // Checkpoint Charlie (Kochstraße)
            results: 10,
            columns: [
                { el: 'u6', line: 'U6' }
            ]
        }
    ];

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

    function escapeHtml(text) {
        return String(text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    // "S+U Alexanderplatz" -> "Alexanderplatz"
    function shortDirection(direction) {
        return String(direction || '').replace(/^(S\+U|U|S)\s+/, '');
    }

    function matchesColumn(dep, column) {
        if (!dep.line || dep.line.name !== column.line) {
            return false;
        }
        if (!column.directions) {
            return true;
        }
        var direction = dep.direction || '';
        for (var i = 0; i < column.directions.length; i++) {
            if (direction.indexOf(column.directions[i]) !== -1) {
                return true;
            }
        }
        return false;
    }

    function departureRow(dep, now) {
        // Cancelled trips have no "when", only "plannedWhen".
        var cancelled = !!dep.cancelled || !dep.when;
        var when = new Date(dep.when || dep.plannedWhen);
        var minutes = Math.round((when - now) / 60000);
        var label = minutes <= 0 ? 'now' : minutes + ' min';

        var classes = [];
        if (cancelled) {
            classes.push('dep-cancelled');
        } else if (minutes <= 2) {
            classes.push('dep-soon');
        }

        return '<li class="' + classes.join(' ') + '">' +
            '<span class="dep-in">' + label + '</span>' +
            '<span class="dep-dir">' + escapeHtml(shortDirection(dep.direction)) + '</span>' +
            '<span class="dep-time">' + formatTime(when) + '</span>' +
            '</li>';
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
                html += departureRow(departures[i], now);
                count++;
            }
        }

        el.innerHTML = html || '<li class="dep-empty">No departures soon</li>';
    }

    function renderError(stop) {
        for (var i = 0; i < stop.columns.length; i++) {
            var el = document.getElementById(stop.columns[i].el);
            // Keep the last good data on screen if there is any.
            if (el && !el.innerHTML) {
                el.innerHTML = '<li class="dep-empty">Could not load departures</li>';
            }
        }
    }

    function loadStop(stop) {
        var url = API + '/stops/' + stop.id + '/departures?results=' + stop.results;
        getJSON(url, function (data) {
            var departures = (data && data.departures) || [];
            var now = new Date();
            for (var i = 0; i < stop.columns.length; i++) {
                renderColumn(stop.columns[i], departures, now);
            }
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

    refresh();
    tick();
    setInterval(tick, 1000);
    setInterval(refresh, REFRESH_MS);
})();

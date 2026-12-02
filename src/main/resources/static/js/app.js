/* Hostel register - Vanilla JS front end for /api/v1/hostelstudents */
(function () {
    'use strict';

    var API = '/api/v1/hostelstudents';
    var ROOM_COUNT = 50;
    var ROOM_CAPACITY = 4;
    var FIXED_TOTAL_FEES = 45000;
    var money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

    var all = [];                 // every student from the server
    var selected = new Set();     // ids ticked in the table
    var term = '';                // search text
    var pendingDelete = [];       // ids waiting for delete confirmation
    var report = null;            // last generated report
    var allotRoom = null;

    var $ = function (id) { return document.getElementById(id); };
    // Bootstrap is loaded from a CDN. Keep the app usable when that CDN is
    // blocked or unavailable: room rendering and allotment should not depend
    // on the optional modal/toast JavaScript library.
    function modalFor(element) {
        if (window.bootstrap && window.bootstrap.Modal) {
            return new window.bootstrap.Modal(element);
        }
        var fallback = {
            show: function () {
                element.style.display = 'block';
                element.classList.add('show');
                element.removeAttribute('aria-hidden');
                element.setAttribute('aria-modal', 'true');
                element.setAttribute('role', 'dialog');
            },
            hide: function () {
                element.style.display = 'none';
                element.classList.remove('show');
                element.setAttribute('aria-hidden', 'true');
                element.removeAttribute('aria-modal');
            }
        };
        element.querySelectorAll('[data-bs-dismiss="modal"]').forEach(function (button) {
            button.addEventListener('click', fallback.hide);
        });
        return fallback;
    }
    var studentModal = modalFor($('studentModal'));
    var deleteModal = modalFor($('deleteModal'));
    var allotModal = modalFor($('allotModal'));

    // ------------------------------------------------------------ API helper
    async function request(url, options) {
        var res;
        try {
            res = await fetch(url, Object.assign({ headers: { 'Content-Type': 'application/json' } }, options));
        } catch (e) {
            throw new Error('Cannot reach the server. Check that the application is running.');
        }
        if (res.status === 204) { return null; }
        var body = null;
        try { body = await res.json(); } catch (e) { /* no body */ }
        if (!res.ok) {
            var err = new Error((body && body.message) || 'Request failed (' + res.status + ')');
            err.fields = body && body.errors;
            throw err;
        }
        return body;
    }

    // --------------------------------------------------------------- helpers
    function esc(value) {
        var d = document.createElement('div');
        d.textContent = value == null ? '' : String(value);
        return d.innerHTML;
    }

    function fmtDate(iso) {
        if (!iso) { return ''; }
        var p = iso.split('-');
        return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]))
            .toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    function sum(rows, key) {
        return rows.reduce(function (t, r) { return t + Number(r[key]); }, 0);
    }

    function toast(message, type) {
        var el = document.createElement('div');
        el.className = 'toast align-items-center border-0 text-bg-' + (type || 'success');
        el.setAttribute('role', type === 'danger' ? 'alert' : 'status');
        el.innerHTML = '<div class="d-flex"><div class="toast-body">' + esc(message) +
            '</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>';
        $('toastHost').appendChild(el);
        el.addEventListener('hidden.bs.toast', function () { el.remove(); });
        if (window.bootstrap && window.bootstrap.Toast) {
            new window.bootstrap.Toast(el, { delay: 4500 }).show();
        } else {
            el.classList.add('show');
            window.setTimeout(function () {
                el.classList.remove('show');
                el.remove();
            }, 4500);
        }
    }

    function roomCell(room) { return '<span class="room-tag">' + esc(room) + '</span>'; }

    function pendingCell(s) {
        var due = Number(s.pendingFees) > 0;
        return '<span class="pill ' + (due ? 'pill-due' : 'pill-clear') + '">' +
            (due ? money.format(s.pendingFees) : 'Cleared') + '</span>';
    }

    // ------------------------------------------------------------ navigation
    function navigate(view) {
        document.querySelectorAll('[data-nav]').forEach(function (b) {
            b.classList.toggle('active', b.dataset.nav === view);
        });
        $('viewStudents').classList.toggle('d-none', view !== 'students');
        $('viewRooms').classList.toggle('d-none', view !== 'rooms');
        $('viewReports').classList.toggle('d-none', view !== 'reports');
        window.scrollTo(0, 0);
    }

    // -------------------------------------------------------- students view
    function renderStats() {
        var paid = sum(all, 'feesPaid');
        var total = sum(all, 'totalFees');
        var rooms = new Set(all.map(function (s) { return s.roomNumber; })).size;
        $('statResidents').textContent = all.length;
        $('statRooms').textContent = rooms;
        $('statCollected').textContent = money.format(paid);
        $('statPending').textContent = money.format(sum(all, 'pendingFees'));

        var pct = total > 0 ? Math.round((paid / total) * 100) : 0;
        $('collectFill').style.width = pct + '%';
        $('collectBar').setAttribute('aria-valuenow', pct);
        $('collectText').textContent = total > 0
            ? pct + '% collected (' + money.format(paid) + ' of ' + money.format(total) + ')'
            : 'No fees recorded yet';
    }

    function visibleStudents() {
        var t = term.trim().toLowerCase();
        if (!t) { return all; }
        return all.filter(function (s) {
            return s.studentName.toLowerCase().indexOf(t) !== -1 ||
                s.roomNumber.toLowerCase().indexOf(t) !== -1 ||
                String(s.studentId) === t;
        });
    }

    function renderTable() {
        var rows = visibleStudents();
        var empty = $('emptyState');

        if (!rows.length) {
            $('tableBody').innerHTML = '';
            empty.classList.remove('d-none');
            empty.innerHTML = all.length
                ? '<strong>No matching students</strong>Try a different name, room or ID.'
                : '<strong>No students yet</strong>Use "Add student" to register the first resident.';
        } else {
            empty.classList.add('d-none');
            $('tableBody').innerHTML = rows.map(function (s) {
                var isSel = selected.has(s.studentId);
                return '<tr class="' + (isSel ? 'row-selected' : '') + '">' +
                    '<td><input class="form-check-input row-check" type="checkbox" data-id="' + s.studentId +
                    '" aria-label="Select ' + esc(s.studentName) + '"' + (isSel ? ' checked' : '') + '></td>' +
                    '<td class="num">' + esc(s.studentId) + '</td>' +
                    '<td class="fw-semibold">' + esc(s.studentName) + '</td>' +
                    '<td>' + roomCell(s.roomNumber) + '</td>' +
                    '<td>' + esc(fmtDate(s.admissionDate)) + '</td>' +
                    '<td class="text-end num">' + money.format(s.totalFees) + '</td>' +
                    '<td class="text-end num">' + money.format(s.feesPaid) + '</td>' +
                    '<td class="text-end num">' + pendingCell(s) + '</td>' +
                    '<td class="text-end">' +
                    '<button class="btn btn-sm btn-outline-brand me-1" data-action="edit" data-id="' + s.studentId + '"><i class="bi bi-pencil-square me-1"></i>Edit</button>' +
                    '<button class="btn btn-sm btn-outline-danger" data-action="delete" data-id="' + s.studentId + '"><i class="bi bi-trash3 me-1"></i>Delete</button>' +
                    '</td></tr>';
            }).join('');
        }
        updateBulkBar(rows);
    }

    function updateBulkBar(rows) {
        rows = rows || visibleStudents();
        var n = selected.size;
        $('btnBulkDelete').classList.toggle('d-none', n === 0);
        $('bulkLabel').textContent = 'Delete selected (' + n + ')';
        var allTicked = rows.length > 0 && rows.every(function (s) { return selected.has(s.studentId); });
        $('selectAll').checked = allTicked;
    }

    async function loadAll() {
        try {
            all = await request(API);
            // drop selections for rows that no longer exist
            var ids = new Set(all.map(function (s) { return s.studentId; }));
            selected.forEach(function (id) { if (!ids.has(id)) { selected.delete(id); } });
            renderStats();
            renderTable();
            renderRooms();
        } catch (e) {
            // The room inventory is fixed, so keep it visible even when the
            // student API is temporarily unavailable (for example during a
            // cold start on a hosted instance). Allotment will work once the
            // API responds and registered students can be loaded.
            renderRooms();
            toast(e.message, 'danger');
        }
    }

    function roomOccupants(room) {
        return all.filter(function (s) { return Number(s.roomNumber) === room; });
    }

    function populateRoomOptions(currentRoom) {
        var select = $('roomNumber');
        var options = ['<option value="">Choose an available room</option>'];
        for (var room = 1; room <= ROOM_COUNT; room++) {
            var count = roomOccupants(room).length;
            if (count < ROOM_CAPACITY || Number(currentRoom) === room) {
                options.push('<option value="' + room + '">Room ' + room + ' · ' + count + '/' + ROOM_CAPACITY + ' beds used</option>');
            }
        }
        select.innerHTML = options.join('');
    }

    function renderRooms() {
        var occupied = 0;
        var html = [];
        for (var room = 1; room <= ROOM_COUNT; room++) {
            var occupants = roomOccupants(room);
            var count = occupants.length;
            var status = count === 0 ? 'available' : (count >= ROOM_CAPACITY ? 'full' : 'partial');
            if (count) { occupied++; }
            html.push('<article class="room-card ' + status + '">' +
                '<div class="room-card-head"><span class="room-number">Room ' + room + '</span>' +
                '<span class="room-status ' + status + '">' + (status === 'available' ? 'Available' : status === 'full' ? 'Full' : 'Open beds') + '</span></div>' +
                '<div class="room-occupancy">' + count + ' of ' + ROOM_CAPACITY + ' beds occupied</div>' +
                '<div class="room-progress" role="progressbar" aria-valuenow="' + Math.min(count, ROOM_CAPACITY) + '" aria-valuemin="0" aria-valuemax="' + ROOM_CAPACITY + '"><div class="room-progress-fill" style="width:' + (Math.min(count, ROOM_CAPACITY) * 25) + '%"></div></div>' +
                '<div class="room-people">' + (count ? occupants.map(function (s) {
                    return '<div class="room-student"><i class="bi bi-person-circle"></i><span>' + esc(s.studentName) + '</span><small>#' + esc(s.studentId) + '</small></div>';
                }).join('') : '<div class="room-empty">No students assigned yet</div>') + '</div>' +
                '<button type="button" class="btn btn-sm ' + (count >= ROOM_CAPACITY ? 'btn-outline-secondary' : 'btn-outline-brand') + ' room-allot-btn" data-room="' + room + '" ' + (count >= ROOM_CAPACITY ? 'disabled' : '') + '>' +
                '<i class="bi bi-person-plus-fill me-1"></i>' + (count >= ROOM_CAPACITY ? 'Room full' : 'Allot student') + '</button></article>');
        }
        $('roomGrid').innerHTML = html.join('');
        $('roomSummary').textContent = occupied + ' / ' + ROOM_COUNT;
        if ($('studentModal').classList.contains('show')) {
            var selectedRoom = $('roomNumber').value;
            populateRoomOptions(selectedRoom);
            $('roomNumber').value = selectedRoom;
        }
    }

    function openAllot(room) {
        allotRoom = room;
        var occupants = roomOccupants(room);
        $('allotRoomHint').textContent = 'Room ' + room + ' has ' + occupants.length + ' of ' + ROOM_CAPACITY + ' beds occupied.';
        $('allotStudent').innerHTML = '<option value="">Choose a student</option>' + all.map(function (s) {
            return '<option value="' + s.studentId + '">' + esc(s.studentName) + ' · #' + s.studentId + ' · Room ' + esc(s.roomNumber) + '</option>';
        }).join('');
        $('btnAllot').disabled = occupants.length >= ROOM_CAPACITY || all.length === 0;
        allotModal.show();
    }

    async function saveAllotment(evt) {
        evt.preventDefault();
        var id = Number($('allotStudent').value);
        var student = all.find(function (s) { return s.studentId === id; });
        if (!student) { toast('Select a registered student first.', 'danger'); return; }
        $('btnAllot').disabled = true;
        try {
            await request(API + '/' + id, { method: 'PUT', body: JSON.stringify({
                studentName: student.studentName, roomNumber: String(allotRoom), admissionDate: student.admissionDate,
                totalFees: FIXED_TOTAL_FEES, feesPaid: student.feesPaid
            }) });
            allotModal.hide();
            toast(student.studentName + ' allotted to Room ' + allotRoom + '.');
            await loadAll();
        } catch (e) { toast(e.message, 'danger'); }
        finally { $('btnAllot').disabled = false; }
    }

    // ------------------------------------------------------------ add / edit
    var fields = ['studentName', 'roomNumber', 'admissionDate', 'feesPaid'];

    function clearErrors() { fields.forEach(function (f) { $(f).classList.remove('is-invalid'); }); }

    function showError(field, message) {
        var input = $(field);
        if (!input) { return; }
        input.classList.add('is-invalid');
        var fb = $('err-' + field);
        if (fb && message) { fb.textContent = message; }
    }

    function updatePendingPreview() {
        var paid = parseFloat($('feesPaid').value) || 0;
        $('pendingPreview').textContent = money.format(Math.max(0, FIXED_TOTAL_FEES - paid));
    }

    function validateForm() {
        clearErrors();
        var ok = true;
        var name = $('studentName').value.trim();
        if (!name) { showError('studentName', "Enter the student's name."); ok = false; }
        else if (!/^[\p{L}]+(?:[ '-][\p{L}]+)*$/u.test(name)) {
            showError('studentName', 'Use letters only. Spaces, hyphens and apostrophes are allowed.'); ok = false;
        }
        if (!$('roomNumber').value) { showError('roomNumber', 'Choose a room with an available bed.'); ok = false; }
        if (!$('admissionDate').value) { showError('admissionDate', 'Pick the admission date.'); ok = false; }

        var paidRaw = $('feesPaid').value;
        var paid = parseFloat(paidRaw);
        if (paidRaw === '' || isNaN(paid) || paid < 0) { showError('feesPaid', 'Enter the amount paid (0 or more).'); ok = false; }
        var editingStudent = all.find(function (s) { return s.studentId === Number($('studentId').value); });
        var unchangedHistoricalOverpayment = editingStudent && paid === Number(editingStudent.feesPaid);
        if (ok && paid > FIXED_TOTAL_FEES && !unchangedHistoricalOverpayment) {
            showError('feesPaid', 'Fees paid cannot be more than ₹45,000.'); ok = false;
        }
        return ok;
    }

    function openAdd() {
        $('studentForm').reset();
        clearErrors();
        $('totalFees').value = FIXED_TOTAL_FEES;
        $('studentId').value = '';
        populateRoomOptions('');
        $('studentModalTitle').textContent = 'Add student';
        $('btnSave').textContent = 'Save student';
        updatePendingPreview();
        studentModal.show();
    }

    async function openEdit(id) {
        try {
            var s = await request(API + '/' + id);
            clearErrors();
            $('studentId').value = s.studentId;
            $('studentName').value = s.studentName;
            populateRoomOptions(s.roomNumber);
            $('roomNumber').value = s.roomNumber;
            $('admissionDate').value = s.admissionDate;
            $('totalFees').value = FIXED_TOTAL_FEES;
            $('feesPaid').value = s.feesPaid;
            $('studentModalTitle').textContent = 'Edit student';
            $('btnSave').textContent = 'Save changes';
            updatePendingPreview();
            studentModal.show();
        } catch (e) { toast(e.message, 'danger'); }
    }

    async function saveStudent(evt) {
        evt.preventDefault();
        if (!validateForm()) { return; }

        var id = $('studentId').value;
        var payload = {
            studentName: $('studentName').value.trim(),
            roomNumber: $('roomNumber').value.trim(),
            admissionDate: $('admissionDate').value,
            totalFees: FIXED_TOTAL_FEES,
            feesPaid: parseFloat($('feesPaid').value)
        };

        $('btnSave').disabled = true;
        try {
            await request(id ? API + '/' + id : API, { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
            studentModal.hide();
            toast(id ? 'Changes saved.' : 'Student added.');
            await loadAll();
        } catch (e) {
            if (e.fields) { Object.keys(e.fields).forEach(function (f) { showError(f, e.fields[f]); }); }
            toast(e.message, 'danger');
        } finally {
            $('btnSave').disabled = false;
        }
    }

    // ---------------------------------------------------------------- delete
    function askDelete(ids) {
        var rows = all.filter(function (s) { return ids.indexOf(s.studentId) !== -1; });
        if (!rows.length) { return; }
        pendingDelete = rows.map(function (s) { return s.studentId; });

        var many = rows.length > 1;
        $('deleteTitleText').textContent = many ? 'Delete ' + rows.length + ' students?' : 'Delete this student?';
        $('deleteText').textContent = many
            ? 'These student records will be permanently removed from the register:'
            : 'This student record will be permanently removed from the register:';

        var shownRows = rows.slice(0, 6);
        $('deleteList').innerHTML = shownRows.map(function (s) {
            return '<li><strong>' + esc(s.studentName) + '</strong> (room ' + esc(s.roomNumber) + ')</li>';
        }).join('') + (rows.length > 6 ? '<li>and ' + (rows.length - 6) + ' more</li>' : '');

        var owed = sum(rows, 'pendingFees');
        var warn = $('deleteDueWarn');
        if (owed > 0) {
            warn.classList.remove('d-none');
            warn.innerHTML = '<i class="bi bi-exclamation-triangle-fill me-1"></i><strong>Fees are still pending.</strong> ' +
                money.format(owed) + ' is unpaid. Deleting will also erase the fee record.';
        } else {
            warn.classList.add('d-none');
        }

        $('deleteAck').checked = false;
        $('btnConfirmDelete').disabled = true;
        deleteModal.show();
    }

    async function confirmDelete() {
        if (!pendingDelete.length) { return; }
        var ids = pendingDelete.slice();
        $('btnConfirmDelete').disabled = true;

        try {
            var results = await Promise.allSettled(ids.map(function (id) {
                return request(API + '/' + id, { method: 'DELETE' });
            }));
            var ok = results.filter(function (r) { return r.status === 'fulfilled'; }).length;
            var failed = ids.length - ok;

            ids.forEach(function (id, i) {
                if (results[i].status === 'fulfilled') { selected.delete(id); }
            });
            if (ok) { toast(ok === 1 ? 'Student deleted.' : ok + ' students deleted.'); }
            if (failed) { toast(failed + ' deletion(s) failed. Check the server response and try again.', 'danger'); }
            pendingDelete = ids.filter(function (id, i) { return results[i].status === 'rejected'; });
            if (!pendingDelete.length) { deleteModal.hide(); }
            await loadAll();
        } catch (e) {
            // Surface unexpected failures instead of leaving the delete dialog silently stuck.
            toast(e && e.message ? e.message : 'Could not delete the selected student(s).', 'danger');
        } finally {
            $('btnConfirmDelete').disabled = !$('deleteAck').checked;
        }
    }

    // --------------------------------------------------------------- reports
    function currentType() { return document.querySelector('input[name="reportType"]:checked').value; }

    function syncReportParams() {
        var t = currentType();
        $('paramRoom').classList.toggle('d-none', t !== 'room');
        document.querySelectorAll('.param-dates').forEach(function (el) { el.classList.toggle('d-none', t !== 'dates'); });
    }

    async function generateReport() {
        var t = currentType();
        var url, title, params;

        if (t === 'all') {
            url = API; title = 'All students'; params = 'Every registered resident';
        } else if (t === 'pending') {
            url = API + '/reports/pendingfees'; title = 'Pending fees report'; params = 'Students with unpaid fees';
        } else if (t === 'room') {
            var room = $('reportRoom').value.trim();
            if (!room) { toast('Enter a room number first.', 'danger'); return; }
            if (!/^([1-9]|[1-4][0-9]|50)$/.test(room)) { toast('Choose a room from 1 to 50.', 'danger'); return; }
            url = API + '/reports/room?roomNo=' + encodeURIComponent(room);
            title = 'Room occupants'; params = 'Room ' + room.toUpperCase();
        } else {
            var start = $('reportStart').value, end = $('reportEnd').value;
            if (!start || !end) { toast('Pick both a start and an end date.', 'danger'); return; }
            if (start > end) { toast('The start date must not be after the end date.', 'danger'); return; }
            url = API + '/reports/admissions?start=' + start + '&end=' + end;
            title = 'Admissions report'; params = fmtDate(start) + ' to ' + fmtDate(end);
        }

        $('btnGenerate').disabled = true;
        try {
            var rows = await request(url);
            report = { type: t, title: title, params: params, rows: rows, when: new Date() };
            renderReport();
            toast('Report generated.');
            $('reportPreview').scrollIntoView({ behavior: 'smooth', block: 'start' });
        } catch (e) { toast(e.message, 'danger'); }
        finally { $('btnGenerate').disabled = false; }
    }

    function renderReport() {
        var r = report, rows = r.rows;
        $('reportPreview').classList.remove('d-none');
        $('sheetTitle').textContent = r.title;
        $('sheetMeta').textContent = r.params + '  |  Generated ' +
            r.when.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

        var total = sum(rows, 'totalFees'), paid = sum(rows, 'feesPaid'), pending = sum(rows, 'pendingFees');
        $('rsCount').textContent = rows.length;
        $('rsTotal').textContent = money.format(total);
        $('rsPaid').textContent = money.format(paid);
        $('rsPending').textContent = money.format(pending);

        var empty = $('reportEmpty');
        if (!rows.length) {
            $('reportBody').innerHTML = '';
            $('reportFoot').innerHTML = '';
            empty.classList.remove('d-none');
            empty.innerHTML = '<strong>Nothing to report</strong>No students match this report.';
            return;
        }
        empty.classList.add('d-none');

        $('reportBody').innerHTML = rows.map(function (s) {
            return '<tr><td class="num">' + esc(s.studentId) + '</td>' +
                '<td>' + esc(s.studentName) + '</td>' +
                '<td>' + roomCell(s.roomNumber) + '</td>' +
                '<td>' + esc(fmtDate(s.admissionDate)) + '</td>' +
                '<td class="text-end num">' + money.format(s.totalFees) + '</td>' +
                '<td class="text-end num">' + money.format(s.feesPaid) + '</td>' +
                '<td class="text-end num">' + pendingCell(s) + '</td></tr>';
        }).join('');

        $('reportFoot').innerHTML = '<tr><td colspan="4">Total (' + rows.length + ' students)</td>' +
            '<td class="text-end num">' + money.format(total) + '</td>' +
            '<td class="text-end num">' + money.format(paid) + '</td>' +
            '<td class="text-end num">' + money.format(pending) + '</td></tr>';
    }

    function csvCell(v) {
        var s = v == null ? '' : String(v);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }

    function downloadCsv() {
        if (!report) { return; }
        var lines = [
            [report.title], [report.params],
            ['Generated', report.when.toLocaleString('en-IN')], [],
            ['Student ID', 'Student name', 'Room', 'Admission date', 'Total fees', 'Fees paid', 'Pending fees']
        ];
        report.rows.forEach(function (s) {
            lines.push([s.studentId, s.studentName, s.roomNumber, s.admissionDate, s.totalFees, s.feesPaid, s.pendingFees]);
        });
        lines.push(['', '', '', 'TOTAL', sum(report.rows, 'totalFees').toFixed(2),
            sum(report.rows, 'feesPaid').toFixed(2), sum(report.rows, 'pendingFees').toFixed(2)]);

        var csv = '\uFEFF' + lines.map(function (l) { return l.map(csvCell).join(','); }).join('\r\n');
        var d = report.when;
        var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
        a.download = 'hostel-' + report.type + '-report-' + stamp + '.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(a.href);
        toast('CSV downloaded.');
    }

    // ---------------------------------------------------------------- events
    document.querySelectorAll('[data-nav]').forEach(function (b) {
        b.addEventListener('click', function () { navigate(b.dataset.nav); });
    });

    $('btnAdd').addEventListener('click', openAdd);
    $('studentForm').addEventListener('submit', saveStudent);
    $('allotForm').addEventListener('submit', saveAllotment);
    $('roomGrid').addEventListener('click', function (e) {
        var btn = e.target.closest('.room-allot-btn');
        if (btn && !btn.disabled) { openAllot(Number(btn.dataset.room)); }
    });
    $('feesPaid').addEventListener('input', updatePendingPreview);

    $('searchBox').addEventListener('input', function (e) { term = e.target.value; renderTable(); });

    $('selectAll').addEventListener('change', function (e) {
        visibleStudents().forEach(function (s) {
            if (e.target.checked) { selected.add(s.studentId); } else { selected.delete(s.studentId); }
        });
        renderTable();
    });

    $('tableBody').addEventListener('change', function (e) {
        if (!e.target.classList.contains('row-check')) { return; }
        var id = Number(e.target.dataset.id);
        if (e.target.checked) { selected.add(id); } else { selected.delete(id); }
        e.target.closest('tr').classList.toggle('row-selected', e.target.checked);
        updateBulkBar();
    });

    $('tableBody').addEventListener('click', function (e) {
        var btn = e.target.closest('button[data-action]');
        if (!btn) { return; }
        var id = Number(btn.dataset.id);
        if (btn.dataset.action === 'edit') { openEdit(id); } else { askDelete([id]); }
    });

    $('btnBulkDelete').addEventListener('click', function () { askDelete(Array.from(selected)); });
    $('deleteAck').addEventListener('change', function (e) { $('btnConfirmDelete').disabled = !e.target.checked; });
    $('btnConfirmDelete').addEventListener('click', confirmDelete);

    document.querySelectorAll('input[name="reportType"]').forEach(function (r) { r.addEventListener('change', syncReportParams); });
    $('btnGenerate').addEventListener('click', generateReport);
    $('btnCsv').addEventListener('click', downloadCsv);
    $('btnPrint').addEventListener('click', function () { window.print(); });

    syncReportParams();
    loadAll();
})();

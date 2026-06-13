/**
 * Aethermoor Admin Panel - Sortable, Paginated Data Table Component
 * Column sorting, search/filter, pagination, row selection, bulk actions, export
 */

(function() {
    'use strict';

    /**
     * Create a data table instance
     * @param {string} containerId - Target container element ID
     * @param {Object} config - Table configuration
     * @returns {Object} Table API
     */
    function createTable(containerId, config) {
        const container = document.getElementById(containerId);
        if (!container) {
            console.error(`Container #${containerId} not found`);
            return null;
        }

        let state = {
            data: config.data || [],
            filteredData: config.data || [],
            currentPage: 1,
            pageSize: config.pageSize || 25,
            sortField: null,
            sortAsc: true,
            selectedRows: new Set(),
            searchTerm: '',
            filters: {}
        };

        /**
         * Render the table
         */
        function render() {
            const totalPages = Math.ceil(state.filteredData.length / state.pageSize);
            if (state.currentPage > totalPages) state.currentPage = Math.max(1, totalPages);

            const start = (state.currentPage - 1) * state.pageSize;
            const pageData = state.filteredData.slice(start, start + state.pageSize);

            let html = '';

            // Search and filter bar
            if (config.searchable || config.filterable) {
                html += `<div class="table-toolbar" style="display: flex; gap: 10px; margin-bottom: 15px; flex-wrap: wrap;">`;

                if (config.searchable) {
                    html += `<input type="text" class="search-input table-search" placeholder="Search..." style="flex: 1; min-width: 200px;">`;
                }

                if (config.filters) {
                    Object.entries(config.filters).forEach(([key, filterConfig]) => {
                        html += `<select class="filter-select table-filter" data-filter="${key}">`;
                        html += `<option value="">All ${filterConfig.label || key}</option>`;
                        filterConfig.options.forEach(opt => {
                            html += `<option value="${opt.value}">${opt.label}</option>`;
                        });
                        html += `</select>`;
                    });
                }

                if (config.bulkActions) {
                    html += `<select class="filter-select bulk-action-select" style="display: none;">`;
                    html += `<option value="">Bulk Actions</option>`;
                    config.bulkActions.forEach(action => {
                        html += `<option value="${action.id}">${action.label}</option>`;
                    });
                    html += `</select>`;
                }

                if (config.exportable) {
                    html += `<button class="btn btn-sm btn-secondary table-export-btn"><i class="fas fa-download"></i> Export</button>`;
                }

                html += `</div>`;
            }

            // Table
            html += `<div class="table-wrapper" style="overflow-x: auto;">`;
            html += `<table class="data-table">`;

            // Header
            html += `<thead><tr>`;
            if (config.selectable) {
                html += `<th style="width: 40px;"><input type="checkbox" class="select-all-cb" title="Select all"></th>`;
            }
            config.columns.forEach(col => {
                const sortIcon = state.sortField === col.field ?
                    (state.sortAsc ? '<i class="fas fa-sort-up sort-icon"></i>' : '<i class="fas fa-sort-down sort-icon"></i>') :
                    '<i class="fas fa-sort sort-icon"></i>';
                const sortedClass = state.sortField === col.field ? 'sorted' : '';
                html += `<th data-field="${col.field}" class="${sortedClass}" ${col.sortable !== false ? 'style="cursor:pointer;"' : ''}>`;
                html += `${col.label} ${col.sortable !== false ? sortIcon : ''}`;
                html += `</th>`;
            });
            if (config.actions) {
                html += `<th>Actions</th>`;
            }
            html += `</tr></thead>`;

            // Body
            html += `<tbody>`;
            if (pageData.length === 0) {
                html += `<tr><td colspan="${config.columns.length + (config.selectable ? 1 : 0) + (config.actions ? 1 : 0)}" class="text-center text-muted">No data available</td></tr>`;
            } else {
                pageData.forEach((row, idx) => {
                    const globalIdx = start + idx;
                    const isSelected = state.selectedRows.has(globalIdx);
                    html += `<tr data-row="${globalIdx}" class="${isSelected ? 'selected-row' : ''}">`;

                    if (config.selectable) {
                        html += `<td><input type="checkbox" class="row-cb" data-row="${globalIdx}" ${isSelected ? 'checked' : ''}></td>`;
                    }

                    config.columns.forEach(col => {
                        let cellValue = '';
                        if (typeof col.render === 'function') {
                            cellValue = col.render(row, col.field);
                        } else {
                            cellValue = escapeHtml(String(row[col.field] ?? ''));
                        }
                        html += `<td>${cellValue}</td>`;
                    });

                    if (config.actions) {
                        html += `<td class="actions-cell">`;
                        config.actions.forEach(action => {
                            html += `<button class="btn btn-xs btn-${action.style || 'secondary'}" data-action="${action.id}" data-row="${globalIdx}" title="${action.label}">`;
                            html += action.icon ? `<i class="${action.icon}"></i>` : action.label;
                            html += `</button>`;
                        });
                        html += `</td>`;
                    }

                    html += `</tr>`;
                });
            }
            html += `</tbody></table></div>`;

            // Pagination
            if (totalPages > 1) {
                html += `<div class="pagination">`;
                html += `<div class="pagination-info">Showing ${start + 1}-${Math.min(start + state.pageSize, state.filteredData.length)} of ${state.filteredData.length}</div>`;
                html += `<div class="pagination-controls">`;
                html += `<button class="page-btn" data-page="prev" ${state.currentPage <= 1 ? 'disabled' : ''}><i class="fas fa-chevron-left"></i></button>`;

                const maxVisible = 5;
                let startPage = Math.max(1, state.currentPage - Math.floor(maxVisible / 2));
                let endPage = Math.min(totalPages, startPage + maxVisible - 1);
                if (endPage - startPage < maxVisible - 1) startPage = Math.max(1, endPage - maxVisible + 1);

                for (let i = startPage; i <= endPage; i++) {
                    html += `<button class="page-btn ${i === state.currentPage ? 'active' : ''}" data-page="${i}">${i}</button>`;
                }

                html += `<button class="page-btn" data-page="next" ${state.currentPage >= totalPages ? 'disabled' : ''}><i class="fas fa-chevron-right"></i></button>`;
                html += `</div></div>`;
            }

            container.innerHTML = html;
            attachEventListeners();
        }

        /**
         * Attach event listeners to rendered elements
         */
        function attachEventListeners() {
            // Column sorting
            container.querySelectorAll('th[data-field]').forEach(th => {
                th.addEventListener('click', () => {
                    const field = th.dataset.field;
                    if (state.sortField === field) {
                        state.sortAsc = !state.sortAsc;
                    } else {
                        state.sortField = field;
                        state.sortAsc = true;
                    }
                    applySort();
                    render();
                });
            });

            // Search
            const searchInput = container.querySelector('.table-search');
            if (searchInput) {
                let debounceTimer;
                searchInput.addEventListener('input', () => {
                    clearTimeout(debounceTimer);
                    debounceTimer = setTimeout(() => {
                        state.searchTerm = searchInput.value.toLowerCase();
                        state.currentPage = 1;
                        applyFilters();
                        render();
                    }, 300);
                });
            }

            // Filters
            container.querySelectorAll('.table-filter').forEach(select => {
                select.addEventListener('change', () => {
                    state.filters[select.dataset.filter] = select.value;
                    state.currentPage = 1;
                    applyFilters();
                    render();
                });
            });

            // Pagination
            container.querySelectorAll('.page-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const page = btn.dataset.page;
                    const totalPages = Math.ceil(state.filteredData.length / state.pageSize);

                    if (page === 'prev') {
                        state.currentPage = Math.max(1, state.currentPage - 1);
                    } else if (page === 'next') {
                        state.currentPage = Math.min(totalPages, state.currentPage + 1);
                    } else {
                        state.currentPage = parseInt(page);
                    }
                    render();
                });
            });

            // Row selection
            if (config.selectable) {
                const selectAllCb = container.querySelector('.select-all-cb');
                if (selectAllCb) {
                    selectAllCb.addEventListener('change', () => {
                        const start = (state.currentPage - 1) * state.pageSize;
                        const pageData = state.filteredData.slice(start, start + state.pageSize);

                        if (selectAllCb.checked) {
                            pageData.forEach((_, idx) => state.selectedRows.add(start + idx));
                        } else {
                            pageData.forEach((_, idx) => state.selectedRows.delete(start + idx));
                        }
                        updateBulkActions();
                        render();
                    });
                }

                container.querySelectorAll('.row-cb').forEach(cb => {
                    cb.addEventListener('change', () => {
                        const row = parseInt(cb.dataset.row);
                        if (cb.checked) {
                            state.selectedRows.add(row);
                        } else {
                            state.selectedRows.delete(row);
                        }
                        updateBulkActions();
                    });
                });
            }

            // Bulk actions
            const bulkSelect = container.querySelector('.bulk-action-select');
            if (bulkSelect) {
                bulkSelect.addEventListener('change', () => {
                    const actionId = bulkSelect.value;
                    if (!actionId) return;

                    const action = config.bulkActions.find(a => a.id === actionId);
                    if (action && typeof action.handler === 'function') {
                        const selectedData = Array.from(state.selectedRows).map(idx => state.filteredData[idx]);
                        action.handler(selectedData).then(() => {
                            state.selectedRows.clear();
                            bulkSelect.value = '';
                            updateBulkActions();
                            render();
                        });
                    }
                });
            }

            // Row actions
            container.querySelectorAll('[data-action]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const actionId = btn.dataset.action;
                    const rowIdx = parseInt(btn.dataset.row);
                    const row = state.filteredData[rowIdx];

                    const action = config.actions.find(a => a.id === actionId);
                    if (action && typeof action.handler === 'function') {
                        action.handler(row, rowIdx);
                    }
                });
            });

            // Export
            const exportBtn = container.querySelector('.table-export-btn');
            if (exportBtn) {
                exportBtn.addEventListener('click', () => exportCSV());
            }
        }

        /**
         * Apply sorting to filtered data
         */
        function applySort() {
            if (!state.sortField) return;

            state.filteredData.sort((a, b) => {
                let valA = a[state.sortField];
                let valB = b[state.sortField];

                if (typeof valA === 'string') valA = valA.toLowerCase();
                if (typeof valB === 'string') valB = valB.toLowerCase();

                if (valA < valB) return state.sortAsc ? -1 : 1;
                if (valA > valB) return state.sortAsc ? 1 : -1;
                return 0;
            });
        }

        /**
         * Apply search and filters
         */
        function applyFilters() {
            state.filteredData = state.data.filter(row => {
                // Search
                if (state.searchTerm) {
                    const matchesSearch = config.columns.some(col => {
                        const val = String(row[col.field] ?? '').toLowerCase();
                        return val.includes(state.searchTerm);
                    });
                    if (!matchesSearch) return false;
                }

                // Filters
                for (const [key, value] of Object.entries(state.filters)) {
                    if (value && String(row[key]) !== value) return false;
                }

                return true;
            });

            if (state.sortField) applySort();
        }

        /**
         * Update bulk action visibility
         */
        function updateBulkActions() {
            const bulkSelect = container.querySelector('.bulk-action-select');
            if (bulkSelect) {
                bulkSelect.style.display = state.selectedRows.size > 0 ? 'block' : 'none';
            }
        }

        /**
         * Export filtered data as CSV
         */
        function exportCSV() {
            const headers = config.columns.map(col => col.label);
            const rows = state.filteredData.map(row =>
                config.columns.map(col => String(row[col.field] ?? ''))
            );

            let csv = headers.join(',') + '\n';
            rows.forEach(row => {
                csv += row.map(val => `"${val.replace(/"/g, '""')}"`).join(',') + '\n';
            });

            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${config.name || 'table'}_export.csv`;
            a.click();
            URL.revokeObjectURL(url);
        }

        /**
         * Update table data
         */
        function setData(data) {
            state.data = data;
            state.filteredData = [...data];
            state.currentPage = 1;
            state.selectedRows.clear();
            applyFilters();
            render();
        }

        /**
         * Get selected rows
         */
        function getSelectedRows() {
            return Array.from(state.selectedRows).map(idx => state.filteredData[idx]);
        }

        /**
         * Clear selection
         */
        function clearSelection() {
            state.selectedRows.clear();
            updateBulkActions();
            render();
        }

        /**
         * Go to specific page
         */
        function goToPage(page) {
            const totalPages = Math.ceil(state.filteredData.length / state.pageSize);
            if (page < 1 || page > totalPages) return;
            state.currentPage = page;
            render();
        }

        // Initial render
        render();

        return {
            setData,
            getSelectedRows,
            clearSelection,
            goToPage,
            render,
            getState: () => ({ ...state, selectedRows: [...state.selectedRows] })
        };
    }

    /**
     * Escape HTML
     */
    function escapeHtml(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    window.AdminTable = { createTable };
})();
